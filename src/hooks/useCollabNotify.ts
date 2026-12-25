import { useCallback, useRef, useState } from 'react';
import { CollabNotifySettings, DailyLogItem, MemberRole, PhotoComment } from '../types/baby';
import { resolveLogPhotoUrl } from '../utils/imageCompress';
import { describeLogForNotification } from '../utils/photoEntries';

const COLLAB_SETTINGS_KEY = 'nordic_baby_collab_notify_v1';
const LAST_SEEN_TS_PREFIX = 'nordic_baby_last_seen_log_ts_v1';
const SEEN_COMMENTS_PREFIX = 'nordic_baby_seen_comments_v1';

const DEFAULT_SETTINGS: CollabNotifySettings = {
  enabled: true,
  trigger: 'all_logs',
  showLineShareAfterSave: true,
};

function wsSuffix(workspaceId?: string): string {
  return workspaceId && workspaceId !== 'ws-default' ? `_${workspaceId}` : '';
}

function readSettings(): CollabNotifySettings {
  try {
    const raw = localStorage.getItem(COLLAB_SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<CollabNotifySettings>;
    return {
      enabled: parsed.enabled !== false,
      trigger: parsed.trigger === 'photo_only' ? 'photo_only' : 'all_logs',
      showLineShareAfterSave: parsed.showLineShareAfterSave !== false,
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

function readLastSeenMs(workspaceId?: string): number | null {
  try {
    const raw = localStorage.getItem(`${LAST_SEEN_TS_PREFIX}${wsSuffix(workspaceId)}`);
    if (!raw) return null;
    const num = Number(raw);
    return Number.isFinite(num) && num > 0 ? num : null;
  } catch {
    return null;
  }
}

function writeLastSeenMs(ms: number, workspaceId?: string): void {
  try {
    localStorage.setItem(`${LAST_SEEN_TS_PREFIX}${wsSuffix(workspaceId)}`, String(ms));
  } catch {
    // ignore storage errors
  }
}

function readSeenCommentIds(workspaceId?: string): Set<string> | null {
  try {
    const raw = localStorage.getItem(`${SEEN_COMMENTS_PREFIX}${wsSuffix(workspaceId)}`);
    if (!raw) return null;
    const arr = JSON.parse(raw);
    if (!Array.isArray(arr)) return null;
    return new Set(arr.filter((v): v is string => typeof v === 'string'));
  } catch {
    return null;
  }
}

function writeSeenCommentIds(ids: Set<string>, workspaceId?: string): void {
  try {
    // Cap stored IDs to latest 500 to keep storage lean
    const arr = Array.from(ids);
    const trimmed = arr.length > 500 ? arr.slice(arr.length - 500) : arr;
    localStorage.setItem(`${SEEN_COMMENTS_PREFIX}${wsSuffix(workspaceId)}`, JSON.stringify(trimmed));
  } catch {
    // ignore storage errors
  }
}

function getLatestLogMs(logs: DailyLogItem[]): number {
  let maxMs = 0;
  for (const l of logs) {
    const ms = new Date(l.timestamp).getTime();
    if (Number.isFinite(ms) && ms > maxMs) {
      maxMs = ms;
    }
  }
  return maxMs || Date.now();
}

function collectAllCommentIds(logs: DailyLogItem[]): Set<string> {
  const set = new Set<string>();
  for (const l of logs) {
    if (!Array.isArray(l.comments)) continue;
    for (const c of l.comments) {
      if (c && typeof c.id === 'string' && c.id) {
        set.add(c.id);
      }
    }
  }
  return set;
}

export function getBrowserNotifPermission(): NotificationPermission | 'unsupported' {
  if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
  return Notification.permission;
}

export interface IncomingCollabAlert {
  id: string;
  log: DailyLogItem;
  isPhoto: boolean;
  isComment?: boolean;
  commentLogId?: string;
  commentId?: string;
  photoSrc?: string;
  title: string;
  subtitle: string;
  extraCount: number;
}

export function useCollabNotify() {
  const [settings, setSettings] = useState<CollabNotifySettings>(() => readSettings());
  const [notifPermission, setNotifPermission] = useState<NotificationPermission | 'unsupported'>(
    () => getBrowserNotifPermission()
  );
  const [activeBanner, setActiveBanner] = useState<IncomingCollabAlert | null>(null);

  const settingsRef = useRef(settings);
  settingsRef.current = settings;

  const lastSeenByWsRef = useRef<Map<string, number | null>>(new Map());
  const seenCommentsByWsRef = useRef<Map<string, Set<string> | null>>(new Map());

  const getWsLastSeen = (wsKey: string): number | null => {
    if (!lastSeenByWsRef.current.has(wsKey)) {
      lastSeenByWsRef.current.set(wsKey, readLastSeenMs(wsKey));
    }
    return lastSeenByWsRef.current.get(wsKey) ?? null;
  };

  const setWsLastSeen = (wsKey: string, ms: number) => {
    lastSeenByWsRef.current.set(wsKey, ms);
    writeLastSeenMs(ms, wsKey);
  };

  const getWsSeenComments = (wsKey: string): Set<string> | null => {
    if (!seenCommentsByWsRef.current.has(wsKey)) {
      seenCommentsByWsRef.current.set(wsKey, readSeenCommentIds(wsKey));
    }
    return seenCommentsByWsRef.current.get(wsKey) ?? null;
  };

  const setWsSeenComments = (wsKey: string, ids: Set<string>) => {
    seenCommentsByWsRef.current.set(wsKey, ids);
    writeSeenCommentIds(ids, wsKey);
  };

  const updateSettings = useCallback((patch: Partial<CollabNotifySettings>) => {
    setSettings((prev) => {
      const next: CollabNotifySettings = { ...prev, ...patch };
      try {
        localStorage.setItem(COLLAB_SETTINGS_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const requestNotificationPermission = useCallback(async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setNotifPermission('unsupported');
      return 'unsupported' as const;
    }
    try {
      const res = await Notification.requestPermission();
      setNotifPermission(res);
      return res;
    } catch {
      const curr = getBrowserNotifPermission();
      setNotifPermission(curr);
      return curr;
    }
  }, []);

  /**
   * Initialize or silently reset watermarks (e.g. first cloud bind, workspace switch, or demo purge)
   * so historical logs & comments never trigger a flood of false notifications.
   */
  const resetWatermark = useCallback((logs: DailyLogItem[], workspaceId = 'ws-default') => {
    const latestMs = getLatestLogMs(logs);
    setWsLastSeen(workspaceId, latestMs);
    setWsSeenComments(workspaceId, collectAllCommentIds(logs));
  }, []);

  /**
   * Advance log watermark after local user creates/edits a log so own actions never self-notify.
   */
  const markLocalSaveSeen = useCallback((timestampIso: string, workspaceId = 'ws-default') => {
    const ms = new Date(timestampIso).getTime();
    if (!Number.isFinite(ms)) return;
    const prev = getWsLastSeen(workspaceId) ?? 0;
    const nextMs = Math.max(prev, ms);
    setWsLastSeen(workspaceId, nextMs);
  }, []);

  /**
   * Record newly created local/server comment IDs so user's own comment never triggers a toast banner.
   */
  const markLocalCommentSeen = useCallback(
    (commentIds: string[], workspaceId = 'ws-default') => {
      if (!commentIds.length) return;
      const existing = getWsSeenComments(workspaceId) || new Set<string>();
      const next = new Set(existing);
      commentIds.forEach((id) => {
        if (id) next.add(id);
      });
      setWsSeenComments(workspaceId, next);
    },
    []
  );

  /**
   * Compare newly pulled cloud logs & comments against per-workspace watermarks.
   * - admin / collaborator: notified of new comments by other members + new logs matching trigger
   * - viewer: strictly notified only of new photo uploads (silences comments & non-photo logs)
   */
  const processPulledLogs = useCallback(
    (
      logs: DailyLogItem[],
      currentCaregiver: string,
      options?: {
        isReset?: boolean;
        role?: MemberRole;
        babyName?: string;
        currentMemberId?: string;
        workspaceId?: string;
      }
    ) => {
      const wsKey = options?.workspaceId || 'ws-default';
      const latestMs = getLatestLogMs(logs);
      const currentCommentIds = collectAllCommentIds(logs);

      const prevSeenMs = getWsLastSeen(wsKey);
      const prevSeenComments = getWsSeenComments(wsKey);

      // First initialization or post-demo/workspace reset: set watermarks silently without alerting
      if (options?.isReset || prevSeenMs === null) {
        setWsLastSeen(wsKey, latestMs);
        setWsSeenComments(wsKey, currentCommentIds);
        return;
      }

      const cfg = settingsRef.current;
      const isViewer = options?.role === 'viewer';
      const babyLabel = options?.babyName?.trim() || '寶寶';
      const meName = currentCaregiver.trim();
      const meId = (options?.currentMemberId || '').trim();

      // 1. Check for new photo comments (only notify admin & collaborator; viewer stays photo-upload-only)
      let commentAlertTriggered = false;
      if (prevSeenComments === null) {
        setWsSeenComments(wsKey, currentCommentIds);
      } else {
        const mergedSeen = new Set(prevSeenComments);
        const newComments: Array<{ log: DailyLogItem; comment: PhotoComment }> = [];

        for (const item of logs) {
          if (!Array.isArray(item.comments)) continue;
          for (const c of item.comments) {
            if (!c || !c.id) continue;
            if (!prevSeenComments.has(c.id)) {
              mergedSeen.add(c.id);
              const isOwnById = Boolean(meId && c.authorId && c.authorId === meId);
              const isOwnByName = Boolean(!meId && meName && c.author.trim() === meName);
              if (!isOwnById && !isOwnByName) {
                newComments.push({ log: item, comment: c });
              }
            }
          }
        }

        if (mergedSeen.size !== prevSeenComments.size) {
          setWsSeenComments(wsKey, mergedSeen);
        }

        if (cfg.enabled && !isViewer && newComments.length > 0) {
          newComments.sort(
            (a, b) =>
              new Date(b.comment.createdAt).getTime() - new Date(a.comment.createdAt).getTime()
          );
          const featured = newComments[0];
          const rawText = (featured.comment.text || '').trim();
          const snippet = rawText.length > 18 ? `${rawText.slice(0, 18)}...` : rawText;
          const extraCount = newComments.length - 1;
          const photoSrc = resolveLogPhotoUrl(featured.log);

          const title = `💬 ${featured.comment.author} 留言給${babyLabel}：「${snippet}」${
            extraCount > 0 ? `（另有 ${extraCount} 則）` : ''
          }`;
          const subtitle = '點擊開啟照片並展開留言面板';

          setActiveBanner({
            id: `cmt-alert-${featured.comment.id}-${Date.now()}`,
            log: featured.log,
            isPhoto: true,
            isComment: true,
            commentLogId: featured.log.id,
            commentId: featured.comment.id,
            photoSrc,
            title,
            subtitle,
            extraCount,
          });
          commentAlertTriggered = true;

          if (
            typeof window !== 'undefined' &&
            'Notification' in window &&
            Notification.permission === 'granted'
          ) {
            try {
              new Notification(`${babyLabel}相簿有新留言`, {
                body: title,
                tag: `nordic-comment-${featured.comment.id}`,
              });
            } catch {
              // ignore mobile Safari notification errors
            }
          }
        }
      }

      // 2. Check for new logs / new photos
      if (latestMs <= prevSeenMs) {
        return;
      }

      // Advance log watermark immediately so these records will never alert twice
      setWsLastSeen(wsKey, latestMs);

      if (!cfg.enabled || commentAlertTriggered) return;

      const effectiveTrigger = isViewer ? 'photo_only' : cfg.trigger;

      const newlyAddedByOthers = logs
        .filter((item) => {
          const ms = new Date(item.timestamp).getTime();
          if (!Number.isFinite(ms) || ms <= prevSeenMs) return false;
          const author = (item.caregiver || '').trim();
          if (!author || author === meName) return false;
          if (effectiveTrigger === 'photo_only') {
            return Boolean(item.photoDriveUrl || item.photoDataUrl || resolveLogPhotoUrl(item));
          }
          return true;
        })
        .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

      if (newlyAddedByOthers.length === 0) return;

      const featured =
        newlyAddedByOthers.find((l) => Boolean(resolveLogPhotoUrl(l))) || newlyAddedByOthers[0];
      const photoSrc = resolveLogPhotoUrl(featured);
      const desc = describeLogForNotification(featured);
      const extraCount = newlyAddedByOthers.length - 1;

      const title = isViewer
        ? `${featured.caregiver} 剛上傳了${babyLabel}的新照片，點擊查看${extraCount > 0 ? `（共 ${extraCount + 1} 張）` : ''}`
        : `${featured.caregiver}剛${desc.actionText}${extraCount > 0 ? `（另有 ${extraCount} 筆）` : ''}`;
      const subtitle =
        isViewer || desc.isPhoto
          ? desc.detailText || '點擊立即開啟大圖瀏覽'
          : desc.detailText || '點擊切換查看最新日誌';

      setActiveBanner({
        id: `${featured.id}-${Date.now()}`,
        log: featured,
        isPhoto: Boolean(photoSrc) || isViewer,
        photoSrc,
        title,
        subtitle,
        extraCount,
      });

      if (
        typeof window !== 'undefined' &&
        'Notification' in window &&
        Notification.permission === 'granted'
      ) {
        try {
          new Notification(isViewer ? `${babyLabel}有新照片囉` : '寶寶成長日誌 · 協作新動態', {
            body: subtitle ? `${title} — ${subtitle}` : title,
            tag: `nordic-collab-${featured.id}`,
          });
        } catch {
          // ignore mobile Safari notification constructor errors
        }
      }
    },
    []
  );

  const dismissBanner = useCallback(() => {
    setActiveBanner(null);
  }, []);

  return {
    settings,
    updateSettings,
    notifPermission,
    requestNotificationPermission,
    activeBanner,
    dismissBanner,
    resetWatermark,
    markLocalSaveSeen,
    markLocalCommentSeen,
    processPulledLogs,
  };
}
