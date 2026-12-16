import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  LabelList,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  CalendarRange,
  ChevronRight,
  SlidersHorizontal,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { ThemePalette } from '../data/themes';
import { BabyProfile, DailyLogItem } from '../types/baby';
import {
  buildComprehensiveAnalytics,
  DayAnalyticsRow,
  DayTempRow,
  formatRangeDisplay,
  RoutineFilterKey,
  RoutineTrackEvent,
} from '../utils/analyticsHelpers';
import { shiftDateKey, toLocalDateKey } from '../utils/formatters';

interface AnalyticsTabProps {
  profile: BabyProfile;
  logs: DailyLogItem[];
  isDark: boolean;
  activeTheme: ThemePalette;
  isViewer?: boolean;
  onUpdateTargetMilk: (targetMl: number) => void;
  onNavigateToDate: (dateKey: string) => void;
}

type RangeMode = '7d' | '30d' | 'custom';

const MEAL_SEGMENT_COLORS_LIGHT = [
  '#D98D4F',
  '#EBB784',
  '#C97B3F',
  '#F0CA9E',
  '#BC6E35',
  '#E5A86E',
  '#AD622C',
  '#F3D7B3',
];

const MEAL_SEGMENT_COLORS_DARK = [
  '#C8824B',
  '#DDA876',
  '#B6713E',
  '#E6BC91',
  '#A56334',
  '#D49762',
  '#96562B',
  '#ECCBA5',
];

const ROUTINE_FILTERS: { key: RoutineFilterKey; label: string }[] = [
  { key: 'all', label: '✨ 全部總覽' },
  { key: 'milk', label: '🍼 喝奶' },
  { key: 'sleep', label: '💤 小睡區間' },
  { key: 'diaper', label: '🧷 換尿布' },
  { key: 'solid', label: '🥣 副食品' },
  { key: 'bath', label: '🛁 洗澡' },
  { key: 'health', label: '🌡️💊 體溫/用藥/異常' },
];

export const AnalyticsTab: React.FC<AnalyticsTabProps> = ({
  profile,
  logs,
  isDark,
  activeTheme,
  isViewer = false,
  onUpdateTargetMilk,
  onNavigateToDate,
}) => {
  const todayKey = useMemo(() => toLocalDateKey(new Date()), []);
  const [rangeMode, setRangeMode] = useState<RangeMode>('7d');
  const [customStart, setCustomStart] = useState<string>(() => shiftDateKey(todayKey, -6));
  const [customEnd, setCustomEnd] = useState<string>(todayKey);

  // Target milk inline editor
  const [editingTarget, setEditingTarget] = useState(false);
  const [targetInput, setTargetInput] = useState(String(profile.dailyMilkTargetMl));

  // Interactive drilldown selections
  const [selectedMilkDayKey, setSelectedMilkDayKey] = useState<string | null>(null);
  const [selectedTempDayKey, setSelectedTempDayKey] = useState<string | null>(null);

  // 24h Routine track controls
  const [routineFilter, setRoutineFilter] = useState<RoutineFilterKey>('all');
  const [isWideTrack, setIsWideTrack] = useState(false);
  const [selectedEvent, setSelectedEvent] = useState<{
    dateKey: string;
    headerLabel: string;
    event: RoutineTrackEvent;
  } | null>(null);

  const { startDateKey, endDateKey } = useMemo(() => {
    if (rangeMode === '7d') {
      return { startDateKey: shiftDateKey(todayKey, -6), endDateKey: todayKey };
    }
    if (rangeMode === '30d') {
      return { startDateKey: shiftDateKey(todayKey, -29), endDateKey: todayKey };
    }
    return {
      startDateKey: customStart <= customEnd ? customStart : customEnd,
      endDateKey: customStart <= customEnd ? customEnd : customStart,
    };
  }, [rangeMode, todayKey, customStart, customEnd]);

  const analytics = useMemo(
    () => buildComprehensiveAnalytics(logs, startDateKey, endDateKey),
    [logs, startDateKey, endDateKey]
  );

  const dayCount = analytics.dateKeys.length;
  const needsHorizontalScroll = dayCount > 8;
  const chartMinWidth = needsHorizontalScroll ? Math.max(360, dayCount * 54) : undefined;

  const axisColor = activeTheme.muted;
  const gridColor = activeTheme.border;
  const cardBg = activeTheme.card;
  const tooltipStyle = {
    backgroundColor: activeTheme.card,
    borderColor: activeTheme.border,
    borderRadius: '14px',
    fontSize: '12px',
    color: activeTheme.text,
    boxShadow: '0 8px 24px rgba(0,0,0,0.14)',
  };

  const mealPalette = isDark ? MEAL_SEGMENT_COLORS_DARK : MEAL_SEGMENT_COLORS_LIGHT;

  const maxMilkDomain = useMemo(() => {
    const highest = Math.max(
      profile.dailyMilkTargetMl,
      ...analytics.milkRows.map((r) => r.totalMilkMl)
    );
    return Math.ceil((highest + 160) / 100) * 100;
  }, [analytics.milkRows, profile.dailyMilkTargetMl]);

  const tempDomain = useMemo<[number, number]>(() => {
    const maxVal = analytics.maxTempC ?? 38.2;
    const upper = Math.max(38.8, Math.ceil((maxVal + 0.4) * 2) / 2);
    return [35.5, upper];
  }, [analytics.maxTempC]);

  const maxDiaperDomain = useMemo(() => {
    const highest = Math.max(
      4,
      ...analytics.diaperRows.map((r) => Math.max(r.peeCount, r.poopCount))
    );
    return highest + 1;
  }, [analytics.diaperRows]);

  const selectedMilkDay: DayAnalyticsRow | null = useMemo(() => {
    if (!selectedMilkDayKey) return null;
    return analytics.milkRows.find((r) => r.dateKey === selectedMilkDayKey) || null;
  }, [analytics.milkRows, selectedMilkDayKey]);

  const selectedTempDay: DayTempRow | null = useMemo(() => {
    if (!selectedTempDayKey) return null;
    return analytics.tempRows.find((r) => r.dateKey === selectedTempDayKey) || null;
  }, [analytics.tempRows, selectedTempDayKey]);

  const handleSaveTarget = () => {
    const parsed = Math.max(100, Math.min(2000, Math.round(Number(targetInput) || 750)));
    onUpdateTargetMilk(parsed);
    setTargetInput(String(parsed));
    setEditingTarget(false);
  };

  const mealSlotIndices = useMemo(
    () => Array.from({ length: Math.max(1, analytics.maxMealsPerDay) }, (_, i) => i),
    [analytics.maxMealsPerDay]
  );

  return (
    <div className="px-4 py-4 space-y-5">
      {/* 1. Range Switcher Card */}
      <section className="rounded-2xl bg-theme-card border border-theme-border p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-sm font-bold text-theme-text">
            <CalendarRange className="w-4 h-4 text-[#6B9080]" />
            <span>作息與數據分析</span>
          </div>
          <span className="text-[11px] font-num font-semibold text-theme-accent-strong">
            {formatRangeDisplay(startDateKey, endDateKey)} · {dayCount} 天
          </span>
        </div>

        <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-theme-soft">
          {(
            [
              { key: '7d', label: '近 7 天' },
              { key: '30d', label: '近 30 天' },
              { key: 'custom', label: '自訂區間' },
            ] as const
          ).map((opt) => (
            <button
              key={opt.key}
              type="button"
              onClick={() => {
                setRangeMode(opt.key);
                setSelectedMilkDayKey(null);
                setSelectedTempDayKey(null);
              }}
              className={`min-h-[40px] rounded-lg text-xs font-semibold transition-all whitespace-nowrap ${
                rangeMode === opt.key
                  ? 'bg-theme-card text-theme-text shadow-xs'
                  : 'text-theme-muted'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        {rangeMode === 'custom' && (
          <div className="grid grid-cols-2 gap-2.5 pt-1">
            <div>
              <label className="block text-[11px] font-medium text-theme-muted mb-1">
                起始日期
              </label>
              <input
                type="date"
                value={customStart}
                max={todayKey}
                onChange={(e) => {
                  const v = e.target.value;
                  if (v) setCustomStart(v);
                }}
                className="w-full min-h-[40px] px-2.5 rounded-xl bg-theme-bg border border-theme-border text-xs font-num text-theme-text"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-theme-muted mb-1">
                結束日期
              </label>
              <input
                type="date"
                value={customEnd}
                max={todayKey}
                onChange={(e) => {
                  const v = e.target.value;
                  if (v) setCustomEnd(v);
                }}
                className="w-full min-h-[40px] px-2.5 rounded-xl bg-theme-bg border border-theme-border text-xs font-num text-theme-text"
              />
            </div>
          </div>
        )}
      </section>

      {/* 2. 🍼 Daily Total Milk & Meals Trend (Per-Meal Chronological Stacked Bar Chart) */}
      <section className="rounded-2xl bg-theme-card border border-theme-border p-4 space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div className="space-y-1.5 min-w-0">
            <h3 className="text-sm font-bold text-theme-text">
              🍼 每日總奶量與餐數趨勢
            </h3>
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-[#E09F67]/15 dark:bg-[#D89D6A]/18 text-[#9E5B24] dark:text-[#F0C196] text-xs font-bold font-num">
                日均 {analytics.avgMilkMlPerDay} ml・{analytics.avgMealsPerDay} 餐/天
              </span>
              <span className="text-[11px] font-num text-theme-muted">
                目標線 {profile.dailyMilkTargetMl} ml
              </span>
            </div>
          </div>

          {!isViewer && (
            <button
              type="button"
              onClick={() => {
                setTargetInput(String(profile.dailyMilkTargetMl));
                setEditingTarget((prev) => !prev);
              }}
              className="min-h-[34px] px-2.5 rounded-xl bg-theme-bg border border-theme-border text-[11px] font-semibold text-theme-text flex items-center gap-1 shrink-0 whitespace-nowrap"
            >
              <SlidersHorizontal className="w-3 h-3 text-[#E09F67]" />
              <span>目標線</span>
            </button>
          )}
        </div>

        {!isViewer && editingTarget && (
          <div className="p-3 rounded-xl bg-theme-bg border border-theme-border flex items-center gap-2">
            <label className="text-xs text-theme-muted whitespace-nowrap">
              每日目標 (ml)
            </label>
            <input
              type="text"
              inputMode="numeric"
              value={targetInput}
              onChange={(e) => setTargetInput(e.target.value.replace(/\D/g, ''))}
              onBlur={() => {
                const parsed = Number(targetInput);
                if (!targetInput.trim() || Number.isNaN(parsed)) {
                  setTargetInput(String(profile.dailyMilkTargetMl || 750));
                } else {
                  setTargetInput(String(Math.max(100, Math.min(2000, Math.round(parsed)))));
                }
              }}
              placeholder="例如 750"
              className="flex-1 min-h-[38px] px-2.5 rounded-lg bg-theme-card border border-theme-border text-sm font-num"
            />
            <button
              type="button"
              onClick={handleSaveTarget}
              className="min-h-[38px] px-3 rounded-lg bg-[#E09F67] text-white text-xs font-semibold whitespace-nowrap"
            >
              套用
            </button>
          </div>
        )}

        <p className="text-[11px] text-theme-muted">
          每根柱體由下往上依時刻堆疊各餐奶量；點擊柱體可查看當日各餐明細。
        </p>

        <div className="overflow-x-auto pb-1 -mx-1 px-1">
          <div
            className="h-[268px]"
            style={{ width: chartMinWidth ? `${chartMinWidth}px` : '100%' }}
          >
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={analytics.milkRows}
                margin={{ top: 34, right: 10, left: -16, bottom: 2 }}
                barCategoryGap="22%"
                onClick={(state) => {
                  const idx = typeof state?.activeTooltipIndex === 'number' ? state.activeTooltipIndex : -1;
                  if (idx >= 0 && analytics.milkRows[idx]) {
                    const row = analytics.milkRows[idx];
                    setSelectedMilkDayKey((curr) => (curr === row.dateKey ? null : row.dateKey));
                  }
                }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                <XAxis
                  dataKey="shortLabel"
                  tick={{ fontSize: 11, fill: axisColor }}
                  axisLine={false}
                  tickLine={false}
                  interval={0}
                />
                <YAxis
                  domain={[0, maxMilkDomain]}
                  tick={{ fontSize: 10, fill: axisColor }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ fill: isDark ? 'rgba(255,255,255,0.04)' : 'rgba(107,144,128,0.07)' }}
                  content={({ active, payload }) => {
                    if (!active || !payload || payload.length === 0) return null;
                    const row = payload[0]?.payload as DayAnalyticsRow | undefined;
                    if (!row) return null;
                    return (
                      <div
                        style={tooltipStyle}
                        className="p-2.5 border text-xs space-y-1 max-w-[210px]"
                      >
                        <div className="font-bold text-theme-text">
                          {row.headerLabel}
                        </div>
                        <div className="font-num font-semibold text-[#C88449] dark:text-[#E0A976]">
                          總計 {row.totalMilkMl} ml / {row.mealCount} 餐
                        </div>
                        {row.meals.length > 0 && (
                          <div className="pt-1 border-t border-theme-border space-y-0.5 text-[11px] font-num">
                            {row.meals.map((m, idx) => (
                              <div key={m.id} className="flex justify-between gap-2">
                                <span className="text-theme-muted">
                                  #{idx + 1} {m.timeHM}
                                </span>
                                <span className="font-semibold">
                                  {m.ml > 0 ? `${m.ml}ml` : '親餵'}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  }}
                />
                <ReferenceLine
                  y={profile.dailyMilkTargetMl}
                  stroke={isDark ? '#D99586' : '#D68C7C'}
                  strokeDasharray="5 4"
                  strokeWidth={1.6}
                />

                {mealSlotIndices.map((slotIdx) => (
                  <Bar
                    key={`meal${slotIdx}`}
                    dataKey={`meal${slotIdx}`}
                    stackId="milk"
                    fill={mealPalette[slotIdx % mealPalette.length]}
                    stroke={cardBg}
                    strokeWidth={1.5}
                    radius={[3, 3, 3, 3]}
                    isAnimationActive={false}
                    className="cursor-pointer"
                  >
                    <LabelList
                      dataKey={`meal${slotIdx}`}
                      position="center"
                      content={(props) => {
                        const val = Number(props.value || 0);
                        const x = Number(props.x || 0);
                        const y = Number(props.y || 0);
                        const w = Number(props.width || 0);
                        const h = Number(props.height || 0);
                        if (val <= 0 || h < 15 || w < 18) return null;
                        return (
                          <text
                            x={x + w / 2}
                            y={y + h / 2}
                            textAnchor="middle"
                            dominantBaseline="central"
                            fill="#FFFFFF"
                            fontSize={h >= 20 ? 10 : 9}
                            fontWeight={700}
                            style={{ pointerEvents: 'none' }}
                          >
                            {val}
                          </text>
                        );
                      }}
                    />
                  </Bar>
                ))}

                {/* Zero-height top anchor bar so the daily total/meal-count label always sits cleanly atop every stacked column */}
                <Bar
                  dataKey="topAnchor"
                  stackId="milk"
                  fill="transparent"
                  isAnimationActive={false}
                >
                  <LabelList
                    dataKey="totalMilkMl"
                    position="top"
                    content={(props) => {
                      const idx = typeof props.index === 'number' ? props.index : -1;
                      const row = idx >= 0 ? analytics.milkRows[idx] : undefined;
                      if (!row || row.mealCount === 0) return null;
                      const x = Number(props.x || 0);
                      const y = Number(props.y || 0);
                      const w = Number(props.width || 0);
                      return (
                        <g style={{ pointerEvents: 'none' }}>
                          <text
                            x={x + w / 2}
                            y={y - 14}
                            textAnchor="middle"
                            fill={isDark ? '#E8ECE9' : '#2F3E36'}
                            fontSize={10}
                            fontWeight={700}
                          >
                            {row.totalMilkMl}ml
                          </text>
                          <text
                            x={x + w / 2}
                            y={y - 3}
                            textAnchor="middle"
                            fill={axisColor}
                            fontSize={9}
                            fontWeight={600}
                          >
                            / {row.mealCount}餐
                          </text>
                        </g>
                      );
                    }}
                  />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Selected Day Meal Breakdown Drawer */}
        {selectedMilkDay && (
          <div className="rounded-xl bg-theme-bg border border-theme-border p-3 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="text-xs font-bold text-theme-text">
                🍼 {selectedMilkDay.headerLabel} 各餐明細（{selectedMilkDay.totalMilkMl} ml /{' '}
                {selectedMilkDay.mealCount} 餐）
              </div>
              <button
                type="button"
                onClick={() => setSelectedMilkDayKey(null)}
                aria-label="關閉明細"
                className="w-7 h-7 rounded-lg flex items-center justify-center text-theme-muted"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {selectedMilkDay.meals.length === 0 ? (
              <div className="text-xs text-theme-muted">當日尚無喝奶紀錄</div>
            ) : (
              <div className="space-y-1.5">
                {selectedMilkDay.meals.map((meal, idx) => (
                  <div
                    key={meal.id}
                    className="flex items-center justify-between gap-2 text-xs bg-theme-card rounded-lg px-2.5 py-2 border border-theme-border"
                  >
                    <div className="min-w-0">
                      <span className="font-num font-bold text-[#C88449] dark:text-[#E0A976] mr-2">
                        第 {idx + 1} 餐 {meal.timeHM}
                      </span>
                      <span className="font-medium text-theme-text">
                        {meal.label}
                      </span>
                      {meal.note && (
                        <div className="text-[11px] text-theme-muted truncate mt-0.5">
                          {meal.note}
                        </div>
                      )}
                    </div>
                    <span className="text-[11px] text-theme-muted shrink-0">
                      {meal.caregiver}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </section>

      {/* 3. 🌡️ Temperature Trend (Line Chart + 37.5°C & 38.0°C Alert Lines) */}
      <section className="rounded-2xl bg-theme-card border border-theme-border p-4 space-y-3">
        <div className="space-y-1.5">
          <h3 className="text-sm font-bold text-theme-text">
            🌡️ 體溫變化趨勢
          </h3>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-[#D68C7C]/15 dark:bg-[#D99586]/18 text-[#A64F3E] dark:text-[#F0B0A2] text-xs font-bold font-num">
              均溫 {analytics.avgTempC !== null ? `${analytics.avgTempC.toFixed(1)}°C` : '—'}・最高{' '}
              {analytics.maxTempC !== null ? `${analytics.maxTempC.toFixed(1)}°C` : '—'}
            </span>
            <div className="flex items-center gap-2.5 text-[11px] text-theme-muted">
              <span className="inline-flex items-center gap-1">
                <span className="w-3 h-0.5 border-t-2 border-dashed border-[#E09F67]" />
                <span>37.5°C 微燒</span>
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-3 h-0.5 border-t-2 border-dashed border-[#D45B4B]" />
                <span>38.0°C 發燒</span>
              </span>
            </div>
          </div>
        </div>

        <div className="overflow-x-auto pb-1 -mx-1 px-1">
          <div
            className="h-[225px]"
            style={{ width: chartMinWidth ? `${chartMinWidth}px` : '100%' }}
          >
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={analytics.tempRows}
                margin={{ top: 18, right: 16, left: -16, bottom: 2 }}
                onClick={(state) => {
                  const idx = typeof state?.activeTooltipIndex === 'number' ? state.activeTooltipIndex : -1;
                  if (idx >= 0 && analytics.tempRows[idx]) {
                    const row = analytics.tempRows[idx];
                    if (row.readings.length > 0) {
                      setSelectedTempDayKey((curr) => (curr === row.dateKey ? null : row.dateKey));
                    }
                  }
                }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                <XAxis
                  dataKey="shortLabel"
                  tick={{ fontSize: 11, fill: axisColor }}
                  axisLine={false}
                  tickLine={false}
                  interval={0}
                />
                <YAxis
                  domain={tempDomain}
                  tick={{ fontSize: 10, fill: axisColor }}
                  tickFormatter={(v: number) => `${v.toFixed(1)}°`}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  content={({ active, payload }) => {
                    if (!active || !payload || payload.length === 0) return null;
                    const row = payload[0]?.payload as DayTempRow | undefined;
                    if (!row || row.maxTempC === null) return null;
                    return (
                      <div style={tooltipStyle} className="p-2.5 border text-xs space-y-1">
                        <div className="font-bold">{row.headerLabel}</div>
                        <div className="font-num font-bold text-[#C86655] dark:text-[#F0A495]">
                          當日最高 {row.maxTempC.toFixed(1)}°C
                        </div>
                        {row.readings.map((rd) => (
                          <div key={rd.id} className="text-[11px] font-num text-theme-muted">
                            {rd.timeHM} · {rd.temperatureC.toFixed(1)}°C（{rd.siteLabel}）
                          </div>
                        ))}
                      </div>
                    );
                  }}
                />
                <ReferenceLine
                  y={37.5}
                  stroke="#E09F67"
                  strokeDasharray="4 4"
                  strokeWidth={1.5}
                  label={{
                    value: '37.5°C 微燒',
                    position: 'insideTopRight',
                    fill: '#C88449',
                    fontSize: 10,
                    fontWeight: 600,
                  }}
                />
                <ReferenceLine
                  y={38.0}
                  stroke="#D45B4B"
                  strokeDasharray="5 3"
                  strokeWidth={1.6}
                  label={{
                    value: '38.0°C 發燒警戒',
                    position: 'insideTopRight',
                    fill: '#D45B4B',
                    fontSize: 10,
                    fontWeight: 700,
                  }}
                />
                <Line
                  type="monotone"
                  dataKey="maxTempC"
                  connectNulls
                  stroke={isDark ? '#DF9B8C' : '#C97363'}
                  strokeWidth={2.4}
                  dot={(dotProps) => {
                    const { cx, cy, payload } = dotProps as {
                      cx?: number;
                      cy?: number;
                      payload?: DayTempRow;
                    };
                    if (
                      typeof cx !== 'number' ||
                      typeof cy !== 'number' ||
                      !payload ||
                      payload.maxTempC === null
                    ) {
                      return <g key={`empty-${payload?.dateKey || Math.random()}`} />;
                    }
                    const val = payload.maxTempC;
                    const fill =
                      val >= 38.0 ? '#D45B4B' : val >= 37.5 ? '#E09F67' : '#6B9080';
                    const isSelected = selectedTempDayKey === payload.dateKey;
                    return (
                      <g
                        key={payload.dateKey}
                        className="cursor-pointer"
                        onClick={() =>
                          setSelectedTempDayKey((curr) =>
                            curr === payload.dateKey ? null : payload.dateKey
                          )
                        }
                      >
                        {(val >= 37.5 || isSelected) && (
                          <circle cx={cx} cy={cy} r={8} fill={fill} fillOpacity={0.22} />
                        )}
                        <circle
                          cx={cx}
                          cy={cy}
                          r={isSelected ? 5.5 : 4.5}
                          fill={fill}
                          stroke={cardBg}
                          strokeWidth={1.8}
                        />
                      </g>
                    );
                  }}
                  activeDot={{ r: 6, stroke: cardBg, strokeWidth: 2 }}
                  isAnimationActive={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Selected Temperature Day Detail Card */}
        {selectedTempDay && selectedTempDay.readings.length > 0 && (
          <div className="rounded-xl bg-theme-bg border border-theme-border p-3 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="text-xs font-bold text-theme-text">
                🌡️ {selectedTempDay.headerLabel} 體溫量測明細
              </div>
              <button
                type="button"
                onClick={() => setSelectedTempDayKey(null)}
                aria-label="關閉體溫明細"
                className="w-7 h-7 rounded-lg flex items-center justify-center text-theme-muted"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-1.5">
              {selectedTempDay.readings.map((rd) => (
                <div
                  key={rd.id}
                  className="flex items-center justify-between gap-2 text-xs bg-theme-card rounded-lg px-2.5 py-2 border border-theme-border"
                >
                  <div>
                    <span className="font-num font-bold text-theme-text mr-2">
                      {rd.timeHM}
                    </span>
                    <span
                      className={`font-num font-bold ${
                        rd.temperatureC >= 38.0
                          ? 'text-[#D45B4B]'
                          : rd.temperatureC >= 37.5
                            ? 'text-[#C88449] dark:text-[#E0A976]'
                            : 'text-[#55796A] dark:text-[#8FB9A7]'
                      }`}
                    >
                      {rd.temperatureC.toFixed(1)}°C
                    </span>
                    <span className="text-theme-muted ml-1.5">
                      （{rd.siteLabel}）
                    </span>
                    {rd.note && (
                      <div className="text-[11px] text-theme-muted mt-0.5">
                        {rd.note}
                      </div>
                    )}
                  </div>
                  <span className="text-[11px] text-theme-muted shrink-0">
                    {rd.caregiver}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* 4. 🧷 Pee & Poop Dual-Line Comparison Chart */}
      <section className="rounded-2xl bg-theme-card border border-theme-border p-4 space-y-3">
        <div className="space-y-2">
          <h3 className="text-sm font-bold text-theme-text">
            🧷 尿尿與排便趨勢
          </h3>
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-[#6D8EA0]/15 dark:bg-[#80A2B5]/18 text-[#3E6478] dark:text-[#9EC1D4] text-xs font-bold font-num">
              💧 日均尿 {analytics.avgPeePerDay} 次
            </span>
            <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-[#E09F67]/15 dark:bg-[#D89D6A]/18 text-[#9E5B24] dark:text-[#F0C196] text-xs font-bold font-num">
              💩 日均便 {analytics.avgPoopPerDay} 次
            </span>
            <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-theme-accent/15 text-[#426657] dark:text-[#9EC4B3] text-xs font-bold font-num">
              日均 {analytics.avgPiecesPerDay} 片
            </span>
          </div>
        </div>

        <div className="flex items-center gap-4 text-[11px] text-theme-muted">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-1 rounded-full bg-[#5C8EA3] dark:bg-[#7FB3C8]" />
            <span>每日小便次數</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-1 rounded-full bg-[#CE8C52] dark:bg-[#E4AC76]" />
            <span>每日大便次數</span>
          </span>
        </div>

        <div className="overflow-x-auto pb-1 -mx-1 px-1">
          <div
            className="h-[215px]"
            style={{ width: chartMinWidth ? `${chartMinWidth}px` : '100%' }}
          >
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={analytics.diaperRows}
                margin={{ top: 12, right: 12, left: -20, bottom: 2 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                <XAxis
                  dataKey="shortLabel"
                  tick={{ fontSize: 11, fill: axisColor }}
                  axisLine={false}
                  tickLine={false}
                  interval={0}
                />
                <YAxis
                  allowDecimals={false}
                  domain={[0, maxDiaperDomain]}
                  tick={{ fontSize: 10, fill: axisColor }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={tooltipStyle}
                  formatter={(value: unknown, name: unknown) => [
                    `${value} 次`,
                    name === 'peeCount' ? '💧 小便' : '💩 大便',
                  ]}
                  labelFormatter={(label, items) => {
                    const row = items?.[0]?.payload as { headerLabel?: string; pieceCount?: number } | undefined;
                    return row
                      ? `${row.headerLabel || label}（共 ${row.pieceCount ?? 0} 片）`
                      : String(label);
                  }}
                />
                <Line
                  type="monotone"
                  dataKey="peeCount"
                  stroke={isDark ? '#7FB3C8' : '#5C8EA3'}
                  strokeWidth={2.4}
                  dot={{ r: 4, fill: isDark ? '#7FB3C8' : '#5C8EA3', stroke: cardBg, strokeWidth: 1.6 }}
                  activeDot={{ r: 5.5 }}
                  isAnimationActive={false}
                />
                <Line
                  type="monotone"
                  dataKey="poopCount"
                  stroke={isDark ? '#E4AC76' : '#CE8C52'}
                  strokeWidth={2.4}
                  dot={{ r: 4, fill: isDark ? '#E4AC76' : '#CE8C52', stroke: cardBg, strokeWidth: 1.6 }}
                  activeDot={{ r: 5.5 }}
                  isAnimationActive={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      {/* 5. 🕒 Daily 24-Hour Routine Distribution & Counts (Timeline Track Chart) */}
      <section className="rounded-2xl bg-theme-card border border-theme-border p-4 space-y-3.5">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-theme-text">
              🕒 每日 24 小時作息分佈與單日次數
            </h3>
            <p className="text-[11px] text-theme-muted mt-0.5">
              點擊軌道標記查看明細；點擊日期可跳轉至當日時間軸。
            </p>
          </div>
          <button
            type="button"
            onClick={() => setIsWideTrack((prev) => !prev)}
            className={`min-h-[36px] px-2.5 rounded-xl border text-[11px] font-semibold flex items-center gap-1 shrink-0 whitespace-nowrap transition-colors ${
              isWideTrack
                ? 'bg-theme-accent text-white border-transparent'
                : 'bg-theme-bg border-theme-border text-theme-text'
            }`}
          >
            {isWideTrack ? <ZoomOut className="w-3.5 h-3.5" /> : <ZoomIn className="w-3.5 h-3.5" />}
            <span>{isWideTrack ? '還原標準' : '放大寬版'}</span>
          </button>
        </div>

        {/* Category Filter Buttons */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 -mx-1 px-1">
          {ROUTINE_FILTERS.map((f) => {
            const active = routineFilter === f.key;
            return (
              <button
                key={f.key}
                type="button"
                onClick={() => {
                  setRoutineFilter(f.key);
                  setSelectedEvent(null);
                }}
                className={`min-h-[34px] px-2.5 rounded-xl text-xs font-semibold border whitespace-nowrap shrink-0 transition-colors ${
                  active
                    ? 'bg-theme-accent text-white border-transparent'
                    : 'bg-theme-bg border-theme-border text-[#4C5C54] dark:text-[#C5CECA]'
                }`}
              >
                {f.label}
              </button>
            );
          })}
        </div>

        {/* Selected Marker Detail Popover Card */}
        {selectedEvent && (
          <div className="rounded-xl bg-[#6B9080]/12 dark:bg-[#7FA393]/16 border border-[#6B9080]/35 p-3 space-y-1.5">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="text-[11px] font-num font-semibold text-[#456B5B] dark:text-[#A4CEBC]">
                  {selectedEvent.headerLabel} · {selectedEvent.event.timeLabel} ·{' '}
                  {selectedEvent.event.caregiver}
                </div>
                <div className="text-xs font-bold text-theme-text mt-0.5">
                  {selectedEvent.event.title}
                </div>
                {(selectedEvent.event.detailLine || selectedEvent.event.note) && (
                  <div className="text-[11px] text-[#4C5C54] dark:text-[#C5CECA] mt-0.5">
                    {[selectedEvent.event.detailLine, selectedEvent.event.note]
                      .filter(Boolean)
                      .join(' · ')}
                  </div>
                )}
              </div>
              <button
                type="button"
                onClick={() => setSelectedEvent(null)}
                aria-label="關閉紀錄提示"
                className="w-7 h-7 rounded-lg flex items-center justify-center text-theme-muted shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="pt-0.5">
              <button
                type="button"
                onClick={() => onNavigateToDate(selectedEvent.dateKey)}
                className="text-[11px] font-bold text-[#456B5B] dark:text-[#A4CEBC] inline-flex items-center gap-0.5 hover:underline"
              >
                <span>前往當日日誌時間軸</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Horizontally scrollable area when zoomed to wide view */}
        <div className="overflow-x-auto pb-1 -mx-1 px-1">
          <div className={isWideTrack ? 'min-w-[680px] space-y-2.5' : 'w-full space-y-2.5'}>
            {/* 24-Hour Time Axis Scale */}
            <div className="relative h-5 mx-1 select-none">
              {(isWideTrack
                ? [
                    { pct: 0, text: '00:00', align: 'left' },
                    { pct: 12.5, text: '03:00', align: 'center' },
                    { pct: 25, text: '06:00', align: 'center' },
                    { pct: 37.5, text: '09:00', align: 'center' },
                    { pct: 50, text: '12:00', align: 'center' },
                    { pct: 62.5, text: '15:00', align: 'center' },
                    { pct: 75, text: '18:00', align: 'center' },
                    { pct: 87.5, text: '21:00', align: 'center' },
                    { pct: 100, text: '24:00', align: 'right' },
                  ]
                : [
                    { pct: 0, text: '00:00', align: 'left' },
                    { pct: 25, text: '06:00', align: 'center' },
                    { pct: 50, text: '12:00', align: 'center' },
                    { pct: 75, text: '18:00', align: 'center' },
                    { pct: 100, text: '24:00', align: 'right' },
                  ]
              ).map((tick) => (
                <span
                  key={tick.text}
                  style={{
                    left: `${tick.pct}%`,
                    transform:
                      tick.align === 'left'
                        ? 'translateX(0)'
                        : tick.align === 'right'
                          ? 'translateX(-100%)'
                          : 'translateX(-50%)',
                  }}
                  className="absolute top-0 text-[10px] font-num font-semibold text-theme-muted"
                >
                  {tick.text}
                </span>
              ))}
            </div>

            {/* Daily Horizontal Timeline Track Cards */}
            {analytics.routineTracks.map((day) => {
              const sleepHours = Math.round((day.sleepMinutes / 60) * 10) / 10;
              const visibleEvents =
                routineFilter === 'all'
                  ? day.events
                  : day.events.filter((ev) => ev.category === routineFilter);
              const sleepIntervals = visibleEvents.filter((ev) => ev.isInterval);
              const pointEvents = visibleEvents.filter((ev) => !ev.isInterval);

              return (
                <div
                  key={day.dateKey}
                  className="rounded-xl bg-theme-bg border border-theme-border p-2.5 space-y-2"
                >
                  {/* Day Header + Summary Capsules */}
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <button
                      type="button"
                      onClick={() => onNavigateToDate(day.dateKey)}
                      className="inline-flex items-center gap-0.5 text-xs font-bold text-theme-text hover:text-[#55796A] dark:hover:text-[#9EC4B3] transition-colors"
                    >
                      <span className="font-num">{day.headerLabel}</span>
                      <ChevronRight className="w-3.5 h-3.5 text-[#6B9080]" />
                    </button>

                    <div className="flex items-center gap-1 flex-wrap text-[10px] font-num font-semibold">
                      {day.milkCount > 0 && (
                        <span className="px-1.5 py-0.5 rounded-md bg-[#E09F67]/15 dark:bg-[#D89D6A]/18 text-[#9E5B24] dark:text-[#F0C196]">
                          🍼 {day.milkCount}次・{day.milkMl}ml
                        </span>
                      )}
                      {day.sleepCount > 0 && (
                        <span className="px-1.5 py-0.5 rounded-md bg-[#6D8EA0]/16 dark:bg-[#80A2B5]/18 text-[#3E6478] dark:text-[#9EC1D4]">
                          💤 {day.sleepCount}次・{sleepHours}h
                        </span>
                      )}
                      {day.diaperCount > 0 && (
                        <span className="px-1.5 py-0.5 rounded-md bg-theme-accent/15 text-[#426657] dark:text-[#9EC4B3]">
                          🧷 {day.diaperCount}次{day.poopCount > 0 ? `(💩${day.poopCount})` : ''}
                        </span>
                      )}
                      {day.milkCount === 0 && day.sleepCount === 0 && day.diaperCount === 0 && (
                        <span className="text-[#9AA7A0]">無紀錄</span>
                      )}
                    </div>
                  </div>

                  {/* 24-Hour Track Rail */}
                  <div className="relative h-11 rounded-lg bg-theme-card border border-theme-border overflow-hidden">
                    {/* Subtle Night Shading (00:00–06:00 and 22:00–24:00) */}
                    <div
                      className="absolute inset-y-0 left-0 bg-[#6D8EA0]/7 dark:bg-[#80A2B5]/10 pointer-events-none"
                      style={{ width: '25%' }}
                    />
                    <div
                      className="absolute inset-y-0 right-0 bg-[#6D8EA0]/7 dark:bg-[#80A2B5]/10 pointer-events-none"
                      style={{ width: `${(2 / 24) * 100}%` }}
                    />

                    {/* Quarter-day vertical grid lines */}
                    {[25, 50, 75].map((pct) => (
                      <div
                        key={pct}
                        style={{ left: `${pct}%` }}
                        className="absolute inset-y-0 border-l border-dashed border-theme-border pointer-events-none"
                      />
                    ))}

                    {/* Sleep Interval Blocks (top lane) */}
                    {sleepIntervals.map((ev) => {
                      const leftPct = (ev.startMinute / 1440) * 100;
                      const widthPct = Math.max(1.2, ((ev.endMinute - ev.startMinute) / 1440) * 100);
                      const isSel = selectedEvent?.event.id === ev.id;
                      return (
                        <button
                          key={ev.id}
                          type="button"
                          onClick={() =>
                            setSelectedEvent({
                              dateKey: day.dateKey,
                              headerLabel: day.headerLabel,
                              event: ev,
                            })
                          }
                          title={`${ev.timeLabel} ${ev.title}`}
                          style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                          className={`absolute top-1.5 h-3 rounded-full transition-all ${
                            isSel
                              ? 'bg-[#4E748A] dark:bg-[#95B8CC] ring-2 ring-[#2F3E36] dark:ring-white z-20'
                              : 'bg-[#6D8EA0]/75 dark:bg-[#80A2B5]/75 hover:bg-[#5B7D90] z-10'
                          }`}
                        />
                      );
                    })}

                    {/* Point Event Markers (lower/center lane by category) */}
                    {pointEvents.map((ev) => {
                      const leftPct = Math.min(98.5, Math.max(1.5, (ev.startMinute / 1440) * 100));
                      const isSel = selectedEvent?.event.id === ev.id;

                      if (ev.category === 'milk') {
                        return (
                          <button
                            key={ev.id}
                            type="button"
                            onClick={() =>
                              setSelectedEvent({
                                dateKey: day.dateKey,
                                headerLabel: day.headerLabel,
                                event: ev,
                              })
                            }
                            title={`${ev.timeLabel} ${ev.title}`}
                            style={{ left: `${leftPct}%` }}
                            className={`absolute bottom-1.5 -translate-x-1/2 w-2.5 h-5 rounded-full bg-[#E09F67] dark:bg-[#E2A56F] border border-theme-card transition-transform ${
                              isSel ? 'scale-125 ring-2 ring-[#2F3E36] dark:ring-white z-30' : 'z-20'
                            }`}
                          />
                        );
                      }

                      if (ev.category === 'diaper') {
                        return (
                          <button
                            key={ev.id}
                            type="button"
                            onClick={() =>
                              setSelectedEvent({
                                dateKey: day.dateKey,
                                headerLabel: day.headerLabel,
                                event: ev,
                              })
                            }
                            title={`${ev.timeLabel} ${ev.title}`}
                            style={{ left: `${leftPct}%` }}
                            className={`absolute bottom-2 -translate-x-1/2 w-3 h-3 rounded-full border border-theme-card transition-transform ${
                              ev.isPoop
                                ? 'bg-[#A67C37] dark:bg-[#CFA050]'
                                : 'bg-theme-accent'
                            } ${
                              isSel ? 'scale-125 ring-2 ring-[#2F3E36] dark:ring-white z-30' : 'z-20'
                            }`}
                          />
                        );
                      }

                      if (ev.category === 'solid') {
                        return (
                          <button
                            key={ev.id}
                            type="button"
                            onClick={() =>
                              setSelectedEvent({
                                dateKey: day.dateKey,
                                headerLabel: day.headerLabel,
                                event: ev,
                              })
                            }
                            title={`${ev.timeLabel} ${ev.title}`}
                            style={{ left: `${leftPct}%` }}
                            className={`absolute bottom-2 -translate-x-1/2 w-3 h-3 rounded-xs bg-[#B5924C] dark:bg-[#D2B068] border border-theme-card transition-transform ${
                              isSel ? 'scale-125 ring-2 ring-[#2F3E36] dark:ring-white z-30' : 'z-20'
                            }`}
                          />
                        );
                      }

                      if (ev.category === 'bath') {
                        return (
                          <button
                            key={ev.id}
                            type="button"
                            onClick={() =>
                              setSelectedEvent({
                                dateKey: day.dateKey,
                                headerLabel: day.headerLabel,
                                event: ev,
                              })
                            }
                            title={`${ev.timeLabel} ${ev.title}`}
                            style={{ left: `${leftPct}%` }}
                            className={`absolute bottom-2 -translate-x-1/2 w-3 h-3 rounded-full bg-[#4F91A6] dark:bg-[#7BB7CA] border border-theme-card transition-transform ${
                              isSel ? 'scale-125 ring-2 ring-[#2F3E36] dark:ring-white z-30' : 'z-20'
                            }`}
                          />
                        );
                      }

                      // Health: temperature / medicine / symptom -> Diamond marker
                      return (
                        <button
                          key={ev.id}
                          type="button"
                          onClick={() =>
                            setSelectedEvent({
                              dateKey: day.dateKey,
                              headerLabel: day.headerLabel,
                              event: ev,
                            })
                          }
                          title={`${ev.timeLabel} ${ev.title}`}
                          style={{ left: `${leftPct}%` }}
                          className={`absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-2.5 h-2.5 rotate-45 border border-theme-card transition-transform ${
                            ev.isFever
                              ? 'bg-[#D45B4B]'
                              : ev.isMildFever
                                ? 'bg-[#E09F67]'
                                : 'bg-[#B97288] dark:bg-[#D593A8]'
                          } ${
                            isSel ? 'scale-125 ring-2 ring-[#2F3E36] dark:ring-white z-30' : 'z-20'
                          }`}
                        />
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Bottom Legend */}
        <div className="pt-2 border-t border-theme-border flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[11px] text-theme-muted">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-4 h-2 rounded-full bg-[#6D8EA0]/80 inline-block" />
            <span>睡眠區間</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2 h-3.5 rounded-full bg-[#E09F67] inline-block" />
            <span>喝奶</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#6B9080] inline-block" />
            <span>尿尿</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#A67C37] inline-block" />
            <span>含便便</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-xs bg-[#B5924C] inline-block" />
            <span>副食品</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#4F91A6] inline-block" />
            <span>洗澡</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2 h-2 rotate-45 bg-[#B97288] inline-block" />
            <span>體溫/用藥/異常</span>
          </span>
        </div>
      </section>
    </div>
  );
};
