import { useCallback, useEffect, useRef, useState } from 'react';
import { registerSW } from 'virtual:pwa-register';
import {
  APP_VERSION,
  AppReleaseInfo,
  CURRENT_APP_RELEASE,
  normalizeVersionTag,
} from '../data/appVersion';

interface VersionManifest {
  version?: string;
  releaseDate?: string;
  title?: string;
  highlights?: unknown;
  buildId?: string;
  buildTime?: string;
}

export type UpdateCheckResult =
  | { status: 'update-available'; remoteRelease?: AppReleaseInfo }
  | { status: 'up-to-date' }
  | { status: 'offline' }
  | { status: 'error' };

const SEEN_APP_VERSION_KEY = 'seenAppVersion';
const LAST_WHATS_NEW_VERSION_KEY = 'lastSeenAppVersion';
const SESSION_DISMISSED_VERSION_KEY = 'dismissedAppUpdateVersion';
const POLL_INTERVAL_MS = 10 * 60 * 1000; // Check every 10 minutes in background
const AUTO_CHECK_MIN_GAP_MS = 15 * 1000; // Throttle rapid foreground switches

const LOADED_VERSION = normalizeVersionTag(CURRENT_APP_RELEASE.version || APP_VERSION);

function parseVersionManifest(raw: VersionManifest): AppReleaseInfo | null {
  const rawVersion = typeof raw.version === 'string' ? raw.version.trim() : '';
  const buildId = typeof raw.buildId === 'string' ? raw.buildId.trim() : '';
  const buildTime = typeof raw.buildTime === 'string' ? raw.buildTime.trim() : '';
  if (!rawVersion && !buildId && !buildTime) return null;

  const highlights = Array.isArray(raw.highlights)
    ? raw.highlights.filter(
        (item): item is string => typeof item === 'string' && item.trim().length > 0
      )
    : [];

  return {
    version: normalizeVersionTag(rawVersion || LOADED_VERSION),
    releaseDate:
      typeof raw.releaseDate === 'string' && raw.releaseDate.trim()
        ? raw.releaseDate.trim()
        : CURRENT_APP_RELEASE.releaseDate,
    title:
      typeof raw.title === 'string' && raw.title.trim()
        ? raw.title.trim()
        : '寶寶成長日誌新版本上線',
    highlights,
    buildId: buildId || undefined,
    buildTime: buildTime || undefined,
  };
}

function readSeenAppVersion(): string | null {
  try {
    const val = window.localStorage.getItem(SEEN_APP_VERSION_KEY);
    return val ? normalizeVersionTag(val) : null;
  } catch {
    return null;
  }
}

function writeSeenAppVersion(version: string): void {
  try {
    window.localStorage.setItem(SEEN_APP_VERSION_KEY, normalizeVersionTag(version));
  } catch {
    // Ignore storage quota / private mode errors
  }
}

function readLastWhatsNewVersion(): string | null {
  try {
    const val = window.localStorage.getItem(LAST_WHATS_NEW_VERSION_KEY);
    return val ? normalizeVersionTag(val) : null;
  } catch {
    return null;
  }
}

function writeLastWhatsNewVersion(version: string): void {
  try {
    window.localStorage.setItem(LAST_WHATS_NEW_VERSION_KEY, normalizeVersionTag(version));
  } catch {
    // Ignore storage quota / private mode errors
  }
}

function readSessionDismissedVersion(): string | null {
  try {
    const val = window.sessionStorage.getItem(SESSION_DISMISSED_VERSION_KEY);
    return val ? normalizeVersionTag(val) : null;
  } catch {
    return null;
  }
}

function writeSessionDismissedVersion(version: string): void {
  try {
    window.sessionStorage.setItem(SESSION_DISMISSED_VERSION_KEY, normalizeVersionTag(version));
  } catch {
    // Ignore sessionStorage errors
  }
}

function clearSessionDismissedVersion(): void {
  try {
    window.sessionStorage.removeItem(SESSION_DISMISSED_VERSION_KEY);
  } catch {
    // Ignore sessionStorage errors
  }
}

function isRemoteVersionNewerAndUnseen(targetVersion: string): boolean {
  const normalizedTarget = normalizeVersionTag(targetVersion);
  // 1. Loaded bundle already matches remote version -> no update prompt needed
  if (normalizedTarget === LOADED_VERSION) {
    return false;
  }
  // 2. User already confirmed/applied this version -> never re-prompt in a loop
  if (readSeenAppVersion() === normalizedTarget) {
    return false;
  }
  return true;
}

function isDismissedInCurrentSession(targetVersion: string): boolean {
  const dismissed = readSessionDismissedVersion();
  return Boolean(dismissed && dismissed === normalizeVersionTag(targetVersion));
}

export function useAppUpdate() {
  const [hasUpdate, setHasUpdate] = useState(false);
  const [bannerDismissed, setBannerDismissed] = useState(false);
  const [remoteRelease, setRemoteRelease] = useState<AppReleaseInfo | null>(null);
  const [isChecking, setIsChecking] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);
  const [lastCheckedAt, setLastCheckedAt] = useState<string | null>(null);

  // Auto-open What's New modal once per newly loaded version
  const [showWhatsNew, setShowWhatsNew] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return readLastWhatsNewVersion() !== LOADED_VERSION;
  });

  const registrationRef = useRef<ServiceWorkerRegistration | null>(null);
  const updateSWRef = useRef<((reloadPage?: boolean) => Promise<void>) | null>(null);
  const lastAutoCheckMsRef = useRef<number>(0);
  const hasReloadedRef = useRef<boolean>(false);

  // Clean up any cache-busting query param (?_updated=...) left from a previous update reload
  useEffect(() => {
    if (typeof window === 'undefined' || !window.location.search) return;
    try {
      const url = new URL(window.location.href);
      if (url.searchParams.has('_updated')) {
        url.searchParams.delete('_updated');
        const nextSearch = url.searchParams.toString();
        const nextUrl = `${url.pathname}${nextSearch ? `?${nextSearch}` : ''}${url.hash}`;
        window.history.replaceState({}, document.title, nextUrl);
      }
    } catch {
      // Ignore URL parsing errors
    }
  }, []);

  const fetchRemoteManifest = useCallback(async (): Promise<AppReleaseInfo | null> => {
    const res = await fetch(`/version.json?t=${Date.now()}`, {
      cache: 'no-store',
      headers: {
        'Cache-Control': 'no-cache, no-store, must-revalidate',
        Pragma: 'no-cache',
      },
    });
    if (!res.ok) return null;
    const raw = (await res.json()) as VersionManifest;
    return parseVersionManifest(raw);
  }, []);

  const evaluateAndMarkUpdate = useCallback(
    (manifest: AppReleaseInfo | null, options?: { manual?: boolean }): boolean => {
      const manual = Boolean(options?.manual);
      if (!manifest) return false;

      const targetVersion = normalizeVersionTag(manifest.version);
      if (!isRemoteVersionNewerAndUnseen(targetVersion)) {
        setHasUpdate(false);
        return false;
      }

      setHasUpdate(true);
      setRemoteRelease(manifest);

      if (manual) {
        clearSessionDismissedVersion();
        setBannerDismissed(false);
      } else if (isDismissedInCurrentSession(targetVersion)) {
        setBannerDismissed(true);
      } else {
        setBannerDismissed(false);
      }
      return true;
    },
    []
  );

  const checkForUpdate = useCallback(
    async (options?: { manual?: boolean }): Promise<UpdateCheckResult> => {
      const manual = options?.manual ?? false;

      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        return { status: 'offline' };
      }

      const now = Date.now();
      if (!manual && now - lastAutoCheckMsRef.current < AUTO_CHECK_MIN_GAP_MS) {
        return {
          status: hasUpdate ? 'update-available' : 'up-to-date',
          remoteRelease: remoteRelease || undefined,
        };
      }
      lastAutoCheckMsRef.current = now;

      if (manual) {
        setIsChecking(true);
      }

      try {
        // 1. Ask registered Service Worker to check for any new script in background
        const reg = registrationRef.current;
        if (reg) {
          try {
            await reg.update();
          } catch {
            // Ignore transient SW update check errors
          }
        }

        // 2. Fetch uncached /version.json?t=...
        const manifest = await fetchRemoteManifest();
        setLastCheckedAt(new Date().toISOString());

        if (!manifest) {
          return { status: 'error' };
        }

        const shouldPrompt = evaluateAndMarkUpdate(manifest, { manual });
        if (shouldPrompt) {
          return { status: 'update-available', remoteRelease: manifest };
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
    [evaluateAndMarkUpdate, fetchRemoteManifest, hasUpdate, remoteRelease]
  );

  // Register Service Worker in prompt mode & listen for waiting / updatefound
  useEffect(() => {
    if (typeof window === 'undefined' || !('serviceWorker' in navigator)) {
      return;
    }

    const handleSwWaitingDetected = () => {
      // Always verify remote version.json before popping up the prompt so the same version never loops
      fetchRemoteManifest()
        .then((manifest) => {
          evaluateAndMarkUpdate(manifest, { manual: false });
        })
        .catch(() => {
          // Do not show a blind update prompt if manifest cannot be verified
        });
    };

    const attachRegistrationListeners = (reg: ServiceWorkerRegistration) => {
      registrationRef.current = reg;

      if (reg.waiting) {
        handleSwWaitingDetected();
      }

      reg.addEventListener('updatefound', () => {
        const installing = reg.installing;
        if (!installing) return;
        installing.addEventListener('statechange', () => {
          if (installing.state === 'installed' && navigator.serviceWorker.controller) {
            handleSwWaitingDetected();
          }
        });
      });
    };

    try {
      const updateSW = registerSW({
        immediate: true,
        onNeedRefresh() {
          handleSwWaitingDetected();
        },
        onRegisteredSW(_swUrl, registration) {
          if (registration) {
            attachRegistrationListeners(registration);
          }
        },
      });
      updateSWRef.current = updateSW;
    } catch {
      navigator.serviceWorker
        .getRegistration()
        .then((reg) => {
          if (reg) attachRegistrationListeners(reg);
        })
        .catch(() => {});
    }
  }, [evaluateAndMarkUpdate, fetchRemoteManifest]);

  // Auto-check triggers: startup, foreground resume (visibilitychange / focus), and every 10 minutes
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
   * 1. Record latestVersion into localStorage('seenAppVersion') FIRST so reload never re-prompts in a loop.
   * 2. Trigger registration.update() and postMessage({ type: 'SKIP_WAITING' }) to waiting SW.
   * 3. Clear old Cache Storage entries (caches.keys()) while keeping localStorage 100% untouched.
   * 4. Reload cleanly with cache-busting query param so iOS/PWA fetches fresh HTML & assets.
   */
  const applyUpdate = useCallback(async () => {
    if (isUpdating) return;
    setIsUpdating(true);

    const latestVersion = normalizeVersionTag(remoteRelease?.version || LOADED_VERSION);

    // Step 1: Mark this version as seen BEFORE reloading to permanently break any prompt loop
    writeSeenAppVersion(latestVersion);
    clearSessionDismissedVersion();
    setHasUpdate(false);
    setBannerDismissed(true);

    const triggerCleanReload = () => {
      if (hasReloadedRef.current) return;
      hasReloadedRef.current = true;
      try {
        const url = new URL(window.location.href);
        url.searchParams.set('_updated', String(Date.now()));
        window.location.replace(url.toString());
      } catch {
        window.location.reload();
      }
    };

    // Step 2: Update SW registration & activate waiting worker via SKIP_WAITING
    try {
      if ('serviceWorker' in navigator) {
        navigator.serviceWorker.addEventListener('controllerchange', triggerCleanReload, {
          once: true,
        });

        const reg =
          registrationRef.current ||
          (await navigator.serviceWorker.getRegistration().catch(() => undefined));

        if (reg) {
          try {
            await reg.update();
          } catch {
            // Proceed even if update check fails offline
          }

          if (reg.waiting) {
            reg.waiting.postMessage({ type: 'SKIP_WAITING' });
          } else if (reg.installing) {
            const installing = reg.installing;
            installing.addEventListener('statechange', () => {
              if (installing.state === 'installed' && reg.waiting) {
                reg.waiting.postMessage({ type: 'SKIP_WAITING' });
              }
            });
          } else if (updateSWRef.current) {
            await updateSWRef.current(false).catch(() => {});
          }
        } else if (updateSWRef.current) {
          await updateSWRef.current(false).catch(() => {});
        }
      }
    } catch {
      // Proceed to cache cleanup and reload
    }

    // Step 3: Clear old static Cache Storage entries (NEVER touches localStorage!)
    try {
      if (typeof window !== 'undefined' && 'caches' in window) {
        const cacheNames = await window.caches.keys();
        await Promise.all(cacheNames.map((name) => window.caches.delete(name)));
      }
    } catch {
      // Proceed even if Cache Storage access is restricted
    }

    // Step 4: Safety reload even if controllerchange doesn't fire (e.g., no waiting SW)
    window.setTimeout(triggerCleanReload, 500);
  }, [isUpdating, remoteRelease]);

  const dismissBanner = useCallback(() => {
    const targetVersion = normalizeVersionTag(remoteRelease?.version || LOADED_VERSION);
    writeSessionDismissedVersion(targetVersion);
    setBannerDismissed(true);
  }, [remoteRelease]);

  const closeWhatsNew = useCallback(() => {
    writeLastWhatsNewVersion(LOADED_VERSION);
    writeSeenAppVersion(LOADED_VERSION);
    setShowWhatsNew(false);
  }, []);

  const openWhatsNew = useCallback(() => {
    setShowWhatsNew(true);
  }, []);

  return {
    currentRelease: CURRENT_APP_RELEASE,
    appVersion: LOADED_VERSION,
    remoteRelease,
    remoteVersion: remoteRelease ? normalizeVersionTag(remoteRelease.version) : null,
    remoteTitle: remoteRelease?.title || null,
    hasUpdate,
    showUpdateBanner: hasUpdate && !bannerDismissed,
    showWhatsNew,
    isChecking,
    isUpdating,
    lastCheckedAt,
    checkForUpdate,
    applyUpdate,
    dismissBanner,
    openWhatsNew,
    closeWhatsNew,
  };
}
