import React, { useState } from 'react';
import { Download, Share, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'card' | 'compact';
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ variant = 'card' }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    if (variant === 'compact') return null;
    return (
      <div className="rounded-2xl bg-theme-card border border-theme-border p-4 flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-theme-accent/15 flex items-center justify-center shrink-0">
          <Smartphone className="w-5 h-5 text-theme-accent" />
        </div>
        <div className="min-w-0">
          <div className="text-sm font-semibold text-theme-text">
            已安裝為手機 App
          </div>
          <p className="text-xs text-theme-muted mt-0.5">
            您正在以獨立 App 模式瀏覽寶寶成長日誌。
          </p>
        </div>
      </div>
    );
  }

  const handleAction = async () => {
    if (isInstallable) {
      await install();
    } else {
      setShowIOSGuide(true);
    }
  };

  return (
    <>
      {variant === 'compact' ? (
        isInstallable || isIOS ? (
          <button
            type="button"
            onClick={handleAction}
            className="min-h-[40px] px-3 rounded-xl bg-theme-accent text-white text-xs font-medium flex items-center gap-1.5 whitespace-nowrap active:scale-95 transition-transform"
          >
            <Download className="w-3.5 h-3.5" />
            <span>加入主畫面</span>
          </button>
        ) : null
      ) : (
        <div className="rounded-2xl bg-theme-card border border-theme-border p-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-theme-accent/15 flex items-center justify-center shrink-0">
                <Smartphone className="w-5 h-5 text-theme-accent" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-theme-text">
                  安裝到手機主畫面 (PWA)
                </h3>
                <p className="text-xs text-theme-muted mt-1 leading-relaxed">
                  半夜起來泡奶一鍵開啟、無瀏覽器網址列干擾，並支援離線暫存紀錄。
                </p>
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={handleAction}
            className="mt-3 w-full min-h-[44px] rounded-xl bg-theme-accent text-white text-sm font-medium flex items-center justify-center gap-2 active:scale-[0.98] transition-transform"
          >
            {isInstallable ? (
              <>
                <Download className="w-4 h-4" />
                <span>立即安裝 App</span>
              </>
            ) : (
              <>
                <Share className="w-4 h-4" />
                <span>{isIOS ? '查看 iPhone / iPad 加入主畫面步驟' : '查看加入主畫面教學'}</span>
              </>
            )}
          </button>
        </div>
      )}

      {showIOSGuide && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-xs p-4"
          onClick={() => setShowIOSGuide(false)}
        >
          <div
            className="w-full max-w-sm rounded-3xl bg-theme-card border border-theme-border p-5 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-theme-text">
                加入手機主畫面教學
              </h3>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                aria-label="關閉"
                className="w-9 h-9 rounded-full flex items-center justify-center text-[#64746B] hover:bg-theme-hover"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <ol className="mt-3 space-y-2.5 text-sm text-theme-text leading-relaxed">
              <li className="flex gap-2">
                <span className="font-num font-bold text-[#6B9080]">1.</span>
                <span>
                  {isIOS
                    ? '使用 Safari 開啟本網頁，點擊下方工具列的「分享」圖示。'
                    : '使用 Chrome 或 Safari 開啟本網頁，點擊瀏覽器選單（⋮ 或分享圖示）。'}
                </span>
              </li>
              <li className="flex gap-2">
                <span className="font-num font-bold text-[#6B9080]">2.</span>
                <span>向下滑動並點選「加入主畫面」或「安裝應用程式」。</span>
              </li>
              <li className="flex gap-2">
                <span className="font-num font-bold text-[#6B9080]">3.</span>
                <span>點擊「新增」，即可在桌面像原生 App 一樣全螢幕單手紀錄！</span>
              </li>
            </ol>
            <button
              type="button"
              onClick={() => setShowIOSGuide(false)}
              className="mt-5 w-full min-h-[44px] rounded-xl bg-theme-accent text-white text-sm font-medium"
            >
              知道了
            </button>
          </div>
        </div>
      )}
    </>
  );
};
