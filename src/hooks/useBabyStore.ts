import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createDemoData, createEmptyCloudPayload } from '../data/demoData';
import { DEFAULT_QUICK_TAGS } from '../data/quickTagsDefaults';
import { DEFAULT_TAIWAN_VACCINES } from '../data/taiwanVaccines';
import {
  ActiveSleepSession,
  AllowedTabCode,
  BabyProfile,
  CustomWellBabyItem,
  DailyLogItem,
  FamilyMember,
  GrowthRecord,
  HandoverNoteEntry,
  InviteSession,
  MedicalRecord,
  MemberRole,
  OfflineQueueItem,
  PendingWorkspaceInvite,
  PhotoComment,
  PrimaryAllowedTab,
  QuickTagCategory,
  SavedWorkspace,
  SyncPayload,
  SyncStatus,
  TabKey,
  VaccineChecklistEntry,
  VaccineChecklistMap,
  VaccineRecord,
  ViewDaysLimit,
} from '../types/baby';
import { shiftDateKey, toLocalDateKey } from '../utils/formatters';
import { resolveImageUrl } from '../utils/imageCompress';
import { useOnlineStatus } from './useOnlineStatus';

const STORAGE_KEYS = {
  DATA: 'nordic_baby_data_v1',
  DEMO_ARCHIVE: 'nordic_baby_demo_archive',
  GAS_URL: 'nordic_baby_gas_url_v1',
  SYNC_KEY: 'nordic_baby_sync_key_v1',
  GEMINI_KEY: 'nordic_baby_gemini_key_v1',
  CAREGIVER: 'nordic_baby_caregiver_v1',
  CUSTOM_CAREGIVERS: 'nordic_baby_custom_caregivers_v1',
  OFFLINE_QUEUE: 'nordic_baby_offline_queue_v1',
  ACTIVE_SLEEP: 'nordic_baby_active_sleep_v1',
  ACTIVE_BABY_ID: 'nordic_baby_active_baby_id_v1',
  INVITE_SESSION: 'nordic_baby_invite_session_v1',
  CLOUD_MEMBER: 'nordic_baby_cloud_member_v1',
  WORKSPACES: 'nordic_baby_workspaces_v1',
  ACTIVE_WORKSPACE_ID: 'nordic_baby_active_workspace_v1',
};

const DEFAULT_WORKSPACE_ID = 'ws-default';
const MAX_LOCAL_CACHE_LOGS = 200;
const FALLBACK_LOCAL_CACHE_LOGS = 100;

function wsDataKey(wsId: string): string {
  return `nordic_baby_ws_${wsId}_data_v1`;
}
function wsQueueKey(wsId: string): string {
  return `nordic_baby_ws_${wsId}_queue_v1`;
}
function wsCloudMemberKey(wsId: string): string {
  return `nordic_baby_ws_${wsId}_cloud_member_v1`;
}
function wsActiveBabyKey(wsId: string): string {
  return `nordic_baby_ws_${wsId}_active_baby_v1`;
}
function wsInviteSessionKey(wsId: string): string {
  return `nordic_baby_ws_${wsId}_invite_session_v1`;
}

export function isDemoLogItem(item: DailyLogItem): boolean {
  return Boolean(item.isDemo) || /-demo-\d+$/i.test(item.id);
}

function isDemoPayload(payload: SyncPayload | null | undefined): boolean {
  if (!payload) return false;
  if (payload.isDemoData) return true;
  if (payload.profile?.id === 'baby-demo-1') return true;
  return Array.isArray(payload.logs) && payload.logs.some(isDemoLogItem);
}

function archiveDemoPayloadToStorage(payload: SyncPayload | null | undefined): void {
  if (!payload) return;
  try {
    localStorage.setItem(
      STORAGE_KEYS.DEMO_ARCHIVE,
      JSON.stringify({
        archivedAt: new Date().toISOString(),
        payload,
      })
    );
  } catch {
    // ignore storage quota errors
  }
}

function stripDemoRecordsFromSnapshot(snapshot: SyncPayload): SyncPayload {
  const cleanLogs = (snapshot.logs || [])
    .filter((l) => !isDemoLogItem(l))
    .map((l) => {
      const copy = { ...l };
      if (copy.isDemo !== undefined) {
        delete copy.isDemo;
      }
      if (copy.photoDriveUrl) {
        copy.photoDriveUrl = resolveImageUrl(copy.photoDriveUrl) || copy.photoDriveUrl;
        // Once a log photo has been backed up to Google Drive, omit raw Base64 from state JSON
        // to keep NordicBabyState compact and well under Google Sheets' 50,000-char cell limit
        if (copy.photoDataUrl) {
          delete copy.photoDataUrl;
        }
      }
      // Never upload transient optimistic cmt-local-* comment IDs inside a full snapshot
      if (Array.isArray(copy.comments) && copy.comments.some((c) => c.id.startsWith('cmt-local-'))) {
        copy.comments = copy.comments.filter((c) => !c.id.startsWith('cmt-local-'));
      }
      return copy;
    });

  // Deduplicate avatarDataUrl between snapshot.profile and snapshot.babies[0]
  // (normalizePayload automatically restores profile from babies[0] on every Pull!)
  // This cuts avatar JSON payload size in half so 160x160 JPEG avatars stay well below 15k chars.
  const babies = (Array.isArray(snapshot.babies) && snapshot.babies.length > 0
    ? snapshot.babies
    : [snapshot.profile]
  ).map((b) => ({
    ...b,
    avatarDataUrl: resolveImageUrl(b.avatarDataUrl),
  }));
  const dedupedProfile: BabyProfile =
    babies[0] && babies[0].id === snapshot.profile.id && babies[0].avatarDataUrl
      ? { ...snapshot.profile, avatarDataUrl: undefined }
      : { ...snapshot.profile, avatarDataUrl: resolveImageUrl(snapshot.profile.avatarDataUrl) };

  return {
    ...snapshot,
    profile: dedupedProfile,
    babies,
    logs: cleanLogs,
    isDemoData: false,
  };
}

/**
 * Slims a SyncPayload ONLY for localStorage caching (never mutates in-memory React state or cloud doPost payloads):
 * 1. Keeps at most `maxLogs` (default 200) newest logs sorted by timestamp descending.
 * 2. Whenever a log already has a cloud photoDriveUrl, strips its heavy Base64 photoDataUrl (pending offline uploads stay intact).
 * 3. Avoids duplicating avatarDataUrl across both profile and babies[0] (normalizePayload restores it on read).
 */
function slimPayloadForLocalCache(
  payload: SyncPayload,
  maxLogs = MAX_LOCAL_CACHE_LOGS
): SyncPayload {
  const rawLogs = Array.isArray(payload.logs) ? payload.logs : [];
  let sourceLogs = rawLogs;
  if (rawLogs.length > maxLogs) {
    sourceLogs = [...rawLogs]
      .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
      .slice(0, maxLogs);
  }

  const slimLogs: DailyLogItem[] = sourceLogs.map((item) => {
    if (!item.photoDriveUrl) return item;
    const directUrl = resolveImageUrl(item.photoDriveUrl) || item.photoDriveUrl;
    if (!item.photoDataUrl && directUrl === item.photoDriveUrl) {
      return item;
    }
    const copy: DailyLogItem = { ...item, photoDriveUrl: directUrl };
    if (copy.photoDataUrl !== undefined) {
      delete copy.photoDataUrl;
    }
    return copy;
  });

  const firstBaby = Array.isArray(payload.babies) ? payload.babies[0] : undefined;
  const canDedupeProfileAvatar = Boolean(
    firstBaby &&
      payload.profile &&
      firstBaby.id === payload.profile.id &&
      firstBaby.avatarDataUrl &&
      payload.profile.avatarDataUrl
  );

  return {
    ...payload,
    profile: canDedupeProfileAvatar
      ? { ...payload.profile, avatarDataUrl: undefined }
      : payload.profile,
    logs: slimLogs,
  };
}

function persistWorkspaceDataSafe(
  wsId: string,
  payload: SyncPayload,
  allWorkspaceIds: string[]
): void {
  const key = wsDataKey(wsId);
  try {
    localStorage.setItem(key, JSON.stringify(slimPayloadForLocalCache(payload, MAX_LOCAL_CACHE_LOGS)));
    return;
  } catch {
    // QuotaExceededError or storage pressure: evict non-active workspace logs caches first
    // (strictly preserving savedWorkspaces connection URLs & keys!)
    try {
      for (const otherId of allWorkspaceIds) {
        if (otherId !== wsId) {
          localStorage.removeItem(wsDataKey(otherId));
        }
      }
      localStorage.removeItem(STORAGE_KEYS.DATA);
      localStorage.removeItem(STORAGE_KEYS.DEMO_ARCHIVE);
      localStorage.setItem(
        key,
        JSON.stringify(slimPayloadForLocalCache(payload, MAX_LOCAL_CACHE_LOGS))
      );
      return;
    } catch {
      // Final fallback: trim active workspace local cache to newest 100 logs
      try {
        localStorage.setItem(
          key,
          JSON.stringify(slimPayloadForLocalCache(payload, FALLBACK_LOCAL_CACHE_LOGS))
        );
      } catch {
        // Swallow silently so the app never crashes even under extreme storage limits
      }
    }
  }
}

function safeReadJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function isValidGasUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function generateInviteToken(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const bytes = new Uint8Array(6);
    crypto.getRandomValues(bytes);
    return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  }
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`.slice(0, 12);
}

const MEMBER_SLUG_MAP: Record<string, string> = {
  媽媽: 'mom',
  爸爸: 'dad',
  阿公: 'agong',
  阿嬤: 'ama',
  外公: 'waigong',
  外婆: 'waipo',
  叔叔: 'shushu',
  舅舅: 'jiujiu',
  阿姨: 'ayi',
  姑姑: 'gugu',
};

export function generateMemberToken(role: MemberRole, nameHint?: string): string {
  const prefix = role === 'admin' ? 'adm' : role === 'viewer' ? 'view' : 'col';
  const trimmed = (nameHint || '').trim();
  const mapped = MEMBER_SLUG_MAP[trimmed];
  const asciiSlug = trimmed.replace(/[^a-zA-Z0-9]/g, '').toLowerCase().slice(0, 8);
  const slug = mapped || asciiSlug || (role === 'viewer' ? 'fam' : role === 'admin' ? 'owner' : 'care');
  const code = generateInviteToken().slice(0, 8);
  return `${prefix}-${slug}-${code}`;
}

function normalizeBabyProfile(raw: Partial<BabyProfile>, fallbackId: string): BabyProfile {
  const rawInterval = typeof raw.feedingIntervalHours === 'number' ? raw.feedingIntervalHours : 3;
  const clampedInterval = Math.min(8, Math.max(1.5, Math.round(rawInterval * 2) / 2));
  const rawPrep = raw.feedPrepReminderMinutes;
  const feedPrepReminderMinutes =
    rawPrep === 0 || rawPrep === 10 || rawPrep === 15 || rawPrep === 20 ? rawPrep : 10;

  const dailySupplements =
    Array.isArray(raw.dailySupplements) && raw.dailySupplements.length > 0
      ? raw.dailySupplements
      : ['寶乖亞 D3 益生菌'];

  const rawSuppReminders =
    raw.supplementReminders && typeof raw.supplementReminders === 'object'
      ? raw.supplementReminders
      : {};
  const supplementReminders: Record<string, { enabled: boolean; timeHHMM: string }> = {};
  Object.entries(rawSuppReminders).forEach(([k, v]) => {
    if (v && typeof v === 'object') {
      supplementReminders[k] = {
        enabled: Boolean(v.enabled),
        timeHHMM: typeof v.timeHHMM === 'string' && /^\d{2}:\d{2}$/.test(v.timeHHMM) ? v.timeHHMM : '10:00',
      };
    }
  });

  const rawTemp = raw.tempReminder;
  const normalizedTempTimes =
    rawTemp && Array.isArray(rawTemp.times)
      ? rawTemp.times.filter((t) => typeof t === 'string' && /^\d{2}:\d{2}$/.test(t)).slice(0, 2)
      : [];
  const tempReminder = {
    enabled: Boolean(rawTemp?.enabled),
    mode: rawTemp?.mode === 'vaccine_4h' ? ('vaccine_4h' as const) : ('daily' as const),
    times: normalizedTempTimes.length > 0 ? normalizedTempTimes : ['09:00', '19:00'],
    vaccineStartedAt:
      typeof rawTemp?.vaccineStartedAt === 'string' ? rawTemp.vaccineStartedAt : undefined,
  };

  const rawWithAliases = raw as Partial<BabyProfile> & {
    avatar?: string;
    photoUrl?: string;
  };
  const resolvedAvatar = resolveImageUrl(
    rawWithAliases.avatarDataUrl || rawWithAliases.avatar || rawWithAliases.photoUrl || undefined
  );

  return {
    id: raw.id || fallbackId,
    name: raw.name || '小知知',
    gender: raw.gender === 'boy' ? 'boy' : 'girl',
    birthDate: raw.birthDate || '2026-11-24',
    avatarDataUrl: resolvedAvatar,
    feedingIntervalHours: clampedInterval,
    feedReminderEnabled: raw.feedReminderEnabled !== false,
    feedPrepReminderMinutes,
    dailySupplements,
    supplementReminders,
    tempReminder,
    dailyMilkTargetMl: typeof raw.dailyMilkTargetMl === 'number' ? raw.dailyMilkTargetMl : 780,
  };
}

export const PRIMARY_ALLOWED_TABS: readonly PrimaryAllowedTab[] = [
  'daily',
  'album',
  'analytics',
  'health',
];

export const ALL_ALLOWED_TABS: readonly AllowedTabCode[] = [
  'daily',
  'album',
  'analytics',
  'health',
  'settings',
];

export function getDefaultAllowedTabsForRole(role: MemberRole): AllowedTabCode[] {
  if (role === 'admin') {
    return ['daily', 'album', 'analytics', 'health', 'settings'];
  }
  if (role === 'collaborator') {
    return ['daily', 'album', 'analytics'];
  }
  return ['daily', 'album'];
}

export function normalizeAllowedTabs(raw: unknown, role: MemberRole): AllowedTabCode[] {
  if (role === 'admin') {
    return ['daily', 'album', 'analytics', 'health', 'settings'];
  }

  let tokens: string[] = [];
  if (Array.isArray(raw)) {
    tokens = raw.map((item) => String(item || '').trim().toLowerCase()).filter(Boolean);
  } else if (typeof raw === 'string') {
    const trimmed = raw.trim().toLowerCase();
    if (trimmed) {
      tokens = trimmed
        .split(/[\s,、;]+/)
        .map((s) => s.trim())
        .filter(Boolean);
    }
  }

  if (tokens.length === 0) {
    return getDefaultAllowedTabsForRole(role);
  }

  if (tokens.includes('all') || tokens.includes('全部')) {
    return ['daily', 'album', 'analytics', 'health'];
  }

  const normalizedSet = new Set<PrimaryAllowedTab>();
  for (const token of tokens) {
    const mapped = token === 'growth' ? 'health' : token;
    if (
      mapped === 'daily' ||
      mapped === 'album' ||
      mapped === 'analytics' ||
      mapped === 'health'
    ) {
      normalizedSet.add(mapped);
    }
  }

  const ordered = PRIMARY_ALLOWED_TABS.filter((code) => normalizedSet.has(code));
  return ordered.length > 0 ? ordered : getDefaultAllowedTabsForRole(role);
}

export function mapAllowedTabsToNavTabKeys(
  allowedTabs: AllowedTabCode[] | undefined,
  role: MemberRole
): TabKey[] {
  if (role === 'admin') {
    return ['daily', 'album', 'analytics', 'growth', 'family'];
  }
  const normalized = normalizeAllowedTabs(allowedTabs, role);
  const navTabs: TabKey[] = [];
  for (const code of normalized) {
    if (code === 'daily') navTabs.push('daily');
    else if (code === 'album') navTabs.push('album');
    else if (code === 'analytics') navTabs.push('analytics');
    else if (code === 'health') navTabs.push('growth');
  }
  if (navTabs.length === 0) {
    navTabs.push('daily', 'album');
  }
  navTabs.push('family');
  return navTabs;
}

export function createDefaultMembersList(): FamilyMember[] {
  const nowIso = new Date().toISOString();

  const presets: Array<{
    id: string;
    name: string;
    role: MemberRole;
    slug: string;
    adminNote?: string;
  }> = [
    { id: 'mem-mom', name: '媽媽', role: 'admin', slug: 'mom', adminNote: '主要管理員' },
    { id: 'mem-dad', name: '爸爸', role: 'admin', slug: 'dad', adminNote: '共同管理員' },
    { id: 'mem-agong', name: '阿公', role: 'viewer', slug: 'agong' },
    { id: 'mem-ama', name: '阿嬤', role: 'viewer', slug: 'ama' },
    { id: 'mem-waigong', name: '外公', role: 'viewer', slug: 'waigong' },
    { id: 'mem-waipo', name: '外婆', role: 'viewer', slug: 'waipo' },
    { id: 'mem-shushu', name: '叔叔', role: 'viewer', slug: 'shushu' },
    { id: 'mem-jiujiu', name: '舅舅', role: 'viewer', slug: 'jiujiu' },
    { id: 'mem-ayi', name: '阿姨', role: 'viewer', slug: 'ayi' },
    { id: 'mem-gugu', name: '姑姑', role: 'viewer', slug: 'gugu' },
  ];
  return presets.map((p) => {
    const prefix = p.role === 'admin' ? 'adm' : 'view';
    return {
      id: p.id,
      name: p.name,
      role: p.role,
      status: 'active',
      viewDaysLimit: null,
      allowedTabs: getDefaultAllowedTabsForRole(p.role),
      token: `${prefix}-${p.slug}-${generateInviteToken().slice(0, 8)}`,
      adminNote: p.adminNote,
      createdAt: nowIso,
    };
  });
}

function normalizeMemberRecord(raw: Partial<FamilyMember>, idx: number): FamilyMember {
  const role: MemberRole =
    raw.role === 'admin' || raw.role === 'viewer' || raw.role === 'collaborator'
      ? raw.role
      : 'collaborator';
  const rawDays = raw.viewDaysLimit;
  const parsedDays: ViewDaysLimit =
    role === 'admin' || rawDays === null || rawDays === undefined
      ? null
      : typeof rawDays === 'number' && Number.isFinite(rawDays) && rawDays > 0
        ? Math.round(rawDays)
        : null;
  const cleanName = (raw.name || '未命名成員').trim();
  return {
    id: raw.id || `mem-${idx + 1}`,
    name: cleanName,
    role,
    status: raw.status === 'disabled' ? 'disabled' : 'active',
    viewDaysLimit: parsedDays,
    allowedTabs: normalizeAllowedTabs(raw.allowedTabs, role),
    token: (raw.token || '').trim() || generateMemberToken(role, cleanName),
    adminNote: raw.adminNote,
    createdAt: raw.createdAt || new Date().toISOString(),
  };
}

function normalizePayload(raw: SyncPayload): SyncPayload {
  const primaryId = raw.profile?.id || raw.babies?.[0]?.id || 'baby-demo-1';
  const normalizedProfile = normalizeBabyProfile(raw.profile || {}, primaryId);

  const babies: BabyProfile[] =
    Array.isArray(raw.babies) && raw.babies.length > 0
      ? raw.babies.map((b, i) => {
          const norm = normalizeBabyProfile(b, i === 0 ? primaryId : `baby-${i + 1}`);
          if (i === 0 && !norm.avatarDataUrl && normalizedProfile.avatarDataUrl) {
            return { ...norm, avatarDataUrl: normalizedProfile.avatarDataUrl };
          }
          return norm;
        })
      : [normalizedProfile];

  const firstBabyId = babies[0].id;
  const rawMembers = Array.isArray(raw.members) && raw.members.length > 0 ? raw.members : null;
  // Upgrade untouched legacy 3-member demo seed to the new 10-member default roster (parents + 8 viewer relatives)
  const isUntouchedLegacy3Members =
    Boolean(raw.isDemoData) &&
    rawMembers !== null &&
    rawMembers.length === 3 &&
    rawMembers.some((m) => m.id === 'mem-mom') &&
    rawMembers.some((m) => m.id === 'mem-dad') &&
    rawMembers.some((m) => m.id === 'mem-nanny');

  const members: FamilyMember[] =
    rawMembers && !isUntouchedLegacy3Members
      ? rawMembers.map((m, idx) => normalizeMemberRecord(m, idx))
      : createDefaultMembersList();

  const defaultNote =
    raw.handoverNote !== undefined
      ? raw.handoverNote
      : '微紅屁屁請盡量水洗並擦屁屁膏，早晚交接辛苦了！';

  const handoverNotesByBaby: Record<string, HandoverNoteEntry> = {
    ...(raw.handoverNotesByBaby || {}),
  };
  if (!handoverNotesByBaby[firstBabyId]) {
    handoverNotesByBaby[firstBabyId] = {
      note: defaultNote,
      updatedBy: raw.handoverNoteUpdatedBy || '媽媽',
      updatedAt: raw.handoverNoteUpdatedAt,
    };
  }

  const vaccinesByBaby: Record<string, VaccineRecord[]> = {
    ...(raw.vaccinesByBaby || {}),
  };
  if (!vaccinesByBaby[firstBabyId]) {
    vaccinesByBaby[firstBabyId] =
      Array.isArray(raw.vaccines) && raw.vaccines.length > 0
        ? raw.vaccines
        : DEFAULT_TAIWAN_VACCINES.map((v) => ({ ...v }));
  }

  const normalizedLogs: DailyLogItem[] = Array.isArray(raw.logs)
    ? raw.logs.map((item) => {
        if (!item.photoDriveUrl) return item;
        const directUrl = resolveImageUrl(item.photoDriveUrl) || item.photoDriveUrl;
        if (directUrl === item.photoDriveUrl && !item.photoDataUrl) {
          return item;
        }
        const cleaned: DailyLogItem = { ...item, photoDriveUrl: directUrl };
        if (cleaned.photoDataUrl !== undefined) {
          delete cleaned.photoDataUrl;
        }
        return cleaned;
      })
    : [];

  return {
    ...raw,
    profile: babies[0],
    babies,
    logs: normalizedLogs,
    members,
    handoverNote: handoverNotesByBaby[firstBabyId].note,
    handoverNoteUpdatedBy: handoverNotesByBaby[firstBabyId].updatedBy,
    handoverNoteUpdatedAt: handoverNotesByBaby[firstBabyId].updatedAt,
    handoverNotesByBaby,
    vaccines: vaccinesByBaby[firstBabyId],
    vaccinesByBaby,
  };
}

export interface ParsedInviteLink {
  apiUrl: string | null;
  accessKey: string | null;
  inviteName?: string;
  inviteRole?: MemberRole;
  inviteRoleLabel?: string;
  session: InviteSession | null;
}

function parseRoleFromParam(rawRole: string | null): {
  role?: MemberRole;
  label?: string;
} {
  if (!rawRole) return {};
  const trimmed = rawRole.trim();
  const lower = trimmed.toLowerCase();
  if (lower === 'admin' || trimmed.includes('管理員')) {
    return { role: 'admin', label: '管理員' };
  }
  if (lower === 'collaborator' || trimmed.includes('協作') || trimmed.includes('可記錄')) {
    return { role: 'collaborator', label: '可記錄' };
  }
  if (lower === 'viewer' || trimmed.includes('檢視')) {
    return { role: 'viewer', label: '僅檢視' };
  }
  return { label: trimmed };
}

export function getRoleDisplayLabel(role: MemberRole): string {
  if (role === 'admin') return '管理員';
  if (role === 'collaborator') return '可記錄';
  return '僅檢視';
}

export function parseInviteLinkString(rawInput: string): ParsedInviteLink {
  const trimmed = rawInput.trim();
  if (!trimmed) return { apiUrl: null, accessKey: null, session: null };

  // Extract first http(s) URL if user pasted a full LINE message containing extra text
  const urlMatch = trimmed.match(/https?:\/\/[^\s]+/i);
  const candidate = urlMatch ? urlMatch[0] : trimmed;

  try {
    const parsed = new URL(candidate);
    const params = parsed.searchParams;
    const apiUrl =
      (params.get('inviteUrl') || params.get('api') || params.get('syncUrl') || '').trim() || null;
    const accessKey =
      (params.get('inviteKey') || params.get('key') || params.get('token') || '').trim() || null;
    const memberId = (params.get('memberId') || '').trim();
    const inviteName = (params.get('inviteName') || params.get('name') || '').trim() || undefined;
    const parsedRole = parseRoleFromParam(params.get('inviteRole') || params.get('role'));
    const rawDays = params.get('days');
    const parsedDaysNum = rawDays ? Number(rawDays) : NaN;
    const fallbackDays: ViewDaysLimit =
      Number.isFinite(parsedDaysNum) && parsedDaysNum > 0 ? Math.round(parsedDaysNum) : null;
    const rawTabs = params.get('tabs');
    const fallbackAllowedTabs: AllowedTabCode[] | undefined = rawTabs
      ? normalizeAllowedTabs(rawTabs, parsedRole.role || 'viewer')
      : undefined;

    const session: InviteSession | null =
      memberId && accessKey
        ? {
            memberId,
            token: accessKey,
            fallbackName: inviteName,
            fallbackRole: parsedRole.role,
            fallbackDays,
            fallbackAllowedTabs,
          }
        : null;

    // Fallback: if user pasted a direct GAS script URL without query params
    if (!apiUrl && parsed.hostname.includes('script.google.com')) {
      return { apiUrl: candidate, accessKey, session };
    }

    return {
      apiUrl,
      accessKey,
      inviteName,
      inviteRole: parsedRole.role,
      inviteRoleLabel: parsedRole.label,
      session,
    };
  } catch {
    return { apiUrl: null, accessKey: null, session: null };
  }
}

function readPendingWorkspaceInviteFromUrl(): PendingWorkspaceInvite | null {
  if (typeof window === 'undefined' || !window.location.search) return null;
  try {
    const params = new URLSearchParams(window.location.search);
    const inviteUrl = (params.get('inviteUrl') || '').trim();
    const inviteKey = (params.get('inviteKey') || '').trim();
    if (!inviteUrl || !inviteKey || !isValidGasUrl(inviteUrl)) {
      return null;
    }
    const inviteName = (params.get('inviteName') || '').trim() || '寶寶';
    const parsedRole = parseRoleFromParam(params.get('inviteRole'));
    const role: MemberRole = parsedRole.role || 'viewer';
    const inviteRoleLabel = parsedRole.label || getRoleDisplayLabel(role);
    return {
      inviteUrl,
      inviteKey,
      inviteName,
      inviteRole: role,
      inviteRoleLabel,
    };
  } catch {
    return null;
  }
}

function readLegacyInviteParamsFromUrl(): {
  session: InviteSession | null;
  syncUrl: string | null;
  syncKey: string | null;
} {
  if (typeof window === 'undefined' || !window.location.search) {
    return { session: null, syncUrl: null, syncKey: null };
  }
  const params = new URLSearchParams(window.location.search);
  // New v2.5.0 invite flow (?inviteUrl=...&inviteKey=...) is handled via confirmation modal, not silent overwrite
  if (params.get('inviteUrl') && params.get('inviteKey')) {
    return { session: null, syncUrl: null, syncKey: null };
  }
  const parsed = parseInviteLinkString(window.location.href);
  return {
    session: parsed.session,
    syncUrl: parsed.apiUrl,
    syncKey: parsed.accessKey,
  };
}

function loadInitialWorkspacesAndMigrate(): {
  workspaces: SavedWorkspace[];
  activeWorkspaceId: string;
} {
  const stored = safeReadJson<SavedWorkspace[] | null>(STORAGE_KEYS.WORKSPACES, null);
  if (Array.isArray(stored) && stored.length > 0) {
    const valid = stored.filter((w) => w && typeof w.id === 'string' && w.id.trim().length > 0);
    if (valid.length > 0) {
      let activeId = DEFAULT_WORKSPACE_ID;
      try {
        const savedActive = localStorage.getItem(STORAGE_KEYS.ACTIVE_WORKSPACE_ID) || '';
        activeId = valid.some((w) => w.id === savedActive) ? savedActive : valid[0].id;
      } catch {
        activeId = valid[0].id;
      }
      return { workspaces: valid, activeWorkspaceId: activeId };
    }
  }

  // Seamless migration from single-workspace legacy localStorage into DEFAULT_WORKSPACE_ID
  let legacyGas = '';
  let legacyKey = '';
  let legacyActiveBaby = '';
  try {
    legacyGas = (localStorage.getItem(STORAGE_KEYS.GAS_URL) || '').trim();
    legacyKey = (localStorage.getItem(STORAGE_KEYS.SYNC_KEY) || '').trim();
    legacyActiveBaby = (localStorage.getItem(STORAGE_KEYS.ACTIVE_BABY_ID) || '').trim();
  } catch {
    // ignore
  }
  const legacyData = safeReadJson<SyncPayload | null>(STORAGE_KEYS.DATA, null);
  const legacyQueue = safeReadJson<OfflineQueueItem[]>(STORAGE_KEYS.OFFLINE_QUEUE, []);
  const legacyCloudMember = safeReadJson<FamilyMember | null>(STORAGE_KEYS.CLOUD_MEMBER, null);
  const legacyInviteSession = safeReadJson<InviteSession | null>(STORAGE_KEYS.INVITE_SESSION, null);

  const defaultLabel =
    legacyData?.profile?.name?.trim() ||
    (isValidGasUrl(legacyGas) ? '我的寶寶空間' : '小知知');

  const defaultWorkspace: SavedWorkspace = {
    id: DEFAULT_WORKSPACE_ID,
    label: defaultLabel,
    gasUrl: legacyGas,
    accessKey: legacyKey,
    role: legacyCloudMember?.role || 'admin',
    lastSyncedAt: legacyData?.updatedAt || null,
  };

  try {
    if (legacyData && legacyData.profile && Array.isArray(legacyData.logs)) {
      persistWorkspaceDataSafe(DEFAULT_WORKSPACE_ID, legacyData, [DEFAULT_WORKSPACE_ID]);
    }
    if (legacyQueue.length > 0) {
      localStorage.setItem(wsQueueKey(DEFAULT_WORKSPACE_ID), JSON.stringify(legacyQueue));
    }
    if (legacyCloudMember) {
      localStorage.setItem(
        wsCloudMemberKey(DEFAULT_WORKSPACE_ID),
        JSON.stringify(legacyCloudMember)
      );
    }
    if (legacyActiveBaby) {
      localStorage.setItem(wsActiveBabyKey(DEFAULT_WORKSPACE_ID), legacyActiveBaby);
    }
    if (legacyInviteSession) {
      localStorage.setItem(
        wsInviteSessionKey(DEFAULT_WORKSPACE_ID),
        JSON.stringify(legacyInviteSession)
      );
    }
    localStorage.setItem(STORAGE_KEYS.WORKSPACES, JSON.stringify([defaultWorkspace]));
    localStorage.setItem(STORAGE_KEYS.ACTIVE_WORKSPACE_ID, DEFAULT_WORKSPACE_ID);
  } catch {
    // ignore storage errors
  }

  return { workspaces: [defaultWorkspace], activeWorkspaceId: DEFAULT_WORKSPACE_ID };
}

function loadCachedWorkspacePayload(
  wsId: string,
  boundGasUrl: string,
  allWorkspaceIds: string[]
): SyncPayload {
  const saved =
    safeReadJson<SyncPayload | null>(wsDataKey(wsId), null) ||
    (wsId === DEFAULT_WORKSPACE_ID
      ? safeReadJson<SyncPayload | null>(STORAGE_KEYS.DATA, null)
      : null);

  const hasBoundCloud = isValidGasUrl(boundGasUrl);

  // Cloud-bound mode: strictly disable Demo Mode generator; archive any leftover demo payload
  if (hasBoundCloud) {
    if (saved && saved.profile && Array.isArray(saved.logs) && !isDemoPayload(saved)) {
      return normalizePayload({ ...saved, isDemoData: false });
    }
    if (saved && isDemoPayload(saved)) {
      archiveDemoPayloadToStorage(saved);
      try {
        localStorage.removeItem(wsQueueKey(wsId));
        if (wsId === DEFAULT_WORKSPACE_ID) {
          localStorage.removeItem(STORAGE_KEYS.OFFLINE_QUEUE);
        }
      } catch {
        // ignore
      }
    }
    const cleanEmpty = normalizePayload(createEmptyCloudPayload());
    persistWorkspaceDataSafe(wsId, cleanEmpty, allWorkspaceIds);
    return cleanEmpty;
  }

  // Local Demo Mode (no cloud URL bound)
  const isUntouchedLegacyDemo =
    saved &&
    saved.profile?.id === 'baby-demo-1' &&
    saved.profile?.name === '小栗子' &&
    (!saved.babies || saved.babies.length === 1);

  if (saved && saved.profile && Array.isArray(saved.logs) && !isUntouchedLegacyDemo) {
    const normalized = normalizePayload(saved);
    const upgradeDemoSupps = (b: BabyProfile): BabyProfile => {
      const isOldDefault =
        b.id === 'baby-demo-1' &&
        b.dailySupplements.length === 2 &&
        b.dailySupplements[0] === '維生素 D3' &&
        b.dailySupplements[1] === '益生菌' &&
        (!b.supplementReminders || Object.keys(b.supplementReminders).length === 0);
      if (!isOldDefault) return b;
      return {
        ...b,
        dailySupplements: ['寶乖亞 D3 益生菌'],
        supplementReminders: {
          '寶乖亞 D3 益生菌': { enabled: false, timeHHMM: '10:00' },
        },
      };
    };
    const upgradedBabies = (normalized.babies || [normalized.profile]).map(upgradeDemoSupps);
    return {
      ...normalized,
      profile: upgradedBabies[0],
      babies: upgradedBabies,
      isDemoData: true,
    };
  }

  const demo = normalizePayload(createDemoData());
  persistWorkspaceDataSafe(wsId, demo, allWorkspaceIds);
  return demo;
}

export function useBabyStore(options?: {
  pauseBackgroundSync?: boolean;
  onCloudPullData?: (
    logs: DailyLogItem[],
    info: { isReset: boolean; workspaceId: string }
  ) => void;
  onLocalCommentsSaved?: (commentIds: string[], workspaceId: string) => void;
}) {
  const isOnline = useOnlineStatus();
  const pauseBackgroundSyncRef = useRef(Boolean(options?.pauseBackgroundSync));
  pauseBackgroundSyncRef.current = Boolean(options?.pauseBackgroundSync);
  const onCloudPullDataRef = useRef(options?.onCloudPullData);
  onCloudPullDataRef.current = options?.onCloudPullData;
  const onLocalCommentsSavedRef = useRef(options?.onLocalCommentsSaved);
  onLocalCommentsSavedRef.current = options?.onLocalCommentsSaved;

  // Boot multi-workspace registry + migrate any legacy single-space configuration
  const initialWsBoot = useMemo(() => loadInitialWorkspacesAndMigrate(), []);
  // Check URL query params for legacy invite auto-login vs v2.5.0 confirmation invite modal
  const initialLegacyUrlInvite = useMemo(() => readLegacyInviteParamsFromUrl(), []);
  const [pendingWorkspaceInvite, setPendingWorkspaceInvite] =
    useState<PendingWorkspaceInvite | null>(() => readPendingWorkspaceInviteFromUrl());

  const [savedWorkspaces, setSavedWorkspaces] = useState<SavedWorkspace[]>(
    () => initialWsBoot.workspaces
  );
  const [activeWorkspaceId, setActiveWorkspaceId] = useState<string>(
    () => initialWsBoot.activeWorkspaceId
  );

  const savedWorkspacesRef = useRef(savedWorkspaces);
  savedWorkspacesRef.current = savedWorkspaces;
  const activeWorkspaceIdRef = useRef(activeWorkspaceId);
  activeWorkspaceIdRef.current = activeWorkspaceId;

  const activeWorkspace = useMemo(
    () =>
      savedWorkspaces.find((w) => w.id === activeWorkspaceId) ||
      savedWorkspaces[0] || {
        id: DEFAULT_WORKSPACE_ID,
        label: '小知知',
        gasUrl: '',
        accessKey: '',
        role: 'admin' as MemberRole,
      },
    [savedWorkspaces, activeWorkspaceId]
  );

  const [gasUrl, setGasUrlState] = useState<string>(() => {
    if (initialLegacyUrlInvite.syncUrl && isValidGasUrl(initialLegacyUrlInvite.syncUrl)) {
      try {
        localStorage.setItem(STORAGE_KEYS.GAS_URL, initialLegacyUrlInvite.syncUrl);
      } catch {
        // ignore
      }
      return initialLegacyUrlInvite.syncUrl;
    }
    return activeWorkspace.gasUrl || '';
  });

  const [syncKey, setSyncKeyState] = useState<string>(() => {
    if (initialLegacyUrlInvite.syncKey) {
      try {
        localStorage.setItem(STORAGE_KEYS.SYNC_KEY, initialLegacyUrlInvite.syncKey);
      } catch {
        // ignore
      }
      return initialLegacyUrlInvite.syncKey;
    }
    return activeWorkspace.accessKey || '';
  });

  const [data, setData] = useState<SyncPayload>(() =>
    loadCachedWorkspacePayload(
      initialWsBoot.activeWorkspaceId,
      initialLegacyUrlInvite.syncUrl || activeWorkspace.gasUrl || '',
      initialWsBoot.workspaces.map((w) => w.id)
    )
  );

  const [geminiApiKey, setGeminiApiKeyState] = useState<string>(() => {
    try {
      return localStorage.getItem(STORAGE_KEYS.GEMINI_KEY) || '';
    } catch {
      return '';
    }
  });

  const [inviteSession, setInviteSessionState] = useState<InviteSession | null>(() => {
    if (initialLegacyUrlInvite.session) {
      try {
        localStorage.setItem(
          wsInviteSessionKey(initialWsBoot.activeWorkspaceId),
          JSON.stringify(initialLegacyUrlInvite.session)
        );
      } catch {
        // ignore
      }
      return initialLegacyUrlInvite.session;
    }
    return safeReadJson<InviteSession | null>(
      wsInviteSessionKey(initialWsBoot.activeWorkspaceId),
      null
    );
  });

  const [cloudMember, setCloudMemberState] = useState<FamilyMember | null>(() =>
    safeReadJson<FamilyMember | null>(wsCloudMemberKey(initialWsBoot.activeWorkspaceId), null)
  );

  const [activeBabyId, setActiveBabyIdState] = useState<string>(() => {
    try {
      const saved = localStorage.getItem(wsActiveBabyKey(initialWsBoot.activeWorkspaceId));
      if (saved) return saved;
    } catch {
      // ignore
    }
    return data.babies?.[0]?.id || data.profile?.id || 'baby-demo-1';
  });

  const [caregiver, setCaregiverState] = useState<string>(() => {
    try {
      return localStorage.getItem(STORAGE_KEYS.CAREGIVER) || '媽媽';
    } catch {
      return '媽媽';
    }
  });

  const [customCaregivers, setCustomCaregiversState] = useState<string[]>(() =>
    safeReadJson<string[]>(STORAGE_KEYS.CUSTOM_CAREGIVERS, [])
  );

  const [offlineQueue, setOfflineQueue] = useState<OfflineQueueItem[]>(() =>
    safeReadJson<OfflineQueueItem[]>(wsQueueKey(initialWsBoot.activeWorkspaceId), [])
  );

  const [activeSleep, setActiveSleepState] = useState<ActiveSleepSession | null>(() =>
    safeReadJson<ActiveSleepSession | null>(STORAGE_KEYS.ACTIVE_SLEEP, null)
  );

  const [syncStatus, setSyncStatus] = useState<SyncStatus>(() => {
    if (!isValidGasUrl(gasUrl)) return 'demo';
    const queue = safeReadJson<OfflineQueueItem[]>(
      wsQueueKey(initialWsBoot.activeWorkspaceId),
      []
    );
    return queue.length > 0 ? 'offline_pending' : 'synced';
  });

  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(
    () => activeWorkspace.lastSyncedAt || null
  );
  const [syncError, setSyncError] = useState<string | null>(null);

  const dataRef = useRef(data);
  dataRef.current = data;

  const gasUrlRef = useRef(gasUrl);
  gasUrlRef.current = gasUrl;

  const syncKeyRef = useRef(syncKey);
  syncKeyRef.current = syncKey;

  const offlineQueueRef = useRef(offlineQueue);
  offlineQueueRef.current = offlineQueue;

  const isSyncingRef = useRef(false);
  const pendingPushSnapshotRef = useRef<{
    snapshot: SyncPayload;
    urlOverride?: string;
    keyOverride?: string;
  } | null>(null);
  const mutationEpochRef = useRef(0);
  const lastBackgroundPullAtRef = useRef(0);

  const babies = useMemo(() => data.babies || [data.profile], [data.babies, data.profile]);
  const primaryBabyId = babies[0].id;

  const activeBaby = useMemo(() => {
    return babies.find((b) => b.id === activeBabyId) || babies[0];
  }, [babies, activeBabyId]);

  const members = useMemo(() => data.members || [], [data.members]);

  const quickTags = useMemo<Record<QuickTagCategory, string[]>>(() => {
    const custom = data.customQuickTags || {};
    return {
      milk_brand: custom.milk_brand ?? DEFAULT_QUICK_TAGS.milk_brand,
      milk_note: custom.milk_note ?? DEFAULT_QUICK_TAGS.milk_note,
      solid_food: custom.solid_food ?? DEFAULT_QUICK_TAGS.solid_food,
      solid_note: custom.solid_note ?? DEFAULT_QUICK_TAGS.solid_note,
      medicine_item: custom.medicine_item ?? DEFAULT_QUICK_TAGS.medicine_item,
      symptom_tag: custom.symptom_tag ?? DEFAULT_QUICK_TAGS.symptom_tag,
      bath_note: custom.bath_note ?? DEFAULT_QUICK_TAGS.bath_note,
      diaper_note: custom.diaper_note ?? DEFAULT_QUICK_TAGS.diaper_note,
    };
  }, [data.customQuickTags]);

  // Resolve active member permissions from inviteSession, matching syncKey in members, or cloudMember from GAS doGet
  const resolvedInvite = useMemo(() => {
    const cleanSyncKey = syncKey.trim();
    const matchedCloudMember =
      cloudMember && (!cleanSyncKey || cloudMember.token === cleanSyncKey) ? cloudMember : null;

    if (inviteSession) {
      const matched =
        members.find((m) => m.id === inviteSession.memberId) ||
        members.find((m) => m.token === inviteSession.token) ||
        (matchedCloudMember && matchedCloudMember.token === inviteSession.token
          ? matchedCloudMember
          : null);

      if (matched) {
        const tokenValid = matched.token === inviteSession.token;
        const disabled = !tokenValid || matched.status === 'disabled';
        return {
          isInviteMode: true,
          member: matched,
          isDisabled: disabled,
          role: matched.role,
          viewDaysLimit: matched.role === 'admin' ? null : matched.viewDaysLimit,
          allowedTabs: normalizeAllowedTabs(matched.allowedTabs, matched.role),
          effectiveName: matched.name,
        };
      }

      const hasLocalMembers = members.length > 0 && !isValidGasUrl(gasUrl);
      if (hasLocalMembers && !inviteSession.fallbackName) {
        return {
          isInviteMode: true,
          member: null,
          isDisabled: true,
          role: 'viewer' as MemberRole,
          viewDaysLimit: 7 as ViewDaysLimit,
          allowedTabs: getDefaultAllowedTabsForRole('viewer'),
          effectiveName: '受邀成員',
        };
      }

      const fallbackRole = inviteSession.fallbackRole || 'viewer';
      return {
        isInviteMode: true,
        member: null,
        isDisabled: false,
        role: fallbackRole,
        viewDaysLimit:
          fallbackRole === 'admin'
            ? null
            : inviteSession.fallbackDays !== undefined
              ? inviteSession.fallbackDays
              : null,
        allowedTabs: normalizeAllowedTabs(inviteSession.fallbackAllowedTabs, fallbackRole),
        effectiveName: inviteSession.fallbackName || '受邀成員',
      };
    }

    // Even without URL inviteSession, detect member role/identity when bound to cloud with a specific token
    if (isValidGasUrl(gasUrl) && cleanSyncKey) {
      const matchedByKey =
        members.find((m) => m.token === cleanSyncKey) || matchedCloudMember;
      if (matchedByKey) {
        return {
          isInviteMode: false,
          member: matchedByKey,
          isDisabled: matchedByKey.status === 'disabled',
          role: matchedByKey.role,
          viewDaysLimit: matchedByKey.role === 'admin' ? null : matchedByKey.viewDaysLimit,
          allowedTabs: normalizeAllowedTabs(matchedByKey.allowedTabs, matchedByKey.role),
          effectiveName: matchedByKey.role === 'admin' ? caregiver : matchedByKey.name,
        };
      }
    }

    return {
      isInviteMode: false,
      member: null as FamilyMember | null,
      isDisabled: false,
      role: 'admin' as MemberRole,
      viewDaysLimit: null as ViewDaysLimit,
      allowedTabs: getDefaultAllowedTabsForRole('admin'),
      effectiveName: caregiver,
    };
  }, [inviteSession, members, caregiver, gasUrl, syncKey, cloudMember]);

  const effectiveCaregiver = resolvedInvite.effectiveName;
  const currentRole: MemberRole = resolvedInvite.role;
  const currentMemberId: string = resolvedInvite.member?.id || (currentRole === 'admin' ? 'admin' : '');
  const viewDaysLimit: ViewDaysLimit = resolvedInvite.viewDaysLimit;
  const allowedTabs: AllowedTabCode[] = resolvedInvite.allowedTabs;
  const allowedNavTabs = useMemo(
    () => mapAllowedTabsToNavTabKeys(allowedTabs, currentRole),
    [allowedTabs, currentRole]
  );
  const currentRoleRef = useRef<MemberRole>(currentRole);
  currentRoleRef.current = currentRole;

  const minAllowedDateKey = useMemo(() => {
    if (viewDaysLimit === null) return null;
    const todayKey = toLocalDateKey(new Date());
    return shiftDateKey(todayKey, -(viewDaysLimit - 1));
  }, [viewDaysLimit]);

  // Filter logs/growth/vaccines/medical by active baby AND collaborator viewDaysLimit
  const activeBabyLogs = useMemo(() => {
    const forBaby = data.logs.filter((l) => (l.babyId || primaryBabyId) === activeBaby.id);
    if (!minAllowedDateKey) return forBaby;
    const cutoffMs = new Date(`${minAllowedDateKey}T00:00:00`).getTime();
    return forBaby.filter((l) => new Date(l.timestamp).getTime() >= cutoffMs);
  }, [data.logs, activeBaby.id, primaryBabyId, minAllowedDateKey]);

  const activeBabyGrowth = useMemo(
    () => data.growth.filter((g) => (g.babyId || primaryBabyId) === activeBaby.id),
    [data.growth, activeBaby.id, primaryBabyId]
  );

  const activeBabyMedical = useMemo(
    () => data.medical.filter((m) => (m.babyId || primaryBabyId) === activeBaby.id),
    [data.medical, activeBaby.id, primaryBabyId]
  );

  const activeBabyVaccines = useMemo(() => {
    const map = data.vaccinesByBaby || {};
    if (map[activeBaby.id]) return map[activeBaby.id];
    if (activeBaby.id === primaryBabyId) return data.vaccines;
    return DEFAULT_TAIWAN_VACCINES.map((v) => ({ ...v }));
  }, [data.vaccinesByBaby, data.vaccines, activeBaby.id, primaryBabyId]);

  const activeHandover: HandoverNoteEntry = useMemo(() => {
    const map = data.handoverNotesByBaby || {};
    if (map[activeBaby.id]) return map[activeBaby.id];
    if (activeBaby.id === primaryBabyId) {
      return {
        note: data.handoverNote ?? '',
        updatedBy: data.handoverNoteUpdatedBy,
        updatedAt: data.handoverNoteUpdatedAt,
      };
    }
    return { note: '' };
  }, [
    data.handoverNotesByBaby,
    data.handoverNote,
    data.handoverNoteUpdatedBy,
    data.handoverNoteUpdatedAt,
    activeBaby.id,
    primaryBabyId,
  ]);

  const updateWorkspaceRecord = useCallback(
    (wsId: string, patch: Partial<SavedWorkspace>) => {
      setSavedWorkspaces((prev) => {
        const next = prev.map((w) => (w.id === wsId ? { ...w, ...patch } : w));
        savedWorkspacesRef.current = next;
        try {
          localStorage.setItem(STORAGE_KEYS.WORKSPACES, JSON.stringify(next));
        } catch {
          // ignore
        }
        return next;
      });
    },
    []
  );

  const persistData = useCallback((next: SyncPayload, wsIdOverride?: string) => {
    const targetWsId = wsIdOverride || activeWorkspaceIdRef.current;
    persistWorkspaceDataSafe(
      targetWsId,
      next,
      savedWorkspacesRef.current.map((w) => w.id)
    );
  }, []);

  const persistQueue = useCallback((nextQueue: OfflineQueueItem[], wsIdOverride?: string) => {
    const targetWsId = wsIdOverride || activeWorkspaceIdRef.current;
    setOfflineQueue(nextQueue);
    try {
      localStorage.setItem(wsQueueKey(targetWsId), JSON.stringify(nextQueue));
    } catch {
      // ignore
    }
  }, []);

  const pushSnapshotToCloud = useCallback(
    async (
      snapshot: SyncPayload,
      urlOverride?: string,
      keyOverride?: string
    ): Promise<boolean> => {
      const targetUrl = (urlOverride ?? gasUrlRef.current).trim();
      const targetKey = (keyOverride ?? syncKeyRef.current).trim();
      if (!isValidGasUrl(targetUrl)) {
        setSyncStatus('demo');
        return false;
      }

      // Hard guard: never upload Demo Mode records or queue them as offline pending sync
      if (snapshot.isDemoData && snapshot.logs.every(isDemoLogItem) && snapshot.logs.length > 0) {
        return false;
      }
      const sanitizedSnapshot = stripDemoRecordsFromSnapshot(snapshot);

      if (!navigator.onLine) {
        const queued: OfflineQueueItem = {
          id: `q-${Date.now()}`,
          action: 'sync_all',
          payload: { updatedAt: sanitizedSnapshot.updatedAt },
          createdAt: new Date().toISOString(),
        };
        persistQueue([queued]);
        setSyncStatus('offline_pending');
        setSyncError('目前離線，已暫存待連線後自動補傳');
        return false;
      }

      // Strict In-flight Lock: never stack concurrent fetches; coalesce latest write for after unlock
      if (isSyncingRef.current) {
        pendingPushSnapshotRef.current = {
          snapshot: sanitizedSnapshot,
          urlOverride,
          keyOverride,
        };
        return false;
      }

      isSyncingRef.current = true;
      setSyncStatus('syncing');
      setSyncError(null);
      const pendingPhotoLogIds = new Set(
        sanitizedSnapshot.logs
          .filter((l) => Boolean(l.photoDataUrl && !l.photoDriveUrl))
          .map((l) => l.id)
      );
      try {
        const res = await fetch(targetUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'text/plain;charset=utf-8' },
          body: JSON.stringify({
            action: 'save_snapshot',
            key: targetKey || undefined,
            token: targetKey || undefined,
            snapshot: sanitizedSnapshot,
          }),
        });
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }
        const json = await res.json();
        if (json && json.ok === false) {
          throw new Error(json.error || '試算表寫入失敗');
        }

        // If GAS returned uploaded Google Drive URLs or merged latest cloud comments, immediately apply locally
        const uploadedMap =
          json && json.uploadedPhotos && typeof json.uploadedPhotos === 'object'
            ? (json.uploadedPhotos as Record<string, string>)
            : null;
        const mergedCommentsMap =
          json && json.mergedCommentsByLogId && typeof json.mergedCommentsByLogId === 'object'
            ? (json.mergedCommentsByLogId as Record<string, PhotoComment[]>)
            : null;

        if (
          (uploadedMap && Object.keys(uploadedMap).length > 0) ||
          (mergedCommentsMap && Object.keys(mergedCommentsMap).length > 0)
        ) {
          setData((curr) => {
            let changed = false;
            const nextLogs = curr.logs.map((l) => {
              let nextLog = l;
              const rawUrl = uploadedMap?.[l.id];
              if (rawUrl) {
                const directUrl = resolveImageUrl(rawUrl) || rawUrl;
                if (l.photoDriveUrl !== directUrl || l.photoDataUrl) {
                  changed = true;
                  nextLog = { ...nextLog, photoDriveUrl: directUrl };
                  if (pendingPhotoLogIds.has(l.id) || nextLog.photoDataUrl) {
                    delete nextLog.photoDataUrl;
                  }
                }
              }
              const mergedComments = mergedCommentsMap?.[l.id];
              if (Array.isArray(mergedComments)) {
                const prevJson = JSON.stringify(nextLog.comments || []);
                const nextJson = JSON.stringify(mergedComments);
                if (prevJson !== nextJson) {
                  changed = true;
                  nextLog = { ...nextLog, comments: mergedComments };
                }
              }
              return nextLog;
            });
            if (!changed) return curr;
            const updated: SyncPayload = { ...curr, logs: nextLogs };
            dataRef.current = updated;
            persistData(updated);
            return updated;
          });
        }

        persistQueue([]);
        setSyncStatus('synced');
        const syncedIso = new Date().toISOString();
        setLastSyncedAt(syncedIso);
        updateWorkspaceRecord(activeWorkspaceIdRef.current, { lastSyncedAt: syncedIso });
        return true;
      } catch (err) {
        const queued: OfflineQueueItem = {
          id: `q-${Date.now()}`,
          action: 'sync_all',
          payload: { updatedAt: sanitizedSnapshot.updatedAt },
          createdAt: new Date().toISOString(),
        };
        persistQueue([queued]);
        setSyncStatus('offline_pending');
        setSyncError(err instanceof Error ? err.message : '無法連線至 Google 試算表');
        return false;
      } finally {
        isSyncingRef.current = false;
        const nextPending = pendingPushSnapshotRef.current;
        if (nextPending) {
          pendingPushSnapshotRef.current = null;
          queueMicrotask(() => {
            void pushSnapshotToCloud(
              nextPending.snapshot,
              nextPending.urlOverride,
              nextPending.keyOverride
            );
          });
        }
      }
    },
    [persistData, persistQueue, updateWorkspaceRecord]
  );

  const pullFromCloud = useCallback(
    async (
      urlOverride?: string,
      keyOverride?: string,
      options?: { silent?: boolean; forcePurgeDemo?: boolean; workspaceId?: string }
    ): Promise<{ ok: boolean; message: string }> => {
      const silent = Boolean(options?.silent);
      const forcePurgeDemo = Boolean(options?.forcePurgeDemo);
      const targetWsId = options?.workspaceId || activeWorkspaceIdRef.current;
      const targetUrl = (urlOverride ?? gasUrlRef.current).trim();
      const targetKey = (keyOverride ?? syncKeyRef.current).trim();
      if (!isValidGasUrl(targetUrl)) {
        return { ok: false, message: '請先輸入有效的 https:// 網頁應用程式網址' };
      }

      if (!navigator.onLine) {
        if (!silent) {
          setSyncStatus('offline_pending');
        }
        return { ok: false, message: '目前處於離線狀態，無法拉取雲端資料' };
      }

      // Skip silent background pulls while the user has an edit modal open so form fields are never disrupted
      if (silent && pauseBackgroundSyncRef.current) {
        return {
          ok: true,
          message: '編輯彈窗開啟中，暫停背景同步覆蓋',
        };
      }

      // Strict In-flight Lock: skip overlapping pull while any pull/push is already in progress
      if (isSyncingRef.current) {
        return {
          ok: true,
          message: silent ? '同步進行中，略過本次輪詢' : '雲端同步進行中，請稍候',
        };
      }

      const startedEpoch = mutationEpochRef.current;
      isSyncingRef.current = true;
      if (!silent) {
        setSyncStatus('syncing');
        setSyncError(null);
      }

      let initEmptyPayloadAfterUnlock: SyncPayload | null = null;

      try {
        const fetchUrl = new URL(targetUrl);
        if (targetKey) {
          fetchUrl.searchParams.set('key', targetKey);
        }
        fetchUrl.searchParams.set('_t', String(Date.now()));
        const res = await fetch(fetchUrl.toString(), { method: 'GET' });
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }
        const json = await res.json();
        if (!json || json.ok === false) {
          throw new Error(json?.error || '回傳格式錯誤，請確認 GAS 程式碼與金鑰');
        }

        // Discard stale response if user switched to another workspace while GET was in flight
        if (activeWorkspaceIdRef.current !== targetWsId) {
          return { ok: true, message: '已切換寶寶空間，略過舊空間回應' };
        }

        // Guard against overwriting newer local edits or an actively open edit modal while GET was in flight
        if (
          !forcePurgeDemo &&
          (mutationEpochRef.current !== startedEpoch ||
            pendingPushSnapshotRef.current ||
            (silent && pauseBackgroundSyncRef.current))
        ) {
          return { ok: true, message: '偵測到本機正在編輯或有較新變更，已保留目前畫面' };
        }

        // Persist verified member identity returned by GAS doGet (crucial for viewer/collaborator devices)
        let normalizedCloudMember: FamilyMember | null = null;
        if (json.member && typeof json.member === 'object') {
          normalizedCloudMember = normalizeMemberRecord(json.member as Partial<FamilyMember>, 0);
          setCloudMemberState(normalizedCloudMember);
          try {
            localStorage.setItem(
              wsCloudMemberKey(targetWsId),
              JSON.stringify(normalizedCloudMember)
            );
          } catch {
            // ignore
          }
        }

        const rawPulledMembers =
          Array.isArray(json.data?.members) && json.data.members.length > 0
            ? (json.data.members as Partial<FamilyMember>[])
            : Array.isArray(json.members) && json.members.length > 0
              ? (json.members as Partial<FamilyMember>[])
              : null;

        const pulledSheetMembers: FamilyMember[] | null = rawPulledMembers
          ? rawPulledMembers.map((m, i) => normalizeMemberRecord(m, i))
          : normalizedCloudMember && normalizedCloudMember.role !== 'admin'
            ? [normalizedCloudMember]
            : null;

        // Auto-archive & purge any local Demo Mode data the moment cloud connection succeeds!
        const hadLocalDemo = isDemoPayload(dataRef.current);
        if (hadLocalDemo) {
          archiveDemoPayloadToStorage(dataRef.current);
          pendingPushSnapshotRef.current = null;
          persistQueue([], targetWsId);
          try {
            const rawSleep = safeReadJson<ActiveSleepSession | null>(STORAGE_KEYS.ACTIVE_SLEEP, null);
            if (rawSleep && rawSleep.babyId === 'baby-demo-1') {
              setActiveSleepState(null);
              localStorage.removeItem(STORAGE_KEYS.ACTIVE_SLEEP);
            }
          } catch {
            // ignore
          }
        }

        if (json.data && json.data.profile && Array.isArray(json.data.logs)) {
          let cloudData = normalizePayload({
            ...(json.data as SyncPayload),
            ...(pulledSheetMembers ? { members: pulledSheetMembers } : {}),
            isDemoData: false,
          });

          // If user explicitly triggered rescue purge, also filter any previously-leaked demo logs
          let strippedLegacyCloudDemo = false;
          if (forcePurgeDemo && cloudData.logs.some(isDemoLogItem)) {
            cloudData = stripDemoRecordsFromSnapshot(cloudData);
            strippedLegacyCloudDemo = true;
          }

          const hasChanged =
            hadLocalDemo ||
            forcePurgeDemo ||
            JSON.stringify(cloudData) !== JSON.stringify(dataRef.current);

          if (hasChanged) {
            dataRef.current = cloudData;
            setData(cloudData);
            persistData(cloudData, targetWsId);
            const validBabies = cloudData.babies || [cloudData.profile];
            if (validBabies[0]) {
              setActiveBabyIdState((curr) =>
                validBabies.some((b) => b.id === curr) ? curr : validBabies[0].id
              );
              try {
                const storedActive = localStorage.getItem(wsActiveBabyKey(targetWsId));
                if (!storedActive || !validBabies.some((b) => b.id === storedActive)) {
                  localStorage.setItem(wsActiveBabyKey(targetWsId), validBabies[0].id);
                }
              } catch {
                // ignore
              }
            }
          }
          if (offlineQueueRef.current.length > 0) {
            persistQueue([], targetWsId);
          }
          const syncedIso = new Date().toISOString();
          setSyncStatus('synced');
          setLastSyncedAt(syncedIso);
          setSyncError(null);

          // Keep workspace switcher metadata (label, role, lastSyncedAt) fresh
          const currWs = savedWorkspacesRef.current.find((w) => w.id === targetWsId);
          const inferredRole: MemberRole =
            normalizedCloudMember?.role ||
            (pulledSheetMembers?.find((m) => m.token === targetKey)?.role) ||
            currWs?.role ||
            'admin';
          const cloudBabyName = cloudData.profile?.name?.trim();
          const shouldAutoLabel =
            cloudBabyName &&
            (!currWs?.label ||
              currWs.label === '我的寶寶空間' ||
              currWs.label === '小知知' ||
              currWs.label === '寶寶');
          updateWorkspaceRecord(targetWsId, {
            role: inferredRole,
            lastSyncedAt: syncedIso,
            ...(shouldAutoLabel ? { label: cloudBabyName } : {}),
          });

          // Notify collaboration watcher (silent watermark reset on first bind / demo purge)
          onCloudPullDataRef.current?.(cloudData.logs, {
            isReset: hadLocalDemo || forcePurgeDemo,
            workspaceId: targetWsId,
          });

          if (strippedLegacyCloudDemo) {
            initEmptyPayloadAfterUnlock = cloudData;
            return {
              ok: true,
              message: '已清空體驗假資料，並完成雲端正式資料同步！',
            };
          }
          return {
            ok: true,
            message: hadLocalDemo
              ? '連線成功！已自動封存並清空體驗資料，載入雲端正式紀錄！'
              : '連線成功，已同步最新雲端紀錄！',
          };
        } else {
          // Brand-new / empty Google Sheet: NEVER push Demo Mode fake data!
          // Always initialize a spotless empty production payload (logs: []) preserving Members tab if present
          const cleanEmpty = normalizePayload({
            ...createEmptyCloudPayload(),
            ...(pulledSheetMembers ? { members: pulledSheetMembers } : {}),
          });
          dataRef.current = cleanEmpty;
          setData(cleanEmpty);
          onCloudPullDataRef.current?.([], { isReset: true, workspaceId: targetWsId });
          persistData(cleanEmpty, targetWsId);
          persistQueue([], targetWsId);
          setActiveBabyIdState(cleanEmpty.babies![0].id);
          try {
            localStorage.setItem(wsActiveBabyKey(targetWsId), cleanEmpty.babies![0].id);
          } catch {
            // ignore
          }
          const syncedIso = new Date().toISOString();
          setSyncStatus('synced');
          setLastSyncedAt(syncedIso);
          setSyncError(null);
          updateWorkspaceRecord(targetWsId, {
            role: normalizedCloudMember?.role || 'admin',
            lastSyncedAt: syncedIso,
          });

          const isViewerFromCloud =
            json.member && (json.member as Partial<FamilyMember>).role === 'viewer';
          if (!silent && !isViewerFromCloud) {
            initEmptyPayloadAfterUnlock = cleanEmpty;
          }
          return {
            ok: true,
            message: hadLocalDemo
              ? '連線成功！已封存並清空體驗假資料，目前雲端試算表為全新空白狀態。'
              : '連線成功！目前雲端試算表尚無紀錄，可開始新增第一筆正式資料。',
          };
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : '連線測試失敗，請確認部署權限為「所有人」';
        if (!silent) {
          setSyncStatus('error');
          setSyncError(msg);
        }
        return { ok: false, message: msg };
      } finally {
        isSyncingRef.current = false;
        const nextPending = pendingPushSnapshotRef.current;
        if (nextPending) {
          pendingPushSnapshotRef.current = null;
          queueMicrotask(() => {
            void pushSnapshotToCloud(
              nextPending.snapshot,
              nextPending.urlOverride,
              nextPending.keyOverride
            );
          });
        } else if (initEmptyPayloadAfterUnlock) {
          const payloadToInit = initEmptyPayloadAfterUnlock;
          queueMicrotask(() => {
            void pushSnapshotToCloud(payloadToInit, targetUrl, targetKey);
          });
        }
      }
    },
    [persistData, persistQueue, pushSnapshotToCloud, updateWorkspaceRecord]
  );

  // Local-First startup: paint cached UI first, slim legacy bloated localStorage in idle time,
  // and kick off background cloud sync right after first frame without ever blocking render
  useEffect(() => {
    const slimTimerId = window.setTimeout(() => {
      persistData(dataRef.current);
    }, 150);

    let rafId: number | null = null;
    if (isValidGasUrl(gasUrl) && navigator.onLine) {
      rafId = window.requestAnimationFrame(() => {
        // Never push demo data on startup; only flush offline queue if current data is real production data
        if (offlineQueue.length > 0 && !isDemoPayload(dataRef.current)) {
          void pushSnapshotToCloud(dataRef.current);
        } else {
          if (offlineQueue.length > 0 && isDemoPayload(dataRef.current)) {
            persistQueue([]);
          }
          void pullFromCloud();
        }
      });
    }

    return () => {
      window.clearTimeout(slimTimerId);
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (isOnline && isValidGasUrl(gasUrlRef.current) && offlineQueue.length > 0) {
      void pushSnapshotToCloud(dataRef.current);
    }
  }, [isOnline, offlineQueue.length, pushSnapshotToCloud]);

  // Role-Tiered Foreground Auto-Polling (admin/collaborator: 25s, viewer: 180s) + visibilitychange sleep/wake
  useEffect(() => {
    if (!isValidGasUrl(gasUrl) || !isOnline) return;

    const pollIntervalMs = currentRole === 'viewer' ? 180_000 : 25_000;
    let intervalId: number | null = null;

    const triggerBackgroundSync = (bypassCooldown: boolean) => {
      if (typeof document !== 'undefined' && document.hidden) return;
      if (!navigator.onLine || !isValidGasUrl(gasUrlRef.current)) return;
      if (isSyncingRef.current) return;
      if (pauseBackgroundSyncRef.current) return;

      const now = Date.now();
      if (!bypassCooldown && now - lastBackgroundPullAtRef.current < 2500) return;
      lastBackgroundPullAtRef.current = now;

      // Priority: flush offline pending queue first (never for viewer) so un-uploaded local records are never overwritten
      if (currentRoleRef.current !== 'viewer' && offlineQueueRef.current.length > 0) {
        void pushSnapshotToCloud(dataRef.current);
      } else {
        void pullFromCloud(undefined, undefined, { silent: true });
      }
    };

    const stopPolling = () => {
      if (intervalId !== null) {
        window.clearInterval(intervalId);
        intervalId = null;
      }
    };

    const startPolling = () => {
      if (typeof document !== 'undefined' && document.hidden) return;
      if (!navigator.onLine) return;
      stopPolling();
      intervalId = window.setInterval(() => {
        triggerBackgroundSync(true);
      }, pollIntervalMs);
    };

    startPolling();

    const handleVisibilityChange = () => {
      if (document.hidden) {
        // Screen locked or switched to background -> immediately stop interval to conserve GAS quota & battery
        stopPolling();
      } else {
        // Returned to foreground -> immediately pull once for latest photos/logs, then resume tiered interval
        triggerBackgroundSync(false);
        startPolling();
      }
    };

    const handleFocus = () => {
      if (typeof document !== 'undefined' && document.hidden) return;
      triggerBackgroundSync(false);
      if (intervalId === null) {
        startPolling();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('focus', handleFocus);

    return () => {
      stopPolling();
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('focus', handleFocus);
    };
  }, [gasUrl, isOnline, currentRole, pullFromCloud, pushSnapshotToCloud]);

  const commitMutation = useCallback(
    (updater: (prev: SyncPayload) => SyncPayload) => {
      // Strict read-only guard for viewer role: never mutate state or push POST requests
      if (currentRoleRef.current === 'viewer') return;
      mutationEpochRef.current += 1;
      const inCloud = isValidGasUrl(gasUrlRef.current);
      const next: SyncPayload = {
        ...updater(dataRef.current),
        updatedAt: new Date().toISOString(),
        isDemoData: inCloud ? false : true,
      };
      dataRef.current = next;
      setData(next);
      persistData(next);
      if (inCloud) {
        void pushSnapshotToCloud(next);
      } else {
        setSyncStatus('demo');
      }
    },
    [persistData, pushSnapshotToCloud]
  );

  const setActiveBabyId = useCallback((babyId: string) => {
    setActiveBabyIdState(babyId);
    try {
      localStorage.setItem(wsActiveBabyKey(activeWorkspaceIdRef.current), babyId);
    } catch {
      // ignore
    }
  }, []);

  const upsertBaby = useCallback(
    (baby: BabyProfile) => {
      commitMutation((prev) => {
        const list = prev.babies || [prev.profile];
        const exists = list.some((b) => b.id === baby.id);
        const nextBabies = exists ? list.map((b) => (b.id === baby.id ? baby : b)) : [...list, baby];
        const vaccinesByBaby = { ...(prev.vaccinesByBaby || {}) };
        if (!vaccinesByBaby[baby.id]) {
          vaccinesByBaby[baby.id] = DEFAULT_TAIWAN_VACCINES.map((v) => ({ ...v }));
        }
        return {
          ...prev,
          profile: nextBabies[0],
          babies: nextBabies,
          vaccinesByBaby,
        };
      });
      setActiveBabyId(baby.id);
    },
    [commitMutation, setActiveBabyId]
  );

  const deleteBaby = useCallback(
    (babyId: string) => {
      commitMutation((prev) => {
        const list = prev.babies || [prev.profile];
        if (list.length <= 1) return prev;
        const nextBabies = list.filter((b) => b.id !== babyId);
        return {
          ...prev,
          profile: nextBabies[0],
          babies: nextBabies,
        };
      });
      if (activeBabyId === babyId) {
        const remaining = (dataRef.current.babies || [dataRef.current.profile]).filter(
          (b) => b.id !== babyId
        );
        if (remaining[0]) setActiveBabyId(remaining[0].id);
      }
    },
    [commitMutation, activeBabyId, setActiveBabyId]
  );

  const updateProfile = useCallback(
    (patch: Partial<BabyProfile>) => {
      const targetId = activeBaby.id;
      commitMutation((prev) => {
        const list = prev.babies || [prev.profile];
        const nextBabies = list.map((b) => (b.id === targetId ? { ...b, ...patch } : b));
        return {
          ...prev,
          profile: nextBabies[0],
          babies: nextBabies,
        };
      });
    },
    [commitMutation, activeBaby.id]
  );

  const upsertLog = useCallback(
    (item: DailyLogItem) => {
      const inCloud = isValidGasUrl(gasUrlRef.current);
      const tagged: DailyLogItem = {
        ...item,
        babyId: item.babyId || activeBaby.id,
        ...(inCloud ? { isDemo: undefined } : { isDemo: true }),
      };
      commitMutation((prev) => {
        const exists = prev.logs.some((l) => l.id === tagged.id);
        const logs = exists
          ? prev.logs.map((l) => (l.id === tagged.id ? tagged : l))
          : [tagged, ...prev.logs];
        logs.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
        return { ...prev, logs };
      });
    },
    [commitMutation, activeBaby.id]
  );

  const addMultipleLogs = useCallback(
    (items: DailyLogItem[]) => {
      if (items.length === 0) return;
      const inCloud = isValidGasUrl(gasUrlRef.current);
      const tagged = items.map((item) => ({
        ...item,
        babyId: item.babyId || activeBaby.id,
        ...(inCloud ? { isDemo: undefined } : { isDemo: true }),
      }));
      commitMutation((prev) => {
        const logs = [...tagged, ...prev.logs];
        logs.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
        return { ...prev, logs };
      });
    },
    [commitMutation, activeBaby.id]
  );

  const updateHandoverNote = useCallback(
    (noteText: string) => {
      const targetBabyId = activeBaby.id;
      const entry: HandoverNoteEntry = {
        note: noteText.trim(),
        updatedBy: effectiveCaregiver,
        updatedAt: new Date().toISOString(),
      };
      commitMutation((prev) => {
        const nextMap = {
          ...(prev.handoverNotesByBaby || {}),
          [targetBabyId]: entry,
        };
        const isPrimary = targetBabyId === (prev.babies?.[0]?.id || prev.profile.id);
        return {
          ...prev,
          handoverNotesByBaby: nextMap,
          ...(isPrimary
            ? {
                handoverNote: entry.note,
                handoverNoteUpdatedBy: entry.updatedBy,
                handoverNoteUpdatedAt: entry.updatedAt,
              }
            : {}),
        };
      });
    },
    [commitMutation, activeBaby.id, effectiveCaregiver]
  );

  const deleteLog = useCallback(
    (id: string) => {
      commitMutation((prev) => ({
        ...prev,
        logs: prev.logs.filter((l) => l.id !== id),
      }));
    },
    [commitMutation]
  );

  const upsertGrowth = useCallback(
    (record: GrowthRecord) => {
      const tagged: GrowthRecord = { ...record, babyId: record.babyId || activeBaby.id };
      commitMutation((prev) => {
        const exists = prev.growth.some((g) => g.id === tagged.id);
        const growth = exists
          ? prev.growth.map((g) => (g.id === tagged.id ? tagged : g))
          : [...prev.growth, tagged];
        growth.sort((a, b) => a.date.localeCompare(b.date));
        return { ...prev, growth };
      });
    },
    [commitMutation, activeBaby.id]
  );

  const deleteGrowth = useCallback(
    (id: string) => {
      commitMutation((prev) => ({
        ...prev,
        growth: prev.growth.filter((g) => g.id !== id),
      }));
    },
    [commitMutation]
  );

  const updateVaccine = useCallback(
    (vaccine: VaccineRecord) => {
      const targetBabyId = activeBaby.id;
      commitMutation((prev) => {
        const currentList =
          prev.vaccinesByBaby?.[targetBabyId] ||
          (targetBabyId === (prev.babies?.[0]?.id || prev.profile.id)
            ? prev.vaccines
            : DEFAULT_TAIWAN_VACCINES.map((v) => ({ ...v })));
        const nextList = currentList.map((v) => (v.id === vaccine.id ? vaccine : v));
        const isPrimary = targetBabyId === (prev.babies?.[0]?.id || prev.profile.id);
        return {
          ...prev,
          vaccines: isPrimary ? nextList : prev.vaccines,
          vaccinesByBaby: {
            ...(prev.vaccinesByBaby || {}),
            [targetBabyId]: nextList,
          },
        };
      });
    },
    [commitMutation, activeBaby.id]
  );

  const updateVaccineChecklist = useCallback(
    (milestoneId: string, entry: VaccineChecklistEntry) => {
      const targetBabyId = activeBaby.id;
      const stamped: VaccineChecklistEntry = {
        ...entry,
        updatedBy: entry.updatedBy || effectiveCaregiver,
        updatedAt: new Date().toISOString(),
      };
      commitMutation((prev) => {
        const list = prev.babies || [prev.profile];
        const nextBabies = list.map((b) => {
          if (b.id !== targetBabyId) return b;
          const nextMap: VaccineChecklistMap = {
            ...(prev.vaccineChecklists?.[targetBabyId] || {}),
            ...(b.vaccineChecklists || {}),
            [milestoneId]: stamped,
          };
          return { ...b, vaccineChecklists: nextMap };
        });
        const mergedTargetMap: VaccineChecklistMap =
          nextBabies.find((b) => b.id === targetBabyId)?.vaccineChecklists || {
            [milestoneId]: stamped,
          };
        return {
          ...prev,
          profile: nextBabies[0],
          babies: nextBabies,
          vaccineChecklists: {
            ...(prev.vaccineChecklists || {}),
            [targetBabyId]: mergedTargetMap,
          },
        };
      });
    },
    [commitMutation, activeBaby.id, effectiveCaregiver]
  );

  const upsertCustomWellBabyItem = useCallback(
    (item: CustomWellBabyItem) => {
      const targetBabyId = activeBaby.id;
      const nowIso = new Date().toISOString();
      const stamped: CustomWellBabyItem = {
        ...item,
        createdBy: item.createdBy || effectiveCaregiver,
        createdAt: item.createdAt || nowIso,
        updatedBy: item.updatedBy || effectiveCaregiver,
        updatedAt: nowIso,
      };
      commitMutation((prev) => {
        const list = prev.babies || [prev.profile];
        const nextBabies = list.map((b) => {
          if (b.id !== targetBabyId) return b;
          const existingList =
            b.customWellBabySchedules || prev.customWellBabySchedules?.[targetBabyId] || [];
          const exists = existingList.some((entry) => entry.id === stamped.id);
          const nextList = exists
            ? existingList.map((entry) => (entry.id === stamped.id ? stamped : entry))
            : [...existingList, stamped];
          return { ...b, customWellBabySchedules: nextList };
        });
        const mergedTargetList =
          nextBabies.find((b) => b.id === targetBabyId)?.customWellBabySchedules || [stamped];
        return {
          ...prev,
          profile: nextBabies[0],
          babies: nextBabies,
          customWellBabySchedules: {
            ...(prev.customWellBabySchedules || {}),
            [targetBabyId]: mergedTargetList,
          },
        };
      });
    },
    [commitMutation, activeBaby.id, effectiveCaregiver]
  );

  const deleteCustomWellBabyItem = useCallback(
    (itemId: string) => {
      const targetBabyId = activeBaby.id;
      commitMutation((prev) => {
        const list = prev.babies || [prev.profile];
        const nextBabies = list.map((b) => {
          if (b.id !== targetBabyId) return b;
          const existingList =
            b.customWellBabySchedules || prev.customWellBabySchedules?.[targetBabyId] || [];
          const nextList = existingList.filter((entry) => entry.id !== itemId);
          return { ...b, customWellBabySchedules: nextList };
        });
        const mergedTargetList =
          nextBabies.find((b) => b.id === targetBabyId)?.customWellBabySchedules || [];
        return {
          ...prev,
          profile: nextBabies[0],
          babies: nextBabies,
          customWellBabySchedules: {
            ...(prev.customWellBabySchedules || {}),
            [targetBabyId]: mergedTargetList,
          },
        };
      });
    },
    [commitMutation, activeBaby.id]
  );

  const upsertMedical = useCallback(
    (record: MedicalRecord, syncedGrowth?: GrowthRecord) => {
      const tagged: MedicalRecord = { ...record, babyId: record.babyId || activeBaby.id };
      const taggedGrowth: GrowthRecord | undefined = syncedGrowth
        ? { ...syncedGrowth, babyId: syncedGrowth.babyId || activeBaby.id }
        : undefined;
      commitMutation((prev) => {
        const exists = prev.medical.some((m) => m.id === tagged.id);
        const medical = exists
          ? prev.medical.map((m) => (m.id === tagged.id ? tagged : m))
          : [tagged, ...prev.medical];
        medical.sort((a, b) => b.date.localeCompare(a.date));

        if (!taggedGrowth) {
          return { ...prev, medical };
        }
        const growthExists = prev.growth.some((g) => g.id === taggedGrowth.id);
        const growth = growthExists
          ? prev.growth.map((g) => (g.id === taggedGrowth.id ? taggedGrowth : g))
          : [...prev.growth, taggedGrowth];
        growth.sort((a, b) => a.date.localeCompare(b.date));
        return { ...prev, medical, growth };
      });
    },
    [commitMutation, activeBaby.id]
  );

  const deleteMedical = useCallback(
    (id: string) => {
      commitMutation((prev) => ({
        ...prev,
        medical: prev.medical.filter((m) => m.id !== id),
      }));
    },
    [commitMutation]
  );

  // Member management (Admin only; logs & photos are always 100% preserved)
  const upsertMember = useCallback(
    (member: FamilyMember) => {
      const normalized: FamilyMember = {
        ...member,
        viewDaysLimit: member.role === 'admin' ? null : member.viewDaysLimit,
      };
      commitMutation((prev) => {
        const list = prev.members || [];
        const exists = list.some((m) => m.id === normalized.id);
        const nextMembers = exists
          ? list.map((m) => (m.id === normalized.id ? normalized : m))
          : [...list, normalized];
        return { ...prev, members: nextMembers };
      });
    },
    [commitMutation]
  );

  const toggleMemberStatus = useCallback(
    (memberId: string) => {
      commitMutation((prev) => ({
        ...prev,
        members: (prev.members || []).map((m) =>
          m.id === memberId
            ? { ...m, status: m.status === 'active' ? 'disabled' : 'active' }
            : m
        ),
      }));
    },
    [commitMutation]
  );

  const deleteMember = useCallback(
    (memberId: string) => {
      commitMutation((prev) => ({
        ...prev,
        members: (prev.members || []).filter((m) => m.id !== memberId),
      }));
    },
    [commitMutation]
  );

  const updateQuickTags = useCallback(
    (category: QuickTagCategory, tags: string[]) => {
      const cleaned = tags
        .map((t) => t.trim())
        .filter((t, idx, arr) => t.length > 0 && arr.indexOf(t) === idx);
      commitMutation((prev) => ({
        ...prev,
        customQuickTags: {
          ...(prev.customQuickTags || {}),
          [category]: cleaned,
        },
      }));
    },
    [commitMutation]
  );

  const resetQuickTagsCategory = useCallback(
    (category: QuickTagCategory) => {
      commitMutation((prev) => {
        const nextMap = { ...(prev.customQuickTags || {}) };
        delete nextMap[category];
        return {
          ...prev,
          customQuickTags: nextMap,
        };
      });
    },
    [commitMutation]
  );

  const buildInviteUrl = useCallback(
    (member: FamilyMember): string => {
      const base =
        typeof window !== 'undefined'
          ? `${window.location.origin}${window.location.pathname}`
          : '';
      const params = new URLSearchParams();
      if (isValidGasUrl(gasUrl)) {
        params.set('inviteUrl', gasUrl.trim());
      }
      params.set('inviteKey', member.token);
      params.set('inviteName', activeBaby.name || '寶寶');
      params.set('inviteRole', getRoleDisplayLabel(member.role));
      return `${base}?${params.toString()}`;
    },
    [gasUrl, activeBaby.name]
  );

  const enterMemberPreview = useCallback((member: FamilyMember) => {
    const session: InviteSession = {
      memberId: member.id,
      token: member.token,
      fallbackName: member.name,
      fallbackRole: member.role,
      fallbackDays: member.viewDaysLimit,
      fallbackAllowedTabs: normalizeAllowedTabs(member.allowedTabs, member.role),
    };
    setInviteSessionState(session);
    try {
      localStorage.setItem(wsInviteSessionKey(activeWorkspaceIdRef.current), JSON.stringify(session));
    } catch {
      // ignore
    }
  }, []);

  const exitInviteSession = useCallback(() => {
    setInviteSessionState(null);
    try {
      localStorage.removeItem(wsInviteSessionKey(activeWorkspaceIdRef.current));
      localStorage.removeItem(STORAGE_KEYS.INVITE_SESSION);
    } catch {
      // ignore
    }
    if (typeof window !== 'undefined' && window.location.search) {
      window.history.replaceState({}, document.title, window.location.pathname);
    }
  }, []);

  const setCaregiver = useCallback((name: string) => {
    const clean = name.trim();
    if (!clean) return;
    setCaregiverState(clean);
    try {
      localStorage.setItem(STORAGE_KEYS.CAREGIVER, clean);
    } catch {
      // ignore
    }
  }, []);

  const addCustomCaregiver = useCallback(
    (name: string) => {
      const clean = name.trim();
      if (!clean) return;
      const presets = ['媽媽', '爸爸', '保母', '家人'];
      if (!presets.includes(clean) && !customCaregivers.includes(clean)) {
        const next = [...customCaregivers, clean];
        setCustomCaregiversState(next);
        try {
          localStorage.setItem(STORAGE_KEYS.CUSTOM_CAREGIVERS, JSON.stringify(next));
        } catch {
          // ignore
        }
      }
      setCaregiver(clean);
    },
    [customCaregivers, setCaregiver]
  );

  const setGasUrl = useCallback(
    (url: string) => {
      const trimmed = url.trim();
      const wsId = activeWorkspaceIdRef.current;
      setGasUrlState(trimmed);
      gasUrlRef.current = trimmed;
      updateWorkspaceRecord(wsId, { gasUrl: trimmed });
      if (wsId === DEFAULT_WORKSPACE_ID) {
        try {
          localStorage.setItem(STORAGE_KEYS.GAS_URL, trimmed);
        } catch {
          // ignore
        }
      }
      if (!isValidGasUrl(trimmed)) {
        persistQueue([], wsId);
        setCloudMemberState(null);
        try {
          localStorage.removeItem(wsCloudMemberKey(wsId));
        } catch {
          // ignore
        }
        setSyncStatus('demo');
        setSyncError(null);
      }
    },
    [persistQueue, updateWorkspaceRecord]
  );

  const setSyncKey = useCallback(
    (key: string) => {
      const trimmed = key.trim();
      const wsId = activeWorkspaceIdRef.current;
      setSyncKeyState(trimmed);
      syncKeyRef.current = trimmed;
      setCloudMemberState(null);
      updateWorkspaceRecord(wsId, { accessKey: trimmed });
      try {
        if (wsId === DEFAULT_WORKSPACE_ID) {
          localStorage.setItem(STORAGE_KEYS.SYNC_KEY, trimmed);
        }
        localStorage.removeItem(wsCloudMemberKey(wsId));
      } catch {
        // ignore
      }
    },
    [updateWorkspaceRecord]
  );

  const setGeminiApiKey = useCallback((key: string) => {
    const trimmed = key.trim();
    setGeminiApiKeyState(trimmed);
    try {
      if (trimmed) {
        localStorage.setItem(STORAGE_KEYS.GEMINI_KEY, trimmed);
      } else {
        localStorage.removeItem(STORAGE_KEYS.GEMINI_KEY);
      }
    } catch {
      // ignore
    }
  }, []);

  const applyInviteSession = useCallback((session: InviteSession) => {
    setInviteSessionState(session);
    try {
      localStorage.setItem(wsInviteSessionKey(activeWorkspaceIdRef.current), JSON.stringify(session));
    } catch {
      // ignore
    }
  }, []);

  // Multi-Workspace Switching, Creation & Removal
  const switchWorkspace = useCallback(
    (workspaceId: string) => {
      const target = savedWorkspacesRef.current.find((w) => w.id === workspaceId);
      if (!target) return;

      activeWorkspaceIdRef.current = target.id;
      setActiveWorkspaceId(target.id);
      try {
        localStorage.setItem(STORAGE_KEYS.ACTIVE_WORKSPACE_ID, target.id);
      } catch {
        // ignore
      }

      pendingPushSnapshotRef.current = null;
      mutationEpochRef.current += 1;

      const nextGasUrl = (target.gasUrl || '').trim();
      const nextKey = (target.accessKey || '').trim();
      gasUrlRef.current = nextGasUrl;
      syncKeyRef.current = nextKey;
      setGasUrlState(nextGasUrl);
      setSyncKeyState(nextKey);

      const loadedPayload = loadCachedWorkspacePayload(
        target.id,
        nextGasUrl,
        savedWorkspacesRef.current.map((w) => w.id)
      );
      const loadedQueue = safeReadJson<OfflineQueueItem[]>(wsQueueKey(target.id), []);
      const loadedCloudMember = safeReadJson<FamilyMember | null>(
        wsCloudMemberKey(target.id),
        null
      );
      const loadedInviteSession = safeReadJson<InviteSession | null>(
        wsInviteSessionKey(target.id),
        null
      );
      let loadedBabyId = loadedPayload.babies?.[0]?.id || loadedPayload.profile.id;
      try {
        const storedBaby = localStorage.getItem(wsActiveBabyKey(target.id));
        if (storedBaby && (loadedPayload.babies || [loadedPayload.profile]).some((b) => b.id === storedBaby)) {
          loadedBabyId = storedBaby;
        }
      } catch {
        // ignore
      }

      dataRef.current = loadedPayload;
      setData(loadedPayload);
      setOfflineQueue(loadedQueue);
      setCloudMemberState(loadedCloudMember);
      setInviteSessionState(loadedInviteSession);
      setActiveBabyIdState(loadedBabyId);
      setLastSyncedAt(target.lastSyncedAt || null);
      setSyncError(null);
      setSyncStatus(
        !isValidGasUrl(nextGasUrl)
          ? 'demo'
          : loadedQueue.length > 0
            ? 'offline_pending'
            : 'synced'
      );

      onCloudPullDataRef.current?.(loadedPayload.logs, {
        isReset: true,
        workspaceId: target.id,
      });

      if (isValidGasUrl(nextGasUrl) && navigator.onLine) {
        void pullFromCloud(nextGasUrl, nextKey, {
          silent: false,
          workspaceId: target.id,
        });
      }
    },
    [pullFromCloud]
  );

  const addAndSwitchWorkspace = useCallback(
    async (input: {
      label: string;
      gasUrl: string;
      accessKey: string;
      role?: MemberRole;
    }): Promise<{ ok: boolean; message: string; workspaceId?: string }> => {
      const cleanUrl = input.gasUrl.trim();
      const cleanKey = input.accessKey.trim();
      const cleanLabel = input.label.trim() || '寶寶空間';

      if (!isValidGasUrl(cleanUrl)) {
        return { ok: false, message: '請輸入有效的 https:// Apps Script 網址' };
      }

      const existing = savedWorkspacesRef.current.find(
        (w) => w.gasUrl.trim() === cleanUrl && w.accessKey.trim() === cleanKey
      );
      if (existing) {
        if (cleanLabel && existing.label !== cleanLabel) {
          updateWorkspaceRecord(existing.id, { label: cleanLabel });
        }
        switchWorkspace(existing.id);
        return {
          ok: true,
          message: `已切換至「${cleanLabel}」空間並同步最新紀錄`,
          workspaceId: existing.id,
        };
      }

      const newWs: SavedWorkspace = {
        id: `ws-${Date.now()}`,
        label: cleanLabel,
        gasUrl: cleanUrl,
        accessKey: cleanKey,
        role: input.role || 'viewer',
        lastSyncedAt: null,
      };
      const nextList = [...savedWorkspacesRef.current, newWs];
      savedWorkspacesRef.current = nextList;
      setSavedWorkspaces(nextList);
      try {
        localStorage.setItem(STORAGE_KEYS.WORKSPACES, JSON.stringify(nextList));
      } catch {
        // ignore
      }

      switchWorkspace(newWs.id);
      return {
        ok: true,
        message: `已加入並切換至「${cleanLabel}」空間！`,
        workspaceId: newWs.id,
      };
    },
    [switchWorkspace, updateWorkspaceRecord]
  );

  const removeWorkspace = useCallback(
    (workspaceId: string) => {
      const currList = savedWorkspacesRef.current;
      if (currList.length <= 1) return;
      const nextList = currList.filter((w) => w.id !== workspaceId);
      savedWorkspacesRef.current = nextList;
      setSavedWorkspaces(nextList);
      try {
        localStorage.setItem(STORAGE_KEYS.WORKSPACES, JSON.stringify(nextList));
        localStorage.removeItem(wsDataKey(workspaceId));
        localStorage.removeItem(wsQueueKey(workspaceId));
        localStorage.removeItem(wsCloudMemberKey(workspaceId));
        localStorage.removeItem(wsActiveBabyKey(workspaceId));
        localStorage.removeItem(wsInviteSessionKey(workspaceId));
      } catch {
        // ignore
      }
      if (activeWorkspaceIdRef.current === workspaceId && nextList[0]) {
        switchWorkspace(nextList[0].id);
      }
    },
    [switchWorkspace]
  );

  const clearUrlInviteQuery = () => {
    if (typeof window !== 'undefined' && window.location.search) {
      window.history.replaceState({}, document.title, window.location.pathname);
    }
  };

  const dismissPendingWorkspaceInvite = useCallback(() => {
    setPendingWorkspaceInvite(null);
    clearUrlInviteQuery();
  }, []);

  const acceptPendingWorkspaceInvite = useCallback(async (): Promise<{
    ok: boolean;
    message: string;
  }> => {
    const inv = pendingWorkspaceInvite;
    setPendingWorkspaceInvite(null);
    clearUrlInviteQuery();
    if (!inv) return { ok: false, message: '沒有待處理的邀請連結' };
    return addAndSwitchWorkspace({
      label: inv.inviteName,
      gasUrl: inv.inviteUrl,
      accessKey: inv.inviteKey,
      role: inv.inviteRole,
    });
  }, [pendingWorkspaceInvite, addAndSwitchWorkspace]);

  // Independent Photo Comment APIs (available to ALL roles including viewer; never pushes full snapshot!)
  const updateLogCommentsLocally = useCallback(
    (logId: string, updater: (prev: PhotoComment[]) => PhotoComment[]) => {
      const targetWsId = activeWorkspaceIdRef.current;
      setData((curr) => {
        const nextLogs = curr.logs.map((l) => {
          if (l.id !== logId) return l;
          const prevComments = Array.isArray(l.comments) ? l.comments : [];
          return { ...l, comments: updater(prevComments) };
        });
        const nextPayload: SyncPayload = { ...curr, logs: nextLogs };
        dataRef.current = nextPayload;
        persistData(nextPayload, targetWsId);
        return nextPayload;
      });
    },
    [persistData]
  );

  const resolveCommentAuth = useCallback(() => {
    const token = (
      inviteSession?.token ||
      resolvedInvite.member?.token ||
      syncKeyRef.current ||
      ''
    ).trim();
    const memberId = (
      resolvedInvite.member?.id ||
      inviteSession?.memberId ||
      currentMemberId ||
      ''
    ).trim();
    return { token, memberId };
  }, [inviteSession, resolvedInvite.member, currentMemberId]);

  const addPhotoComment = useCallback(
    async (logId: string, text: string): Promise<{ ok: boolean; error?: string }> => {
      const cleanText = text.trim();
      if (!cleanText) return { ok: false, error: '請先輸入留言內容' };

      const targetWsId = activeWorkspaceIdRef.current;
      const targetUrl = gasUrlRef.current.trim();
      const { token: targetToken, memberId: targetMemberId } = resolveCommentAuth();
      const tempId = `cmt-local-${Date.now()}`;
      const optimisticComment: PhotoComment = {
        id: tempId,
        author: effectiveCaregiver,
        authorId: targetMemberId || 'local',
        text: cleanText,
        createdAt: new Date().toISOString(),
        updatedAt: '',
      };

      if (isValidGasUrl(targetUrl)) {
        if (!navigator.onLine) {
          return { ok: false, error: '目前處於離線狀態，請恢復連線後再傳送留言' };
        }
        if (!targetToken) {
          return {
            ok: false,
            error: '缺少專屬連線金鑰（token），無法寫入雲端留言，請重新從邀請連結開啟',
          };
        }
      }

      const prevLog = dataRef.current.logs.find((l) => l.id === logId);
      const prevCommentsSnapshot = Array.isArray(prevLog?.comments) ? [...prevLog.comments] : [];

      updateLogCommentsLocally(logId, (prev) => [...prev, optimisticComment]);

      if (!isValidGasUrl(targetUrl)) {
        onLocalCommentsSavedRef.current?.([tempId], targetWsId);
        return { ok: true };
      }

      try {
        const res = await fetch(targetUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'text/plain;charset=utf-8' },
          body: JSON.stringify({
            action: 'add_comment',
            key: targetToken,
            token: targetToken,
            memberId: targetMemberId || undefined,
            role: currentRole,
            logId,
            text: cleanText,
            author: effectiveCaregiver,
          }),
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json = await res.json();
        if (!json || json.ok === false) {
          throw new Error(json?.error || '留言送出失敗');
        }

        // Strict verification: backend MUST return official server comments or official comment ID
        // (prevents old GAS deployments from silently returning { ok: true } without saving)
        const serverComments = Array.isArray(json.comments)
          ? (json.comments as PhotoComment[])
          : null;
        const singleComment =
          json.comment &&
          typeof json.comment === 'object' &&
          typeof (json.comment as PhotoComment).id === 'string' &&
          !(json.comment as PhotoComment).id.startsWith('cmt-local-')
            ? (json.comment as PhotoComment)
            : null;

        if (!serverComments && !singleComment) {
          throw new Error(
            '雲端後端未支援獨立留言寫入（未回傳正式留言 ID），請至「成員設定」複製最新 GAS 後端程式碼並重新部署！'
          );
        }

        if (activeWorkspaceIdRef.current === targetWsId) {
          if (serverComments) {
            updateLogCommentsLocally(logId, () => serverComments);
            onLocalCommentsSavedRef.current?.(
              serverComments.map((c) => c.id),
              targetWsId
            );
          } else if (singleComment) {
            updateLogCommentsLocally(logId, (prev) =>
              prev.map((c) => (c.id === tempId ? singleComment : c))
            );
            onLocalCommentsSavedRef.current?.([singleComment.id], targetWsId);
          }
        }
        return { ok: true };
      } catch (err) {
        if (activeWorkspaceIdRef.current === targetWsId) {
          updateLogCommentsLocally(logId, () => prevCommentsSnapshot);
        }
        return {
          ok: false,
          error:
            err instanceof Error
              ? err.message
              : '留言送出失敗，請確認網路與雲端後端已更新至最新版',
        };
      }
    },
    [effectiveCaregiver, currentRole, resolveCommentAuth, updateLogCommentsLocally]
  );

  const editPhotoComment = useCallback(
    async (
      logId: string,
      commentId: string,
      text: string
    ): Promise<{ ok: boolean; error?: string }> => {
      const cleanText = text.trim();
      if (!cleanText) return { ok: false, error: '留言內容不可為空' };

      const targetWsId = activeWorkspaceIdRef.current;
      const targetUrl = gasUrlRef.current.trim();
      const { token: targetToken, memberId: targetMemberId } = resolveCommentAuth();

      if (isValidGasUrl(targetUrl)) {
        if (!navigator.onLine) {
          return { ok: false, error: '目前處於離線狀態，無法編輯雲端留言' };
        }
        if (!targetToken) {
          return { ok: false, error: '缺少專屬連線金鑰（token），無法編輯雲端留言' };
        }
      }

      const prevLog = dataRef.current.logs.find((l) => l.id === logId);
      const prevCommentsSnapshot = Array.isArray(prevLog?.comments) ? [...prevLog.comments] : [];
      const nowIso = new Date().toISOString();

      updateLogCommentsLocally(logId, (prev) =>
        prev.map((c) => (c.id === commentId ? { ...c, text: cleanText, updatedAt: nowIso } : c))
      );

      if (!isValidGasUrl(targetUrl)) {
        return { ok: true };
      }

      try {
        const res = await fetch(targetUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'text/plain;charset=utf-8' },
          body: JSON.stringify({
            action: 'edit_comment',
            key: targetToken,
            token: targetToken,
            memberId: targetMemberId || undefined,
            role: currentRole,
            logId,
            commentId,
            text: cleanText,
            author: effectiveCaregiver,
          }),
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json = await res.json();
        if (!json || json.ok === false) {
          throw new Error(json?.error || '編輯留言失敗');
        }
        if (!Array.isArray(json.comments) && !json.comment) {
          throw new Error(
            '雲端後端未支援編輯留言（未回傳最新留言列表），請確認 GAS 後端已更新並重新部署！'
          );
        }
        if (activeWorkspaceIdRef.current === targetWsId && Array.isArray(json.comments)) {
          updateLogCommentsLocally(logId, () => json.comments as PhotoComment[]);
        }
        return { ok: true };
      } catch (err) {
        if (activeWorkspaceIdRef.current === targetWsId) {
          updateLogCommentsLocally(logId, () => prevCommentsSnapshot);
        }
        return {
          ok: false,
          error: err instanceof Error ? err.message : '編輯留言失敗',
        };
      }
    },
    [effectiveCaregiver, currentRole, resolveCommentAuth, updateLogCommentsLocally]
  );

  const deletePhotoComment = useCallback(
    async (logId: string, commentId: string): Promise<{ ok: boolean; error?: string }> => {
      const targetWsId = activeWorkspaceIdRef.current;
      const targetUrl = gasUrlRef.current.trim();
      const { token: targetToken, memberId: targetMemberId } = resolveCommentAuth();

      if (isValidGasUrl(targetUrl)) {
        if (!navigator.onLine) {
          return { ok: false, error: '目前處於離線狀態，無法刪除雲端留言' };
        }
        if (!targetToken) {
          return { ok: false, error: '缺少專屬連線金鑰（token），無法刪除雲端留言' };
        }
      }

      const prevLog = dataRef.current.logs.find((l) => l.id === logId);
      const prevCommentsSnapshot = Array.isArray(prevLog?.comments) ? [...prevLog.comments] : [];

      updateLogCommentsLocally(logId, (prev) => prev.filter((c) => c.id !== commentId));

      if (!isValidGasUrl(targetUrl)) {
        return { ok: true };
      }

      try {
        const res = await fetch(targetUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'text/plain;charset=utf-8' },
          body: JSON.stringify({
            action: 'delete_comment',
            key: targetToken,
            token: targetToken,
            memberId: targetMemberId || undefined,
            role: currentRole,
            logId,
            commentId,
          }),
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json = await res.json();
        if (!json || json.ok === false) {
          throw new Error(json?.error || '刪除留言失敗');
        }
        if (!Array.isArray(json.comments) && json.deleted !== true) {
          throw new Error(
            '雲端後端未支援刪除留言，請確認 GAS 後端已更新並重新部署！'
          );
        }
        if (activeWorkspaceIdRef.current === targetWsId && Array.isArray(json.comments)) {
          updateLogCommentsLocally(logId, () => json.comments as PhotoComment[]);
        }
        return { ok: true };
      } catch (err) {
        if (activeWorkspaceIdRef.current === targetWsId) {
          updateLogCommentsLocally(logId, () => prevCommentsSnapshot);
        }
        return {
          ok: false,
          error: err instanceof Error ? err.message : '刪除留言失敗',
        };
      }
    },
    [currentRole, resolveCommentAuth, updateLogCommentsLocally]
  );

  const startSleepTimer = useCallback(() => {
    if (currentRoleRef.current === 'viewer') return;
    const session: ActiveSleepSession = {
      babyId: activeBaby.id,
      startTime: new Date().toISOString(),
      caregiver: effectiveCaregiver,
    };
    setActiveSleepState(session);
    try {
      localStorage.setItem(STORAGE_KEYS.ACTIVE_SLEEP, JSON.stringify(session));
    } catch {
      // ignore
    }
  }, [activeBaby.id, effectiveCaregiver]);

  const stopSleepTimer = useCallback(
    (note?: string) => {
      if (currentRoleRef.current === 'viewer') return null;
      if (!activeSleep) return null;
      const end = new Date();
      const start = new Date(activeSleep.startTime);
      const durationMinutes = Math.max(1, Math.round((end.getTime() - start.getTime()) / 60_000));
      const sleepLog: DailyLogItem = {
        id: `sleep-${Date.now()}`,
        babyId: activeSleep.babyId || activeBaby.id,
        type: 'sleep',
        timestamp: activeSleep.startTime,
        startTime: activeSleep.startTime,
        endTime: end.toISOString(),
        durationMinutes,
        caregiver: activeSleep.caregiver || effectiveCaregiver,
        note: note?.trim() || undefined,
      };
      setActiveSleepState(null);
      try {
        localStorage.removeItem(STORAGE_KEYS.ACTIVE_SLEEP);
      } catch {
        // ignore
      }
      upsertLog(sleepLog);
      return sleepLog;
    },
    [activeSleep, activeBaby.id, effectiveCaregiver, upsertLog]
  );

  const cancelSleepTimer = useCallback(() => {
    if (currentRoleRef.current === 'viewer') return;
    setActiveSleepState(null);
    try {
      localStorage.removeItem(STORAGE_KEYS.ACTIVE_SLEEP);
    } catch {
      // ignore
    }
  }, []);

  const resetToDemoData = useCallback(() => {
    // Hard guard: never overwrite a bound cloud sheet with demo data
    if (isValidGasUrl(gasUrlRef.current)) return;
    const fresh = normalizePayload(createDemoData());
    setData(fresh);
    persistData(fresh);
    persistQueue([]);
    setActiveBabyId(fresh.babies![0].id);
    setActiveSleepState(null);
    try {
      localStorage.removeItem(STORAGE_KEYS.ACTIVE_SLEEP);
    } catch {
      // ignore
    }
  }, [persistData, persistQueue, setActiveBabyId]);

  const archiveAndClearDemoData = useCallback(async (): Promise<{
    ok: boolean;
    message: string;
  }> => {
    // 1. Archive current local dataset before clearing
    archiveDemoPayloadToStorage(dataRef.current);

    // 2. Purge pending offline queue, pending push ref, and demo sleep session
    pendingPushSnapshotRef.current = null;
    persistQueue([]);
    setActiveSleepState(null);
    try {
      localStorage.removeItem(STORAGE_KEYS.ACTIVE_SLEEP);
    } catch {
      // ignore
    }

    // 3. Reset React state + localStorage to spotless empty cloud skeleton
    const cleanEmpty = normalizePayload(createEmptyCloudPayload());
    setData(cleanEmpty);
    persistData(cleanEmpty);
    setActiveBabyId(cleanEmpty.babies![0].id);

    // 4. If bound to Google Apps Script, immediately pull clean production data from cloud
    if (isValidGasUrl(gasUrlRef.current)) {
      const res = await pullFromCloud(undefined, undefined, {
        silent: false,
        forcePurgeDemo: true,
      });
      return res;
    }

    return {
      ok: true,
      message: '已封存並清空本機體驗資料！',
    };
  }, [persistData, persistQueue, pullFromCloud, setActiveBabyId]);

  /**
   * One-tap cache repair & resync:
   * - Strictly preserves all workspace connections (savedWorkspaces, activeWorkspaceId, gasUrl, syncKey)
   *   and device UI preferences (theme, album filter sort order, caregiver, etc.).
   * - Clears ONLY the active workspace's local logs cache, lastSyncedAt, offline queue, and browser Cache Storage.
   * - Checks Service Worker for updates (SKIP_WAITING if waiting) and forces a full fresh GET pull from GAS.
   */
  const clearLocalCacheAndResync = useCallback(async (): Promise<{
    ok: boolean;
    message: string;
    shouldReload?: boolean;
  }> => {
    const targetWsId = activeWorkspaceIdRef.current;
    const isBoundCloud = isValidGasUrl(gasUrlRef.current);

    if (isBoundCloud && typeof navigator !== 'undefined' && !navigator.onLine) {
      return {
        ok: false,
        message: '目前處於離線狀態，請先恢復網路連線再清除快取並重新同步。',
        shouldReload: false,
      };
    }

    // 1. Clear ONLY active workspace local logs cache, lastSyncedAt, and offline queue
    //    (NEVER touches savedWorkspaces, activeWorkspaceId, gasUrl, syncKey, or UI preferences)
    pendingPushSnapshotRef.current = null;
    persistQueue([], targetWsId);
    setLastSyncedAt(null);
    updateWorkspaceRecord(targetWsId, { lastSyncedAt: undefined });

    if (isBoundCloud) {
      const clearedCachePayload: SyncPayload = {
        ...dataRef.current,
        logs: [],
        updatedAt: '',
      };
      dataRef.current = clearedCachePayload;
      setData(clearedCachePayload);
      try {
        localStorage.removeItem(wsDataKey(targetWsId));
        if (targetWsId === DEFAULT_WORKSPACE_ID) {
          localStorage.removeItem(STORAGE_KEYS.DATA);
        }
      } catch {
        // ignore storage errors
      }
    }

    // 2. Clear browser Cache Storage (caches.keys())
    try {
      if (typeof window !== 'undefined' && 'caches' in window) {
        const cacheNames = await window.caches.keys();
        await Promise.all(cacheNames.map((name) => window.caches.delete(name)));
      }
    } catch {
      // ignore Cache Storage errors
    }

    // 3. Trigger Service Worker update & activate waiting worker via SKIP_WAITING
    let swActivated = false;
    try {
      if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
        const reg = await navigator.serviceWorker.getRegistration().catch(() => undefined);
        if (reg) {
          try {
            await reg.update();
          } catch {
            // ignore offline/transient SW update errors
          }
          if (reg.waiting) {
            swActivated = true;
            reg.waiting.postMessage({ type: 'SKIP_WAITING' });
          } else if (reg.installing) {
            const installing = reg.installing;
            installing.addEventListener('statechange', () => {
              if (installing.state === 'installed' && reg.waiting) {
                reg.waiting.postMessage({ type: 'SKIP_WAITING' });
              }
            });
          }
        }
      }
    } catch {
      // ignore SW errors
    }

    // 4. Force a full fresh GET pull from Google Apps Script
    if (isBoundCloud) {
      if (isSyncingRef.current) {
        await new Promise((resolve) => window.setTimeout(resolve, 400));
      }
      const res = await pullFromCloud(undefined, undefined, { silent: false });
      if (res.ok) {
        return {
          ok: true,
          message: '✅ 已清除快取並重新同步最新資料！',
          shouldReload: swActivated,
        };
      }
      return {
        ok: false,
        message: res.message || '快取已清除，但雲端重新拉取失敗，請稍後再點「立即同步」。',
        shouldReload: false,
      };
    }

    return {
      ok: true,
      message: '✅ 已清除本機舊快取並重新整理！',
      shouldReload: true,
    };
  }, [persistQueue, pullFromCloud, updateWorkspaceRecord]);

  const activeBabySleep =
    activeSleep && (activeSleep.babyId || primaryBabyId) === activeBaby.id ? activeSleep : null;

  const activeBabyVaccineChecklist: VaccineChecklistMap = useMemo(
    () => ({
      ...(data.vaccineChecklists?.[activeBaby.id] || {}),
      ...(activeBaby.vaccineChecklists || {}),
    }),
    [data.vaccineChecklists, activeBaby.id, activeBaby.vaccineChecklists]
  );

  const activeBabyCustomSchedules: CustomWellBabyItem[] = useMemo(() => {
    const fromBaby = activeBaby.customWellBabySchedules;
    const fromRoot = data.customWellBabySchedules?.[activeBaby.id];
    if (Array.isArray(fromBaby)) return fromBaby;
    if (Array.isArray(fromRoot)) return fromRoot;
    return [];
  }, [activeBaby.customWellBabySchedules, data.customWellBabySchedules, activeBaby.id]);

  return {
    data,
    babies,
    activeBaby,
    members,
    quickTags,
    activeBabyLogs,
    activeBabyGrowth,
    activeBabyVaccines,
    activeBabyVaccineChecklist,
    activeBabyCustomSchedules,
    activeBabyMedical,
    activeHandover,
    gasUrl,
    syncKey,
    geminiApiKey,
    isCloudMode: isValidGasUrl(gasUrl),
    isOnline,
    syncStatus,
    lastSyncedAt,
    syncError,
    offlineQueueCount: offlineQueue.length,
    caregiver: effectiveCaregiver,
    customCaregivers,
    activeSleep: activeBabySleep,
    // Invite / Role permissions
    isInviteMode: resolvedInvite.isInviteMode,
    isInviteDisabled: resolvedInvite.isDisabled,
    invitedMember: resolvedInvite.member,
    currentRole,
    currentMemberId,
    viewDaysLimit,
    allowedTabs,
    allowedNavTabs,
    minAllowedDateKey,
    // Multi-Workspace & Pending URL Invite
    savedWorkspaces,
    activeWorkspaceId,
    activeWorkspace,
    pendingWorkspaceInvite,
    switchWorkspace,
    addAndSwitchWorkspace,
    removeWorkspace,
    dismissPendingWorkspaceInvite,
    acceptPendingWorkspaceInvite,
    // Independent Photo Comments
    addPhotoComment,
    editPhotoComment,
    deletePhotoComment,
    // Mutations
    setActiveBabyId,
    upsertBaby,
    deleteBaby,
    upsertLog,
    addMultipleLogs,
    updateHandoverNote,
    deleteLog,
    updateProfile,
    upsertGrowth,
    deleteGrowth,
    updateVaccine,
    updateVaccineChecklist,
    upsertCustomWellBabyItem,
    deleteCustomWellBabyItem,
    upsertMedical,
    deleteMedical,
    upsertMember,
    toggleMemberStatus,
    deleteMember,
    updateQuickTags,
    resetQuickTagsCategory,
    buildInviteUrl,
    enterMemberPreview,
    applyInviteSession,
    exitInviteSession,
    setCaregiver,
    addCustomCaregiver,
    setGasUrl,
    setSyncKey,
    setGeminiApiKey,
    pullFromCloud,
    pushNow: () => pushSnapshotToCloud(dataRef.current),
    startSleepTimer,
    stopSleepTimer,
    cancelSleepTimer,
    resetToDemoData,
    archiveAndClearDemoData,
    clearLocalCacheAndResync,
  };
}
