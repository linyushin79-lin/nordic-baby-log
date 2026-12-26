export type TabKey = 'daily' | 'album' | 'analytics' | 'growth' | 'family';

export type ThemeMode = 'auto' | 'light' | 'dark';

export type DayThemeId =
  | 'nordic_sage'
  | 'morandi_milktea'
  | 'mist_seasalt'
  | 'soft_peach'
  | 'muji_linen';

export type NightThemeId =
  | 'nordic_pine'
  | 'minimal_charcoal'
  | 'midnight_ocean'
  | 'warm_cocoa'
  | 'oled_black';

export type BabyGender = 'boy' | 'girl';

export type MilkMethod = 'formula' | 'breast_bottle' | 'bottle_mixed' | 'breast_direct' | 'mixed';
export type NippleSize = 'SS' | 'S' | 'M' | '';

export type DiaperKind = 'pee' | 'poop' | 'both';
export type StoolColor = 'golden' | 'ochre' | 'dark_green' | 'pale_warning';
export type StoolConsistency = 'pasty' | 'watery' | 'firm';

export type PumpStorage = 'fridge' | 'freezer';

export type TemperatureSite = 'ear' | 'forehead' | 'rectal' | 'armpit';
export type BathType = 'tub' | 'sponge' | 'hair';
export type AllergyReaction = 'none' | 'mild_watch' | 'allergic';

export type LogType =
  | 'milk'
  | 'diaper'
  | 'sleep'
  | 'temperature'
  | 'medicine'
  | 'bath'
  | 'solid'
  | 'symptom'
  | 'photo'
  | 'pump';

export type FeedingIntervalHours = number;
export type FeedPrepReminderMinutes = 0 | 10 | 15 | 20;

export type QuickTagCategory =
  | 'milk_brand'
  | 'milk_note'
  | 'solid_food'
  | 'solid_note'
  | 'medicine_item'
  | 'symptom_tag'
  | 'bath_note'
  | 'diaper_note';

export type CustomQuickTagsMap = Partial<Record<QuickTagCategory, string[]>>;

export type MemberRole = 'admin' | 'collaborator' | 'viewer';
export type MemberStatus = 'active' | 'disabled';
export type ViewDaysLimit = number | null;
export type PrimaryAllowedTab = 'daily' | 'album' | 'analytics' | 'health';
export type AllowedTabCode = PrimaryAllowedTab | 'settings';

export interface FamilyMember {
  id: string;
  name: string;
  role: MemberRole;
  status: MemberStatus;
  viewDaysLimit: ViewDaysLimit; // null = unlimited; admin is always null
  token: string;
  allowedTabs?: AllowedTabCode[]; // ['daily', 'album', 'analytics', 'health'] (+ 'settings' for admin)
  adminNote?: string;
  createdAt: string;
}

export interface InviteSession {
  memberId: string;
  token: string;
  fallbackName?: string;
  fallbackRole?: MemberRole;
  fallbackDays?: ViewDaysLimit;
  fallbackAllowedTabs?: AllowedTabCode[];
}

export interface SavedWorkspace {
  id: string;
  label: string;
  gasUrl: string;
  accessKey: string;
  role: MemberRole;
  lastSyncedAt: string | null;
}

export interface PendingWorkspaceInvite {
  inviteUrl: string;
  inviteKey: string;
  inviteName: string;
  inviteRoleLabel: string;
  inviteRole: MemberRole;
}

export interface PhotoComment {
  id: string;
  author: string;
  authorId: string;
  text: string;
  createdAt: string;
  updatedAt: string;
}

export interface BaseLogItem {
  id: string;
  babyId?: string;
  type: LogType;
  timestamp: string; // ISO string
  caregiver: string;
  note?: string;
  photoDataUrl?: string; // Compressed Base64 JPEG (preview + upload to GAS Drive)
  photoDriveUrl?: string; // Stored Google Drive link after cloud upload
  comments?: PhotoComment[]; // Photo comments synced via independent GAS comment actions
  isDemo?: boolean; // Marks local Demo Mode entries so they are never synced to cloud
}

export interface MilkLogItem extends BaseLogItem {
  type: 'milk';
  method: MilkMethod;
  amountMl?: number; // for formula / breast_bottle / bottle_mixed total / mixed supplement bottle ml
  breastMilkMl?: number; // for bottle_mixed (瓶餵母乳 ml)
  formulaMl?: number; // for bottle_mixed (配方奶 ml)
  supplementMethod?: 'formula' | 'breast_bottle'; // for mixed feeding supplement bottle type
  estimatedDirectMl?: number; // optional estimated direct nursing ml for mixed feeding (default 0)
  leftMinutes?: number; // for breast_direct / mixed
  rightMinutes?: number; // for breast_direct / mixed
  nippleSize?: NippleSize;
  brand?: string;
}

export interface DiaperLogItem extends BaseLogItem {
  type: 'diaper';
  kind: DiaperKind;
  stoolColor?: StoolColor;
  stoolConsistency?: StoolConsistency;
}

export interface SleepLogItem extends BaseLogItem {
  type: 'sleep';
  startTime: string; // ISO string (same as timestamp)
  endTime: string; // ISO string
  durationMinutes: number;
}

export interface TemperatureLogItem extends BaseLogItem {
  type: 'temperature';
  temperatureC: number;
  measureSite: TemperatureSite;
}

export interface MedicineLogItem extends BaseLogItem {
  type: 'medicine';
  medicineName: string;
  dosage?: string;
  isVitaminD3?: boolean;
}

export interface BathLogItem extends BaseLogItem {
  type: 'bath';
  bathType: BathType;
  waterTempC?: number;
}

export interface SolidLogItem extends BaseLogItem {
  type: 'solid';
  foodName: string;
  foodAmount?: string;
  allergyReaction: AllergyReaction;
}

export interface SymptomLogItem extends BaseLogItem {
  type: 'symptom';
  symptomTags: string[];
}

export interface PhotoLogItem extends BaseLogItem {
  type: 'photo';
  caption?: string;
}

export interface PumpLogItem extends BaseLogItem {
  type: 'pump';
  leftMl: number;
  rightMl: number;
  totalMl: number;
  storage: PumpStorage;
}

export type DailyLogItem =
  | MilkLogItem
  | DiaperLogItem
  | SleepLogItem
  | TemperatureLogItem
  | MedicineLogItem
  | BathLogItem
  | SolidLogItem
  | SymptomLogItem
  | PhotoLogItem
  | PumpLogItem;

export interface ActiveSleepSession {
  babyId?: string;
  startTime: string; // ISO string
  caregiver: string;
}

export interface GrowthRecord {
  id: string;
  babyId?: string;
  date: string; // YYYY-MM-DD
  weightKg?: number;
  heightCm?: number;
  headCm?: number;
  chestCm?: number;
  note?: string;
  linkedMedicalId?: string;
}

export interface VaccineRecord {
  id: string;
  ageMonthLabel: string; // e.g. 出生 24 小時內, 滿 1 個月
  ageMonthOrder: number;
  name: string;
  dose: string;
  fundingType: '公費' | '自費建議';
  completed: boolean;
  completedDate?: string; // YYYY-MM-DD
  clinic?: string;
  reactionTemp?: string;
  note?: string;
}

export interface VaccineChecklistEntry {
  completed: boolean;
  completedDate?: string; // YYYY-MM-DD
  scheduledDate?: string; // YYYY-MM-DD (manual appointment date override)
  scheduledNote?: string; // Appointment note (hospital, clinic room, doctor, etc.)
  note?: string;
  updatedBy?: string;
  updatedAt?: string;
}

export type VaccineChecklistMap = Record<string, VaccineChecklistEntry>;

export type CustomWellBabyCategory =
  | 'self_paid_vaccine'
  | 'clinic_followup'
  | 'other_checkup';

export interface CustomWellBabyItem {
  id: string;
  category: CustomWellBabyCategory;
  title: string;
  scheduledDate: string; // YYYY-MM-DD
  note?: string;
  completed: boolean;
  completedDate?: string; // YYYY-MM-DD
  completedNote?: string;
  createdBy?: string;
  createdAt?: string;
  updatedBy?: string;
  updatedAt?: string;
}

export interface MedicalRecord {
  id: string;
  babyId?: string;
  date: string; // YYYY-MM-DD
  title: string;
  clinic?: string;
  temperature?: string;
  medication?: string;
  note?: string;
  caregiver: string;
  weightKg?: number;
  heightCm?: number;
  headCm?: number;
  chestCm?: number;
  linkedGrowthId?: string;
}

export interface SupplementReminderItem {
  enabled: boolean;
  timeHHMM: string; // e.g. '10:00'
}

export type TempReminderMode = 'daily' | 'vaccine_4h';

export interface TempReminderConfig {
  enabled: boolean;
  mode: TempReminderMode;
  times: string[]; // 1–2 daily HH:MM strings, e.g. ['09:00', '19:00']
  vaccineStartedAt?: string; // ISO string when 48h post-vaccine 4h mode was enabled
}

export interface BabyProfile {
  id: string;
  name: string;
  gender: BabyGender;
  birthDate: string; // YYYY-MM-DD
  avatarDataUrl?: string;
  feedingIntervalHours: FeedingIntervalHours;
  feedReminderEnabled?: boolean;
  feedPrepReminderMinutes?: FeedPrepReminderMinutes;
  dailySupplements: string[];
  supplementReminders?: Record<string, SupplementReminderItem>;
  tempReminder?: TempReminderConfig;
  dailyMilkTargetMl: number;
  vaccineChecklists?: VaccineChecklistMap;
  customWellBabySchedules?: CustomWellBabyItem[];
}

export interface HandoverNoteEntry {
  note: string;
  updatedBy?: string;
  updatedAt?: string;
}

export interface SyncPayload {
  profile: BabyProfile; // Active/primary baby fallback for backward compatibility
  babies?: BabyProfile[];
  members?: FamilyMember[];
  customQuickTags?: CustomQuickTagsMap;
  handoverNote?: string;
  handoverNoteUpdatedBy?: string;
  handoverNoteUpdatedAt?: string;
  handoverNotesByBaby?: Record<string, HandoverNoteEntry>;
  logs: DailyLogItem[];
  growth: GrowthRecord[];
  vaccines: VaccineRecord[]; // Primary baby fallback
  vaccinesByBaby?: Record<string, VaccineRecord[]>;
  vaccineChecklists?: Record<string, VaccineChecklistMap>;
  customWellBabySchedules?: Record<string, CustomWellBabyItem[]>;
  medical: MedicalRecord[];
  updatedAt: string;
  isDemoData?: boolean; // Marks local Demo Mode dataset
}

export interface OfflineQueueItem {
  id: string;
  action: 'upsert_log' | 'delete_log' | 'sync_all';
  payload: unknown;
  createdAt: string;
}

export type SyncStatus = 'demo' | 'synced' | 'syncing' | 'offline_pending' | 'error';

export type CollabNotifyTrigger = 'photo_only' | 'all_logs';

export interface CollabNotifySettings {
  enabled: boolean;
  trigger: CollabNotifyTrigger;
  showLineShareAfterSave: boolean;
}
