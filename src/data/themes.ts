import { DayThemeId, NightThemeId } from '../types/baby';

export interface ThemePalette {
  id: DayThemeId | NightThemeId;
  name: string;
  mode: 'light' | 'dark';
  isDefault?: boolean;
  outer: string;
  bg: string;
  card: string;
  soft: string;
  hover: string;
  border: string;
  text: string;
  muted: string;
  accent: string;
  accentStrong: string;
  handoverBg: string;
  handoverBorder: string;
}

export const DAY_THEMES: ThemePalette[] = [
  {
    id: 'nordic_sage',
    name: '北歐森林鼠尾草',
    mode: 'light',
    isDefault: true,
    outer: '#EDF2EE',
    bg: '#F6F8F5',
    card: '#FFFFFF',
    soft: '#E9EFEA',
    hover: '#F1F5F2',
    border: '#E5EBE6',
    text: '#2F3E36',
    muted: '#64746B',
    accent: '#6B9080',
    accentStrong: '#4B7563',
    handoverBg: '#FFFDF9',
    handoverBorder: '#EAE0D0',
  },
  {
    id: 'morandi_milktea',
    name: '經典莫蘭迪奶茶',
    mode: 'light',
    outer: '#F0EAE0',
    bg: '#FAF7F2',
    card: '#FFFFFF',
    soft: '#F1EAE0',
    hover: '#F6F1E9',
    border: '#EAE2D6',
    text: '#4A4238',
    muted: '#7E7264',
    accent: '#C89F7D',
    accentStrong: '#9E734E',
    handoverBg: '#FFFDF8',
    handoverBorder: '#E7DAC6',
  },
  {
    id: 'mist_seasalt',
    name: '晨霧海鹽藍',
    mode: 'light',
    outer: '#E7EFF6',
    bg: '#F4F7FA',
    card: '#FFFFFF',
    soft: '#E7EEF5',
    hover: '#EDF3F8',
    border: '#E1E8F0',
    text: '#2C3A47',
    muted: '#607282',
    accent: '#6D8EA0',
    accentStrong: '#4A6E82',
    handoverBg: '#FFFDF9',
    handoverBorder: '#E4DCD0',
  },
  {
    id: 'soft_peach',
    name: '柔霧蜜桃粉',
    mode: 'light',
    outer: '#F5EBEE',
    bg: '#FCF8F9',
    card: '#FFFFFF',
    soft: '#F5ECEF',
    hover: '#F9F2F4',
    border: '#EFE2E5',
    text: '#4A3F47',
    muted: '#7D6D77',
    accent: '#D68C7C',
    accentStrong: '#B26353',
    handoverBg: '#FFFDFB',
    handoverBorder: '#EDDCD7',
  },
  {
    id: 'muji_linen',
    name: '日系無印亞麻',
    mode: 'light',
    outer: '#EDE9DF',
    bg: '#F7F5F0',
    card: '#FFFFFF',
    soft: '#EFEBE2',
    hover: '#F4F1E9',
    border: '#E6E1D6',
    text: '#3E3832',
    muted: '#756C61',
    accent: '#9C7A5B',
    accentStrong: '#7A5B3E',
    handoverBg: '#FFFDF8',
    handoverBorder: '#E5DCCB',
  },
];

export const NIGHT_THEMES: ThemePalette[] = [
  {
    id: 'nordic_pine',
    name: '北歐深松針夜色',
    mode: 'dark',
    isDefault: true,
    outer: '#0E1412',
    bg: '#141C1A',
    card: '#1E2926',
    soft: '#182220',
    hover: '#263530',
    border: '#2D3D38',
    text: '#E8ECE9',
    muted: '#9BA7A0',
    accent: '#6B9080',
    accentStrong: '#9EC4B3',
    handoverBg: '#1E2926',
    handoverBorder: '#6B553E',
  },
  {
    id: 'minimal_charcoal',
    name: '極簡深炭灰',
    mode: 'dark',
    outer: '#141615',
    bg: '#1E1E1E',
    card: '#2A2D2B',
    soft: '#232624',
    hover: '#343936',
    border: '#3A3F3C',
    text: '#E8ECE9',
    muted: '#9BA7A0',
    accent: '#6B9080',
    accentStrong: '#9EC4B3',
    handoverBg: '#2A2D2B',
    handoverBorder: '#6E5840',
  },
  {
    id: 'midnight_ocean',
    name: '靜謐午夜海藍',
    mode: 'dark',
    outer: '#0C121A',
    bg: '#131A24',
    card: '#1C2634',
    soft: '#17202D',
    hover: '#243144',
    border: '#2A384C',
    text: '#E6ECF2',
    muted: '#94A6BA',
    accent: '#7B9EB8',
    accentStrong: '#A6C7E0',
    handoverBg: '#1C2634',
    handoverBorder: '#6B5742',
  },
  {
    id: 'warm_cocoa',
    name: '溫潤可可黑夜',
    mode: 'dark',
    outer: '#141110',
    bg: '#1E1A18',
    card: '#2B2522',
    soft: '#241F1C',
    hover: '#362F2B',
    border: '#3D3530',
    text: '#EFEBE7',
    muted: '#B0A197',
    accent: '#D49B6A',
    accentStrong: '#ECC29B',
    handoverBg: '#2B2522',
    handoverBorder: '#7A5B3E',
  },
  {
    id: 'oled_black',
    name: '極致純黑 OLED',
    mode: 'dark',
    outer: '#050606',
    bg: '#0D0F0E',
    card: '#181C1A',
    soft: '#121614',
    hover: '#202623',
    border: '#262C29',
    text: '#E6EAE8',
    muted: '#949F99',
    accent: '#769E8D',
    accentStrong: '#A3CAB9',
    handoverBg: '#181C1A',
    handoverBorder: '#66513C',
  },
];

export const DEFAULT_DAY_THEME_ID: DayThemeId = 'nordic_sage';
export const DEFAULT_NIGHT_THEME_ID: NightThemeId = 'nordic_pine';

export function getDayThemeById(id: string | null | undefined): ThemePalette {
  return DAY_THEMES.find((t) => t.id === id) || DAY_THEMES[0];
}

export function getNightThemeById(id: string | null | undefined): ThemePalette {
  return NIGHT_THEMES.find((t) => t.id === id) || NIGHT_THEMES[0];
}
