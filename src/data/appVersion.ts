export interface AppReleaseInfo {
  version: string;
  releaseDate: string;
  title: string;
  highlights: string[];
  buildId?: string;
  buildTime?: string;
}

/**
 * Single source of truth for the currently bundled app version.
 * Kept strictly in sync with public/version.json and the Service Worker cache name.
 */
export const APP_VERSION = 'v2.6.0';

/**
 * Normalizes any version string ("2.6.0" or "v2.6.0") to canonical "v2.6.0" format.
 */
export function normalizeVersionTag(raw?: string | null): string {
  const trimmed = (raw || '').trim();
  if (!trimmed) return APP_VERSION;
  const stripped = trimmed.replace(/^v+/i, '');
  return stripped ? `v${stripped}` : APP_VERSION;
}

const FALLBACK_RELEASE: AppReleaseInfo = {
  version: APP_VERSION,
  releaseDate: '2026/12/26',
  title: '🍼 瓶餵混餵・📸 照片可改日期・🙈 相簿隱私與自訂排序・🧹 快取修復',
  highlights: [
    '🍼 喝奶支援「瓶餵混餵」：可同時輸入母乳與配方奶量並自動加總總奶量',
    '📸 隨手拍支援編輯日期與刪除：補傳照片也能改回正確拍攝時間並自動歸位',
    '🙈 相簿隱私升級（對親友隱藏便便照）：僅檢視親友（viewer）自動隱藏換尿布／便便紀錄照，管理員與協作者檢視時預設加上柔和模糊遮罩（點擊才顯示清晰原圖）',
    '⚙️ 相簿分類按鈕自訂排序：預設進入「僅看隨手拍」，「全部照片」移至最後，並支援透過 ⚙️ 自由調整分類順序與預設項目（各手機獨立保存）',
    '💬 寶寶相簿「照片留言互動」：親友可於照片下留言，管理員即時收到新留言通知',
    '👨‍👩‍👧‍👦 多家庭／多寶寶空間切換器：支援一鍵切換自家與親友寶寶空間及 LINE 邀請連結',
    '🔒 彈性分頁權限（allowedTabs）：可針對不同成員自由勾選允許查看的分頁',
    '🧹 一鍵清除快取修復與更新防呆：新增手動清除快取重新同步功能，並在清除或更新版本前自動檢查離線待同步紀錄，保護資料不遺失',
  ],
};

export const CURRENT_APP_RELEASE: AppReleaseInfo =
  typeof __APP_RELEASE__ !== 'undefined' && __APP_RELEASE__?.version
    ? {
        version: normalizeVersionTag(__APP_RELEASE__.version),
        releaseDate: __APP_RELEASE__.releaseDate || FALLBACK_RELEASE.releaseDate,
        title: __APP_RELEASE__.title || FALLBACK_RELEASE.title,
        highlights:
          Array.isArray(__APP_RELEASE__.highlights) && __APP_RELEASE__.highlights.length > 0
            ? __APP_RELEASE__.highlights
            : FALLBACK_RELEASE.highlights,
        buildId: __APP_RELEASE__.buildId,
        buildTime: __APP_RELEASE__.buildTime,
      }
    : FALLBACK_RELEASE;
