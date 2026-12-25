import React, { useEffect, useRef, useState } from 'react';
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  PencilLine,
  Save,
  Trash2,
  User,
  X,
} from 'lucide-react';
import { DailyLogItem } from '../types/baby';
import { calculateDaysOldAtDate } from '../utils/formatters';
import { handleDriveImageError } from '../utils/imageCompress';
import { PHOTO_NOTE_QUICK_TAGS, PhotoEntry } from '../utils/photoEntries';
import { PhotoThemeIcon } from './PhotoThemeIcon';

interface PhotoLightboxModalProps {
  photos: PhotoEntry[];
  currentIndex: number | null;
  babyName: string;
  babyBirthDate: string;
  onChangeIndex: (nextIndex: number) => void;
  onClose: () => void;
  onSaveNote?: (log: DailyLogItem, nextNote: string) => void;
  onEditPhoto?: (entry: PhotoEntry) => void;
  onDeletePhoto?: (entry: PhotoEntry) => void;
  onOpenComments?: (entry: PhotoEntry) => void;
  onEditingChange?: (isEditing: boolean) => void;
}

export const PhotoLightboxModal: React.FC<PhotoLightboxModalProps> = ({
  photos,
  currentIndex,
  babyName,
  babyBirthDate,
  onChangeIndex,
  onClose,
  onSaveNote,
  onEditPhoto,
  onDeletePhoto,
  onOpenComments,
  onEditingChange,
}) => {
  const touchStartXRef = useRef<number | null>(null);
  const touchStartYRef = useRef<number | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const [editingPhotoId, setEditingPhotoId] = useState<string | null>(null);
  const [draftText, setDraftText] = useState<string>('');

  const isOpen =
    currentIndex !== null &&
    photos.length > 0 &&
    currentIndex >= 0 &&
    currentIndex < photos.length;
  const total = photos.length;
  const entry = isOpen ? photos[currentIndex] : null;
  const isEditing = Boolean(entry && editingPhotoId === entry.id);
  const hasPrev = isOpen && currentIndex > 0;
  const hasNext = isOpen && currentIndex < total - 1;

  // Notify parent when Lightbox enters/exits note editing so 20s background polling is paused
  useEffect(() => {
    onEditingChange?.(isEditing);
    return () => {
      if (isEditing) onEditingChange?.(false);
    };
  }, [isEditing, onEditingChange]);

  // Reset edit mode whenever Lightbox closes or active photo changes
  useEffect(() => {
    if (!isOpen) {
      setEditingPhotoId(null);
      setDraftText('');
    }
  }, [isOpen]);

  useEffect(() => {
    if (editingPhotoId && entry && editingPhotoId !== entry.id) {
      setEditingPhotoId(null);
      setDraftText('');
    }
  }, [entry, editingPhotoId]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (isEditing) {
        if (e.key === 'Escape') {
          e.preventDefault();
          setEditingPhotoId(null);
        }
        return;
      }
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowLeft' && currentIndex > 0) {
        onChangeIndex(currentIndex - 1);
      } else if (e.key === 'ArrowRight' && currentIndex < total - 1) {
        onChangeIndex(currentIndex + 1);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isEditing, currentIndex, total, onChangeIndex, onClose]);

  if (!isOpen || !entry) return null;

  const daysOldAtPhoto = calculateDaysOldAtDate(babyBirthDate, entry.dateKey);
  const formattedFullDate = entry.dateKey.replace(/-/g, '/');

  const startEditing = () => {
    setDraftText(entry.customNote);
    setEditingPhotoId(entry.id);
    window.setTimeout(() => {
      const el = textareaRef.current;
      if (el) {
        el.focus();
        el.setSelectionRange(el.value.length, el.value.length);
      }
    }, 30);
  };

  const cancelEditing = () => {
    setEditingPhotoId(null);
    setDraftText('');
  };

  const handleSave = () => {
    if (!onSaveNote) return;
    onSaveNote(entry.log, draftText);
    setEditingPhotoId(null);
  };

  const handleInsertQuickTag = (tag: string) => {
    setDraftText((prev) => {
      const trimmedEnd = prev.trimEnd();
      if (!trimmedEnd) return `${tag} `;
      if (trimmedEnd.includes(tag)) return prev;
      return `${trimmedEnd} ${tag}`;
    });
    window.setTimeout(() => textareaRef.current?.focus(), 0);
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    if (isEditing || e.touches.length !== 1) return;
    touchStartXRef.current = e.touches[0].clientX;
    touchStartYRef.current = e.touches[0].clientY;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (isEditing || touchStartXRef.current === null || touchStartYRef.current === null) return;
    const endX = e.changedTouches[0]?.clientX;
    const endY = e.changedTouches[0]?.clientY;
    const startX = touchStartXRef.current;
    const startY = touchStartYRef.current;
    touchStartXRef.current = null;
    touchStartYRef.current = null;

    if (endX === undefined || endY === undefined) return;
    const dx = endX - startX;
    const dy = endY - startY;
    if (Math.abs(dx) > 42 && Math.abs(dx) > Math.abs(dy) * 1.2) {
      if (dx < 0 && hasNext) {
        onChangeIndex(currentIndex + 1);
      } else if (dx > 0 && hasPrev) {
        onChangeIndex(currentIndex - 1);
      }
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="寶寶照片大圖預覽"
      className="fixed inset-0 z-50 bg-black/92 backdrop-blur-sm flex flex-col justify-between p-4 pb-safe overflow-y-auto"
      onClick={() => {
        if (!isEditing) onClose();
      }}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      {/* Top Bar: Index Counter + Close */}
      <div
        className="w-full max-w-md mx-auto flex items-center justify-between pt-1 shrink-0"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-3 py-1 rounded-full bg-white/12 text-white/90 text-xs font-num font-semibold">
          {currentIndex + 1} / {total}
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="關閉大圖燈箱"
          className="w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center active:scale-95 transition-transform"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Main Photo Stage with Left/Right Navigation */}
      <div
        className="relative flex-1 w-full max-w-md mx-auto flex items-center justify-center my-3 min-h-[140px]"
        onClick={(e) => e.stopPropagation()}
      >
        {!isEditing && hasPrev && (
          <button
            type="button"
            onClick={() => onChangeIndex(currentIndex - 1)}
            aria-label="上一張照片"
            className="absolute left-1 z-10 w-10 h-10 rounded-full bg-black/55 hover:bg-black/75 border border-white/15 text-white flex items-center justify-center active:scale-95 transition-transform"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
        )}

        <img
          key={entry.id}
          src={entry.src}
          alt={entry.captionOrTitle}
          referrerPolicy="no-referrer"
          onError={handleDriveImageError}
          className={`max-w-full object-contain rounded-2xl shadow-2xl select-none transition-all duration-200 ${
            isEditing ? 'max-h-[34vh]' : 'max-h-[58vh]'
          }`}
        />

        {!isEditing && hasNext && (
          <button
            type="button"
            onClick={() => onChangeIndex(currentIndex + 1)}
            aria-label="下一張照片"
            className="absolute right-1 z-10 w-10 h-10 rounded-full bg-black/55 hover:bg-black/75 border border-white/15 text-white flex items-center justify-center active:scale-95 transition-transform"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        )}
      </div>

      {/* Bottom Metadata, Full Notes & In-Place Caption Editor */}
      <div
        className="w-full max-w-md mx-auto rounded-2xl bg-[#1E2421]/95 border border-white/14 px-4 py-3.5 text-white space-y-2.5 shrink-0"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Row 1: Date + Days Old + Theme Tag + Caregiver */}
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-1.5 text-xs font-num text-white/90">
            <CalendarDays className="w-3.5 h-3.5 text-[#A5C9B9] shrink-0" />
            <span>
              {formattedFullDate} {entry.timeHM}
            </span>
            <span className="text-white/40">·</span>
            <span className="font-semibold text-[#C8E4D7]">
              {babyName} {daysOldAtPhoto}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <span
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[11px] font-semibold ${entry.theme.badgeClass}`}
            >
              <PhotoThemeIcon themeKey={entry.theme.key} className="w-3 h-3 shrink-0" />
              <span>{entry.theme.label}</span>
            </span>
            <span className="px-2 py-0.5 rounded-full bg-white/14 text-[11px] font-semibold text-white inline-flex items-center gap-1">
              <User className="w-3 h-3" />
              <span>{entry.caregiver}</span>
            </span>
          </div>
        </div>

        {/* Row 2: Caption / Note Display OR In-Place Multiline Editor */}
        {isEditing ? (
          <div className="space-y-2.5 pt-0.5">
            <textarea
              ref={textareaRef}
              value={draftText}
              onChange={(e) => setDraftText(e.target.value)}
              rows={3}
              placeholder="寫下這張照片的可愛瞬間或心情備註（支援換行與 Emoji）..."
              className="w-full rounded-xl bg-white/10 border border-white/25 focus:border-[#A5C9B9] px-3 py-2.5 text-sm text-white placeholder:text-white/45 leading-relaxed focus:outline-none resize-none"
            />

            {/* Quick Cute Hashtag Chips */}
            <div className="flex items-center gap-1.5 flex-wrap">
              {PHOTO_NOTE_QUICK_TAGS.map((tag) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => handleInsertQuickTag(tag)}
                  className="px-2.5 py-1 rounded-full bg-white/12 hover:bg-white/20 border border-white/15 text-[11px] font-medium text-[#D8EDE3] active:scale-95 transition-transform"
                >
                  {tag}
                </button>
              ))}
            </div>

            {/* Cancel & Save Actions */}
            <div className="flex items-center justify-end gap-2 pt-0.5">
              <button
                type="button"
                onClick={cancelEditing}
                className="min-h-[40px] px-4 rounded-xl bg-white/12 hover:bg-white/20 text-xs font-semibold text-white/90 active:scale-95 transition-transform"
              >
                取消
              </button>
              <button
                type="button"
                onClick={handleSave}
                className="min-h-[40px] px-4 rounded-xl bg-[#6B9080] hover:bg-[#5E8272] text-xs font-semibold text-white inline-flex items-center gap-1.5 shadow-sm active:scale-95 transition-transform"
              >
                <Save className="w-3.5 h-3.5" />
                <span>儲存備註</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1 space-y-1">
              {entry.customNote ? (
                <>
                  <p className="text-[15px] font-medium text-white leading-relaxed whitespace-pre-wrap break-words">
                    {entry.customNote}
                  </p>
                  {!entry.isQuickPhoto && (
                    <p className="text-[11.5px] text-white/60 font-num">{entry.summary}</p>
                  )}
                </>
              ) : (
                <p className="text-sm font-medium text-white/85 leading-relaxed">
                  {entry.summary}
                </p>
              )}
            </div>

            <div className="flex items-center gap-1.5 shrink-0 flex-wrap justify-end">
              {onOpenComments && (
                <button
                  type="button"
                  onClick={() => onOpenComments(entry)}
                  aria-label="開啟照片留言面板"
                  className="min-h-[38px] px-3 rounded-xl bg-white/14 hover:bg-white/22 border border-white/15 text-xs font-semibold text-white inline-flex items-center gap-1 whitespace-nowrap active:scale-95 transition-transform"
                >
                  <span>💬</span>
                  <span className="font-num">
                    {entry.comments.length > 0 ? entry.comments.length : '留言'}
                  </span>
                </button>
              )}

              {entry.isQuickPhoto && onEditPhoto ? (
                <button
                  type="button"
                  onClick={() => onEditPhoto(entry)}
                  aria-label="編輯照片日期與備註"
                  className="shrink-0 min-h-[38px] px-3 rounded-xl bg-white/14 hover:bg-white/22 text-white border border-white/15 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap active:scale-95 transition-transform"
                >
                  <PencilLine className="w-3.5 h-3.5 shrink-0" />
                  <span>編輯</span>
                </button>
              ) : (
                onSaveNote && (
                  <button
                    type="button"
                    onClick={startEditing}
                    className={`shrink-0 min-h-[38px] px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap active:scale-95 transition-transform ${
                      entry.customNote
                        ? 'bg-white/14 hover:bg-white/22 text-white border border-white/15'
                        : 'bg-[#6B9080] hover:bg-[#5E8272] text-white shadow-sm'
                    }`}
                  >
                    <PencilLine className="w-3.5 h-3.5 shrink-0" />
                    <span>{entry.customNote ? '編輯備註' : '補寫可愛備註'}</span>
                  </button>
                )
              )}

              {entry.isQuickPhoto && onDeletePhoto && (
                <button
                  type="button"
                  onClick={() => onDeletePhoto(entry)}
                  aria-label="刪除照片"
                  className="shrink-0 min-h-[38px] px-3 rounded-xl bg-[#D68C7C]/25 hover:bg-[#D68C7C]/40 text-[#FFD0C5] border border-[#D68C7C]/40 text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap active:scale-95 transition-transform"
                >
                  <Trash2 className="w-3.5 h-3.5 shrink-0" />
                  <span>刪除</span>
                </button>
              )}
            </div>
          </div>
        )}

        {!isEditing && total > 1 && (
          <div className="text-[11px] text-white/50 text-center pt-0.5">
            左右滑動或點擊箭頭切換照片
          </div>
        )}
      </div>
    </div>
  );
};
