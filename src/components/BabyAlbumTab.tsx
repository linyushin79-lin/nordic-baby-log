import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Camera,
  Images,
  LayoutGrid,
  PencilLine,
  Save,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { BabyProfile, DailyLogItem } from '../types/baby';
import { calculateDaysOldAtDate } from '../utils/formatters';
import { handleDriveImageError } from '../utils/imageCompress';
import {
  extractPhotoEntries,
  getBabyStageSubtitleForDate,
  PHOTO_NOTE_QUICK_TAGS,
  PhotoEntry,
} from '../utils/photoEntries';
import { PhotoLightboxModal } from './PhotoLightboxModal';
import { PhotoThemeIcon } from './PhotoThemeIcon';

type AlbumFilterKey = 'all' | 'photo_only' | 'daily_log' | 'mom' | 'dad';
type AlbumViewMode = 'story' | 'grid';

interface BabyAlbumTabProps {
  profile: BabyProfile;
  logs: DailyLogItem[];
  isViewer?: boolean;
  onOpenQuickPhoto: () => void;
  onSavePhotoNote: (log: DailyLogItem, nextNote: string) => void;
  onEditingChange?: (isEditing: boolean) => void;
}

const FILTER_OPTIONS: Array<{ key: AlbumFilterKey; label: string }> = [
  { key: 'all', label: '全部照片' },
  { key: 'photo_only', label: '僅看隨手拍' },
  { key: 'daily_log', label: '日常紀錄照' },
  { key: 'mom', label: '媽媽拍的' },
  { key: 'dad', label: '爸爸拍的' },
];

const caregiverBadgeClass = (name: string): string => {
  if (name.includes('爸')) {
    return 'bg-[#6D8EA0]/16 text-[#45687A] dark:bg-[#80A2B5]/22 dark:text-[#B4D1E2]';
  }
  if (name.includes('媽')) {
    return 'bg-[#E09F67]/16 text-[#9F5F28] dark:bg-[#D89D6A]/22 dark:text-[#F0C49B]';
  }
  return 'bg-theme-accent/15 text-theme-accent-strong';
};

export const BabyAlbumTab: React.FC<BabyAlbumTabProps> = ({
  profile,
  logs,
  isViewer = false,
  onOpenQuickPhoto,
  onSavePhotoNote,
  onEditingChange,
}) => {
  const [viewMode, setViewMode] = useState<AlbumViewMode>('story');
  const [activeFilter, setActiveFilter] = useState<AlbumFilterKey>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  // Inline Polaroid card caption editing state (isolated from background poll updates)
  const [inlineEditingId, setInlineEditingId] = useState<string | null>(null);
  const [inlineDraft, setInlineDraft] = useState('');
  const [lightboxEditing, setLightboxEditing] = useState(false);
  const inlineTextareaRef = useRef<HTMLTextAreaElement | null>(null);

  // Pause 20s background polling whenever either inline card editor or Lightbox editor is open
  useEffect(() => {
    const anyEditing = inlineEditingId !== null || lightboxEditing;
    onEditingChange?.(anyEditing);
    return () => {
      if (anyEditing) onEditingChange?.(false);
    };
  }, [inlineEditingId, lightboxEditing, onEditingChange]);

  const allPhotos = useMemo(() => extractPhotoEntries(logs), [logs]);

  const filteredPhotos = useMemo(() => {
    let list = allPhotos;
    if (activeFilter === 'photo_only') {
      list = list.filter((p) => p.isQuickPhoto);
    } else if (activeFilter === 'daily_log') {
      list = list.filter((p) => !p.isQuickPhoto);
    } else if (activeFilter === 'mom') {
      list = list.filter((p) => p.caregiver.includes('媽'));
    } else if (activeFilter === 'dad') {
      list = list.filter((p) => p.caregiver.includes('爸'));
    }

    const q = searchQuery.trim().toLowerCase();
    if (!q) return list;

    return list.filter((p) => {
      const haystack = [
        p.customNote,
        p.summary,
        p.theme.label,
        p.categoryLabel,
        p.caregiver,
        p.monthKey,
        p.shortDate,
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [allPhotos, activeFilter, searchQuery]);

  // Group newest-to-oldest photos by month with developmental stage subtitle & flat index for Lightbox
  const monthGroups = useMemo(() => {
    const groups: Array<{
      monthKey: string;
      stageSubtitle: string;
      items: Array<{ entry: PhotoEntry; flatIndex: number }>;
    }> = [];
    const groupMap = new Map<string, Array<{ entry: PhotoEntry; flatIndex: number }>>();

    filteredPhotos.forEach((entry, flatIndex) => {
      let bucket = groupMap.get(entry.monthKey);
      if (!bucket) {
        bucket = [];
        groupMap.set(entry.monthKey, bucket);
        groups.push({
          monthKey: entry.monthKey,
          stageSubtitle: getBabyStageSubtitleForDate(profile.birthDate, entry.dateKey),
          items: bucket,
        });
      }
      bucket.push({ entry, flatIndex });
    });

    return groups;
  }, [filteredPhotos, profile.birthDate]);

  const openInlineEditor = (entry: PhotoEntry) => {
    if (isViewer) return;
    setInlineDraft(entry.customNote);
    setInlineEditingId(entry.id);
    window.setTimeout(() => {
      const el = inlineTextareaRef.current;
      if (el) {
        el.focus();
        el.setSelectionRange(el.value.length, el.value.length);
      }
    }, 20);
  };

  const cancelInlineEditor = () => {
    setInlineEditingId(null);
    setInlineDraft('');
  };

  const saveInlineEditor = (entry: PhotoEntry) => {
    onSavePhotoNote(entry.log, inlineDraft);
    setInlineEditingId(null);
    setInlineDraft('');
  };

  const handleInsertInlineTag = (tag: string) => {
    setInlineDraft((prev) => {
      const trimmedEnd = prev.trimEnd();
      if (!trimmedEnd) return `${tag} `;
      if (trimmedEnd.includes(tag)) return prev;
      return `${trimmedEnd} ${tag}`;
    });
    window.setTimeout(() => inlineTextareaRef.current?.focus(), 0);
  };

  const hasActiveCriteria = activeFilter !== 'all' || searchQuery.trim().length > 0;

  return (
    <div className="px-4 py-4 space-y-4">
      {/* Album Header, View Switcher, Search Bar & Filter Capsules */}
      <section className="rounded-2xl bg-theme-card border border-theme-border p-4 space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-base font-bold text-theme-text">
              <Images className="w-4.5 h-4.5 text-theme-accent shrink-0" />
              <span className="truncate">寶寶成長相簿</span>
            </div>
            <p className="text-xs text-theme-muted mt-0.5 font-num">
              {profile.name} 共珍藏 {allPhotos.length} 張成長照片
            </p>
          </div>

          {!isViewer && (
            <button
              type="button"
              onClick={onOpenQuickPhoto}
              className="min-h-[42px] px-3.5 rounded-xl bg-theme-accent text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 shadow-xs active:scale-95 transition-transform"
            >
              <Camera className="w-4 h-4 shrink-0" />
              <span>新增隨手拍</span>
            </button>
          )}
        </div>

        {/* Dual View Switcher: Story Timeline (Default) vs Compact Grid */}
        <div
          role="tablist"
          aria-label="相簿檢視模式"
          className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-theme-bg border border-theme-border"
        >
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === 'story'}
            onClick={() => setViewMode('story')}
            className={`min-h-[38px] rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-all whitespace-nowrap ${
              viewMode === 'story'
                ? 'bg-theme-card text-theme-text shadow-xs border border-theme-border'
                : 'text-theme-muted hover:text-theme-text'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5 shrink-0 text-theme-accent" />
            <span>故事時間軸</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === 'grid'}
            onClick={() => {
              setViewMode('grid');
              setInlineEditingId(null);
            }}
            className={`min-h-[38px] rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-all whitespace-nowrap ${
              viewMode === 'grid'
                ? 'bg-theme-card text-theme-text shadow-xs border border-theme-border'
                : 'text-theme-muted hover:text-theme-text'
            }`}
          >
            <LayoutGrid className="w-3.5 h-3.5 shrink-0 text-theme-accent" />
            <span>緊湊網格</span>
          </button>
        </div>

        {/* Real-time Caption / Theme / Summary Search Input */}
        <div className="relative">
          <Search className="w-4 h-4 text-theme-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setLightboxIndex(null);
            }}
            placeholder="搜尋備註或主題..."
            aria-label="搜尋備註或主題"
            className="w-full min-h-[40px] pl-9 pr-9 rounded-xl bg-theme-bg border border-theme-border focus:border-theme-accent text-xs text-theme-text placeholder:text-theme-muted focus:outline-none transition-colors"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="清除搜尋關鍵字"
              className="w-7 h-7 rounded-full flex items-center justify-center text-theme-muted hover:text-theme-text hover:bg-theme-hover absolute right-1.5 top-1/2 -translate-y-1/2"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Horizontal Scrollable Filter Capsules */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {FILTER_OPTIONS.map((opt) => {
            const isActive = activeFilter === opt.key;
            return (
              <button
                key={opt.key}
                type="button"
                onClick={() => {
                  setActiveFilter(opt.key);
                  setLightboxIndex(null);
                }}
                className={`shrink-0 min-h-[34px] px-3 rounded-full text-xs font-semibold border transition-colors whitespace-nowrap ${
                  isActive
                    ? 'bg-theme-accent text-white border-transparent'
                    : 'bg-theme-bg text-theme-muted border-theme-border hover:text-theme-text'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </section>

      {/* Main Content: Empty State OR Story Timeline OR Compact 3-Column Grid */}
      {filteredPhotos.length === 0 ? (
        <section className="rounded-2xl bg-theme-card border border-theme-border py-12 px-5 text-center space-y-3">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-theme-accent/12 text-theme-accent flex items-center justify-center">
            {allPhotos.length === 0 ? (
              <Camera className="w-7 h-7" />
            ) : (
              <Sparkles className="w-7 h-7" />
            )}
          </div>
          <div className="space-y-1">
            <h3 className="text-sm font-bold text-theme-text">
              {allPhotos.length === 0
                ? `還沒有 ${profile.name} 的成長照片`
                : searchQuery.trim()
                  ? `找不到包含「${searchQuery.trim()}」的照片`
                  : '此分類目前尚無照片'}
            </h3>
            <p className="text-xs text-theme-muted leading-relaxed">
              {allPhotos.length === 0
                ? isViewer
                  ? '爸媽上傳新照片後，這裡就會自動呈現最新成長相簿。'
                  : '拍下第一個微笑、熟睡模樣或日常照顧瞬間，照片將自動壓縮並同步至雲端相簿。'
                : isViewer
                  ? '可以清除搜尋關鍵字或切換其他分類瀏覽照片。'
                  : '可以清除搜尋關鍵字、切換其他分類，或立刻拍下新的成長瞬間。'}
            </p>
          </div>
          <div className="pt-1 flex items-center justify-center gap-2 flex-wrap">
            {allPhotos.length > 0 && hasActiveCriteria && (
              <button
                type="button"
                onClick={() => {
                  setActiveFilter('all');
                  setSearchQuery('');
                }}
                className="min-h-[42px] px-4 rounded-xl bg-theme-bg border border-theme-border text-xs font-semibold text-theme-text active:scale-95 transition-transform"
              >
                查看全部照片
              </button>
            )}
            {!isViewer && (
              <button
                type="button"
                onClick={onOpenQuickPhoto}
                className="min-h-[42px] px-4 rounded-xl bg-theme-accent text-white text-xs font-semibold inline-flex items-center gap-1.5 active:scale-95 transition-transform"
              >
                <Camera className="w-4 h-4" />
                <span>{allPhotos.length === 0 ? '拍下第一張照片' : '新增隨手拍'}</span>
              </button>
            )}
          </div>
        </section>
      ) : viewMode === 'story' ? (
        /* Cute Growth Story Timeline Mode */
        <div className="space-y-6">
          {monthGroups.map((group) => (
            <section key={group.monthKey} className="space-y-3.5">
              {/* Warm Developmental Month Group Header */}
              <div className="flex items-baseline justify-between gap-2 px-0.5">
                <div className="min-w-0">
                  <h3 className="text-[13px] font-bold text-theme-text leading-snug">
                    <span className="font-num">{group.monthKey}</span>
                    <span className="text-theme-muted mx-1">·</span>
                    <span className="text-theme-accent-strong">{group.stageSubtitle}</span>
                  </h3>
                </div>
                <span className="text-[11px] font-num text-theme-muted shrink-0">
                  {group.items.length} 張
                </span>
              </div>

              {/* Left Dashed Growth Track + Polaroid Story Cards */}
              <div className="relative ml-3.5 pl-5 border-l-2 border-dashed border-theme-accent/35 space-y-5">
                {group.items.map(({ entry, flatIndex }) => {
                  const daysOldLabel = calculateDaysOldAtDate(profile.birthDate, entry.dateKey);
                  const isEditingThis = inlineEditingId === entry.id;

                  return (
                    <article key={entry.id} className="relative">
                      {/* Circular Timeline Node anchored on the left dashed line */}
                      <div
                        aria-hidden="true"
                        className={`absolute -left-[35px] top-0 w-7 h-7 rounded-full border-2 flex items-center justify-center shadow-xs ${entry.theme.nodeClass}`}
                      >
                        <PhotoThemeIcon themeKey={entry.theme.key} className="w-3.5 h-3.5" />
                      </div>

                      {/* Node Header: Days-Old Badge + Date */}
                      <div className="flex items-center justify-between gap-2 mb-2 min-h-[28px]">
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-theme-accent/14 text-theme-accent-strong text-[11px] font-bold font-num">
                          {daysOldLabel}
                        </span>
                        <span className="text-[11px] font-num text-theme-muted">
                          {entry.dateKey.replace(/-/g, '/')}
                        </span>
                      </div>

                      {/* Warm Polaroid Photo Card */}
                      <div className="rounded-2xl bg-[#FFFDF9] dark:bg-[#232A26] border border-[#EAE2D6] dark:border-[#343F39] shadow-[0_6px_20px_rgba(62,52,42,0.06)] dark:shadow-[0_6px_20px_rgba(0,0,0,0.28)] p-2.5 pb-3.5 space-y-2.5">
                        {/* Clickable Photo Frame -> Fullscreen Lightbox */}
                        <button
                          type="button"
                          onClick={() => setLightboxIndex(flatIndex)}
                          aria-label={`開啟 ${entry.shortDate} ${entry.theme.label} 大圖檢視`}
                          className="block w-full aspect-[4/3] rounded-xl overflow-hidden bg-theme-bg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-theme-accent active:scale-[0.99] transition-transform"
                        >
                          <img
                            src={entry.src}
                            alt={entry.captionOrTitle}
                            loading="lazy"
                            referrerPolicy="no-referrer"
                            onError={handleDriveImageError}
                            className="w-full h-full object-cover"
                          />
                        </button>

                        {/* Polaroid Chin: Pastel Theme Tag + Prominent Caption/Note + Inline Editor + Footer */}
                        <div className="px-1 space-y-2">
                          {/* Row 1: Macaron Pastel Theme Tag + Optional Inline Edit Button */}
                          <div className="flex items-center justify-between gap-2">
                            <span
                              className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border text-[11px] font-semibold ${entry.theme.badgeClass}`}
                            >
                              <PhotoThemeIcon
                                themeKey={entry.theme.key}
                                className="w-3 h-3 shrink-0"
                              />
                              <span>{entry.theme.label}</span>
                            </span>

                            {!isViewer && entry.customNote && !isEditingThis && (
                              <button
                                type="button"
                                onClick={() => openInlineEditor(entry)}
                                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium text-theme-muted hover:text-theme-accent-strong hover:bg-theme-hover transition-colors"
                              >
                                <PencilLine className="w-3 h-3" />
                                <span>編輯備註</span>
                              </button>
                            )}
                          </div>

                          {/* Row 2: Caption / Summary OR Expanded Inline Note Editor */}
                          {isEditingThis ? (
                            <div className="space-y-2 pt-0.5">
                              <textarea
                                ref={inlineTextareaRef}
                                value={inlineDraft}
                                onChange={(e) => setInlineDraft(e.target.value)}
                                rows={3}
                                placeholder="寫下這張照片的可愛紀念文字（支援換行與 Emoji）..."
                                className="w-full rounded-xl bg-theme-bg border border-theme-accent/60 focus:border-theme-accent px-3 py-2 text-sm text-theme-text placeholder:text-theme-muted leading-relaxed focus:outline-none resize-none"
                              />

                              <div className="flex items-center gap-1.5 flex-wrap">
                                {PHOTO_NOTE_QUICK_TAGS.map((tag) => (
                                  <button
                                    key={tag}
                                    type="button"
                                    onClick={() => handleInsertInlineTag(tag)}
                                    className="px-2.5 py-1 rounded-full bg-theme-bg border border-theme-border hover:border-theme-accent/50 text-[11px] font-medium text-theme-accent-strong active:scale-95 transition-transform"
                                  >
                                    {tag}
                                  </button>
                                ))}
                              </div>

                              <div className="flex items-center justify-end gap-2">
                                <button
                                  type="button"
                                  onClick={cancelInlineEditor}
                                  className="min-h-[36px] px-3.5 rounded-xl bg-theme-bg border border-theme-border text-xs font-semibold text-theme-muted active:scale-95 transition-transform"
                                >
                                  取消
                                </button>
                                <button
                                  type="button"
                                  onClick={() => saveInlineEditor(entry)}
                                  className="min-h-[36px] px-3.5 rounded-xl bg-theme-accent text-white text-xs font-semibold inline-flex items-center gap-1.5 shadow-xs active:scale-95 transition-transform"
                                >
                                  <Save className="w-3.5 h-3.5" />
                                  <span>儲存備註</span>
                                </button>
                              </div>
                            </div>
                          ) : entry.customNote ? (
                            <div className="space-y-1">
                              <p className="text-[15px] leading-relaxed font-medium text-theme-text whitespace-pre-wrap break-words">
                                {entry.customNote}
                              </p>
                              {!entry.isQuickPhoto && (
                                <p className="text-[11.5px] text-theme-muted font-num">
                                  {entry.summary}
                                </p>
                              )}
                            </div>
                          ) : (
                            <div className="space-y-2">
                              <p className="text-[13.5px] font-medium text-theme-text/85 leading-snug">
                                {entry.summary}
                              </p>
                              {!isViewer && (
                                <button
                                  type="button"
                                  onClick={() => openInlineEditor(entry)}
                                  className="w-full min-h-[38px] px-3 py-2 rounded-xl border border-dashed border-theme-accent/45 bg-theme-accent/[0.05] hover:bg-theme-accent/[0.10] text-left text-xs font-medium text-theme-accent-strong flex items-center gap-1.5 transition-colors active:scale-[0.99]"
                                >
                                  <PencilLine className="w-3.5 h-3.5 shrink-0" />
                                  <span>點此補上這張照片的紀念文字...</span>
                                </button>
                              )}
                            </div>
                          )}

                          {/* Row 3: Bottom-Right Shooting Timestamp & Caregiver Badge */}
                          <div className="flex items-center justify-end gap-2 pt-1 border-t border-theme-border/60">
                            <span className="text-[11px] font-num text-theme-muted">
                              {entry.shortDate} {entry.timeHM}
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10.5px] font-semibold ${caregiverBadgeClass(entry.caregiver)}`}
                            >
                              {entry.caregiver}
                            </span>
                          </div>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      ) : (
        /* Compact 3-Column Square Grid Mode */
        <div className="space-y-5">
          {monthGroups.map((group) => (
            <section key={group.monthKey} className="space-y-2">
              <div className="flex items-baseline justify-between gap-2 px-0.5">
                <h3 className="text-xs font-bold text-theme-text leading-snug">
                  <span className="font-num">{group.monthKey}</span>
                  <span className="text-theme-muted mx-1">·</span>
                  <span className="text-theme-accent-strong">{group.stageSubtitle}</span>
                </h3>
                <span className="text-[11px] font-num text-theme-muted shrink-0">
                  {group.items.length} 張
                </span>
              </div>

              <div className="grid grid-cols-3 gap-1.5">
                {group.items.map(({ entry, flatIndex }) => (
                  <button
                    key={entry.id}
                    type="button"
                    onClick={() => setLightboxIndex(flatIndex)}
                    aria-label={`檢視 ${entry.shortDate} ${entry.caregiver} 拍攝的照片`}
                    className="relative aspect-square rounded-xl overflow-hidden bg-theme-card border border-theme-border group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-theme-accent active:scale-[0.98] transition-transform"
                  >
                    <img
                      src={entry.src}
                      alt={entry.captionOrTitle}
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      onError={handleDriveImageError}
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-x-0 bottom-0 h-11 bg-gradient-to-t from-black/65 via-black/25 to-transparent pointer-events-none" />
                    <span className="absolute bottom-1.5 left-1.5 text-[10px] font-num font-semibold text-white drop-shadow-xs">
                      {entry.shortDate}
                    </span>
                    <span className="absolute bottom-1.5 right-1.5 px-1.5 py-0.5 rounded-md bg-black/45 backdrop-blur-[2px] text-[9.5px] font-semibold text-white/95 max-w-[54%] truncate">
                      {entry.caregiver}
                    </span>
                  </button>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}

      {/* Full-Screen Swipeable Photo Lightbox with Built-in Caption Editor */}
      <PhotoLightboxModal
        photos={filteredPhotos}
        currentIndex={lightboxIndex}
        babyName={profile.name}
        babyBirthDate={profile.birthDate}
        onChangeIndex={setLightboxIndex}
        onClose={() => setLightboxIndex(null)}
        onSaveNote={isViewer ? undefined : onSavePhotoNote}
        onEditingChange={setLightboxEditing}
      />
    </div>
  );
};
