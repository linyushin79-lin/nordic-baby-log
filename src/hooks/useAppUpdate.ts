import { useCallback, useEffect, useRef, useState } from 'react';
import { registerSW } from 'virtual:pwa-register';

interface VersionManifest {
  version?: string;
  buildId?: string;
  buildTime?: string;
}

export type UpdateCheckResult =
  | { status: 'update-available'; remoteVersion?: string }
  | { status: 'up-to-date' }
  | { status: 'offline' }
  | { status: 'error' };

const CURRENT_APP_VERSION: string =
  typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : '2026.12.16';
const CURRENT_BUILD_ID: string =
  typeof __APP_BUILD_ID__ !== 'undefined' ? __APP_BUILD_ID__ : '';
const CURRENT_BUILD_TIME: string =
  typeof __APP_BUILD_TIME__ !== 'undefined' ? __APP_BUILD_TIME__ : '';

const POLL_INTERVAL_MS = 10 * 60 * 1000; // Check every 10 minutes in background
const AUTO_CHECK_MIN_GAP_MS = 15 * 1000; // Throttle rapid visibility switches

export function useAppUpdate() {
  const [hasUpdate, setHasUpdate] = useState(false);
  const [bannerDismissed, setBannerDismissed] = useState(false);
  const [remoteVersion, setRemoteVersion] = useState<string | null>(null);
  const [isChecking, setIsChecking] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);
  const [lastCheckedAt, setLastCheckedAt] = useState<string | null>(null);

  const registrationRef = useRef<ServiceWorkerRegistration | null>(null);
  const updateSWRef = useRef<((reloadPage?: boolean) => Promise<void>) | null>(null);
  const lastAutoCheckMsRef = useRef<number>(0);
  const hasReloadedRef = useRef<boolean>(false);

  const markUpdateAvailable = useCallback((nextVersion?: string, forceShowBanner = false) => {
    setHasUpdate(true);
    if (nextVersion) {
      setRemoteVersion(nextVersion);
    }
    if (forceShowBanner) {
      setBannerDismissed(false);
    }
  }, []);

  const checkForUpdate = useCallback(
    async (options?: { manual?: boolean }): Promise<UpdateCheckResult> => {
      const manual = options?.manual ?? false;

      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        return { status: 'offline' };
      }

      const now = Date.now();
      if (!manual && now - lastAutoCheckMsRef.current < AUTO_CHECK_MIN_GAP_MS) {
        return { status: hasUpdate ? 'update-available' : 'up-to-date', remoteVersion: remoteVersion || undefined };
      }
      lastAutoCheckMsRef.current = now;

      if (manual) {
        setIsChecking(true);
      }

      try {
        // 1. Trigger Service Worker check if registered
        let swHasWaiting = false;
        const reg = registrationRef.current;
        if (reg) {
          try {
            await reg.update();
          } catch {
            // Ignore transient SW update errors
          }
          if (reg.waiting) {
            swHasWaiting = true;
          }
        }

        // 2. Fetch uncached version.json with timestamp query parameter
        const res = await fetch(`/version.json?t=${Date.now()}`, {
          cache: 'no-store',
          headers: {
            'Cache-Control': 'no-cache, no-store, must-revalidate',
            Pragma: 'no-cache',
          },
        });

        setLastCheckedAt(new Date().toISOString());

        if (!res.ok) {
          if (swHasWaiting) {
            markUpdateAvailable(undefined, manual);
            return { status: 'update-available' };
          }
          return { status: 'error' };
        }

        const manifest = (await res.json()) as VersionManifest;
        const remoteBuildId = typeof manifest.buildId === 'string' ? manifest.buildId.trim() : '';
        const remoteBuildTime =
          typeof manifest.buildTime === 'string' ? manifest.buildTime.trim() : '';
        const nextVer = typeof manifest.version === 'string' ? manifest.version.trim() : undefined;

        const buildChanged =
          (Boolean(remoteBuildId) && Boolean(CURRENT_BUILD_ID) && remoteBuildId !== CURRENT_BUILD_ID) ||
          (Boolean(remoteBuildTime) &&
            Boolean(CURRENT_BUILD_TIME) &&
            remoteBuildTime !== CURRENT_BUILD_TIME);

        if (buildChanged || swHasWaiting) {
          markUpdateAvailable(nextVer, manual || !hasUpdate);
          return { status: 'update-available', remoteVersion: nextVer };
        }

        return { status: 'up-to-date' };
      } catch {
        return { status: 'error' };
      } finally {
        if (manual) {
          setIsChecking(false);
        }
      }
    },
    [hasUpdate, markUpdateAvailable, remoteVersion]
  );

  // Register Service Worker in prompt mode & listen for updatefound / waiting
  useEffect(() => {
    if (typeof window === 'undefined' || !('serviceWorker' in navigator)) {
      return;
    }

    const attachRegistrationListeners = (reg: ServiceWorkerRegistration) => {
      registrationRef.current = reg;

      if (reg.waiting) {
        markUpdateAvailable(undefined, true);
      }

      reg.addEventListener('updatefound', () => {
        const installing = reg.installing;
        if (!installing) return;
        installing.addEventListener('statechange', () => {
          if (installing.state === 'installed' && navigator.serviceWorker.controller) {
            markUpdateAvailable(undefined, true);
          }
        });
      });
    };

    try {
      const updateSW = registerSW({
        immediate: true,
        onNeedRefresh() {
          markUpdateAvailable(undefined, true);
        },
        onRegisteredSW(_swUrl, registration) {
          if (registration) {
            attachRegistrationListeners(registration);
          }
        },
      });
      updateSWRef.current = updateSW;
    } catch {
      // Fallback: still inspect existing registration if available
      navigator.serviceWorker
        .getRegistration()
        .then((reg) => {
          if (reg) attachRegistrationListeners(reg);
        })
        .catch(() => {});
    }
  }, [markUpdateAvailable]);

  // Automatic update checks: on startup, on foreground resume (visibilitychange), and every 10 minutes
  useEffect(() => {
    const startupTimer = window.setTimeout(() => {
      void checkForUpdate({ manual: false });
    }, 1500);

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        void checkForUpdate({ manual: false });
      }
    };

    const handleWindowFocus = () => {
      void checkForUpdate({ manual: false });
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('focus', handleWindowFocus);

    const intervalId = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void checkForUpdate({ manual: false });
      }
    }, POLL_INTERVAL_MS);

    return () => {
      window.clearTimeout(startupTimer);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('focus', handleWindowFocus);
      window.clearInterval(intervalId);
    };
  }, [checkForUpdate]);

  /**
   * Painless one-tap update:
   * - Clears ONLY static asset Cache Storage entries (caches.keys()).
   * - NEVER touches localStorage (GAS URL, sync keys, baby profiles, local logs stay 100% preserved).
   * - Sends SKIP_WAITING to waiting SW and reloads cleanly.
   */
  const applyUpdate = useCallback(async () => {
    if (isUpdating) return;
    setIsUpdating(true);

    const triggerCleanReload = () => {
      if (hasReloadedRef.current) return;
      hasReloadedRef.current = true;
      window.location.reload();
    };

    try {
      // 1. Delete old static asset caches (never touch localStorage / IndexedDB)
      if (typeof window !== 'undefined' && 'caches' in window) {
        const cacheNames = await window.caches.keys();
        await Promise.all(cacheNames.map((name) => window.caches.delete(name)));
      }
    } catch {
      // Continue update even if Cache Storage access is restricted
    }

    try {
      if ('serviceWorker' in navigator) {
        navigator.serviceWorker.addEventListener('controllerchange', triggerCleanReload, {
          once: true,
        });

        const reg =
          registrationRef.current || (await navigator.serviceWorker.getRegistration().catch(() => undefined));

        if (reg?.waiting) {
          reg.waiting.postMessage({ type: 'SKIP_WAITING' });
        } else if (updateSWRef.current) {
          // Activate waiting SW via vite-plugin-pwa helper without double-reloading
          await updateSWRef.current(false).catch(() => {});
        }
      }
    } catch {
      // Fallback reload below handles any edge case
    }

    // Reliable fallback reload in case no waiting SW emitted controllerchange
    window.setTimeout(triggerCleanReload, 750);
  }, [isUpdating]);

  const dismissBanner = useCallback(() => {
    setBannerDismissed(true);
  }, []);

  return {
    appVersion: CURRENT_APP_VERSION,
    buildTime: CURRENT_BUILD_TIME,
    remoteVersion,
    hasUpdate,
    showUpdateBanner: hasUpdate && !bannerDismissed,
    isChecking,
    isUpdating,
    lastCheckedAt,
    checkForUpdate,
    applyUpdate,
    dismissBanner,
  };
}
