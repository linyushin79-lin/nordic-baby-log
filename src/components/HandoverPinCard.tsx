import React, { useEffect, useState } from 'react';
import { Check, Pencil, Pin, X } from 'lucide-react';
import { formatTimeHM } from '../utils/formatters';
import { HollyBellSvg } from './ChristmasDecor';

interface HandoverPinCardProps {
  note: string;
  updatedBy?: string;
  updatedAt?: string;
  isChristmasActive?: boolean;
  readOnly?: boolean;
  onSave: (nextNote: string) => void;
}

export const HandoverPinCard: React.FC<HandoverPinCardProps> = ({
  note,
  updatedBy,
  updatedAt,
  isChristmasActive = false,
  readOnly = false,
  onSave,
}) => {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(note);

  useEffect(() => {
    if (!editing) setDraft(note);
  }, [note, editing]);

  const handleSave = () => {
    if (readOnly) return;
    onSave(draft);
    setEditing(false);
  };

  if (readOnly && !note.trim()) {
    return null;
  }

  return (
    <section
      aria-label="交接叮嚀公告欄"
      className="rounded-2xl bg-[#FFFDF9] dark:bg-theme-card border border-[#EAE0D0] dark:border-[#E09F67]/45 px-4 py-3 shadow-[0_2px_8px_rgba(47,62,54,0.03)] dark:shadow-[0_0_0_1px_rgba(224,159,103,0.14),0_4px_16px_rgba(224,159,103,0.08)]"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs font-bold text-[#9C6635] dark:text-[#DFAC7C]">
          <Pin className="w-3.5 h-3.5 rotate-45 shrink-0" />
          <span>交接叮嚀</span>
          {isChristmasActive && <HollyBellSvg className="w-5 h-4 -my-0.5" />}
          {updatedBy && (
            <span className="font-normal text-[11px] text-[#8A7A68] dark:text-[#A59D92] font-num">
              · {updatedBy}
              {updatedAt ? ` ${formatTimeHM(updatedAt)}` : ''}
            </span>
          )}
        </div>

        {!readOnly &&
          (!editing ? (
            <button
              type="button"
              onClick={() => setEditing(true)}
              className="min-h-[34px] px-2.5 rounded-lg text-xs font-semibold text-theme-muted hover:bg-black/5 dark:hover:bg-white/5 flex items-center gap-1 whitespace-nowrap"
            >
              <Pencil className="w-3 h-3" />
              <span>編輯</span>
            </button>
          ) : (
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => {
                  setDraft(note);
                  setEditing(false);
                }}
                aria-label="取消編輯"
                className="w-8 h-8 rounded-lg flex items-center justify-center text-theme-muted hover:bg-black/5 dark:hover:bg-white/5"
              >
                <X className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={handleSave}
                className="min-h-[32px] px-2.5 rounded-lg bg-theme-accent text-white text-xs font-semibold flex items-center gap-1"
              >
                <Check className="w-3.5 h-3.5" />
                <span>儲存</span>
              </button>
            </div>
          ))}
      </div>

      {editing ? (
        <div className="mt-2">
          <textarea
            rows={2}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="輸入想提醒下一班照顧者的注意事項，例如紅屁屁擦藥、預約看診時間..."
            className="w-full p-2.5 rounded-xl bg-white dark:bg-theme-bg border border-[#E0D5C3] dark:border-[#E09F67]/40 text-sm text-theme-text leading-relaxed focus:outline-none focus:ring-2 focus:ring-[#E09F67]"
          />
        </div>
      ) : (
        <p className="mt-1.5 text-[13px] text-theme-text leading-relaxed whitespace-pre-wrap">
          {note || '尚未填寫交接叮嚀，點擊右側「編輯」留話給家人或保母。'}
        </p>
      )}
    </section>
  );
};
