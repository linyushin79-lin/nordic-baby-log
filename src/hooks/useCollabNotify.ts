import { useCallback, useRef, useState } from 'react';
import { CollabNotifySettings, DailyLogItem, MemberRole } from '../types/baby';
import { resolveLogPhotoUrl } from '../utils/imageCompress';
import { describeLogForNotification } from '../utils/photoEntries';

const COLLAB_SETTINGS_KEY = 'nordic_baby_collab_notify_v1';
const LAST_SEEN_TS_KEY = 'nordic_baby_last_seen_log_ts_v1';

const DEFAULT_SETTINGS: CollabNotifySettings = {
  enabled: true,
  trigger: 'all_logs',
  showLineShareAfterSave: true,
};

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

function readLastSeenMs(): number | null {
  try {
    const raw = localStorage.getItem(LAST_SEEN_TS_KEY);
    if (!raw) return null;
    const num = Number(raw);
    return Number.isFinite(num) && num > 0 ? num : null;
  } catch {
    return null;
  }
}

function writeLastSeenMs(ms: number): void {
  try {
    localStorage.setItem(LAST_SEEN_TS_KEY, String(ms));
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

export function getBrowserNotifPermission(): NotificationPermission | 'unsupported' {
  if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
  return Notification.permission;
}

export interface IncomingCollabAlert {
  id: string;
  log: DailyLogItem;
  isPhoto: boolean;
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

  const lastSeenMsRef = useRef<number | null>(readLastSeenMs());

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
   * Initialize or silently reset the watermark (e.g. first cloud bind or demo archive purge)
   * so historical logs never trigger a flood of false notifications.
   */
  const resetWatermark = useCallback((logs: DailyLogItem[]) => {
    const latestMs = getLatestLogMs(logs);
    lastSeenMsRef.current = latestMs;
    writeLastSeenMs(latestMs);
  }, []);

  /**
   * Advance watermark after local user creates/edits a log so own actions never self-notify.
   */
  const markLocalSaveSeen = useCallback((timestampIso: string) => {
    const ms = new Date(timestampIso).getTime();
    if (!Number.isFinite(ms)) return;
    const nextMs = Math.max(lastSeenMsRef.current ?? 0, ms);
    lastSeenMsRef.current = nextMs;
    writeLastSeenMs(nextMs);
  }, []);

  /**
   * Compare newly pulled cloud logs against lastSeenLogTimestamp.
   * Only notifies for logs created by OTHER caregivers matching the user's trigger preference.
   */
  const processPulledLogs = useCallback(
    (
      logs: DailyLogItem[],
      currentCaregiver: string,
      options?: { isReset?: boolean; role?: MemberRole; babyName?: string }
    ) => {
      const latestMs = getLatestLogMs(logs);

      // First initialization or post-demo bind reset: set watermark silently without alerting
      if (options?.isReset || lastSeenMsRef.current === null) {
        lastSeenMsRef.current = latestMs;
        writeLastSeenMs(latestMs);
        return;
      }

      const prevSeenMs = lastSeenMsRef.current;
      if (latestMs <= prevSeenMs) {
        return;
      }

      // Advance watermark immediately so these records will never alert twice
      lastSeenMsRef.current = latestMs;
      writeLastSeenMs(latestMs);

      const cfg = settingsRef.current;
      if (!cfg.enabled) return;

      const isViewer = options?.role === 'viewer';
      const effectiveTrigger = isViewer ? 'photo_only' : cfg.trigger;

      const me = currentCaregiver.trim();
      const newlyAddedByOthers = logs
        .filter((item) => {
          const ms = new Date(item.timestamp).getTime();
          if (!Number.isFinite(ms) || ms <= prevSeenMs) return false;
          const author = (item.caregiver || '').trim();
          if (!author || author === me) return false;
          if (effectiveTrigger === 'photo_only') {
            // Strictly notify only when a real photo URL/data exists (silences all non-photo logs for viewer)
            return Boolean(item.photoDriveUrl || item.photoDataUrl || resolveLogPhotoUrl(item));
          }
          return true;
        })
        .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

      if (newlyAddedByOthers.length === 0) return;

      // Prioritize photo log if multiple arrived together so user can jump straight to the photo
      const featured =
        newlyAddedByOthers.find((l) => Boolean(resolveLogPhotoUrl(l))) || newlyAddedByOthers[0];
      const photoSrc = resolveLogPhotoUrl(featured);
      const desc = describeLogForNotification(featured);
      const extraCount = newlyAddedByOthers.length - 1;
      const babyLabel = options?.babyName?.trim() || '寶寶';

      const title = isViewer
        ? `${featured.caregiver} 剛上傳了${babyLabel}的新照片，點擊查看${extraCount > 0 ? `（共 ${extraCount + 1} 張）` : ''}`
        : `${featured.caregiver}剛${desc.actionText}${extraCount > 0 ? `（另有 ${extraCount} 筆）` : ''}`;
      const subtitle =
        isViewer || desc.isPhoto
          ? desc.detailText || '點擊立即開啟大圖瀏覽'
          : desc.detailText || '點擊切換查看最新日誌';

      const alert: IncomingCollabAlert = {
        id: `${featured.id}-${Date.now()}`,
        log: featured,
        isPhoto: Boolean(photoSrc) || isViewer,
        photoSrc,
        title,
        subtitle,
        extraCount,
      };
      setActiveBanner(alert);

      // Fire native browser Notification if granted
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
    processPulledLogs,
  };
}
