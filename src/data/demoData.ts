import {
  BabyProfile,
  DailyLogItem,
  FamilyMember,
  GrowthRecord,
  MedicalRecord,
  SyncPayload,
  VaccineRecord,
} from '../types/baby';
import { DEFAULT_TAIWAN_VACCINES } from './taiwanVaccines';

function formatYMD(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function hoursAgo(now: Date, hours: number, mins = 0): string {
  return new Date(now.getTime() - (hours * 60 + mins) * 60_000).toISOString();
}

function makeDateAt(baseDay: Date, hour: number, minute: number): Date {
  const d = new Date(baseDay);
  d.setHours(hour, minute, 0, 0);
  return d;
}

export function createDemoData(): SyncPayload {
  const now = new Date();
  const birthDateStr = '2026-11-24';
  const birth = new Date(`${birthDateStr}T09:00:00`);

  const primaryBabyId = 'baby-demo-1';

  const profile: BabyProfile = {
    id: primaryBabyId,
    name: '小知知',
    gender: 'girl',
    birthDate: birthDateStr,
    feedingIntervalHours: 3,
    feedPrepReminderMinutes: 10,
    dailySupplements: ['寶乖亞 D3 益生菌'],
    supplementReminders: {
      '寶乖亞 D3 益生菌': { enabled: false, timeHHMM: '10:00' },
    },
    tempReminder: {
      enabled: false,
      mode: 'daily',
      times: ['09:00', '19:00'],
    },
    dailyMilkTargetMl: 780,
  };

  const logs: DailyLogItem[] = [];
  let seq = 1;
  const nextId = (prefix: string) => `${prefix}-demo-${seq++}`;

  // Today's realistic logs anchored near current time so "time since last feed" feels alive (~2h 15m ago)
  const lastFeedIso = hoursAgo(now, 2, 14);
  logs.push({
    id: nextId('milk'),
    type: 'milk',
    timestamp: lastFeedIso,
    caregiver: '媽媽',
    method: 'formula',
    amountMl: 130,
    nippleSize: 'S',
    brand: '啟賦水解 1 號',
    note: '喝得很順，拍嗝有打出來',
  });

  logs.push({
    id: nextId('diaper'),
    type: 'diaper',
    timestamp: hoursAgo(now, 1, 35),
    caregiver: '爸爸',
    kind: 'both',
    stoolColor: 'golden',
    stoolConsistency: 'pasty',
    note: '金黃糊狀，量正常',
  });

  // A recent completed daytime nap
  const napEnd = new Date(now.getTime() - 40 * 60_000);
  const napStart = new Date(napEnd.getTime() - 75 * 60_000);
  logs.push({
    id: nextId('sleep'),
    type: 'sleep',
    timestamp: napStart.toISOString(),
    startTime: napStart.toISOString(),
    endTime: napEnd.toISOString(),
    durationMinutes: 75,
    caregiver: '媽媽',
    note: '包巾包好秒睡',
  });

  // Earlier today entries (ensure they stay on today's date if possible)
  const startOfToday = new Date(now);
  startOfToday.setHours(0, 0, 0, 0);

  const pushIfBeforeNow = (dateObj: Date, build: (iso: string) => DailyLogItem) => {
    if (dateObj.getTime() < now.getTime() - 160 * 60_000 && dateObj.getTime() >= startOfToday.getTime()) {
      logs.push(build(dateObj.toISOString()));
    }
  };

  // Early morning overnight sleep ending around 06:30 today
  const todayNightSleepStart = makeDateAt(now, 1, 15);
  const todayNightSleepEnd = makeDateAt(now, 6, 30);
  if (todayNightSleepEnd.getTime() < now.getTime()) {
    logs.push({
      id: nextId('sleep'),
      type: 'sleep',
      timestamp: todayNightSleepStart.toISOString(),
      startTime: todayNightSleepStart.toISOString(),
      endTime: todayNightSleepEnd.toISOString(),
      durationMinutes: 315,
      caregiver: '爸爸',
      note: '半夜一覺到天亮！',
    });
  } else {
    // If user opens app before 06:30, place a 3h night sleep earlier
    const sEnd = new Date(now.getTime() - 150 * 60_000);
    const sStart = new Date(sEnd.getTime() - 195 * 60_000);
    logs.push({
      id: nextId('sleep'),
      type: 'sleep',
      timestamp: sStart.toISOString(),
      startTime: sStart.toISOString(),
      endTime: sEnd.toISOString(),
      durationMinutes: 195,
      caregiver: '爸爸',
      note: '夜奶後安穩入睡',
    });
  }

  pushIfBeforeNow(makeDateAt(now, 6, 45), (iso) => ({
    id: nextId('milk'),
    type: 'milk',
    timestamp: iso,
    caregiver: '媽媽',
    method: 'breast_bottle',
    amountMl: 120,
    nippleSize: 'S',
    note: '溫母乳瓶餵',
  }));

  pushIfBeforeNow(makeDateAt(now, 7, 10), (iso) => ({
    id: nextId('diaper'),
    type: 'diaper',
    timestamp: iso,
    caregiver: '媽媽',
    kind: 'pee',
    note: '過夜尿布一大包',
  }));

  pushIfBeforeNow(makeDateAt(now, 8, 20), (iso) => ({
    id: nextId('pump'),
    type: 'pump',
    timestamp: iso,
    caregiver: '媽媽',
    leftMl: 75,
    rightMl: 65,
    totalMl: 140,
    storage: 'fridge',
    note: '晨擠奶量不錯',
  }));

  pushIfBeforeNow(makeDateAt(now, 10, 15), (iso) => ({
    id: nextId('milk'),
    type: 'milk',
    timestamp: iso,
    caregiver: '爸爸',
    method: 'formula',
    amountMl: 130,
    nippleSize: 'S',
    brand: '啟賦水解 1 號',
  }));

  pushIfBeforeNow(makeDateAt(now, 11, 5), (iso) => ({
    id: nextId('diaper'),
    type: 'diaper',
    timestamp: iso,
    caregiver: '爸爸',
    kind: 'pee',
  }));

  // Also ensure at least 2 milk feeds & 2 diapers even if opened at 01:00 AM
  const todayLogsCount = logs.filter((l) => l.type === 'milk').length;
  if (todayLogsCount < 2) {
    logs.push({
      id: nextId('milk'),
      type: 'milk',
      timestamp: hoursAgo(now, 5, 40),
      caregiver: '爸爸',
      method: 'breast_bottle',
      amountMl: 120,
      nippleSize: 'S',
      note: '夜奶瓶餵母乳',
    });
    logs.push({
      id: nextId('pump'),
      type: 'pump',
      timestamp: hoursAgo(now, 4, 20),
      caregiver: '媽媽',
      leftMl: 65,
      rightMl: 60,
      totalMl: 125,
      storage: 'fridge',
    });
  }

  // Generate 13 previous days of rich historical logs for 7-day & 14-day Recharts analytics
  for (let daysAgo = 1; daysAgo <= 13; daysAgo++) {
    const day = new Date(now);
    day.setDate(day.getDate() - daysAgo);
    const seed = (daysAgo * 37) % 11;

    // 6 milk feeds per day (mix of breast bottle and formula)
    const feedHours = [2, 6, 10, 14, 18, 21];
    feedHours.forEach((hr, idx) => {
      const isFormula = idx % 2 === 1;
      const baseMl = 115 + Math.max(0, 13 - daysAgo) * 1.5 + ((seed + idx * 3) % 4) * 5;
      const roundedMl = Math.round(baseMl / 5) * 5;
      logs.push({
        id: nextId('milk'),
        type: 'milk',
        timestamp: makeDateAt(day, hr, (idx * 11 + seed) % 45).toISOString(),
        caregiver: idx % 3 === 0 ? '爸爸' : '媽媽',
        method: isFormula ? 'formula' : 'breast_bottle',
        amountMl: roundedMl,
        nippleSize: 'S',
        brand: isFormula ? '啟賦水解 1 號' : undefined,
      });
    });

    // Diapers (5-7 per day)
    const diaperHours = [3, 7, 11, 15, 18, 21];
    diaperHours.forEach((hr, idx) => {
      const isPoop = idx === 1 || (idx === 4 && daysAgo % 2 === 0);
      logs.push({
        id: nextId('diaper'),
        type: 'diaper',
        timestamp: makeDateAt(day, hr, 25).toISOString(),
        caregiver: idx % 2 === 0 ? '媽媽' : '爸爸',
        kind: isPoop ? 'both' : 'pee',
        stoolColor: isPoop ? 'golden' : undefined,
        stoolConsistency: isPoop ? 'pasty' : undefined,
      });
    });

    // Night sleep (22:15 -> next day ~06:15, represented in two segments or 1 long night block)
    const nightStart = makeDateAt(day, 22, 10);
    const nightDur = 460 + (seed % 5) * 15; // ~7.6h - 8.6h
    const nightEnd = new Date(nightStart.getTime() + nightDur * 60_000);
    logs.push({
      id: nextId('sleep'),
      type: 'sleep',
      timestamp: nightStart.toISOString(),
      startTime: nightStart.toISOString(),
      endTime: nightEnd.toISOString(),
      durationMinutes: nightDur,
      caregiver: '爸爸',
    });

    // 3 daytime naps
    const naps = [
      { h: 8, dur: 95 + (seed % 3) * 15 },
      { h: 12, dur: 110 + (seed % 4) * 10 },
      { h: 16, dur: 80 + (seed % 3) * 10 },
    ];
    naps.forEach((n) => {
      const ns = makeDateAt(day, n.h, 30);
      const ne = new Date(ns.getTime() + n.dur * 60_000);
      logs.push({
        id: nextId('sleep'),
        type: 'sleep',
        timestamp: ns.toISOString(),
        startTime: ns.toISOString(),
        endTime: ne.toISOString(),
        durationMinutes: n.dur,
        caregiver: '媽媽',
      });
    });

    // Daily temperature check (with one mild post-vaccine 37.6°C reading 6 days ago)
    const tempVal =
      daysAgo === 6
        ? 37.6
        : Number((36.5 + ((seed % 5) * 0.1) + (daysAgo % 3 === 0 ? 0.2 : 0)).toFixed(1));
    logs.push({
      id: nextId('temperature'),
      type: 'temperature',
      timestamp: makeDateAt(day, 9, 15 + (seed % 20)).toISOString(),
      caregiver: '媽媽',
      temperatureC: tempVal,
      measureSite: 'ear',
      note: daysAgo === 6 ? '接種 2 個月疫苗後輕微體溫偏高，活力佳' : undefined,
    });

    // Daily Vitamin D3 check-in
    logs.push({
      id: nextId('medicine'),
      type: 'medicine',
      timestamp: makeDateAt(day, 10, 5).toISOString(),
      caregiver: '媽媽',
      medicineName: '維生素 D3',
      dosage: '1 滴 (400 IU)',
      isVitaminD3: true,
    });

    // Evening bath around 19:20
    if (daysAgo % 2 === 1 || daysAgo <= 3) {
      logs.push({
        id: nextId('bath'),
        type: 'bath',
        timestamp: makeDateAt(day, 19, 20 + (seed % 15)).toISOString(),
        caregiver: '爸爸',
        bathType: 'tub',
        waterTempC: 38,
      });
    }
  }

  logs.push({
    id: nextId('temperature'),
    type: 'temperature',
    timestamp: hoursAgo(now, 0, 55),
    caregiver: '媽媽',
    temperatureC: 36.8,
    measureSite: 'ear',
    note: '活力正常',
  });

  logs.push({
    id: nextId('medicine'),
    type: 'medicine',
    timestamp: hoursAgo(now, 2, 10),
    caregiver: '媽媽',
    medicineName: '維生素 D3',
    dosage: '1 滴 (400 IU)',
    isVitaminD3: true,
    note: '配奶前滴入口中',
  });

  // Sort logs newest first
  logs.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

  // Growth records: single initial birth measurement record
  const growth: GrowthRecord[] = [
    {
      id: 'gr-birth',
      date: birthDateStr,
      weightKg: 3.505,
      heightCm: 50,
      headCm: 34,
      note: '出生初始紀錄',
    },
  ];

  // Vaccines: mark birth Hepatitis B dose 1 completed on birth date
  const vaccines: VaccineRecord[] = DEFAULT_TAIWAN_VACCINES.map((v) => {
    if (v.id === 'vac-hepb-1') {
      return {
        ...v,
        completed: true,
        completedDate: birthDateStr,
        clinic: '出生醫院嬰兒室',
        reactionTemp: '36.7°C，無不適',
      };
    }
    return { ...v };
  });

  const medical: MedicalRecord[] = [];

  const taggedLogs = logs.map((l) => ({ ...l, babyId: primaryBabyId, isDemo: true }));
  const taggedGrowth = growth.map((g) => ({ ...g, babyId: primaryBabyId }));
  const taggedMedical = medical.map((m) => ({ ...m, babyId: primaryBabyId }));

  const members: FamilyMember[] = [
    {
      id: 'mem-mom',
      name: '媽媽',
      role: 'admin',
      status: 'active',
      viewDaysLimit: null,
      token: 'adm-mom-9f3a8c',
      adminNote: '主要管理員',
      createdAt: birth.toISOString(),
    },
    {
      id: 'mem-dad',
      name: '爸爸',
      role: 'admin',
      status: 'active',
      viewDaysLimit: null,
      token: 'adm-dad-4b7e2d',
      adminNote: '夜奶主力管理員',
      createdAt: birth.toISOString(),
    },
    {
      id: 'mem-nanny',
      name: '陳保母',
      role: 'collaborator',
      status: 'active',
      viewDaysLimit: 7,
      token: 'col-nanny-7k2p9x',
      adminNote: '週一至週五日托照顧（08:30–18:00）',
      createdAt: now.toISOString(),
    },
  ];

  const defaultNote = '微紅屁屁請盡量水洗並擦屁屁膏，早晚交接辛苦了！';

  return {
    profile,
    babies: [profile],
    members,
    handoverNote: defaultNote,
    handoverNoteUpdatedBy: '媽媽',
    handoverNoteUpdatedAt: now.toISOString(),
    handoverNotesByBaby: {
      [primaryBabyId]: {
        note: defaultNote,
        updatedBy: '媽媽',
        updatedAt: now.toISOString(),
      },
    },
    logs: taggedLogs,
    growth: taggedGrowth,
    vaccines,
    vaccinesByBaby: {
      [primaryBabyId]: vaccines,
    },
    medical: taggedMedical,
    updatedAt: now.toISOString(),
    isDemoData: true,
  };
}

/**
 * Clean empty production payload used when cloud binding is active and the sheet has no records yet.
 * Contains zero fake demo logs, zero fake growth entries, and zero demo notes.
 */
export function createEmptyCloudPayload(): SyncPayload {
  const nowIso = new Date().toISOString();
  const primaryBabyId = 'baby-1';
  const todayStr = formatYMD(new Date());

  const profile: BabyProfile = {
    id: primaryBabyId,
    name: '小寶貝',
    gender: 'girl',
    birthDate: todayStr,
    feedingIntervalHours: 3,
    feedReminderEnabled: true,
    feedPrepReminderMinutes: 10,
    dailySupplements: ['寶乖亞 D3 益生菌'],
    supplementReminders: {
      '寶乖亞 D3 益生菌': { enabled: false, timeHHMM: '10:00' },
    },
    tempReminder: {
      enabled: false,
      mode: 'daily',
      times: ['09:00', '19:00'],
    },
    dailyMilkTargetMl: 780,
  };

  const vaccines: VaccineRecord[] = DEFAULT_TAIWAN_VACCINES.map((v) => ({ ...v }));

  const members: FamilyMember[] = [
    {
      id: 'mem-mom',
      name: '媽媽',
      role: 'admin',
      status: 'active',
      viewDaysLimit: null,
      token: 'adm-mom-9f3a8c',
      adminNote: '主要管理員',
      createdAt: nowIso,
    },
    {
      id: 'mem-dad',
      name: '爸爸',
      role: 'admin',
      status: 'active',
      viewDaysLimit: null,
      token: 'adm-dad-4b7e2d',
      adminNote: '共同管理員',
      createdAt: nowIso,
    },
  ];

  return {
    profile,
    babies: [profile],
    members,
    handoverNote: '',
    handoverNotesByBaby: {
      [primaryBabyId]: {
        note: '',
      },
    },
    logs: [],
    growth: [],
    vaccines,
    vaccinesByBaby: {
      [primaryBabyId]: vaccines,
    },
    medical: [],
    updatedAt: nowIso,
    isDemoData: false,
  };
}
