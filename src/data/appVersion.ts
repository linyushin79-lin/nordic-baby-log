export interface AppReleaseInfo {
  version: string;
  releaseDate: string;
  title: string;
  highlights: string[];
  buildId?: string;
  buildTime?: string;
}

const FALLBACK_RELEASE: AppReleaseInfo = {
  version: '2026.12.16',
  releaseDate: '2026/12/16',
  title: '🎄 聖誕限定版＆成長醫療大升級',
  highlights: [
    '🎄 2026 聖誕限定主題（12/16–1/1 自動啟用）：寶寶頭像聖誕帽、飄雪動畫與底部導覽列節慶裝飾',
    '📸 寶寶相簿故事時間軸：拍立得卡片設計，支援點開照片直接補寫或編輯紀念備註',
    '📏 衛福部生長曲線擴充 1–2 歲切換，新增就醫紀錄可同步記錄身高、體重、頭圍與胸圍',
    '💉 內建台灣兒童健康手冊 7 次健兒門診與公費疫苗自動排程提醒及打卡',
    '🔔 協作新增即時通知、斷開連線防呆確認與分頁切換自動置頂',
  ],
};

export const CURRENT_APP_RELEASE: AppReleaseInfo =
  typeof __APP_RELEASE__ !== 'undefined' && __APP_RELEASE__?.version
    ? {
        version: __APP_RELEASE__.version,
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
