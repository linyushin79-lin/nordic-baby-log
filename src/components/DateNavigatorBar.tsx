import React, { useMemo, useState } from 'react';
import { Calendar, ChevronLeft, ChevronRight, RotateCcw } from 'lucide-react';
import { ViewDaysLimit } from '../types/baby';
import {
  calculateDaysOldAtDate,
  formatRocDateWithWeekday,
  pad2,
  shiftDateKey,
} from '../utils/formatters';

interface DateNavigatorBarProps {
  selectedDateKey: string;
  todayKey: string;
  birthDate: string;
  loggedDateKeys: Set<string>;
  minAllowedDateKey?: string | null;
  viewDaysLimit?: ViewDaysLimit;
  onSelectDate: (dateKey: string) => void;
}

const WEEK_HEADERS = ['日', '一', '二', '三', '四', '五', '六'];

export const DateNavigatorBar: React.FC<DateNavigatorBarProps> = ({
  selectedDateKey,
  todayKey,
  birthDate,
  loggedDateKeys,
  minAllowedDateKey,
  viewDaysLimit,
  onSelectDate,
}) => {
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [viewYear, setViewYear] = useState(() => Number(selectedDateKey.slice(0, 4)));
  const [viewMonth, setViewMonth] = useState(() => Number(selectedDateKey.slice(5, 7)) - 1);

  const isToday = selectedDateKey === todayKey;
  const daysOldLabel = calculateDaysOldAtDate(birthDate, selectedDateKey);
  const prevDateKey = shiftDateKey(selectedDateKey, -1);
  const canGoPrev = !minAllowedDateKey || prevDateKey >= minAllowedDateKey;

  const toggleCalendar = () => {
    if (!calendarOpen) {
      setViewYear(Number(selectedDateKey.slice(0, 4)));
      setViewMonth(Number(selectedDateKey.slice(5, 7)) - 1);
    }
    setCalendarOpen((prev) => !prev);
  };

  const monthCells = useMemo(() => {
    const firstDay = new Date(viewYear, viewMonth, 1);
    const startWeekday = firstDay.getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();

    const cells: Array<{ dateKey: string | null; dayNum?: number }> = [];
    for (let i = 0; i < startWeekday; i++) {
      cells.push({ dateKey: null });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const dateKey = `${viewYear}-${pad2(viewMonth + 1)}-${pad2(d)}`;
      cells.push({ dateKey, dayNum: d });
    }
    return cells;
  }, [viewYear, viewMonth]);

  const shiftMonth = (delta: number) => {
    const d = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(d.getFullYear());
    setViewMonth(d.getMonth());
  };

  return (
    <div className="space-y-2">
      <div className="rounded-2xl bg-theme-card border border-theme-border px-2 py-1.5 flex items-center justify-between gap-1 shadow-[0_2px_8px_rgba(47,62,54,0.03)]">
        <button
          type="button"
          disabled={!canGoPrev}
          onClick={() => canGoPrev && onSelectDate(prevDateKey)}
          aria-label="前一天"
          className="min-w-[42px] min-h-[42px] rounded-xl flex items-center justify-center text-theme-muted hover:bg-theme-hover active:scale-95 transition-transform disabled:opacity-30 disabled:pointer-events-none"
        >
          <ChevronLeft className="w-5 h-5" />
        </button>

        <button
          type="button"
          onClick={toggleCalendar}
          aria-expanded={calendarOpen}
          className="flex-1 min-h-[42px] px-2 rounded-xl flex flex-col items-center justify-center hover:bg-theme-hover transition-colors"
        >
          <div className="flex items-center gap-1.5 text-sm font-bold font-num text-theme-text whitespace-nowrap">
            <Calendar className="w-3.5 h-3.5 text-theme-accent" />
            <span>{formatRocDateWithWeekday(selectedDateKey)}</span>
          </div>
          <div className="text-[11px] font-num text-theme-muted leading-tight mt-0.5">
            {daysOldLabel}
            {!isToday && (
              <span className="ml-1.5 text-[#C88449] dark:text-[#D89D6A] font-medium">
                · 歷史檢視
              </span>
            )}
          </div>
        </button>

        <div className="flex items-center gap-1 shrink-0">
          {!isToday && (
            <button
              type="button"
              onClick={() => {
                onSelectDate(todayKey);
                setCalendarOpen(false);
              }}
              className="min-h-[36px] px-2.5 rounded-xl bg-[#6B9080]/15 dark:bg-[#7FA393]/20 text-theme-accent-strong text-xs font-semibold flex items-center gap-1 whitespace-nowrap active:scale-95 transition-transform"
            >
              <RotateCcw className="w-3 h-3" />
              <span>回今天</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => onSelectDate(shiftDateKey(selectedDateKey, 1))}
            aria-label="後一天"
            className="min-w-[42px] min-h-[42px] rounded-xl flex items-center justify-center text-theme-muted hover:bg-theme-hover active:scale-95 transition-transform"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Expandable Compact Calendar Picker */}
      {calendarOpen && (
        <div className="rounded-2xl bg-theme-card border border-theme-border p-3.5 shadow-sm space-y-2.5">
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => shiftMonth(-1)}
              aria-label="上個月"
              className="w-9 h-9 rounded-xl flex items-center justify-center text-theme-muted hover:bg-theme-hover"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <div className="text-xs font-bold font-num text-theme-text">
              民國 {viewYear - 1911} 年 {viewMonth + 1} 月
            </div>
            <button
              type="button"
              onClick={() => shiftMonth(1)}
              aria-label="下個月"
              className="w-9 h-9 rounded-xl flex items-center justify-center text-theme-muted hover:bg-theme-hover"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-7 text-center text-[11px] font-medium text-theme-muted">
            {WEEK_HEADERS.map((w) => (
              <div key={w} className="py-1">
                {w}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1">
            {monthCells.map((cell, idx) => {
              if (!cell.dateKey) {
                return <div key={`empty-${idx}`} className="h-9" />;
              }
              const isSelected = cell.dateKey === selectedDateKey;
              const isCellToday = cell.dateKey === todayKey;
              const hasLogs = loggedDateKeys.has(cell.dateKey);
              const isRestricted = Boolean(minAllowedDateKey && cell.dateKey < minAllowedDateKey);
              return (
                <button
                  key={cell.dateKey}
                  type="button"
                  disabled={isRestricted}
                  onClick={() => {
                    if (isRestricted) return;
                    onSelectDate(cell.dateKey!);
                    setCalendarOpen(false);
                  }}
                  className={`h-9 rounded-xl flex flex-col items-center justify-center relative text-xs font-num transition-colors ${
                    isRestricted
                      ? 'opacity-25 cursor-not-allowed text-theme-muted'
                      : isSelected
                        ? 'bg-theme-accent text-white font-bold'
                        : isCellToday
                          ? 'bg-[#E09F67]/15 text-[#C88449] dark:text-[#D89D6A] font-bold'
                          : 'text-theme-text hover:bg-theme-hover'
                  }`}
                >
                  <span>{cell.dayNum}</span>
                  {hasLogs && !isRestricted && (
                    <span
                      className={`w-1 h-1 rounded-full mt-0.5 ${
                        isSelected ? 'bg-white' : 'bg-theme-accent'
                      }`}
                    />
                  )}
                </button>
              );
            })}
          </div>

          <div className="pt-1 border-t border-theme-border flex items-center justify-between text-[11px] text-theme-muted">
            <span>
              {viewDaysLimit
                ? `目前權限：僅可查看最近 ${viewDaysLimit} 天紀錄`
                : '點選日期檢視歷史紀錄'}
            </span>
            <button
              type="button"
              onClick={() => {
                onSelectDate(todayKey);
                setCalendarOpen(false);
              }}
              className="font-semibold text-theme-accent hover:underline px-1.5 py-1 whitespace-nowrap"
            >
              回到今天
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
