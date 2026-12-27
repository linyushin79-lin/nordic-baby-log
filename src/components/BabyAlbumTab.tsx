import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  Camera,
  Check,
  ChevronDown,
  Eye,
  EyeOff,
  Images,
  LayoutGrid,
  PencilLine,
  RotateCcw,
  Save,
  Search,
  Settings,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { useSwipeToDismiss } from '../hooks/useSwipeToDismiss';
import { BabyProfile, DailyLogItem, MemberRole } from '../types/baby';
import { calculateDaysOldAtDate, toLocalDateKey } from '../utils/formatters';
import { handleDriveImageError } from '../utils/imageCompress';
import {
  extractPhotoEntries,
  getBabyStageSubtitleForDate,
  PHOTO_NOTE_QUICK_TAGS,
  PhotoEntry,
} from '../utils/photoEntries';
import { PhotoCommentsSheet } from './PhotoCommentsSheet';
import { PhotoDeleteConfirmModal, PhotoEditModal } from './PhotoEditModal';
import { PhotoLightboxModal } from './PhotoLightboxModal';
import { PhotoThemeIcon } from './PhotoThemeIcon';

type AlbumFilterKey = 'all' | 'photo_only' | 'daily_log' | 'mom' | 'dad';
type AlbumViewMode = 'story' | 'grid';

export interface AlbumExternalJumpTarget {
  logId: string;
  openComments: boolean;
}

interface BabyAlbumTabProps {
  workspaceId?: string;
  profile: BabyProfile;
  logs: DailyLogItem[];
  isViewer?: boolean;
  currentRole: MemberRole;
  currentMemberId: string;
  currentCaregiver: string;
  externalJumpTarget?: AlbumExternalJumpTarget | null;
  onConsumedExternalJump?: () => void;
  onOpenQuickPhoto: () => void;
  onSavePhotoNote: (log: DailyLogItem, nextNote: string) => void;
  onUpdatePhoto: (log: DailyLogItem, updates: { timestamp: string; caption: string }) => void;
  onDeletePhoto: (id: string) => void;
  onAddComment: (logId: string, text: string) => Promise<{ ok: boolean; error?: string }>;
  onEditComment: (
    logId: string,
    commentId: string,
    text: string
  ) => Promise<{ ok: boolean; error?: string }>;
  onDeleteComment: (
    logId: string,
    commentId: string
  ) => Promise<{ ok: boolean; error?: string }>;
  onEditingChange?: (isEditing: boolean) => void;
}

const FILTER_LABEL_MAP: Record<AlbumFilterKey, string> = {
  photo_only: '僅看隨手拍',
  daily_log: '日常紀錄照',
  mom: '媽媽拍的',
  dad: '爸爸拍的',
  all: '全部照片',
};

const DEFAULT_FILTER_ORDER: AlbumFilterKey[] = [
  'photo_only',
  'daily_log',
  'mom',
  'dad',
  'all',
];
const DEFAULT_ALBUM_FILTER: AlbumFilterKey = 'photo_only';
const ALBUM_FILTER_PREFS_STORAGE_KEY = 'nordic_baby_album_filter_prefs_v1';

interface AlbumFilterPrefs {
  order: AlbumFilterKey[];
  defaultFilter: AlbumFilterKey;
}

function isValidFilterKey(val: unknown): val is AlbumFilterKey {
  return (
    val === 'photo_only' ||
    val === 'daily_log' ||
    val === 'mom' ||
    val === 'dad' ||
    val === 'all'
  );
}

function loadAlbumFilterPrefs(): AlbumFilterPrefs {
  try {
    const raw = window.localStorage.getItem(ALBUM_FILTER_PREFS_STORAGE_KEY);
    if (!raw) {
      return { order: [...DEFAULT_FILTER_ORDER], defaultFilter: DEFAULT_ALBUM_FILTER };
    }
    const parsed = JSON.parse(raw) as Partial<AlbumFilterPrefs>;
    const rawOrder = Array.isArray(parsed.order) ? parsed.order.filter(isValidFilterKey) : [];
    const deduped = Array.from(new Set<AlbumFilterKey>(rawOrder));
    for (const key of DEFAULT_FILTER_ORDER) {
      if (!deduped.includes(key)) deduped.push(key);
    }
    const defaultFilter = isValidFilterKey(parsed.defaultFilter)
      ? parsed.defaultFilter
      : DEFAULT_ALBUM_FILTER;
    return { order: deduped, defaultFilter };
  } catch {
    return { order: [...DEFAULT_FILTER_ORDER], defaultFilter: DEFAULT_ALBUM_FILTER };
  }
}

function saveAlbumFilterPrefs(prefs: AlbumFilterPrefs): void {
  try {
    window.localStorage.setItem(ALBUM_FILTER_PREFS_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // ignore storage errors
  }
}

function isSensitiveDiaperPhoto(entry: PhotoEntry): boolean {
  return entry.log.type === 'diaper';
}

const caregiverBadgeClass = (name: string): string => {
  if (name.includes('爸')) {
    return 'bg-[#6D8EA0]/16 text-[#45687A] dark:bg-[#80A2B5]/22 dark:text-[#B4D1E2]';
  }
  if (name.includes('媽')) {
    return 'bg-[#E09F67]/16 text-[#9F5F28] dark:bg-[#D89D6A]/22 dark:text-[#F0C49B]';
  }
  return 'bg-theme-accent/15 text-theme-accent-strong';
};

const ALBUM_PAGE_SIZE = 10;

export const BabyAlbumTab: React.FC<BabyAlbumTabProps> = ({
  workspaceId = 'ws-default',
  profile,
  logs,
  isViewer = false,
  currentRole,
  currentMemberId,
  currentCaregiver,
  externalJumpTarget = null,
  onConsumedExternalJump,
  onOpenQuickPhoto,
  onSavePhotoNote,
  onUpdatePhoto,
  onDeletePhoto,
  onAddComment,
  onEditComment,
  onDeleteComment,
  onEditingChange,
}) => {
  const [filterPrefs, setFilterPrefs] = useState<AlbumFilterPrefs>(() =>
    loadAlbumFilterPrefs()
  );
  const [viewMode, setViewMode] = useState<AlbumViewMode>('story');
  const [activeFilter, setActiveFilter] = useState<AlbumFilterKey>(
    () => loadAlbumFilterPrefs().defaultFilter
  );
  const [showFilterSettings, setShowFilterSettings] = useState(false);
  const [revealedSensitiveIds, setRevealedSensitiveIds] = useState<Record<string, boolean>>({});
  const [startMonth, setStartMonth] = useState<string>('');
  const [endMonth, setEndMonth] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState('');
  const [visibleCount, setVisibleCount] = useState<number>(ALBUM_PAGE_SIZE);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [commentsPhotoId, setCommentsPhotoId] = useState<string | null>(null);
  const [editingPhotoEntry, setEditingPhotoEntry] = useState<PhotoEntry | null>(null);
  const [pendingDeleteEntry, setPendingDeleteEntry] = useState<PhotoEntry | null>(null);

  // Inline Polaroid card caption editing state (isolated from background poll updates)
  const [inlineEditingId, setInlineEditingId] = useState<string | null>(null);
  const [inlineDraft, setInlineDraft] = useState('');
  const [lightboxEditing, setLightboxEditing] = useState(false);
  const inlineTextareaRef = useRef<HTMLTextAreaElement | null>(null);
  const loadMoreSentinelRef = useRef<HTMLDivElement | null>(null);

  const filterSettingsSwipe = useSwipeToDismiss({
    open: showFilterSettings,
    onClose: () => setShowFilterSettings(false),
  });

  const orderedFilterOptions = useMemo(
    () =>
      filterPrefs.order.map((key) => ({
        key,
        label: FILTER_LABEL_MAP[key],
      })),
    [filterPrefs.order]
  );

  const updateFilterPrefs = useCallback((next: AlbumFilterPrefs) => {
    setFilterPrefs(next);
    saveAlbumFilterPrefs(next);
  }, []);

  const handleMoveFilter = (index: number, delta: -1 | 1) => {
    const nextIdx = index + delta;
    if (nextIdx < 0 || nextIdx >= filterPrefs.order.length) return;
    const nextOrder = [...filterPrefs.order];
    const [moved] = nextOrder.splice(index, 1);
    nextOrder.splice(nextIdx, 0, moved);
    updateFilterPrefs({ ...filterPrefs, order: nextOrder });
  };

  const handleSetDefaultFilter = (key: AlbumFilterKey) => {
    updateFilterPrefs({ ...filterPrefs, defaultFilter: key });
    setActiveFilter(key);
    setLightboxIndex(null);
  };

  const handleResetFilterPrefs = () => {
    const reset: AlbumFilterPrefs = {
      order: [...DEFAULT_FILTER_ORDER],
      defaultFilter: DEFAULT_ALBUM_FILTER,
    };
    updateFilterPrefs(reset);
    setActiveFilter(DEFAULT_ALBUM_FILTER);
    setLightboxIndex(null);
  };

  const toggleRevealSensitive = (id: string) => {
    setRevealedSensitiveIds((prev) => ({
      ...prev,
      [id]: !prev[id],
    }));
  };

  // Pause background polling whenever any editor, delete modal, or Comments drawer is open
  useEffect(() => {
    const anyEditing =
      inlineEditingId !== null ||
      lightboxEditing ||
      commentsPhotoId !== null ||
      editingPhotoEntry !== null ||
      pendingDeleteEntry !== null ||
      showFilterSettings;
    onEditingChange?.(anyEditing);
    return () => {
      if (anyEditing) onEditingChange?.(false);
    };
  }, [
    inlineEditingId,
    lightboxEditing,
    commentsPhotoId,
    editingPhotoEntry,
    pendingDeleteEntry,
    showFilterSettings,
    onEditingChange,
  ]);

  // Reset month range & pagination cleanly when switching active baby or workspace
  useEffect(() => {
    setStartMonth('');
    setEndMonth('');
    setVisibleCount(ALBUM_PAGE_SIZE);
    setLightboxIndex(null);
    setCommentsPhotoId(null);
    setEditingPhotoEntry(null);
    setPendingDeleteEntry(null);
    setRevealedSensitiveIds({});
  }, [profile.id, workspaceId]);

  // Reset progressive render count whenever month range, category filter, or search changes
  useEffect(() => {
    setVisibleCount(ALBUM_PAGE_SIZE);
  }, [startMonth, endMonth, activeFilter, searchQuery]);

  // Privacy guard: automatically hide diaper/poop photos for viewer relatives
  const allPhotos = useMemo(() => {
    const extracted = extractPhotoEntries(logs);
    return isViewer ? extracted.filter((entry) => !isSensitiveDiaperPhoto(entry)) : extracted;
  }, [logs, isViewer]);

  // Build continuous YYYY-MM options spanning birth month / earliest photo through current month / latest photo
  const availableMonthOptions = useMemo(() => {
    const ymSet = new Set<string>();
    for (const p of allPhotos) {
      ymSet.add(p.yearMonth);
    }
    ymSet.add(toLocalDateKey(new Date()).slice(0, 7));

    if (profile.birthDate && /^\d{4}-\d{2}/.test(profile.birthDate)) {
      ymSet.add(profile.birthDate.slice(0, 7));
    }

    const sortedBounds = Array.from(ymSet).sort();
    const minYm = sortedBounds[0];
    const maxYm = sortedBounds[sortedBounds.length - 1];
    if (!minYm || !maxYm) return sortedBounds;

    const [startY, startM] = minYm.split('-').map(Number);
    const [endY, endM] = maxYm.split('-').map(Number);
    if (!Number.isFinite(startY) || !Number.isFinite(endY)) return sortedBounds;

    const continuous: string[] = [];
    let y = startY;
    let m = startM;
    let guard = 0;
    while ((y < endY || (y === endY && m <= endM)) && guard < 120) {
      continuous.push(`${y}-${String(m).padStart(2, '0')}`);
      m += 1;
      if (m > 12) {
        m = 1;
        y += 1;
      }
      guard += 1;
    }
    return continuous.reverse();
  }, [allPhotos, profile.birthDate]);

  const filteredPhotos = useMemo(() => {
    let list = allPhotos;

    // Month range filter: inclusive from startMonth-01 00:00 through endMonth last day 23:59
    if (startMonth) {
      list = list.filter((p) => p.yearMonth >= startMonth);
    }
    if (endMonth) {
      list = list.filter((p) => p.yearMonth <= endMonth);
    }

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
        p.yearMonth,
        p.shortDate,
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [allPhotos, startMonth, endMonth, activeFilter, searchQuery]);

  // Handle deep-jump from incoming comment Toast banner -> open Lightbox & auto-expand comments sheet
  useEffect(() => {
    if (!externalJumpTarget) return;
    const existsInAll = allPhotos.some((p) => p.id === externalJumpTarget.logId);
    if (!existsInAll) {
      onConsumedExternalJump?.();
      return;
    }
    const idx = filteredPhotos.findIndex((p) => p.id === externalJumpTarget.logId);
    if (idx < 0) {
      // Clear restrictive filters so the target photo appears cleanly in filteredPhotos on next pass
      setStartMonth('');
      setEndMonth('');
      setActiveFilter('all');
      setSearchQuery('');
      return;
    }
    setLightboxIndex(idx);
    if (externalJumpTarget.openComments) {
      setCommentsPhotoId(externalJumpTarget.logId);
    }
    onConsumedExternalJump?.();
  }, [externalJumpTarget, allPhotos, filteredPhotos, onConsumedExternalJump]);

  const activeCommentsEntry = useMemo(
    () => (commentsPhotoId ? allPhotos.find((p) => p.id === commentsPhotoId) || null : null),
    [allPhotos, commentsPhotoId]
  );

  // Keep lightboxIndex safely in bounds if photos are deleted or move out of active filter range
  useEffect(() => {
    if (lightboxIndex === null) return;
    if (filteredPhotos.length === 0) {
      setLightboxIndex(null);
    } else if (lightboxIndex >= filteredPhotos.length) {
      setLightboxIndex(filteredPhotos.length - 1);
    }
  }, [filteredPhotos.length, lightboxIndex]);

  const handleSavePhotoEdit = (
    entry: PhotoEntry,
    updates: { timestamp: string; caption: string }
  ) => {
    onUpdatePhoto(entry.log, updates);
    setEditingPhotoEntry(null);
    // Close lightbox if timestamp changed so user immediately sees the re-sorted timeline position
    if (updates.timestamp !== entry.timestamp && lightboxIndex !== null) {
      setLightboxIndex(null);
    }
  };

  const handleConfirmDeletePhoto = (entry: PhotoEntry) => {
    const wasLast = filteredPhotos.length <= 1;
    onDeletePhoto(entry.id);
    setPendingDeleteEntry(null);
    if (commentsPhotoId === entry.id) {
      setCommentsPhotoId(null);
    }
    if (wasLast) {
      setLightboxIndex(null);
    }
  };

  // Progressive rendering slice (initial 10 photos, +10 per batch)
  const visiblePhotos = useMemo(
    () => filteredPhotos.slice(0, visibleCount),
    [filteredPhotos, visibleCount]
  );
  const hasMorePhotos = visiblePhotos.length < filteredPhotos.length;

  const handleLoadMorePhotos = useCallback(() => {
    setVisibleCount((prev) => Math.min(filteredPhotos.length, prev + ALBUM_PAGE_SIZE));
  }, [filteredPhotos.length]);

  // Auto-load next 10 photos when scrolling near bottom via IntersectionObserver
  useEffect(() => {
    if (!hasMorePhotos) return;
    const sentinel = loadMoreSentinelRef.current;
    if (!sentinel || typeof IntersectionObserver === 'undefined') return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          handleLoadMorePhotos();
        }
      },
      { rootMargin: '260px 0px' }
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [hasMorePhotos, handleLoadMorePhotos, viewMode]);

  // Count total matching photos per month so headers remain accurate even while progressively loading
  const monthTotalCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const entry of filteredPhotos) {
      counts.set(entry.monthKey, (counts.get(entry.monthKey) || 0) + 1);
    }
    return counts;
  }, [filteredPhotos]);

  // Group currently visible photos by month with developmental stage subtitle & flat index for Lightbox
  const monthGroups = useMemo(() => {
    const groups: Array<{
      monthKey: string;
      stageSubtitle: string;
      totalInMonth: number;
      items: Array<{ entry: PhotoEntry; flatIndex: number }>;
    }> = [];
    const groupMap = new Map<string, Array<{ entry: PhotoEntry; flatIndex: number }>>();

    visiblePhotos.forEach((entry, flatIndex) => {
      let bucket = groupMap.get(entry.monthKey);
      if (!bucket) {
        bucket = [];
        groupMap.set(entry.monthKey, bucket);
        groups.push({
          monthKey: entry.monthKey,
          stageSubtitle: getBabyStageSubtitleForDate(profile.birthDate, entry.dateKey),
          totalInMonth: monthTotalCounts.get(entry.monthKey) || 0,
          items: bucket,
        });
      }
      bucket.push({ entry, flatIndex });
    });

    return groups;
  }, [visiblePhotos, monthTotalCounts, profile.birthDate]);

  const handleStartMonthChange = (nextStart: string) => {
    setStartMonth(nextStart);
    if (nextStart && endMonth && nextStart > endMonth) {
      setEndMonth(nextStart);
    }
    setVisibleCount(ALBUM_PAGE_SIZE);
    setLightboxIndex(null);
  };

  const handleEndMonthChange = (nextEnd: string) => {
    setEndMonth(nextEnd);
    if (nextEnd && startMonth && nextEnd < startMonth) {
      setStartMonth(nextEnd);
    }
    setVisibleCount(ALBUM_PAGE_SIZE);
    setLightboxIndex(null);
  };

  const handleResetMonthRange = () => {
    setStartMonth('');
    setEndMonth('');
    setVisibleCount(ALBUM_PAGE_SIZE);
    setLightboxIndex(null);
  };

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

  const hasMonthRange = Boolean(startMonth || endMonth);
  const hasActiveCriteria =
    hasMonthRange || activeFilter !== 'all' || searchQuery.trim().length > 0;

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

        {/* Nordic Month Range Filter Bar: [ 全部 ] | 從 [ YYYY-MM ▾ ] 至 [ YYYY-MM ▾ ] (✕ 清除) */}
        <div className="rounded-xl bg-theme-bg border border-theme-border p-2 space-y-2">
          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              type="button"
              onClick={handleResetMonthRange}
              className={`min-h-[34px] px-3 rounded-full text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 ${
                !hasMonthRange
                  ? 'bg-theme-accent text-white border-transparent shadow-2xs'
                  : 'bg-theme-card text-theme-muted border-theme-border hover:text-theme-text'
              }`}
            >
              全部
            </button>

            <span className="h-4 w-px bg-theme-border shrink-0" aria-hidden="true" />

            <div className="flex items-center gap-1.5 flex-1 min-w-0">
              <span className="text-[11px] font-medium text-theme-muted shrink-0">從</span>
              <div className="relative flex-1 min-w-[92px]">
                <select
                  value={startMonth}
                  onChange={(e) => handleStartMonthChange(e.target.value)}
                  aria-label="起始月份"
                  className={`w-full min-h-[34px] pl-2.5 pr-7 rounded-xl border text-xs font-num font-semibold appearance-none focus:outline-none focus:border-theme-accent transition-colors ${
                    startMonth
                      ? 'bg-theme-card border-theme-accent/60 text-theme-text'
                      : 'bg-theme-card border-theme-border text-theme-muted'
                  }`}
                >
                  <option value="">起始月份</option>
                  {availableMonthOptions.map((ym) => (
                    <option key={ym} value={ym}>
                      {ym}
                    </option>
                  ))}
                </select>
                <ChevronDown className="w-3.5 h-3.5 text-theme-muted pointer-events-none absolute right-2 top-1/2 -translate-y-1/2" />
              </div>

              <span className="text-[11px] font-medium text-theme-muted shrink-0">至</span>
              <div className="relative flex-1 min-w-[92px]">
                <select
                  value={endMonth}
                  onChange={(e) => handleEndMonthChange(e.target.value)}
                  aria-label="結束月份"
                  className={`w-full min-h-[34px] pl-2.5 pr-7 rounded-xl border text-xs font-num font-semibold appearance-none focus:outline-none focus:border-theme-accent transition-colors ${
                    endMonth
                      ? 'bg-theme-card border-theme-accent/60 text-theme-text'
                      : 'bg-theme-card border-theme-border text-theme-muted'
                  }`}
                >
                  <option value="">結束月份</option>
                  {availableMonthOptions.map((ym) => (
                    <option key={ym} value={ym}>
                      {ym}
                    </option>
                  ))}
                </select>
                <ChevronDown className="w-3.5 h-3.5 text-theme-muted pointer-events-none absolute right-2 top-1/2 -translate-y-1/2" />
              </div>
            </div>

            {hasMonthRange && (
              <button
                type="button"
                onClick={handleResetMonthRange}
                aria-label="清除月份篩選"
                className="min-h-[32px] px-2.5 rounded-full bg-theme-card border border-theme-border text-[11px] font-semibold text-theme-muted hover:text-theme-text inline-flex items-center gap-1 whitespace-nowrap shrink-0 active:scale-95 transition-transform"
              >
                <X className="w-3 h-3" />
                <span>清除</span>
              </button>
            )}
          </div>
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

        {/* Horizontal Scrollable Filter Capsules + ⚙️ Custom Order Trigger */}
        <div className="flex items-center gap-1.5">
          <div className="flex-1 min-w-0 flex items-center gap-1.5 overflow-x-auto pb-0.5 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {orderedFilterOptions.map((opt) => {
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
          <button
            type="button"
            onClick={() => setShowFilterSettings(true)}
            aria-label="自訂相簿分類排序與預設項目"
            title="自訂相簿分類排序"
            className="shrink-0 w-[34px] h-[34px] rounded-full bg-theme-bg border border-theme-border text-theme-muted hover:text-theme-accent-strong hover:border-theme-accent/50 flex items-center justify-center active:scale-95 transition-all"
          >
            <Settings className="w-3.5 h-3.5" />
          </button>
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
                : hasMonthRange
                  ? `這個月份區間還沒有${profile.name}的照片喔 📸`
                  : searchQuery.trim()
                    ? `找不到包含「${searchQuery.trim()}」的照片`
                    : '此分類目前尚無照片'}
            </h3>
            <p className="text-xs text-theme-muted leading-relaxed">
              {allPhotos.length === 0
                ? isViewer
                  ? '爸媽上傳新照片後，這裡就會自動呈現最新成長相簿。'
                  : '拍下第一個微笑、熟睡模樣或日常照顧瞬間，照片將自動壓縮並同步至雲端相簿。'
                : hasMonthRange
                  ? '可以調整起訖月份，或點下方按鈕回到全部照片瀏覽。'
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
                  setStartMonth('');
                  setEndMonth('');
                  setActiveFilter('all');
                  setSearchQuery('');
                  setVisibleCount(ALBUM_PAGE_SIZE);
                }}
                className="min-h-[42px] px-4 rounded-xl bg-theme-bg border border-theme-border text-xs font-semibold text-theme-text active:scale-95 transition-transform"
              >
                顯示全部照片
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
                  {group.items.length < group.totalInMonth
                    ? `${group.items.length} / ${group.totalInMonth} 張`
                    : `${group.items.length} 張`}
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
                        {/* Clickable Photo Frame -> Soft Blur Mask for Diaper Photos (tap to reveal), or Fullscreen Lightbox */}
                        {(() => {
                          const isBlurredDiaper =
                            !isViewer &&
                            isSensitiveDiaperPhoto(entry) &&
                            !revealedSensitiveIds[entry.id];
                          return (
                            <div className="relative w-full aspect-[4/3] rounded-xl overflow-hidden bg-theme-bg">
                              <button
                                type="button"
                                onClick={() => {
                                  if (isBlurredDiaper) {
                                    toggleRevealSensitive(entry.id);
                                  } else {
                                    setLightboxIndex(flatIndex);
                                  }
                                }}
                                aria-label={
                                  isBlurredDiaper
                                    ? '點擊顯示換尿布紀錄原圖'
                                    : `開啟 ${entry.shortDate} ${entry.theme.label} 大圖檢視`
                                }
                                className="block w-full h-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-theme-accent active:scale-[0.99] transition-transform"
                              >
                                <img
                                  src={entry.src}
                                  alt={entry.captionOrTitle}
                                  loading="lazy"
                                  decoding="async"
                                  referrerPolicy="no-referrer"
                                  onError={handleDriveImageError}
                                  className={`w-full h-full object-cover transition-all duration-300 ${
                                    isBlurredDiaper ? 'blur-xl scale-110 brightness-90' : ''
                                  }`}
                                />
                                {isBlurredDiaper && (
                                  <div className="absolute inset-0 bg-black/30 backdrop-blur-md flex flex-col items-center justify-center gap-1.5 px-4 text-center">
                                    <div className="w-10 h-10 rounded-full bg-white/20 border border-white/30 text-white flex items-center justify-center">
                                      <EyeOff className="w-5 h-5" />
                                    </div>
                                    <div className="text-xs font-bold text-white drop-shadow-xs">
                                      🙈 換尿布／便便紀錄照（已自動模糊保護）
                                    </div>
                                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/90 text-[#2F3E36] text-[11px] font-bold shadow-xs">
                                      <Eye className="w-3 h-3" />
                                      <span>點擊顯示清晰原圖</span>
                                    </span>
                                  </div>
                                )}
                              </button>
                              {!isViewer &&
                                isSensitiveDiaperPhoto(entry) &&
                                revealedSensitiveIds[entry.id] && (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      toggleRevealSensitive(entry.id);
                                    }}
                                    aria-label="重新模糊遮罩"
                                    className="absolute top-2 right-2 px-2 py-1 rounded-full bg-black/55 hover:bg-black/75 text-white text-[10.5px] font-semibold inline-flex items-center gap-1 backdrop-blur-[2px] active:scale-95 transition-transform"
                                  >
                                    <EyeOff className="w-3 h-3" />
                                    <span>重新遮罩</span>
                                  </button>
                                )}
                            </div>
                          );
                        })()}

                        {/* Polaroid Chin: Pastel Theme Tag + Prominent Caption/Note + Inline Editor + Footer */}
                        <div className="px-1 space-y-2">
                          {/* Row 1: Macaron Pastel Theme Tag + Edit / Delete Actions (hidden for viewer) */}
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

                            {!isViewer && !isEditingThis && (
                              entry.isQuickPhoto ? (
                                <div className="flex items-center gap-1 shrink-0">
                                  <button
                                    type="button"
                                    onClick={() => setEditingPhotoEntry(entry)}
                                    aria-label="編輯照片日期與備註"
                                    className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold text-theme-muted hover:text-theme-accent-strong hover:bg-theme-hover transition-colors active:scale-95"
                                  >
                                    <PencilLine className="w-3 h-3" />
                                    <span>編輯</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setPendingDeleteEntry(entry)}
                                    aria-label="刪除這張照片"
                                    className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold text-theme-muted hover:text-[#C86452] hover:bg-[#D68C7C]/12 transition-colors active:scale-95"
                                  >
                                    <Trash2 className="w-3 h-3" />
                                    <span>刪除</span>
                                  </button>
                                </div>
                              ) : (
                                entry.customNote && (
                                  <button
                                    type="button"
                                    onClick={() => openInlineEditor(entry)}
                                    className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium text-theme-muted hover:text-theme-accent-strong hover:bg-theme-hover transition-colors"
                                  >
                                    <PencilLine className="w-3 h-3" />
                                    <span>編輯備註</span>
                                  </button>
                                )
                              )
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
                                  onClick={() =>
                                    entry.isQuickPhoto
                                      ? setEditingPhotoEntry(entry)
                                      : openInlineEditor(entry)
                                  }
                                  className="w-full min-h-[38px] px-3 py-2 rounded-xl border border-dashed border-theme-accent/45 bg-theme-accent/[0.05] hover:bg-theme-accent/[0.10] text-left text-xs font-medium text-theme-accent-strong flex items-center gap-1.5 transition-colors active:scale-[0.99]"
                                >
                                  <PencilLine className="w-3.5 h-3.5 shrink-0" />
                                  <span>
                                    {entry.isQuickPhoto
                                      ? '點此編輯日期或補寫紀念文字...'
                                      : '點此補上這張照片的紀念文字...'}
                                  </span>
                                </button>
                              )}
                            </div>
                          )}

                          {/* Row 3: Left Comments Trigger + Right Shooting Timestamp & Caregiver Badge */}
                          <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-theme-border/60">
                            <button
                              type="button"
                              onClick={() => setCommentsPhotoId(entry.id)}
                              aria-label={`查看或新增照片留言（目前 ${entry.comments.length} 則）`}
                              className={`min-h-[32px] px-2.5 rounded-full text-[11.5px] font-semibold inline-flex items-center gap-1 transition-colors active:scale-95 ${
                                entry.comments.length > 0
                                  ? 'bg-theme-accent/14 text-theme-accent-strong'
                                  : 'bg-theme-bg border border-theme-border text-theme-muted hover:text-theme-text'
                              }`}
                            >
                              <span>💬</span>
                              <span className="font-num">
                                {entry.comments.length > 0 ? entry.comments.length : '留言'}
                              </span>
                            </button>

                            <div className="flex items-center gap-2 shrink-0">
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
                  {group.items.length < group.totalInMonth
                    ? `${group.items.length} / ${group.totalInMonth} 張`
                    : `${group.items.length} 張`}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-1.5">
                {group.items.map(({ entry, flatIndex }) => {
                  const isBlurredDiaper =
                    !isViewer &&
                    isSensitiveDiaperPhoto(entry) &&
                    !revealedSensitiveIds[entry.id];
                  return (
                  <div
                    key={entry.id}
                    className="relative aspect-square rounded-xl overflow-hidden bg-theme-card border border-theme-border group"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        if (isBlurredDiaper) {
                          toggleRevealSensitive(entry.id);
                        } else {
                          setLightboxIndex(flatIndex);
                        }
                      }}
                      aria-label={
                        isBlurredDiaper
                          ? '點擊顯示換尿布紀錄原圖'
                          : `檢視 ${entry.shortDate} ${entry.caregiver} 拍攝的照片`
                      }
                      className="block w-full h-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-theme-accent active:scale-[0.98] transition-transform"
                    >
                      <img
                        src={entry.src}
                        alt={entry.captionOrTitle}
                        loading="lazy"
                        decoding="async"
                        referrerPolicy="no-referrer"
                        onError={handleDriveImageError}
                        className={`w-full h-full object-cover transition-all duration-300 ${
                          isBlurredDiaper ? 'blur-lg scale-110 brightness-90' : ''
                        }`}
                      />
                      {isBlurredDiaper && (
                        <div className="absolute inset-0 bg-black/35 backdrop-blur-sm flex flex-col items-center justify-center gap-1 px-1.5 text-center">
                          <span className="text-base leading-none">🙈</span>
                          <span className="text-[9.5px] font-bold text-white leading-tight drop-shadow-xs">
                            點擊看原圖
                          </span>
                        </div>
                      )}
                    </button>
                    <div className="absolute inset-x-0 bottom-0 h-11 bg-gradient-to-t from-black/65 via-black/25 to-transparent pointer-events-none" />
                    <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded-md bg-black/45 backdrop-blur-[2px] text-[9px] font-semibold text-white/95 max-w-[46%] truncate pointer-events-none">
                      {entry.caregiver}
                    </span>
                    {!isViewer && entry.isQuickPhoto && (
                      <div className="absolute top-1 right-1 flex items-center gap-1">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setEditingPhotoEntry(entry);
                          }}
                          aria-label={`編輯 ${entry.shortDate} 照片日期與備註`}
                          className="w-6 h-6 rounded-full bg-black/55 hover:bg-black/75 backdrop-blur-[2px] text-white flex items-center justify-center active:scale-90 transition-transform"
                        >
                          <PencilLine className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setPendingDeleteEntry(entry);
                          }}
                          aria-label={`刪除 ${entry.shortDate} 照片`}
                          className="w-6 h-6 rounded-full bg-black/55 hover:bg-[#C86452]/90 backdrop-blur-[2px] text-white flex items-center justify-center active:scale-90 transition-transform"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    )}
                    <span className="absolute bottom-1.5 left-1.5 text-[10px] font-num font-semibold text-white drop-shadow-xs pointer-events-none">
                      {entry.shortDate}
                    </span>
                    <button
                      type="button"
                      onClick={() => setCommentsPhotoId(entry.id)}
                      aria-label={`開啟留言面板（目前 ${entry.comments.length} 則留言）`}
                      className={`absolute bottom-1.5 right-1.5 px-1.5 py-0.5 rounded-md backdrop-blur-[2px] text-[9.5px] font-semibold text-white inline-flex items-center gap-0.5 active:scale-95 transition-transform ${
                        entry.comments.length > 0 ? 'bg-theme-accent/90' : 'bg-black/45'
                      }`}
                    >
                      <span>💬</span>
                      {entry.comments.length > 0 && (
                        <span className="font-num">{entry.comments.length}</span>
                      )}
                    </button>
                  </div>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}

      {/* Progressive Infinite-Scroll Sentinel & Status Footer (10 photos per batch) */}
      {filteredPhotos.length > 0 && (
        <div ref={loadMoreSentinelRef} className="pt-1 pb-2 flex flex-col items-center gap-2 text-center">
          <div className="text-[11.5px] font-num text-theme-muted">
            已顯示 {visiblePhotos.length} / 共 {filteredPhotos.length} 張照片
          </div>
          {hasMorePhotos && (
            <button
              type="button"
              onClick={handleLoadMorePhotos}
              className="min-h-[40px] px-4 rounded-full bg-theme-card border border-theme-border hover:border-theme-accent/60 text-xs font-semibold text-theme-accent-strong shadow-2xs active:scale-95 transition-transform"
            >
              載入更多照片（還有 {filteredPhotos.length - visiblePhotos.length} 張）
            </button>
          )}
        </div>
      )}

      {/* Full-Screen Swipeable Photo Lightbox with Built-in Edit, Delete & Comments Trigger */}
      <PhotoLightboxModal
        photos={filteredPhotos}
        currentIndex={lightboxIndex}
        babyName={profile.name}
        babyBirthDate={profile.birthDate}
        onChangeIndex={setLightboxIndex}
        onClose={() => setLightboxIndex(null)}
        onSaveNote={isViewer ? undefined : onSavePhotoNote}
        onEditPhoto={isViewer ? undefined : (entry) => setEditingPhotoEntry(entry)}
        onDeletePhoto={isViewer ? undefined : (entry) => setPendingDeleteEntry(entry)}
        onOpenComments={(entry) => setCommentsPhotoId(entry.id)}
        onEditingChange={setLightboxEditing}
      />

      {/* Photo Date/Time & Caption Editor Bottom Sheet */}
      <PhotoEditModal
        entry={editingPhotoEntry}
        onClose={() => setEditingPhotoEntry(null)}
        onSave={handleSavePhotoEdit}
      />

      {/* Photo Two-Step Delete Confirmation Modal */}
      <PhotoDeleteConfirmModal
        entry={pendingDeleteEntry}
        onCancel={() => setPendingDeleteEntry(null)}
        onConfirm={handleConfirmDeletePhoto}
      />

      {/* Swipe-to-Dismiss Photo Comments Bottom Sheet (Accessible to All Roles) */}
      <PhotoCommentsSheet
        open={Boolean(activeCommentsEntry)}
        entry={activeCommentsEntry}
        babyName={profile.name}
        currentRole={currentRole}
        currentMemberId={currentMemberId}
        currentCaregiver={currentCaregiver}
        onClose={() => setCommentsPhotoId(null)}
        onAddComment={onAddComment}
        onEditComment={onEditComment}
        onDeleteComment={onDeleteComment}
      />

      {/* Swipe-to-Dismiss Custom Album Filter Order & Default Picker Bottom Sheet */}
      {showFilterSettings && (
        <div
          className="fixed inset-0 z-[60] flex items-end justify-center bg-black/55 backdrop-blur-xs"
          style={filterSettingsSwipe.backdropStyle}
          onClick={() => setShowFilterSettings(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="自訂相簿分類排序"
            className="w-full max-w-md max-h-[85vh] flex flex-col rounded-t-3xl bg-theme-card border-t border-x border-theme-border shadow-2xl overflow-hidden"
            style={filterSettingsSwipe.sheetStyle}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Drag Handle */}
            <div
              {...filterSettingsSwipe.headerTouchHandlers}
              className="pt-3 pb-1.5 flex justify-center shrink-0 touch-none select-none cursor-grab active:cursor-grabbing"
            >
              <div className="w-10 h-1.5 rounded-full bg-[#CBD5CE] dark:bg-[#49514C]" />
            </div>

            {/* Header */}
            <div
              {...filterSettingsSwipe.headerTouchHandlers}
              className="px-5 py-2.5 flex items-center justify-between gap-2 border-b border-theme-border shrink-0 touch-none select-none"
            >
              <div className="flex items-center gap-2 min-w-0">
                <Settings className="w-4.5 h-4.5 text-theme-accent shrink-0" />
                <span className="text-base font-bold text-theme-text truncate">
                  自訂相簿分類排序與預設
                </span>
              </div>
              <button
                type="button"
                onClick={() => setShowFilterSettings(false)}
                aria-label="關閉分類設定"
                className="w-9 h-9 rounded-full flex items-center justify-center text-theme-muted hover:bg-theme-hover shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Body */}
            <div
              ref={filterSettingsSwipe.scrollContainerRef}
              {...filterSettingsSwipe.contentTouchHandlers}
              className="flex-1 overflow-y-auto px-5 py-4 space-y-3"
            >
              <p className="text-xs text-theme-muted leading-relaxed">
                調整相簿上方分類按鈕的顯示順序，並指定每次進入相簿時的預設分類（設定僅獨立保存在這支手機上）。
              </p>

              <div className="space-y-2">
                {orderedFilterOptions.map((opt, idx) => {
                  const isDefault = filterPrefs.defaultFilter === opt.key;
                  return (
                    <div
                      key={opt.key}
                      className={`rounded-2xl border px-3 py-2.5 flex items-center justify-between gap-2 transition-colors ${
                        isDefault
                          ? 'bg-theme-accent/10 border-theme-accent/45'
                          : 'bg-theme-bg border-theme-border'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="w-5 h-5 rounded-full bg-theme-soft border border-theme-border text-[10px] font-num font-bold text-theme-muted flex items-center justify-center shrink-0">
                          {idx + 1}
                        </span>
                        <span className="text-xs font-bold text-theme-text truncate">
                          {opt.label}
                        </span>
                        {isDefault && (
                          <span className="px-1.5 py-0.5 rounded-full bg-theme-accent text-white text-[10px] font-bold shrink-0">
                            預設進入
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        {!isDefault && (
                          <button
                            type="button"
                            onClick={() => handleSetDefaultFilter(opt.key)}
                            className="min-h-[30px] px-2 rounded-lg bg-theme-card border border-theme-border text-[11px] font-semibold text-theme-muted hover:text-theme-accent-strong active:scale-95 transition-all"
                          >
                            設為預設
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => handleMoveFilter(idx, -1)}
                          aria-label={`將 ${opt.label} 往上移`}
                          className="w-8 h-8 rounded-lg bg-theme-card border border-theme-border text-theme-text flex items-center justify-center disabled:opacity-35 active:scale-90 transition-transform"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === orderedFilterOptions.length - 1}
                          onClick={() => handleMoveFilter(idx, 1)}
                          aria-label={`將 ${opt.label} 往下移`}
                          className="w-8 h-8 rounded-lg bg-theme-card border border-theme-border text-theme-text flex items-center justify-center disabled:opacity-35 active:scale-90 transition-transform"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="flex items-center gap-2 pt-2 pb-1">
                <button
                  type="button"
                  onClick={handleResetFilterPrefs}
                  className="min-h-[42px] px-3.5 rounded-xl bg-theme-soft border border-theme-border text-xs font-semibold text-theme-muted hover:text-theme-text flex items-center justify-center gap-1.5 active:scale-95 transition-transform"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>恢復預設</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowFilterSettings(false)}
                  className="flex-1 min-h-[42px] rounded-xl bg-theme-accent text-white text-xs font-bold flex items-center justify-center gap-1.5 active:scale-95 transition-transform"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>完成</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
