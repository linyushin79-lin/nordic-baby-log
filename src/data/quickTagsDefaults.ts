import { QuickTagCategory } from '../types/baby';

export interface QuickTagCategoryMeta {
  key: QuickTagCategory;
  label: string;
  hint: string;
}

export const QUICK_TAG_CATEGORIES: QuickTagCategoryMeta[] = [
  { key: 'milk_brand', label: '喝奶 · 配方奶品牌 / 型號', hint: '點擊直接填入品牌欄' },
  { key: 'milk_note', label: '喝奶 · 常見備註', hint: '點擊快速加入照顧備註' },
  { key: 'solid_food', label: '副食品 · 常用食材', hint: '點擊直接填入副食品內容' },
  { key: 'solid_note', label: '副食品 · 進食與試敏狀況', hint: '點擊快速加入試敏觀察備註' },
  { key: 'medicine_item', label: '餵藥 / 保健品 · 常用項目', hint: '點擊直接填入藥品或保健品名稱' },
  { key: 'symptom_tag', label: '症狀 / 異常 · 常見標籤', hint: '可複選標記當次症狀' },
  { key: 'bath_note', label: '洗澡 · 清潔與日常護理', hint: '點擊快速加入洗澡護理備註' },
  { key: 'diaper_note', label: '換尿布 · 照護備註', hint: '點擊快速加入屁屁護理備註' },
];

export const DEFAULT_QUICK_TAGS: Record<QuickTagCategory, string[]> = {
  milk_brand: ['啟賦水解 1 號', '能恩全護 1 號', '亞培心美力', '冷藏回溫母乳', '冷凍解凍母乳'],
  milk_note: ['喝得很順暢', '拍嗝有打大嗝', '喝完小溢奶', '邊喝邊睡著', '分兩次喝完'],
  solid_food: ['十倍粥', '米精/麥精', '紅蘿蔔泥', '地瓜泥', '蘋果泥', '高麗菜泥', '南瓜泥', '花椰菜泥'],
  solid_note: ['吃光光很捧場', '吐出來還在練習', '初次嘗試新食材', '吞嚥順暢無過敏', '嘴周微紅觀察中'],
  medicine_item: ['寶乖亞 D3 益生菌', '維生素 D3', '益生菌', '退燒藥水', '脹氣膏按摩', '生理食鹽水洗鼻', '藻油 DHA'],
  symptom_tag: [
    '溢奶/吐奶',
    '紅屁屁',
    '起疹子',
    '鼻塞/咳嗽',
    '哭鬧不安',
    '拉肚子',
    '食慾下降',
    '發燒不適',
  ],
  bath_note: ['水洗屁屁擦屁屁膏', '全身乳液保濕', '修剪指甲', '口腔紗布清潔', '開心玩水不哭鬧'],
  diaper_note: ['溫水洗屁屁', '厚擦屁屁膏', '微紅屁屁觀察', '漏尿換衣服', '換夜用尿布'],
};
