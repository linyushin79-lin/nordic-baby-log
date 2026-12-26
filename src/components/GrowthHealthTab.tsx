import React, { useEffect, useMemo, useState } from 'react';
import {
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Circle,
  Pencil,
  Plus,
  Ruler,
  Stethoscope,
  Syringe,
  Trash2,
  X,
} from 'lucide-react';
import { ThemePalette } from '../data/themes';
import {
  getStageBounds,
  GrowthAgeStage,
  GrowthMetricKey,
  interpolatePercentileAtMonth,
  interpolateStandardPointAtMonth,
  WHO_GROWTH_DATA,
} from '../data/whoStandards';
import {
  BabyGender,
  BabyProfile,
  CustomWellBabyItem,
  GrowthRecord,
  MedicalRecord,
  VaccineChecklistEntry,
  VaccineChecklistMap,
  VaccineRecord,
} from '../types/baby';
import {
  calculateAgeMonthsAtDate,
  calculateBabyAge,
  toLocalDateKey,
} from '../utils/formatters';
import { WellBabyScheduleCard } from './WellBabyScheduleCard';

interface GrowthHealthTabProps {
  profile: BabyProfile;
  caregiver: string;
  growth: GrowthRecord[];
  vaccines: VaccineRecord[];
  vaccineChecklist: VaccineChecklistMap;
  customSchedules: CustomWellBabyItem[];
  medical: MedicalRecord[];
  isDark: boolean;
  activeTheme: ThemePalette;
  isViewer?: boolean;
  onUpsertGrowth: (record: GrowthRecord) => void;
  onDeleteGrowth: (id: string) => void;
  onUpdateVaccine: (vaccine: VaccineRecord) => void;
  onUpdateVaccineChecklist: (milestoneId: string, entry: VaccineChecklistEntry) => void;
  onUpsertCustomSchedule: (item: CustomWellBabyItem) => void;
  onDeleteCustomSchedule: (id: string) => void;
  onCalendarDownloaded?: (itemTitle: string) => void;
  onScheduleEditingChange?: (isEditing: boolean) => void;
  onUpsertMedical: (record: MedicalRecord, syncedGrowth?: GrowthRecord) => void;
  onDeleteMedical: (id: string) => void;
}

const METRIC_META: Record<GrowthMetricKey, { label: string; unit: string }> = {
  weightKg: { label: '體重', unit: 'kg' },
  heightCm: { label: '身高', unit: 'cm' },
  headCm: { label: '頭圍', unit: 'cm' },
};

function sanitizeDecimalInput(raw: string): string {
  const cleaned = raw.replace(/[^0-9.]/g, '');
  const parts = cleaned.split('.');
  return parts.length <= 2 ? cleaned : `${parts[0]}.${parts.slice(1).join('')}`;
}

function parseOptionalPositiveNumber(raw: string): number | undefined {
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  const n = Number(trimmed);
  if (!Number.isFinite(n) || n <= 0) return undefined;
  return Math.round(n * 1000) / 1000;
}

function getDefaultAgeStage(birthDate: string): GrowthAgeStage {
  const age = calculateBabyAge(birthDate);
  return age.monthsFloat >= 12 ? '12-24' : '0-12';
}

export const GrowthHealthTab: React.FC<GrowthHealthTabProps> = ({
  profile,
  caregiver,
  growth,
  vaccines,
  vaccineChecklist,
  customSchedules,
  medical,
  isDark,
  activeTheme,
  isViewer = false,
  onUpsertGrowth,
  onDeleteGrowth,
  onUpdateVaccine,
  onUpdateVaccineChecklist,
  onUpsertCustomSchedule,
  onDeleteCustomSchedule,
  onCalendarDownloaded,
  onScheduleEditingChange,
  onUpsertMedical,
  onDeleteMedical,
}) => {
  const [metric, setMetric] = useState<GrowthMetricKey>('weightKg');
  const [ageStage, setAgeStage] = useState<GrowthAgeStage>(() =>
    getDefaultAgeStage(profile.birthDate)
  );
  const [standardGender, setStandardGender] = useState<BabyGender>(() =>
    profile.gender === 'boy' ? 'boy' : 'girl'
  );
  const [healthSection, setHealthSection] = useState<'vaccines' | 'medical'>('vaccines');

  useEffect(() => {
    setStandardGender(profile.gender === 'boy' ? 'boy' : 'girl');
    setAgeStage(getDefaultAgeStage(profile.birthDate));
  }, [profile.id, profile.gender, profile.birthDate]);

  // Growth form state (all numeric fields stored as string during editing)
  const [showGrowthForm, setShowGrowthForm] = useState(false);
  const [gDate, setGDate] = useState(() => toLocalDateKey(new Date()));
  const [gWeight, setGWeight] = useState('');
  const [gHeight, setGHeight] = useState('');
  const [gHead, setGHead] = useState('');
  const [gChest, setGChest] = useState('');
  const [gNote, setGNote] = useState('');

  // Vaccine inline detail editor
  const [expandedVacId, setExpandedVacId] = useState<string | null>(null);

  // Medical form state (supports both create & edit + synced well-baby measurements)
  const [showMedForm, setShowMedForm] = useState(false);
  const [editingMedicalId, setEditingMedicalId] = useState<string | null>(null);
  const [editingLinkedGrowthId, setEditingLinkedGrowthId] = useState<string | undefined>(undefined);
  const [mDate, setMDate] = useState(() => toLocalDateKey(new Date()));
  const [mTitle, setMTitle] = useState('');
  const [mClinic, setMClinic] = useState('');
  const [mTemp, setMTemp] = useState('');
  const [mMedication, setMMedication] = useState('');
  const [mNote, setMNote] = useState('');
  const [showMedMeasurements, setShowMedMeasurements] = useState(true);
  const [mWeight, setMWeight] = useState('');
  const [mHeight, setMHeight] = useState('');
  const [mHead, setMHead] = useState('');
  const [mChest, setMChest] = useState('');

  const stageBounds = useMemo(() => getStageBounds(ageStage), [ageStage]);

  // Merge Taiwan MOHW/WHO percentile reference points for active stage with baby's measurements in range
  const chartData = useMemo(() => {
    const { minMonth, maxMonth } = stageBounds;
    const standard = WHO_GROWTH_DATA[standardGender][metric].filter(
      (pt) => pt.month >= minMonth && pt.month <= maxMonth
    );

    const rows: Array<{
      month: number;
      p3?: number;
      p15?: number;
      p50?: number;
      p85?: number;
      p97?: number;
      babyVal?: number;
      recordDate?: string;
    }> = standard.map((pt) => ({ ...pt }));

    growth.forEach((rec) => {
      const val = rec[metric];
      if (val === undefined || Number.isNaN(val)) return;
      const ageM = calculateAgeMonthsAtDate(profile.birthDate, rec.date);
      if (ageM < minMonth || ageM > maxMonth) return;

      const existing = rows.find((r) => Math.abs(r.month - ageM) < 0.05);
      if (existing) {
        existing.babyVal = val;
        existing.recordDate = rec.date;
      } else {
        const interp = interpolateStandardPointAtMonth(standardGender, metric, ageM);
        rows.push({
          ...interp,
          babyVal: val,
          recordDate: rec.date,
        });
      }
    });

    rows.sort((a, b) => a.month - b.month);
    return rows;
  }, [standardGender, profile.birthDate, metric, growth, stageBounds]);

  const stageMeasurementCount = useMemo(() => {
    const { minMonth, maxMonth } = stageBounds;
    return growth.filter((rec) => {
      const val = rec[metric];
      if (val === undefined || Number.isNaN(val)) return false;
      const ageM = calculateAgeMonthsAtDate(profile.birthDate, rec.date);
      return ageM >= minMonth && ageM <= maxMonth;
    }).length;
  }, [growth, metric, profile.birthDate, stageBounds]);

  const latestMetricSummary = useMemo(() => {
    const valid = growth.filter((g) => g[metric] !== undefined);
    if (valid.length === 0) return null;
    const last = valid[valid.length - 1];
    const val = last[metric]!;
    const ageM = calculateAgeMonthsAtDate(profile.birthDate, last.date);
    const band = interpolatePercentileAtMonth(standardGender, metric, ageM, val);
    return { val, date: last.date, ageM, band };
  }, [growth, metric, profile.birthDate, standardGender]);

  const completedVacCount = useMemo(
    () => vaccines.filter((v) => v.completed).length,
    [vaccines]
  );

  const axisColor = activeTheme.muted;
  const gridColor = activeTheme.border;
  const curveMuted = isDark ? '#54645E' : '#C7D3CC';
  const curveMid = activeTheme.accent;
  const babyLineColor = isDark ? '#D99586' : '#D68C7C';

  const handleSaveGrowth = (e: React.FormEvent) => {
    e.preventDefault();
    const w = parseOptionalPositiveNumber(gWeight);
    const h = parseOptionalPositiveNumber(gHeight);
    const hd = parseOptionalPositiveNumber(gHead);
    const ch = parseOptionalPositiveNumber(gChest);
    if (w === undefined && h === undefined && hd === undefined && ch === undefined) return;
    onUpsertGrowth({
      id: `gr-${Date.now()}`,
      date: gDate,
      weightKg: w,
      heightCm: h,
      headCm: hd,
      chestCm: ch,
      note: gNote.trim() || undefined,
    });
    setGWeight('');
    setGHeight('');
    setGHead('');
    setGChest('');
    setGNote('');
    setShowGrowthForm(false);
  };

  const resetMedForm = () => {
    setEditingMedicalId(null);
    setEditingLinkedGrowthId(undefined);
    setMDate(toLocalDateKey(new Date()));
    setMTitle('');
    setMClinic('');
    setMTemp('');
    setMMedication('');
    setMNote('');
    setMWeight('');
    setMHeight('');
    setMHead('');
    setMChest('');
    setShowMedMeasurements(true);
    setShowMedForm(false);
  };

  const openNewMedicalForm = () => {
    if (showMedForm && !editingMedicalId) {
      resetMedForm();
      return;
    }
    setEditingMedicalId(null);
    setEditingLinkedGrowthId(undefined);
    setMDate(toLocalDateKey(new Date()));
    setMTitle('');
    setMClinic('');
    setMTemp('');
    setMMedication('');
    setMNote('');
    setMWeight('');
    setMHeight('');
    setMHead('');
    setMChest('');
    setShowMedMeasurements(true);
    setShowMedForm(true);
  };

  const openEditMedicalForm = (rec: MedicalRecord) => {
    setEditingMedicalId(rec.id);
    setEditingLinkedGrowthId(rec.linkedGrowthId);
    setMDate(rec.date || toLocalDateKey(new Date()));
    setMTitle(rec.title || '');
    setMClinic(rec.clinic || '');
    setMTemp(rec.temperature || '');
    setMMedication(rec.medication || '');
    setMNote(rec.note || '');
    setMWeight(rec.weightKg !== undefined ? String(rec.weightKg) : '');
    setMHeight(rec.heightCm !== undefined ? String(rec.heightCm) : '');
    setMHead(rec.headCm !== undefined ? String(rec.headCm) : '');
    setMChest(rec.chestCm !== undefined ? String(rec.chestCm) : '');
    setShowMedMeasurements(true);
    setShowMedForm(true);
  };

  const handleSaveMedical = (e: React.FormEvent) => {
    e.preventDefault();
    if (!mTitle.trim()) return;

    const w = parseOptionalPositiveNumber(mWeight);
    const h = parseOptionalPositiveNumber(mHeight);
    const hd = parseOptionalPositiveNumber(mHead);
    const ch = parseOptionalPositiveNumber(mChest);
    const hasAnyMeasurement =
      w !== undefined || h !== undefined || hd !== undefined || ch !== undefined;

    const medId = editingMedicalId || `med-${Date.now()}`;
    const linkedGrowthId = hasAnyMeasurement
      ? editingLinkedGrowthId || `gr-${medId}`
      : editingLinkedGrowthId;

    const medRecord: MedicalRecord = {
      id: medId,
      date: mDate,
      title: mTitle.trim(),
      clinic: mClinic.trim() || undefined,
      temperature: mTemp.trim() || undefined,
      medication: mMedication.trim() || undefined,
      note: mNote.trim() || undefined,
      caregiver,
      weightKg: w,
      heightCm: h,
      headCm: hd,
      chestCm: ch,
      linkedGrowthId,
    };

    const syncedGrowth: GrowthRecord | undefined = hasAnyMeasurement
      ? {
          id: linkedGrowthId!,
          date: mDate,
          weightKg: w,
          heightCm: h,
          headCm: hd,
          chestCm: ch,
          note: `${mTitle.trim()}${mClinic.trim() ? `（${mClinic.trim()}）` : ''}`,
          linkedMedicalId: medId,
        }
      : undefined;

    onUpsertMedical(medRecord, syncedGrowth);
    resetMedForm();
  };

  return (
    <div className="px-4 py-4 space-y-5">
      {/* Section 1: Taiwan MOHW / WHO Growth Curve (0-12m & 12-24m) */}
      <section className="rounded-2xl bg-theme-card border border-theme-border p-4 space-y-3.5">
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="flex items-center gap-1.5 text-sm font-bold text-theme-text">
              <Ruler className="w-4 h-4 text-[#D68C7C]" />
              <span>衛福部生長曲線（{stageBounds.rangeLabel}）</span>
            </div>
            <div className="text-xs text-theme-muted mt-0.5">
              目前套用：{standardGender === 'girl' ? '女寶曲線' : '男寶曲線'} · 3% / 15% / 50% / 85% / 97%
            </div>
          </div>

          {!isViewer && (
            <button
              type="button"
              onClick={() => setShowGrowthForm((prev) => !prev)}
              className="min-h-[38px] px-3 rounded-xl bg-[#D68C7C] dark:bg-[#C27B6B] text-white text-xs font-semibold flex items-center gap-1 whitespace-nowrap shrink-0 active:scale-95 transition-transform"
            >
              {showGrowthForm ? <X className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
              <span>{showGrowthForm ? '收合' : '新增量測'}</span>
            </button>
          )}
        </div>

        {/* Age Stage Segmented Control: 0–12m (0–1 歲) vs 12–24m (1–2 歲) */}
        <div
          role="tablist"
          aria-label="生長曲線月齡階段切換"
          className="grid grid-cols-2 gap-1 p-1 rounded-full bg-theme-soft border border-theme-border"
        >
          {(
            [
              { key: '0-12', label: '0–12 個月（0–1 歲）' },
              { key: '12-24', label: '12–24 個月（1–2 歲）' },
            ] as const
          ).map((opt) => (
            <button
              key={opt.key}
              type="button"
              role="tab"
              aria-selected={ageStage === opt.key}
              onClick={() => setAgeStage(opt.key)}
              className={`min-h-[36px] px-2 rounded-full text-xs font-semibold transition-all whitespace-nowrap ${
                ageStage === opt.key
                  ? 'bg-theme-card text-theme-text shadow-xs border border-theme-border'
                  : 'text-theme-muted hover:text-theme-text'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        {/* Reference Standard Gender Toggle Capsule */}
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-medium text-theme-muted">
            參考標準切換
          </span>
          <div className="inline-flex items-center gap-1 p-1 rounded-full bg-theme-soft border border-theme-border">
            {(
              [
                { key: 'girl', label: '女寶標準' },
                { key: 'boy', label: '男寶標準' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.key}
                type="button"
                onClick={() => setStandardGender(opt.key)}
                className={`min-h-[32px] px-3 rounded-full text-xs font-semibold transition-all whitespace-nowrap ${
                  standardGender === opt.key
                    ? opt.key === 'girl'
                      ? 'bg-[#D68C7C] dark:bg-[#C27B6B] text-white shadow-xs'
                      : 'bg-theme-accent text-white shadow-xs'
                    : 'text-theme-muted'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Metric Switch */}
        <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-theme-soft">
          {(Object.keys(METRIC_META) as GrowthMetricKey[]).map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => setMetric(key)}
              className={`min-h-[38px] rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                metric === key
                  ? 'bg-theme-card text-theme-text shadow-xs'
                  : 'text-theme-muted'
              }`}
            >
              {METRIC_META[key].label} ({METRIC_META[key].unit})
            </button>
          ))}
        </div>

        {/* Inline Add Growth Record Form */}
        {!isViewer && showGrowthForm && (
          <form
            onSubmit={handleSaveGrowth}
            className="rounded-xl bg-theme-bg border border-theme-border p-3.5 space-y-3"
          >
            <div className="grid grid-cols-2 gap-2.5">
              <div className="col-span-2">
                <label className="block text-[11px] font-medium text-theme-muted mb-1">
                  量測日期
                </label>
                <input
                  type="date"
                  value={gDate}
                  onChange={(e) => setGDate(e.target.value)}
                  required
                  className="w-full min-h-[40px] px-3 rounded-xl bg-theme-card border border-theme-border text-sm font-num"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-theme-muted mb-1">
                  體重 (kg)
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  placeholder="例如 4.35"
                  value={gWeight}
                  onChange={(e) => setGWeight(sanitizeDecimalInput(e.target.value))}
                  onBlur={() => {
                    if (!gWeight.trim()) return;
                    const parsed = Number(gWeight);
                    if (Number.isNaN(parsed) || parsed <= 0) {
                      setGWeight('');
                    } else {
                      setGWeight(String(Math.max(1, Math.min(25, parsed))));
                    }
                  }}
                  className="w-full min-h-[40px] px-3 rounded-xl bg-theme-card border border-theme-border text-sm font-num"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-theme-muted mb-1">
                  身高 (cm)
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  placeholder="例如 59.0"
                  value={gHeight}
                  onChange={(e) => setGHeight(sanitizeDecimalInput(e.target.value))}
                  onBlur={() => {
                    if (!gHeight.trim()) return;
                    const parsed = Number(gHeight);
                    if (Number.isNaN(parsed) || parsed <= 0) {
                      setGHeight('');
                    } else {
                      setGHeight(String(Math.max(35, Math.min(120, parsed))));
                    }
                  }}
                  className="w-full min-h-[40px] px-3 rounded-xl bg-theme-card border border-theme-border text-sm font-num"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-theme-muted mb-1">
                  頭圍 (cm)
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  placeholder="例如 39.5"
                  value={gHead}
                  onChange={(e) => setGHead(sanitizeDecimalInput(e.target.value))}
                  onBlur={() => {
                    if (!gHead.trim()) return;
                    const parsed = Number(gHead);
                    if (Number.isNaN(parsed) || parsed <= 0) {
                      setGHead('');
                    } else {
                      setGHead(String(Math.max(25, Math.min(60, parsed))));
                    }
                  }}
                  className="w-full min-h-[40px] px-3 rounded-xl bg-theme-card border border-theme-border text-sm font-num"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-theme-muted mb-1">
                  胸圍 (cm)
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  placeholder="例如 36.0"
                  value={gChest}
                  onChange={(e) => setGChest(sanitizeDecimalInput(e.target.value))}
                  onBlur={() => {
                    if (!gChest.trim()) return;
                    const parsed = Number(gChest);
                    if (Number.isNaN(parsed) || parsed <= 0) {
                      setGChest('');
                    } else {
                      setGChest(String(Math.max(20, Math.min(70, parsed))));
                    }
                  }}
                  className="w-full min-h-[40px] px-3 rounded-xl bg-theme-card border border-theme-border text-sm font-num"
                />
              </div>
              <div className="col-span-2">
                <label className="block text-[11px] font-medium text-theme-muted mb-1">
                  備註（選填）
                </label>
                <input
                  type="text"
                  placeholder="健兒門診量測"
                  value={gNote}
                  onChange={(e) => setGNote(e.target.value)}
                  className="w-full min-h-[40px] px-3 rounded-xl bg-theme-card border border-theme-border text-sm"
                />
              </div>
            </div>
            <button
              type="submit"
              className="w-full min-h-[44px] rounded-xl bg-theme-accent text-white text-sm font-semibold"
            >
              儲存生長量測
            </button>
          </form>
        )}

        {/* Latest Percentile Readout */}
        {latestMetricSummary && (
          <div className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-theme-bg text-xs gap-2">
            <div className="text-theme-muted truncate">
              最新{METRIC_META[metric].label}（{latestMetricSummary.date}）
            </div>
            <div className="font-num font-semibold text-theme-text whitespace-nowrap shrink-0">
              <span className="text-[#D68C7C] dark:text-[#D99586] mr-1.5">
                {latestMetricSummary.val} {METRIC_META[metric].unit}
              </span>
              <span>· 落點 {latestMetricSummary.band}</span>
            </div>
          </div>
        )}

        {/* MOHW / WHO Percentile ComposedChart */}
        <div className="space-y-1.5">
          <div className="h-[240px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={chartData} margin={{ top: 10, right: 12, left: -16, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
                <XAxis
                  dataKey="month"
                  type="number"
                  domain={[stageBounds.minMonth, stageBounds.maxMonth]}
                  ticks={stageBounds.ticks}
                  tickFormatter={(v) => `${v}m`}
                  tick={{ fontSize: 11, fill: axisColor }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  domain={['auto', 'auto']}
                  tick={{ fontSize: 11, fill: axisColor }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: activeTheme.card,
                    borderColor: activeTheme.border,
                    borderRadius: '14px',
                    fontSize: '12px',
                    color: activeTheme.text,
                  }}
                  labelFormatter={(label) => `${label} 個月`}
                  formatter={(value: unknown, name: unknown) => {
                    const labels: Record<string, string> = {
                      p97: '97%',
                      p85: '85%',
                      p50: '50% 中位數',
                      p15: '15%',
                      p3: '3%',
                      babyVal: `${profile.name}量測`,
                    };
                    return [
                      `${value} ${METRIC_META[metric].unit}`,
                      labels[String(name)] || String(name),
                    ];
                  }}
                />
                <Line
                  type="monotone"
                  dataKey="p97"
                  stroke={curveMuted}
                  strokeWidth={1}
                  strokeDasharray="3 3"
                  dot={false}
                  isAnimationActive={false}
                />
                <Line
                  type="monotone"
                  dataKey="p85"
                  stroke={curveMuted}
                  strokeWidth={1.1}
                  dot={false}
                  isAnimationActive={false}
                />
                <Line
                  type="monotone"
                  dataKey="p50"
                  stroke={curveMid}
                  strokeWidth={1.6}
                  strokeDasharray="5 3"
                  dot={false}
                  isAnimationActive={false}
                />
                <Line
                  type="monotone"
                  dataKey="p15"
                  stroke={curveMuted}
                  strokeWidth={1.1}
                  dot={false}
                  isAnimationActive={false}
                />
                <Line
                  type="monotone"
                  dataKey="p3"
                  stroke={curveMuted}
                  strokeWidth={1}
                  strokeDasharray="3 3"
                  dot={false}
                  isAnimationActive={false}
                />
                <Line
                  type="monotone"
                  dataKey="babyVal"
                  stroke={babyLineColor}
                  strokeWidth={2.8}
                  connectNulls
                  dot={{ r: 5, fill: babyLineColor, stroke: activeTheme.card, strokeWidth: 2 }}
                  activeDot={{ r: 6.5 }}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>

          {stageMeasurementCount === 0 && (
            <p className="text-[11px] text-theme-muted text-center">
              目前尚未有 {stageBounds.rangeLabel} 階段的{METRIC_META[metric].label}量測紀錄，上圖為衛福部標準參考曲線。
            </p>
          )}
        </div>

        {/* Recorded Growth History List */}
        {growth.length > 0 && (
          <div className="pt-2 border-t border-theme-border space-y-2">
            <div className="text-xs font-semibold text-theme-muted">
              歷史量測紀錄
            </div>
            <div className="divide-y divide-theme-border">
              {[...growth].reverse().map((g) => (
                <div
                  key={g.id}
                  className="py-2 flex items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-num font-semibold text-theme-text">
                      {g.date}
                      <span className="font-normal text-theme-muted ml-2">
                        {[
                          g.weightKg !== undefined ? `${g.weightKg} kg` : null,
                          g.heightCm !== undefined ? `${g.heightCm} cm` : null,
                          g.headCm !== undefined ? `頭圍 ${g.headCm} cm` : null,
                          g.chestCm !== undefined ? `胸圍 ${g.chestCm} cm` : null,
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </span>
                    </div>
                    {g.note && (
                      <div className="text-[11px] text-theme-muted truncate mt-0.5">
                        {g.note}
                      </div>
                    )}
                  </div>
                  {!isViewer && (
                    <button
                      type="button"
                      onClick={() => onDeleteGrowth(g.id)}
                      aria-label="刪除此筆量測"
                      className="w-9 h-9 rounded-lg flex items-center justify-center text-[#9BA7A0] hover:text-[#D68C7C] shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Section 2: Taiwan MOHW 7 Free Well-Baby Checkups, Public Vaccines & Custom Schedules */}
      <WellBabyScheduleCard
        profile={profile}
        caregiver={caregiver}
        checklist={vaccineChecklist}
        customSchedules={customSchedules}
        isViewer={isViewer}
        onSaveCheckIn={onUpdateVaccineChecklist}
        onUpsertCustomSchedule={onUpsertCustomSchedule}
        onDeleteCustomSchedule={onDeleteCustomSchedule}
        onCalendarDownloaded={onCalendarDownloaded}
        onEditingChange={onScheduleEditingChange}
      />

      {/* Section 3: Taiwan MOHW Detailed Vaccines & Medical Logs */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1 p-1 rounded-xl bg-theme-soft">
            <button
              type="button"
              onClick={() => setHealthSection('vaccines')}
              className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                healthSection === 'vaccines'
                  ? 'bg-theme-card dark:bg-theme-hover text-theme-text shadow-xs'
                  : 'text-theme-muted'
              }`}
            >
              <Syringe className="w-3.5 h-3.5" />
              <span>台灣常規疫苗 ({completedVacCount}/{vaccines.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setHealthSection('medical')}
              className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                healthSection === 'medical'
                  ? 'bg-theme-card dark:bg-theme-hover text-theme-text shadow-xs'
                  : 'text-theme-muted'
              }`}
            >
              <Stethoscope className="w-3.5 h-3.5" />
              <span>就醫與用藥</span>
            </button>
          </div>
        </div>

        {healthSection === 'vaccines' ? (
          <div className="rounded-2xl bg-theme-card border border-theme-border divide-y divide-theme-border overflow-hidden">
            {vaccines.map((vac) => {
              const isExpanded = expandedVacId === vac.id;
              return (
                <div key={vac.id} className="p-3.5">
                  <div className="flex items-start gap-3">
                    {isViewer ? (
                      <div className="w-10 h-10 -m-1.5 flex items-center justify-center shrink-0 text-theme-accent">
                        {vac.completed ? (
                          <CheckCircle2 className="w-5 h-5" />
                        ) : (
                          <Circle className="w-5 h-5 text-[#B8C4BC] dark:text-[#555F59]" />
                        )}
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateVaccine({
                            ...vac,
                            completed: !vac.completed,
                            completedDate:
                              !vac.completed && !vac.completedDate
                                ? toLocalDateKey(new Date())
                                : vac.completedDate,
                          })
                        }
                        aria-label={vac.completed ? '標記為尚未接種' : '標記為已完成接種'}
                        className="w-10 h-10 -m-1.5 flex items-center justify-center shrink-0 text-theme-accent"
                      >
                        {vac.completed ? (
                          <CheckCircle2 className="w-5 h-5" />
                        ) : (
                          <Circle className="w-5 h-5 text-[#B8C4BC] dark:text-[#555F59]" />
                        )}
                      </button>
                    )}

                    <div
                      onClick={isViewer ? undefined : () => setExpandedVacId(isExpanded ? null : vac.id)}
                      role={isViewer ? undefined : 'button'}
                      tabIndex={isViewer ? undefined : 0}
                      className={`min-w-0 flex-1 text-left ${isViewer ? '' : 'cursor-pointer'}`}
                    >
                      <div className="text-[11px] font-medium text-theme-muted">
                        {vac.ageMonthLabel} · {vac.fundingType}
                      </div>
                      <div
                        className={`text-sm font-semibold mt-0.5 leading-snug ${
                          vac.completed
                            ? 'text-theme-muted line-through'
                            : 'text-theme-text'
                        }`}
                      >
                        {vac.name}（{vac.dose}）
                      </div>
                      {(vac.completedDate || vac.clinic || vac.reactionTemp) && (
                        <div className="text-xs text-theme-accent mt-1 font-num">
                          {[vac.completedDate, vac.clinic, vac.reactionTemp]
                            .filter(Boolean)
                            .join(' · ')}
                        </div>
                      )}
                    </div>
                  </div>

                  {!isViewer && isExpanded && (
                    <div className="mt-3 pt-3 border-t border-theme-border grid grid-cols-2 gap-2.5">
                      <div>
                        <label className="block text-[11px] text-theme-muted mb-1">
                          施打日期
                        </label>
                        <input
                          type="date"
                          value={vac.completedDate || ''}
                          onChange={(e) =>
                            onUpdateVaccine({
                              ...vac,
                              completedDate: e.target.value,
                              completed: Boolean(e.target.value) || vac.completed,
                            })
                          }
                          className="w-full min-h-[40px] px-2.5 rounded-xl bg-theme-bg border border-theme-border text-xs font-num"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] text-theme-muted mb-1">
                          接種院所
                        </label>
                        <input
                          type="text"
                          value={vac.clinic || ''}
                          placeholder="如：台大小兒科"
                          onChange={(e) =>
                            onUpdateVaccine({ ...vac, clinic: e.target.value })
                          }
                          className="w-full min-h-[40px] px-2.5 rounded-xl bg-theme-bg border border-theme-border text-xs"
                        />
                      </div>
                      <div className="col-span-2">
                        <label className="block text-[11px] text-theme-muted mb-1">
                          體溫與接種反應備註
                        </label>
                        <input
                          type="text"
                          value={vac.reactionTemp || ''}
                          placeholder="如：37.1°C，施打部位微紅、隔天退"
                          onChange={(e) =>
                            onUpdateVaccine({ ...vac, reactionTemp: e.target.value })
                          }
                          className="w-full min-h-[40px] px-2.5 rounded-xl bg-theme-bg border border-theme-border text-xs"
                        />
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          <div className="space-y-3">
            {!isViewer && (
              <button
                type="button"
                onClick={openNewMedicalForm}
                className="w-full min-h-[46px] rounded-2xl bg-theme-card border border-theme-border text-sm font-semibold text-[#D68C7C] dark:text-[#D99586] flex items-center justify-center gap-1.5 active:scale-[0.98] transition-transform"
              >
                {showMedForm && !editingMedicalId ? (
                  <X className="w-4 h-4" />
                ) : (
                  <Plus className="w-4 h-4" />
                )}
                <span>
                  {showMedForm && !editingMedicalId ? '取消新增' : '新增就醫或用藥紀錄'}
                </span>
              </button>
            )}

            {!isViewer && showMedForm && (
              <form
                onSubmit={handleSaveMedical}
                className="rounded-2xl bg-theme-card border border-theme-border p-4 space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="text-xs font-bold text-theme-text">
                    {editingMedicalId ? '編輯就醫／用藥紀錄' : '新增就醫／用藥紀錄'}
                  </div>
                  {editingMedicalId && (
                    <button
                      type="button"
                      onClick={resetMedForm}
                      className="text-xs font-semibold text-theme-muted hover:text-theme-text px-2 py-1 rounded-lg"
                    >
                      取消編輯
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[11px] text-theme-muted mb-1">
                      日期
                    </label>
                    <input
                      type="date"
                      value={mDate}
                      onChange={(e) => setMDate(e.target.value)}
                      required
                      className="w-full min-h-[40px] px-2.5 rounded-xl bg-theme-bg border border-theme-border text-xs font-num"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-theme-muted mb-1">
                      體溫（選填）
                    </label>
                    <input
                      type="text"
                      value={mTemp}
                      onChange={(e) => setMTemp(e.target.value)}
                      placeholder="例如 37.8°C"
                      className="w-full min-h-[40px] px-2.5 rounded-xl bg-theme-bg border border-theme-border text-xs font-num"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] text-theme-muted mb-1">
                    就醫事由 / 症狀標題
                  </label>
                  <input
                    type="text"
                    value={mTitle}
                    onChange={(e) => setMTitle(e.target.value)}
                    required
                    placeholder="例如：健兒門診、紅屁屁擦藥、鼻塞看診"
                    className="w-full min-h-[42px] px-3 rounded-xl bg-theme-bg border border-theme-border text-sm"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[11px] text-theme-muted mb-1">
                      院所名稱
                    </label>
                    <input
                      type="text"
                      value={mClinic}
                      onChange={(e) => setMClinic(e.target.value)}
                      placeholder="小兒科診所"
                      className="w-full min-h-[40px] px-2.5 rounded-xl bg-theme-bg border border-theme-border text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-theme-muted mb-1">
                      用藥 / 劑量
                    </label>
                    <input
                      type="text"
                      value={mMedication}
                      onChange={(e) => setMMedication(e.target.value)}
                      placeholder="藥水 1.5ml"
                      className="w-full min-h-[40px] px-2.5 rounded-xl bg-theme-bg border border-theme-border text-xs"
                    />
                  </div>
                </div>

                {/* Integrated Well-Baby / Clinic Body Measurements Section (Auto-syncs to Growth Curve) */}
                <div className="rounded-xl bg-theme-bg border border-theme-border overflow-hidden">
                  <button
                    type="button"
                    aria-expanded={showMedMeasurements}
                    onClick={() => setShowMedMeasurements((prev) => !prev)}
                    className="w-full px-3 py-2.5 flex items-center justify-between gap-2 text-left hover:bg-theme-hover/60 transition-colors"
                  >
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-theme-accent-strong min-w-0">
                      <Ruler className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">同步記錄本次門診／健兒門診測量數據（選填）</span>
                    </div>
                    {showMedMeasurements ? (
                      <ChevronUp className="w-4 h-4 text-theme-muted shrink-0" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-theme-muted shrink-0" />
                    )}
                  </button>

                  {showMedMeasurements && (
                    <div className="px-3 pb-3 pt-1 border-t border-theme-border/70 space-y-2.5">
                      <p className="text-[11px] text-theme-muted leading-relaxed">
                        任填一項數值儲存後，將自動同步寫入上方「衛福部生長曲線」與歷史量測紀錄，免重複輸入。
                      </p>
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="block text-[11px] text-theme-muted mb-1">
                            體重 (kg)
                          </label>
                          <input
                            type="text"
                            inputMode="decimal"
                            placeholder="例如 4.35"
                            value={mWeight}
                            onChange={(e) => setMWeight(sanitizeDecimalInput(e.target.value))}
                            className="w-full min-h-[40px] px-2.5 rounded-xl bg-theme-card border border-theme-border text-sm font-num"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] text-theme-muted mb-1">
                            身高 (cm)
                          </label>
                          <input
                            type="text"
                            inputMode="decimal"
                            placeholder="例如 54.5"
                            value={mHeight}
                            onChange={(e) => setMHeight(sanitizeDecimalInput(e.target.value))}
                            className="w-full min-h-[40px] px-2.5 rounded-xl bg-theme-card border border-theme-border text-sm font-num"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] text-theme-muted mb-1">
                            頭圍 (cm)
                          </label>
                          <input
                            type="text"
                            inputMode="decimal"
                            placeholder="例如 37.2"
                            value={mHead}
                            onChange={(e) => setMHead(sanitizeDecimalInput(e.target.value))}
                            className="w-full min-h-[40px] px-2.5 rounded-xl bg-theme-card border border-theme-border text-sm font-num"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] text-theme-muted mb-1">
                            胸圍 (cm)
                          </label>
                          <input
                            type="text"
                            inputMode="decimal"
                            placeholder="例如 36.0"
                            value={mChest}
                            onChange={(e) => setMChest(sanitizeDecimalInput(e.target.value))}
                            className="w-full min-h-[40px] px-2.5 rounded-xl bg-theme-card border border-theme-border text-sm font-num"
                          />
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                <div>
                  <label className="block text-[11px] text-theme-muted mb-1">
                    醫囑與觀察備註
                  </label>
                  <input
                    type="text"
                    value={mNote}
                    onChange={(e) => setMNote(e.target.value)}
                    placeholder="醫師提醒事項..."
                    className="w-full min-h-[40px] px-3 rounded-xl bg-theme-bg border border-theme-border text-xs"
                  />
                </div>

                <button
                  type="submit"
                  className="w-full min-h-[44px] rounded-xl bg-theme-accent text-white text-sm font-semibold active:scale-[0.99] transition-transform"
                >
                  {editingMedicalId ? '更新醫療與測量紀錄' : '儲存醫療紀錄'}
                </button>
              </form>
            )}

            <div className="rounded-2xl bg-theme-card border border-theme-border divide-y divide-theme-border overflow-hidden">
              {medical.length === 0 ? (
                <div className="py-8 text-center text-xs text-theme-muted">
                  尚無就醫或用藥紀錄
                </div>
              ) : (
                medical.map((rec) => {
                  const measureParts = [
                    rec.weightKg !== undefined ? `體重 ${rec.weightKg} kg` : null,
                    rec.heightCm !== undefined ? `身高 ${rec.heightCm} cm` : null,
                    rec.headCm !== undefined ? `頭圍 ${rec.headCm} cm` : null,
                    rec.chestCm !== undefined ? `胸圍 ${rec.chestCm} cm` : null,
                  ].filter(Boolean);

                  return (
                    <div key={rec.id} className="p-4 flex items-start justify-between gap-2">
                      <div className="min-w-0 space-y-1 flex-1">
                        <div className="text-xs text-theme-muted font-num">
                          {[rec.date, rec.clinic, rec.temperature, rec.caregiver]
                            .filter(Boolean)
                            .join(' · ')}
                        </div>
                        <div className="text-sm font-semibold text-theme-text">
                          {rec.title}
                        </div>
                        {measureParts.length > 0 && (
                          <div className="text-xs font-num font-medium text-theme-accent-strong">
                            門診量測：{measureParts.join(' · ')}
                          </div>
                        )}
                        {rec.medication && (
                          <div className="text-xs text-[#D68C7C] dark:text-[#D99586]">
                            用藥：{rec.medication}
                          </div>
                        )}
                        {rec.note && (
                          <div className="text-xs text-theme-muted leading-relaxed">
                            {rec.note}
                          </div>
                        )}
                      </div>
                      {!isViewer && (
                        <div className="flex items-center gap-0.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => openEditMedicalForm(rec)}
                            aria-label="編輯此筆醫療紀錄"
                            className="w-9 h-9 rounded-lg flex items-center justify-center text-theme-muted hover:text-theme-accent-strong hover:bg-theme-hover"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteMedical(rec.id)}
                            aria-label="刪除此筆醫療紀錄"
                            className="w-9 h-9 rounded-lg flex items-center justify-center text-[#9BA7A0] hover:text-[#D68C7C] hover:bg-theme-hover"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}
      </section>
    </div>
  );
};
