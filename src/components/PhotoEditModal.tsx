import React, { useEffect, useRef, useState } from 'react';
import { CalendarClock, Camera, Save, Trash2, X } from 'lucide-react';
import { useSwipeToDismiss } from '../hooks/useSwipeToDismiss';
import { toDateTimeLocalValue } from '../utils/formatters';
import { handleDriveImageError } from '../utils/imageCompress';
import { PHOTO_NOTE_QUICK_TAGS, PhotoEntry } from '../utils/photoEntries';

interface PhotoEditModalProps {
  entry: PhotoEntry | null;
  onClose: () => void;
  onSave: (entry: PhotoEntry, updates: { timestamp: string; caption: string }) => void;
}

export const PhotoEditModal: React.FC<PhotoEditModalProps> = ({
  entry,
  onClose,
  onSave,
}) => {
  const open = Boolean(entry);
  const [timeLocal, setTimeLocal] = useState('');
  const [caption, setCaption] = useState('');
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const lastEntryIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (!entry) {
      lastEntryIdRef.current = null;
      return;
    }
    if (lastEntryIdRef.current === entry.id) return;
    lastEntryIdRef.current = entry.id;
    setTimeLocal(toDateTimeLocalValue(entry.timestamp));
    setCaption(entry.customNote);
  }, [entry]);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  const swipe = useSwipeToDismiss({ open, onClose });

  if (!open || !entry) return null;

  const handleInsertTag = (tag: string) => {
    setCaption((prev) => {
      const trimmedEnd = prev.trimEnd();
      if (!trimmedEnd) return `${tag} `;
      if (trimmedEnd.includes(tag)) return prev;
      return `${trimmedEnd} ${tag}`;
    });
    window.setTimeout(() => textareaRef.current?.focus(), 0);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedDate = timeLocal ? new Date(timeLocal) : new Date(entry.timestamp);
    const nextIso = Number.isNaN(parsedDate.getTime())
      ? entry.timestamp
      : parsedDate.toISOString();
    onSave(entry, {
      timestamp: nextIso,
      caption,
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-end justify-center bg-black/55 backdrop-blur-xs"
      style={swipe.backdropStyle}
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="編輯隨手拍照片"
        className="w-full max-w-md max-h-[90vh] flex flex-col rounded-t-3xl bg-theme-bg dark:bg-theme-card border-t border-x border-theme-border shadow-2xl overflow-hidden"
        style={swipe.sheetStyle}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drag Handle */}
        <div
          {...swipe.headerTouchHandlers}
          className="pt-3 pb-1.5 flex justify-center shrink-0 touch-none select-none cursor-grab active:cursor-grabbing"
        >
          <div className="w-10 h-1.5 rounded-full bg-[#CBD5CE] dark:bg-[#49514C]" />
        </div>

        {/* Sheet Header */}
        <div
          {...swipe.headerTouchHandlers}
          className="px-5 py-2.5 flex items-center justify-between gap-2 border-b border-theme-border shrink-0 touch-none select-none"
        >
          <div className="flex items-center gap-2 font-bold text-base text-[#8C705A] dark:text-[#C4A892] min-w-0">
            <Camera className="w-5 h-5 shrink-0" />
            <span className="text-theme-text truncate">編輯照片日期與備註</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="關閉編輯視窗"
            className="w-10 h-10 rounded-full flex items-center justify-center text-theme-muted hover:bg-black/5 dark:hover:bg-white/5 shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form
          ref={swipe.scrollContainerRef}
          {...swipe.contentTouchHandlers}
          onSubmit={handleSubmit}
          className="flex-1 overflow-y-auto px-5 py-4 space-y-4"
        >
          {/* Compact Photo Thumbnail Preview */}
          <div className="flex items-center gap-3 p-2.5 rounded-2xl bg-theme-card border border-theme-border">
            <div className="w-16 h-16 rounded-xl overflow-hidden bg-theme-bg border border-theme-border shrink-0">
              <img
                src={entry.src}
                alt={entry.captionOrTitle}
                referrerPolicy="no-referrer"
                onError={handleDriveImageError}
                className="w-full h-full object-cover"
              />
            </div>
            <div className="min-w-0 flex-1 space-y-0.5">
              <div className="text-xs font-bold text-theme-text truncate">
                {entry.caregiver} 拍攝的照片
              </div>
              <div className="text-[11px] font-num text-theme-muted">
                原拍攝時間：{entry.dateKey.replace(/-/g, '/')} {entry.timeHM}
              </div>
              <div className="text-[11px] text-theme-accent-strong">
                修改日期後會自動重新排序並歸位至對應月份
              </div>
            </div>
          </div>

          {/* Field 1: Shooting Date & Time */}
          <div>
            <label
              htmlFor="photo-edit-datetime"
              className="flex items-center gap-1.5 text-xs font-semibold text-theme-muted mb-1.5"
            >
              <CalendarClock className="w-3.5 h-3.5 text-theme-accent" />
              <span>拍攝日期與時間</span>
            </label>
            <input
              id="photo-edit-datetime"
              type="datetime-local"
              value={timeLocal}
              onChange={(e) => setTimeLocal(e.target.value)}
              required
              className="w-full min-h-[46px] px-3.5 rounded-xl bg-theme-card border border-theme-border text-sm font-num text-theme-text focus:outline-none focus:ring-2 focus:ring-theme-accent"
            />
          </div>

          {/* Field 2: Photo Caption / Note */}
          <div className="space-y-2">
            <label
              htmlFor="photo-edit-caption"
              className="block text-xs font-semibold text-theme-muted"
            >
              照片說明 / 備註
            </label>
            <textarea
              id="photo-edit-caption"
              ref={textareaRef}
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              rows={3}
              placeholder="寫下這張照片的可愛紀念文字或里程碑（支援換行與 Emoji）..."
              className="w-full rounded-xl bg-theme-card border border-theme-border focus:border-theme-accent px-3.5 py-2.5 text-sm text-theme-text placeholder:text-theme-muted leading-relaxed focus:outline-none focus:ring-2 focus:ring-theme-accent/35 resize-none"
            />
            <div className="flex items-center gap-1.5 flex-wrap">
              {PHOTO_NOTE_QUICK_TAGS.map((tag) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => handleInsertTag(tag)}
                  className="px-2.5 py-1 rounded-full bg-theme-card border border-theme-border hover:border-theme-accent/50 text-[11px] font-medium text-theme-accent-strong active:scale-95 transition-transform"
                >
                  {tag}
                </button>
              ))}
            </div>
          </div>

          {/* Action Buttons */}
          <div className="pt-2 pb-safe flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[48px] px-5 rounded-2xl bg-theme-card border border-theme-border text-sm font-semibold text-theme-muted active:scale-95 transition-transform"
            >
              取消
            </button>
            <button
              type="submit"
              className="flex-1 min-h-[48px] rounded-2xl bg-theme-accent text-white text-sm font-bold inline-flex items-center justify-center gap-1.5 shadow-xs active:scale-[0.98] transition-transform"
            >
              <Save className="w-4 h-4" />
              <span>儲存變更</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

interface PhotoDeleteConfirmModalProps {
  entry: PhotoEntry | null;
  onCancel: () => void;
  onConfirm: (entry: PhotoEntry) => void;
}

export const PhotoDeleteConfirmModal: React.FC<PhotoDeleteConfirmModalProps> = ({
  entry,
  onCancel,
  onConfirm,
}) => {
  useEffect(() => {
    if (!entry) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [entry, onCancel]);

  if (!entry) return null;

  return (
    <div
      className="fixed inset-0 z-[65] bg-black/55 backdrop-blur-xs flex items-center justify-center p-5"
      onClick={onCancel}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="確認刪除照片"
        className="w-full max-w-xs rounded-2xl bg-theme-card border border-theme-border p-5 shadow-2xl space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start gap-3">
          <div className="w-12 h-12 rounded-xl overflow-hidden bg-theme-bg border border-theme-border shrink-0">
            <img
              src={entry.src}
              alt={entry.captionOrTitle}
              referrerPolicy="no-referrer"
              onError={handleDriveImageError}
              className="w-full h-full object-cover"
            />
          </div>
          <div className="min-w-0 flex-1 space-y-1">
            <h3 className="text-base font-bold text-theme-text leading-snug">
              確定要刪除這張照片嗎？
            </h3>
            <p className="text-xs text-theme-muted leading-relaxed break-words">
              <span className="font-num">
                {entry.dateKey.replace(/-/g, '/')} {entry.timeHM}
              </span>
              {entry.customNote ? ` · ${entry.customNote}` : ''}
            </p>
          </div>
        </div>

        <p className="text-[11.5px] text-theme-muted leading-relaxed">
          確認後將從當日時間軸與寶寶相簿移除此筆隨手拍紀錄，並同步更新至雲端試算表。
        </p>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            className="flex-1 min-h-[44px] rounded-xl bg-theme-bg border border-theme-border text-xs font-semibold text-theme-muted active:scale-95 transition-transform"
          >
            取消
          </button>
          <button
            type="button"
            onClick={() => onConfirm(entry)}
            className="flex-1 min-h-[44px] rounded-xl bg-[#D68C7C] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 active:scale-[0.98] transition-transform"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>確認刪除</span>
          </button>
        </div>
      </div>
    </div>
  );
};
