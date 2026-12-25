import React, { useEffect } from 'react';
import { Sparkles, X } from 'lucide-react';
import { AppReleaseInfo, normalizeVersionTag } from '../data/appVersion';

interface WhatsNewModalProps {
  open: boolean;
  release: AppReleaseInfo;
  onClose: () => void;
}

export const WhatsNewModal: React.FC<WhatsNewModalProps> = ({
  open,
  release,
  onClose,
}) => {
  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="whats-new-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[392px] max-h-[84vh] flex flex-col rounded-3xl bg-theme-card border border-theme-border shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Warm Nordic Header */}
        <div className="relative px-5 pt-5 pb-4 bg-theme-soft/75 border-b border-theme-border">
          <button
            type="button"
            onClick={onClose}
            aria-label="關閉更新介紹"
            className="absolute top-3.5 right-3.5 w-8 h-8 rounded-full flex items-center justify-center text-theme-muted hover:bg-theme-hover transition-colors"
          >
            <X className="w-4 h-4" />
          </button>

          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-theme-accent/15 text-theme-accent-strong text-[11px] font-bold">
            <Sparkles className="w-3.5 h-3.5 shrink-0" />
            <span className="font-num">已更新至 {normalizeVersionTag(release.version)}</span>
            {release.releaseDate && (
              <span className="opacity-75 font-num">· {release.releaseDate}</span>
            )}
          </div>

          <h2
            id="whats-new-modal-title"
            className="text-base font-bold text-theme-text mt-2.5 pr-6 leading-snug"
          >
            {release.title}
          </h2>
          <p className="text-xs text-theme-muted mt-1 leading-relaxed">
            以下是本次為爸媽準備的新功能與貼心優化：
          </p>
        </div>

        {/* Scrollable Highlights List */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-2.5">
          {release.highlights.map((item, idx) => {
            const colonIdx = item.indexOf('：');
            return (
              <div
                key={idx}
                className="rounded-2xl bg-theme-bg border border-theme-border/80 px-3.5 py-3 text-xs text-theme-muted leading-relaxed"
              >
                {colonIdx > 0 ? (
                  <>
                    <strong className="font-bold text-theme-text">
                      {item.slice(0, colonIdx)}：
                    </strong>
                    {item.slice(colonIdx + 1)}
                  </>
                ) : (
                  <span className="text-theme-text">{item}</span>
                )}
              </div>
            );
          })}
        </div>

        {/* Bottom Primary CTA */}
        <div className="px-5 pt-2 pb-5 bg-theme-card border-t border-theme-border/60">
          <button
            type="button"
            onClick={onClose}
            className="w-full min-h-[48px] rounded-2xl bg-theme-accent text-white text-sm font-bold shadow-xs active:scale-[0.98] transition-transform"
          >
            太棒了，開始體驗！
          </button>
        </div>
      </div>
    </div>
  );
};
