import React, { useCallback, useEffect, useRef, useState } from 'react';

interface UseSwipeToDismissOptions {
  open: boolean;
  onClose: () => void;
  thresholdPx?: number;
  velocityThreshold?: number;
}

interface TouchHandlers {
  onTouchStart: (e: React.TouchEvent) => void;
  onTouchMove: (e: React.TouchEvent) => void;
  onTouchEnd: (e: React.TouchEvent) => void;
  onTouchCancel: (e: React.TouchEvent) => void;
}

interface DragTracking {
  active: boolean;
  fromContent: boolean;
  engaged: boolean;
  cancelled: boolean;
  startX: number;
  startY: number;
  startTime: number;
  lastY: number;
  lastTime: number;
}

const INITIAL_TRACKING: DragTracking = {
  active: false,
  fromContent: false,
  engaged: false,
  cancelled: false,
  startX: 0,
  startY: 0,
  startTime: 0,
  lastY: 0,
  lastTime: 0,
};

/**
 * Reusable mobile touch swipe-to-dismiss hook for bottom sheet modals.
 * - Dragging down on the top drag handle / header bar follows the finger smoothly.
 * - Dragging down on the scrollable body ONLY engages when scrollTop <= 0 so long forms scroll natively without accidental dismissal.
 * - Releases past `thresholdPx` (default 80px) or with a quick downward flick slide out smoothly and invoke `onClose()`.
 */
export function useSwipeToDismiss({
  open,
  onClose,
  thresholdPx = 80,
  velocityThreshold = 0.5,
}: UseSwipeToDismissOptions) {
  const [offsetY, setOffsetY] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [isClosing, setIsClosing] = useState(false);

  const scrollElRef = useRef<HTMLElement | null>(null);
  const trackingRef = useRef<DragTracking>({ ...INITIAL_TRACKING });
  const offsetYRef = useRef(0);
  const closeTimerRef = useRef<number | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const setScrollContainerRef = useCallback((el: HTMLElement | null) => {
    scrollElRef.current = el;
  }, []);

  // Reset state whenever modal opens/closes or unmounts
  useEffect(() => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    trackingRef.current = { ...INITIAL_TRACKING };
    offsetYRef.current = 0;
    setOffsetY(0);
    setIsDragging(false);
    setIsClosing(false);

    return () => {
      if (closeTimerRef.current !== null) {
        window.clearTimeout(closeTimerRef.current);
        closeTimerRef.current = null;
      }
    };
  }, [open]);

  const startTouch = useCallback((e: React.TouchEvent, fromContent: boolean) => {
    if (e.touches.length !== 1 || isClosing) return;

    // For inner scrollable content, only allow swipe-to-dismiss when already at the very top
    if (fromContent) {
      const scrollTop = scrollElRef.current?.scrollTop ?? 0;
      if (scrollTop > 0) {
        trackingRef.current = { ...INITIAL_TRACKING };
        return;
      }
      // Do not hijack range sliders or textareas
      const target = e.target as HTMLElement | null;
      if (target && target.closest('input[type="range"], textarea, select')) {
        trackingRef.current = { ...INITIAL_TRACKING };
        return;
      }
    }

    const touch = e.touches[0];
    const now = performance.now();
    trackingRef.current = {
      active: true,
      fromContent,
      engaged: false,
      cancelled: false,
      startX: touch.clientX,
      startY: touch.clientY,
      startTime: now,
      lastY: touch.clientY,
      lastTime: now,
    };
  }, [isClosing]);

  const moveTouch = useCallback((e: React.TouchEvent) => {
    const t = trackingRef.current;
    if (!t.active || t.cancelled || e.touches.length !== 1) return;

    const touch = e.touches[0];
    const dx = touch.clientX - t.startX;
    const dy = touch.clientY - t.startY;

    if (!t.engaged) {
      // Wait for small deadzone so normal taps on header buttons aren't disrupted
      const absX = Math.abs(dx);
      const absY = Math.abs(dy);
      if (absX < 6 && absY < 6) return;

      // Cancel gesture if user swipes horizontally or scrolls upward
      if (dy <= 0 || absX > absY * 1.1) {
        t.cancelled = true;
        return;
      }

      // Double-check inner scroll container is still at top before engaging
      const scrollTop = scrollElRef.current?.scrollTop ?? 0;
      if (scrollTop > 0) {
        t.cancelled = true;
        return;
      }

      t.engaged = true;
      setIsDragging(true);
    }

    // Track instantaneous velocity while dragging
    const now = performance.now();
    t.lastY = touch.clientY;
    t.lastTime = now;

    const clampedDy = Math.max(0, dy);
    offsetYRef.current = clampedDy;
    setOffsetY(clampedDy);
  }, []);

  const endTouch = useCallback(() => {
    const t = trackingRef.current;
    if (!t.active) return;

    const wasEngaged = t.engaged;
    const finalOffset = offsetYRef.current;
    const elapsedMs = Math.max(1, performance.now() - t.startTime);
    const velocity = finalOffset / elapsedMs;

    trackingRef.current = { ...INITIAL_TRACKING };
    setIsDragging(false);

    if (!wasEngaged) {
      return;
    }

    const shouldClose =
      finalOffset >= thresholdPx || (velocity >= velocityThreshold && finalOffset >= 32);

    if (shouldClose) {
      setIsClosing(true);
      const exitDistance =
        typeof window !== 'undefined' ? Math.max(window.innerHeight, 560) : 640;
      offsetYRef.current = exitDistance;
      setOffsetY(exitDistance);

      if (closeTimerRef.current !== null) {
        window.clearTimeout(closeTimerRef.current);
      }
      closeTimerRef.current = window.setTimeout(() => {
        closeTimerRef.current = null;
        onCloseRef.current();
      }, 200);
    } else {
      offsetYRef.current = 0;
      setOffsetY(0);
    }
  }, [thresholdPx, velocityThreshold]);

  const headerTouchHandlers: TouchHandlers = {
    onTouchStart: (e) => startTouch(e, false),
    onTouchMove: moveTouch,
    onTouchEnd: endTouch,
    onTouchCancel: endTouch,
  };

  const contentTouchHandlers: TouchHandlers = {
    onTouchStart: (e) => startTouch(e, true),
    onTouchMove: moveTouch,
    onTouchEnd: endTouch,
    onTouchCancel: endTouch,
  };

  const sheetStyle: React.CSSProperties = {
    transform: offsetY > 0 ? `translateY(${offsetY}px)` : undefined,
    transition: isDragging
      ? 'none'
      : 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1)',
    willChange: isDragging || isClosing ? 'transform' : undefined,
  };

  const backdropOpacity = isClosing
    ? 0
    : offsetY > 0
      ? Math.max(0.2, 1 - offsetY / 360)
      : 1;

  const backdropStyle: React.CSSProperties = {
    opacity: backdropOpacity,
    transition: isDragging ? 'none' : 'opacity 200ms ease-out',
  };

  return {
    scrollContainerRef: setScrollContainerRef,
    headerTouchHandlers,
    contentTouchHandlers,
    sheetStyle,
    backdropStyle,
    isDragging,
  };
}
