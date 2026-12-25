import React, { useEffect, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Baby,
  Bath,
  Bell,
  BellOff,
  CalendarClock,
  Camera,
  Check,
  Clock,
  Droplets,
  Image as ImageIcon,
  Milk,
  Moon,
  Pill,
  Play,
  Plus,
  Settings,
  Square,
  Thermometer,
  Trash2,
  Utensils,
  X,
} from 'lucide-react';
import { useSwipeToDismiss } from '../hooks/useSwipeToDismiss';
import {
  ActiveSleepSession,
  AllergyReaction,
  BathType,
  DailyLogItem,
  DiaperKind,
  LogType,
  MilkMethod,
  NippleSize,
  PumpStorage,
  QuickTagCategory,
  StoolColor,
  StoolConsistency,
  TemperatureSite,
  TempReminderConfig,
  TempReminderMode,
} from '../types/baby';
import {
  formatDurationMinutes,
  formatStopwatch,
  pad2,
  toDateTimeLocalValue,
} from '../utils/formatters';
import {
  compressImageToBase64,
  handleDriveImageError,
  resolveLogPhotoUrl,
} from '../utils/imageCompress';
import { CustomQuickTagsView } from './CustomQuickTagsView';

interface QuickEntrySheetProps {
  open: boolean;
  entryType: LogType;
  editingItem: DailyLogItem | null;
  selectedDateKey: string;
  todayKey: string;
  caregiver: string;
  isCloudMode: boolean;
  dayVitaminD3Count: number;
  activeSleep: ActiveSleepSession | null;
  quickTags: Record<QuickTagCategory, string[]>;
  lastMilkDefaults?: {
    method: MilkMethod;
    amountMl?: number;
    breastMilkMl?: number;
    formulaMl?: number;
    supplementMethod?: 'formula' | 'breast_bottle';
    estimatedDirectMl?: number;
    leftMinutes?: number;
    rightMinutes?: number;
    nippleSize?: NippleSize;
    brand?: string;
    note?: string;
  };
  tempReminder?: TempReminderConfig;
  onSaveTempReminder?: (cfg: TempReminderConfig) => void;
  onClose: () => void;
  onSave: (item: DailyLogItem) => void;
  onDelete: (id: string) => void;
  onStartSleepTimer: () => void;
  onStopSleepTimer: (note?: string) => void;
  onUpdateQuickTags: (category: QuickTagCategory, tags: string[]) => void;
  onResetQuickTagsCategory: (category: QuickTagCategory) => void;
}

const QUICK_ML_PRESETS = [60, 90, 120, 150, 180];

const STOOL_COLORS: {
  key: StoolColor;
  label: string;
  swatch: string;
  warning?: boolean;
}[] = [
  { key: 'golden', label: '金黃', swatch: '#D8A236' },
  { key: 'ochre', label: '土黃', swatch: '#A67C37' },
  { key: 'dark_green', label: '墨綠', swatch: '#4B644A' },
  { key: 'pale_warning', label: '偏白/灰白', swatch: '#DDDCD6', warning: true },
];

const MEDICINE_DEFAULT_DOSAGE: Record<string, string> = {
  '寶乖亞 D3 益生菌': '5 滴 (含 D3 400 IU)',
  '維生素 D3': '1 滴 (400 IU)',
  益生菌: '5 滴',
  退燒藥水: '2 ml',
  脹氣膏按摩: '適量',
};

const PHOTO_ENABLED_TYPES: LogType[] = ['diaper', 'symptom', 'photo'];

const QuickTagSectionHeader: React.FC<{
  label: string;
  onCustomize: () => void;
}> = ({ label, onCustomize }) => (
  <div className="flex items-center justify-between gap-2 mb-2">
    <label className="block text-xs font-medium text-theme-muted">
      {label}
    </label>
    <button
      type="button"
      onClick={onCustomize}
      className="px-2 py-1 rounded-lg bg-theme-card border border-theme-border text-[11px] font-semibold text-theme-accent-strong flex items-center gap-1 whitespace-nowrap active:scale-95 transition-transform"
    >
      <Settings className="w-3 h-3" />
      <span>自訂快捷字</span>
    </button>
  </div>
);

export const QuickEntrySheet: React.FC<QuickEntrySheetProps> = ({
  open,
  entryType,
  editingItem,
  selectedDateKey,
  todayKey,
  caregiver,
  isCloudMode,
  dayVitaminD3Count,
  activeSleep,
  quickTags,
  lastMilkDefaults,
  tempReminder,
  onSaveTempReminder,
  onClose,
  onSave,
  onDelete,
  onStartSleepTimer,
  onStopSleepTimer,
  onUpdateQuickTags,
  onResetQuickTagsCategory,
}) => {
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [managingTagCategory, setManagingTagCategory] = useState<QuickTagCategory | null>(null);
  const [tempReminderPanelOpen, setTempReminderPanelOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const lastMilkDefaultsRef = useRef(lastMilkDefaults);
  lastMilkDefaultsRef.current = lastMilkDefaults;

  const wasOpenRef = useRef(false);
  const editingItemRef = useRef(editingItem);
  editingItemRef.current = editingItem;
  const selectedDateKeyRef = useRef(selectedDateKey);
  selectedDateKeyRef.current = selectedDateKey;
  const todayKeyRef = useRef(todayKey);
  todayKeyRef.current = todayKey;

  // Shared
  const [timeLocal, setTimeLocal] = useState('');
  const [note, setNote] = useState('');
  const [photoDataUrl, setPhotoDataUrl] = useState<string | undefined>(undefined);
  const [photoDriveUrl, setPhotoDriveUrl] = useState<string | undefined>(undefined);
  const [compressingPhoto, setCompressingPhoto] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);

  // Milk fields (string states for numeric inputs so user can clear & retype freely)
  const [milkMethod, setMilkMethod] = useState<MilkMethod>('formula');
  const [supplementMethod, setSupplementMethod] = useState<'formula' | 'breast_bottle'>('formula');
  const [amountMlStr, setAmountMlStr] = useState<string>('120');
  const [breastMilkMlStr, setBreastMilkMlStr] = useState<string>('60');
  const [formulaMlStr, setFormulaMlStr] = useState<string>('60');
  const [estimatedDirectMlStr, setEstimatedDirectMlStr] = useState<string>('0');
  const [leftMinutes, setLeftMinutes] = useState<number>(10);
  const [rightMinutes, setRightMinutes] = useState<number>(10);
  const [nippleSize, setNippleSize] = useState<NippleSize>('S');
  const [brand, setBrand] = useState<string>('');
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  // Diaper fields
  const [diaperKind, setDiaperKind] = useState<DiaperKind>('pee');
  const [stoolColor, setStoolColor] = useState<StoolColor>('golden');
  const [stoolConsistency, setStoolConsistency] = useState<StoolConsistency>('pasty');

  // Sleep fields
  const [sleepTab, setSleepTab] = useState<'timer' | 'manual'>('timer');
  const [sleepStartLocal, setSleepStartLocal] = useState('');
  const [sleepEndLocal, setSleepEndLocal] = useState('');

  // Temperature fields
  const [temperatureCStr, setTemperatureCStr] = useState<string>('36.8');
  const [measureSite, setMeasureSite] = useState<TemperatureSite>('ear');

  // Medicine / Health fields
  const [medicineName, setMedicineName] = useState<string>('寶乖亞 D3 益生菌');
  const [dosage, setDosage] = useState<string>('5 滴 (含 D3 400 IU)');
  const [isVitaminD3, setIsVitaminD3] = useState<boolean>(true);

  // Bath fields
  const [bathType, setBathType] = useState<BathType>('tub');
  const [waterTempC, setWaterTempC] = useState<string>('38');

  // Solid food fields
  const [foodName, setFoodName] = useState<string>('十倍粥');
  const [foodAmount, setFoodAmount] = useState<string>('30 ml');
  const [allergyReaction, setAllergyReaction] = useState<AllergyReaction>('none');

  // Symptom fields
  const [symptomTags, setSymptomTags] = useState<string[]>(['溢奶/吐奶']);

  // Photo log fields
  const [photoCaption, setPhotoCaption] = useState<string>('');

  // Pump fields
  const [pumpLeftMlStr, setPumpLeftMlStr] = useState<string>('65');
  const [pumpRightMlStr, setPumpRightMlStr] = useState<string>('60');
  const [pumpStorage, setPumpStorage] = useState<PumpStorage>('fridge');

  const sanitizeInt = (raw: string): string => raw.replace(/\D/g, '');
  const sanitizeDecimal = (raw: string): string => {
    const cleaned = raw.replace(/[^0-9.]/g, '');
    const parts = cleaned.split('.');
    return parts.length <= 2 ? cleaned : `${parts[0]}.${parts.slice(1).join('')}`;
  };
  const parseClampedInt = (raw: string, min: number, max: number, fallback: number): number => {
    if (!raw.trim()) return fallback;
    const parsed = Number(raw);
    if (Number.isNaN(parsed)) return fallback;
    return Math.max(min, Math.min(max, Math.round(parsed)));
  };
  const parseClampedDecimal = (
    raw: string,
    min: number,
    max: number,
    fallback: number,
    decimals = 1
  ): number => {
    if (!raw.trim()) return fallback;
    const parsed = Number(raw);
    if (Number.isNaN(parsed)) return fallback;
    const clamped = Math.max(min, Math.min(max, parsed));
    return Number(clamped.toFixed(decimals));
  };

  useEffect(() => {
    if (!open || !activeSleep) return;
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [open, activeSleep]);

  useEffect(() => {
    if (!open) {
      wasOpenRef.current = false;
      setManagingTagCategory(null);
      setTempReminderPanelOpen(false);
      setConfirmingDelete(false);
      return;
    }
    // Never overwrite active form inputs while sheet is already open (e.g. during 20s background sync)
    if (wasOpenRef.current) return;
    wasOpenRef.current = true;

    setManagingTagCategory(null);
    setTempReminderPanelOpen(false);
    setConfirmingDelete(false);
    setPhotoError(null);
    const currentEditing = editingItemRef.current;
    const currSelectedDateKey = selectedDateKeyRef.current;
    const currTodayKey = todayKeyRef.current;
    const now = new Date();
    const isHistoryAdd = !currentEditing && currSelectedDateKey !== currTodayKey;
    const defaultLocalStr = isHistoryAdd
      ? `${currSelectedDateKey}T${pad2(now.getHours())}:${pad2(now.getMinutes())}`
      : toDateTimeLocalValue(now.toISOString());

    if (currentEditing) {
      setTimeLocal(toDateTimeLocalValue(currentEditing.timestamp));
      setNote(currentEditing.note || '');
      setPhotoDataUrl(currentEditing.photoDataUrl);
      setPhotoDriveUrl(currentEditing.photoDriveUrl);

      if (currentEditing.type === 'milk') {
        setMilkMethod(currentEditing.method);
        setSupplementMethod(currentEditing.supplementMethod ?? 'formula');
        setAmountMlStr(String(currentEditing.amountMl ?? 120));
        setBreastMilkMlStr(String(currentEditing.breastMilkMl ?? 60));
        setFormulaMlStr(String(currentEditing.formulaMl ?? 60));
        setEstimatedDirectMlStr(String(currentEditing.estimatedDirectMl ?? 0));
        setLeftMinutes(currentEditing.leftMinutes ?? 10);
        setRightMinutes(currentEditing.rightMinutes ?? 10);
        setNippleSize(currentEditing.nippleSize ?? '');
        setBrand(currentEditing.brand ?? '');
      } else if (currentEditing.type === 'diaper') {
        setDiaperKind(currentEditing.kind);
        setStoolColor(currentEditing.stoolColor ?? 'golden');
        setStoolConsistency(currentEditing.stoolConsistency ?? 'pasty');
      } else if (currentEditing.type === 'sleep') {
        setSleepTab('manual');
        setSleepStartLocal(toDateTimeLocalValue(currentEditing.startTime || currentEditing.timestamp));
        setSleepEndLocal(toDateTimeLocalValue(currentEditing.endTime));
      } else if (currentEditing.type === 'temperature') {
        setTemperatureCStr(String(currentEditing.temperatureC));
        setMeasureSite(currentEditing.measureSite);
      } else if (currentEditing.type === 'medicine') {
        setMedicineName(currentEditing.medicineName);
        setDosage(currentEditing.dosage || '');
        setIsVitaminD3(Boolean(currentEditing.isVitaminD3));
      } else if (currentEditing.type === 'bath') {
        setBathType(currentEditing.bathType);
        setWaterTempC(currentEditing.waterTempC ? String(currentEditing.waterTempC) : '38');
      } else if (currentEditing.type === 'solid') {
        setFoodName(currentEditing.foodName);
        setFoodAmount(currentEditing.foodAmount || '');
        setAllergyReaction(currentEditing.allergyReaction);
      } else if (currentEditing.type === 'symptom') {
        setSymptomTags(currentEditing.symptomTags || []);
      } else if (currentEditing.type === 'photo') {
        setPhotoCaption(currentEditing.caption || '');
        if (currentEditing.note && currentEditing.note === currentEditing.caption) {
          setNote('');
        }
      } else if (currentEditing.type === 'pump') {
        setPumpLeftMlStr(String(currentEditing.leftMl));
        setPumpRightMlStr(String(currentEditing.rightMl));
        setPumpStorage(currentEditing.storage);
      }
    } else {
      setTimeLocal(defaultLocalStr);
      setNote('');
      setPhotoDataUrl(undefined);
      setPhotoDriveUrl(undefined);

      const defaults = lastMilkDefaultsRef.current;
      setMilkMethod(defaults?.method || 'formula');
      setSupplementMethod(defaults?.supplementMethod || 'formula');
      setAmountMlStr(String(defaults?.amountMl ?? 120));
      setBreastMilkMlStr(String(defaults?.breastMilkMl ?? 60));
      setFormulaMlStr(String(defaults?.formulaMl ?? 60));
      setEstimatedDirectMlStr(String(defaults?.estimatedDirectMl ?? 0));
      setLeftMinutes(defaults?.leftMinutes ?? 10);
      setRightMinutes(defaults?.rightMinutes ?? 10);
      setNippleSize(defaults?.nippleSize ?? 'S');
      setBrand(defaults?.brand ?? '');

      setDiaperKind('pee');
      setStoolColor('golden');
      setStoolConsistency('pasty');

      setSleepTab(isHistoryAdd ? 'manual' : 'timer');
      const endAnchor = new Date(defaultLocalStr);
      const startAnchor = new Date(endAnchor.getTime() - 60 * 60_000);
      setSleepStartLocal(toDateTimeLocalValue(startAnchor.toISOString()));
      setSleepEndLocal(defaultLocalStr);

      setTemperatureCStr('36.8');
      setMeasureSite('ear');

      setMedicineName('寶乖亞 D3 益生菌');
      setDosage('5 滴 (含 D3 400 IU)');
      setIsVitaminD3(true);

      setBathType('tub');
      setWaterTempC('38');

      setFoodName('十倍粥');
      setFoodAmount('30 ml');
      setAllergyReaction('none');

      setSymptomTags(['溢奶/吐奶']);
      setPhotoCaption('');

      setPumpLeftMlStr('65');
      setPumpRightMlStr('60');
      setPumpStorage('fridge');
    }
  }, [open]);

  const swipe = useSwipeToDismiss({ open, onClose });

  if (!open) return null;

  const activeType: LogType = editingItem ? editingItem.type : entryType;
  const isPastDate = !editingItem && selectedDateKey < todayKey;
  const isFutureDate = !editingItem && selectedDateKey > todayKey;
  const isNonTodayDate = isPastDate || isFutureDate;
  const previewPhotoSrc = resolveLogPhotoUrl({ photoDataUrl, photoDriveUrl });
  const showPhotoSection = PHOTO_ENABLED_TYPES.includes(activeType) || Boolean(previewPhotoSrc);

  const headerInfo: Record<LogType, { title: string; color: string; icon: React.ReactNode }> = {
    milk: {
      title: editingItem ? '編輯喝奶紀錄' : '記錄喝奶',
      color: 'text-[#C88449] dark:text-[#D89D6A]',
      icon: <Milk className="w-5 h-5" />,
    },
    diaper: {
      title: editingItem ? '編輯換尿布紀錄' : '記錄換尿布',
      color: 'text-[#567A6B] dark:text-[#7FA393]',
      icon: <Baby className="w-5 h-5" />,
    },
    sleep: {
      title: editingItem ? '編輯睡眠紀錄' : '記錄睡眠',
      color: 'text-[#557688] dark:text-[#80A2B5]',
      icon: <Moon className="w-5 h-5" />,
    },
    temperature: {
      title: editingItem ? '編輯體溫紀錄' : '記錄體溫',
      color: 'text-[#BF7160] dark:text-[#D99586]',
      icon: <Thermometer className="w-5 h-5" />,
    },
    medicine: {
      title: editingItem ? '編輯餵藥/保健' : '記錄餵藥/保健',
      color: 'text-[#5B8064] dark:text-[#84AB8D]',
      icon: <Pill className="w-5 h-5" />,
    },
    bath: {
      title: editingItem ? '編輯洗澡紀錄' : '記錄洗澡',
      color: 'text-[#4F7E91] dark:text-[#7FAEC2]',
      icon: <Bath className="w-5 h-5" />,
    },
    solid: {
      title: editingItem ? '編輯副食品紀錄' : '記錄副食品',
      color: 'text-[#BD7D46] dark:text-[#DFAC7C]',
      icon: <Utensils className="w-5 h-5" />,
    },
    symptom: {
      title: editingItem ? '編輯症狀/異常' : '記錄症狀/異常',
      color: 'text-[#B85C4B] dark:text-[#E59384]',
      icon: <Activity className="w-5 h-5" />,
    },
    photo: {
      title: editingItem ? '編輯隨手拍' : '成長隨手拍',
      color: 'text-[#8C705A] dark:text-[#C4A892]',
      icon: <Camera className="w-5 h-5" />,
    },
    pump: {
      title: editingItem ? '編輯擠奶紀錄' : '記錄擠奶',
      color: 'text-[#BF7160] dark:text-[#D99586]',
      icon: <Droplets className="w-5 h-5" />,
    },
  };

  const handlePhotoPicked = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCompressingPhoto(true);
    setPhotoError(null);
    try {
      const compressed = await compressImageToBase64(file, 1080, 0.78);
      setPhotoDataUrl(compressed);
      setPhotoDriveUrl(undefined);
    } catch (err) {
      setPhotoError(err instanceof Error ? err.message : '圖片壓縮失敗，請重新選擇照片');
    } finally {
      setCompressingPhoto(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const toggleSymptomTag = (tag: string) => {
    setSymptomTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  const toggleNoteQuickTag = (tag: string) => {
    setNote((prev) => {
      const parts = prev
        .split('、')
        .map((s) => s.trim())
        .filter(Boolean);
      if (parts.includes(tag)) {
        return parts.filter((p) => p !== tag).join('、');
      }
      return [...parts, tag].join('、');
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const id = editingItem?.id || `${activeType}-${Date.now()}`;
    const writer = editingItem?.caregiver || caregiver;
    const cleanNote = note.trim() || undefined;
    const timestampIso = timeLocal ? new Date(timeLocal).toISOString() : new Date().toISOString();
    const photoFields = {
      photoDataUrl,
      photoDriveUrl,
      ...(editingItem?.babyId ? { babyId: editingItem.babyId } : {}),
      ...(editingItem?.comments ? { comments: editingItem.comments } : {}),
    };

    if (activeType === 'milk') {
      const isDirectOnly = milkMethod === 'breast_direct';
      const isBottleMixed = milkMethod === 'bottle_mixed';
      const isMixed = milkMethod === 'mixed';
      const showBrandField = milkMethod === 'formula' || isBottleMixed || isMixed;
      const safeBreastMilkMl = parseClampedInt(breastMilkMlStr, 0, 500, 0);
      const safeFormulaMl = parseClampedInt(formulaMlStr, 0, 500, 0);
      const safeMl = isBottleMixed
        ? safeBreastMilkMl + safeFormulaMl
        : parseClampedInt(amountMlStr, 0, 500, 120);
      const safeEstDirectMl = parseClampedInt(estimatedDirectMlStr, 0, 300, 0);
      onSave({
        id,
        type: 'milk',
        timestamp: timestampIso,
        caregiver: writer,
        method: milkMethod,
        amountMl: isDirectOnly ? undefined : safeMl,
        breastMilkMl: isBottleMixed ? safeBreastMilkMl : undefined,
        formulaMl: isBottleMixed ? safeFormulaMl : undefined,
        supplementMethod: isMixed ? supplementMethod : undefined,
        estimatedDirectMl: isMixed ? safeEstDirectMl : undefined,
        leftMinutes: isDirectOnly || isMixed ? leftMinutes : undefined,
        rightMinutes: isDirectOnly || isMixed ? rightMinutes : undefined,
        nippleSize: isDirectOnly ? undefined : nippleSize,
        brand: showBrandField ? brand.trim() || undefined : undefined,
        note: cleanNote,
        ...photoFields,
      });
      onClose();
      return;
    }

    if (activeType === 'diaper') {
      const hasPoop = diaperKind === 'poop' || diaperKind === 'both';
      onSave({
        id,
        type: 'diaper',
        timestamp: timestampIso,
        caregiver: writer,
        kind: diaperKind,
        stoolColor: hasPoop ? stoolColor : undefined,
        stoolConsistency: hasPoop ? stoolConsistency : undefined,
        note: cleanNote,
        ...photoFields,
      });
      onClose();
      return;
    }

    if (activeType === 'sleep') {
      const sDate = new Date(sleepStartLocal);
      let eDate = new Date(sleepEndLocal);
      if (eDate.getTime() <= sDate.getTime()) {
        eDate = new Date(sDate.getTime() + 15 * 60_000);
      }
      const durationMinutes = Math.max(
        1,
        Math.round((eDate.getTime() - sDate.getTime()) / 60_000)
      );
      onSave({
        id,
        type: 'sleep',
        timestamp: sDate.toISOString(),
        startTime: sDate.toISOString(),
        endTime: eDate.toISOString(),
        durationMinutes,
        caregiver: writer,
        note: cleanNote,
        ...photoFields,
      });
      onClose();
      return;
    }

    if (activeType === 'temperature') {
      onSave({
        id,
        type: 'temperature',
        timestamp: timestampIso,
        caregiver: writer,
        temperatureC: parseClampedDecimal(temperatureCStr, 34, 42, 36.8, 1),
        measureSite,
        note: cleanNote,
        ...photoFields,
      });
      onClose();
      return;
    }

    if (activeType === 'medicine') {
      const cleanName = medicineName.trim() || '維生素 D3';
      onSave({
        id,
        type: 'medicine',
        timestamp: timestampIso,
        caregiver: writer,
        medicineName: cleanName,
        dosage: dosage.trim() || undefined,
        isVitaminD3,
        note: cleanNote,
        ...photoFields,
      });
      onClose();
      return;
    }

    if (activeType === 'bath') {
      onSave({
        id,
        type: 'bath',
        timestamp: timestampIso,
        caregiver: writer,
        bathType,
        waterTempC: waterTempC.trim()
          ? parseClampedDecimal(waterTempC, 34, 43, 38, 1)
          : undefined,
        note: cleanNote,
        ...photoFields,
      });
      onClose();
      return;
    }

    if (activeType === 'solid') {
      onSave({
        id,
        type: 'solid',
        timestamp: timestampIso,
        caregiver: writer,
        foodName: foodName.trim() || '副食品',
        foodAmount: foodAmount.trim() || undefined,
        allergyReaction,
        note: cleanNote,
        ...photoFields,
      });
      onClose();
      return;
    }

    if (activeType === 'symptom') {
      onSave({
        id,
        type: 'symptom',
        timestamp: timestampIso,
        caregiver: writer,
        symptomTags: symptomTags.length > 0 ? symptomTags : ['異常觀察'],
        note: cleanNote,
        ...photoFields,
      });
      onClose();
      return;
    }

    if (activeType === 'photo') {
      const cleanedCaption = photoCaption.trim();
      onSave({
        id,
        type: 'photo',
        timestamp: timestampIso,
        caregiver: writer,
        caption: cleanedCaption || '成長隨手拍',
        note: cleanNote || (cleanedCaption ? cleanedCaption : undefined),
        ...photoFields,
      });
      onClose();
      return;
    }

    if (activeType === 'pump') {
      const safeLeftMl = parseClampedInt(pumpLeftMlStr, 0, 500, 0);
      const safeRightMl = parseClampedInt(pumpRightMlStr, 0, 500, 0);
      onSave({
        id,
        type: 'pump',
        timestamp: timestampIso,
        caregiver: writer,
        leftMl: safeLeftMl,
        rightMl: safeRightMl,
        totalMl: safeLeftMl + safeRightMl,
        storage: pumpStorage,
        note: cleanNote,
        ...photoFields,
      });
      onClose();
    }
  };

  const manualSleepDuration = (() => {
    if (!sleepStartLocal || !sleepEndLocal) return 0;
    const diff = (new Date(sleepEndLocal).getTime() - new Date(sleepStartLocal).getTime()) / 60_000;
    return diff > 0 ? Math.round(diff) : 0;
  })();

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 backdrop-blur-xs"
      style={swipe.backdropStyle}
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={headerInfo[activeType].title}
        className="w-full max-w-md max-h-[92vh] flex flex-col rounded-t-3xl bg-theme-bg dark:bg-theme-card border-t border-x border-theme-border shadow-2xl overflow-hidden"
        style={swipe.sheetStyle}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drag handle */}
        <div
          {...swipe.headerTouchHandlers}
          className="pt-3 pb-1.5 flex justify-center shrink-0 touch-none select-none cursor-grab active:cursor-grabbing"
        >
          <div className="w-10 h-1.5 rounded-full bg-[#CBD5CE] dark:bg-[#49514C]" />
        </div>

        {managingTagCategory ? (
          <CustomQuickTagsView
            initialCategory={managingTagCategory}
            quickTags={quickTags}
            onUpdateCategoryTags={onUpdateQuickTags}
            onResetCategoryTags={onResetQuickTagsCategory}
            onBack={() => setManagingTagCategory(null)}
            onClose={onClose}
          />
        ) : (
          <>
            {/* Sheet Header */}
            <div
              {...swipe.headerTouchHandlers}
              className="px-5 py-2.5 flex items-center justify-between gap-2 border-b border-theme-border shrink-0 touch-none select-none"
            >
              <div className={`flex items-center gap-2 font-bold text-base min-w-0 ${headerInfo[activeType].color}`}>
                {headerInfo[activeType].icon}
                <span className="text-theme-text truncate">{headerInfo[activeType].title}</span>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                {activeType === 'temperature' && onSaveTempReminder && (
                  <button
                    type="button"
                    onClick={() => setTempReminderPanelOpen((v) => !v)}
                    className={`min-h-[34px] px-2.5 rounded-xl text-xs font-semibold border flex items-center gap-1.5 whitespace-nowrap active:scale-95 transition-all ${
                      tempReminder?.enabled
                        ? 'bg-[#D68C7C]/15 border-[#D68C7C]/45 text-[#9E4634] dark:text-[#F0B0A2]'
                        : 'bg-theme-card border-theme-border text-theme-muted'
                    }`}
                  >
                    {tempReminder?.enabled ? (
                      <Bell className="w-3.5 h-3.5 text-[#D68C7C]" />
                    ) : (
                      <BellOff className="w-3.5 h-3.5" />
                    )}
                    <span>{tempReminder?.enabled ? '體溫提醒：已開' : '體溫測量提醒'}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="關閉面板"
                  className="w-10 h-10 rounded-full flex items-center justify-center text-theme-muted hover:bg-black/5 dark:hover:bg-white/5"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Prominent Non-Today Date Banner (Past Backdating vs Future Date) */}
            {(isPastDate || isFutureDate) && (
              <div className="mx-5 mt-3 p-3 rounded-xl bg-[#E09F67]/18 dark:bg-[#C68652]/22 border border-[#E09F67]/45 text-xs font-semibold text-[#8F521D] dark:text-[#F2C399] flex items-center gap-2 shrink-0">
                <CalendarClock className="w-4 h-4 shrink-0" />
                <span>
                  {isPastDate
                    ? `您目前正在補記 ${selectedDateKey} 的歷史紀錄，請確認時間後儲存`
                    : `您目前選擇的是未來日期 ${selectedDateKey}，請確認時間是否正確`}
                </span>
              </div>
            )}

            {/* Scrollable Body */}
            <form
              ref={swipe.scrollContainerRef}
              {...swipe.contentTouchHandlers}
              onSubmit={handleSubmit}
              className="flex-1 overflow-y-auto px-5 py-4 space-y-5"
            >
          {/* 1. MILK FORM (Formula / Breast Bottle / Bottle Mixed / Direct / Mixed) */}
          {activeType === 'milk' && (
            <>
              <div>
                <label className="block text-xs font-medium text-theme-muted mb-2">
                  餵奶方式
                </label>
                <div className="p-1.5 rounded-2xl bg-theme-soft space-y-1.5">
                  <div className="grid grid-cols-2 gap-1.5">
                    {(
                      [
                        { key: 'formula', label: '瓶餵配方奶' },
                        { key: 'breast_bottle', label: '瓶餵母乳' },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.key}
                        type="button"
                        onClick={() => setMilkMethod(opt.key)}
                        className={`min-h-[42px] px-2 rounded-xl text-xs font-semibold transition-all whitespace-nowrap ${
                          milkMethod === opt.key
                            ? 'bg-theme-card text-theme-text shadow-xs'
                            : 'text-theme-muted'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={() => setMilkMethod('bottle_mixed')}
                    className={`w-full min-h-[42px] px-3 rounded-xl text-xs font-semibold transition-all whitespace-nowrap ${
                      milkMethod === 'bottle_mixed'
                        ? 'bg-theme-card text-[#C88449] dark:text-[#E5AE7C] shadow-xs ring-1 ring-[#E09F67]/40'
                        : 'text-theme-muted'
                    }`}
                  >
                    瓶餵混餵（母乳+配方）
                  </button>

                  <div className="grid grid-cols-2 gap-1.5">
                    {(
                      [
                        { key: 'breast_direct', label: '親餵' },
                        { key: 'mixed', label: '親餵＋補瓶' },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.key}
                        type="button"
                        onClick={() => setMilkMethod(opt.key)}
                        className={`min-h-[42px] px-2 rounded-xl text-xs font-semibold transition-all whitespace-nowrap ${
                          milkMethod === opt.key
                            ? 'bg-theme-card text-theme-text shadow-xs'
                            : 'text-theme-muted'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Dual-input Bottle Mixed section (瓶餵母乳 + 配方奶, live auto-sum) */}
              {milkMethod === 'bottle_mixed' && (
                <div className="space-y-3">
                  <div className="grid grid-cols-2 gap-3">
                    {[
                      {
                        id: 'bottle-mixed-breast-ml',
                        label: '瓶餵母乳（ml）',
                        valStr: breastMilkMlStr,
                        setStr: setBreastMilkMlStr,
                        accentText: 'text-[#6B9080] dark:text-[#8FB9A7]',
                        accentBorder: 'focus:border-[#6B9080] focus:ring-[#6B9080]/30',
                        plusSoft: 'bg-[#6B9080]/14 dark:bg-[#7FA393]/18 text-[#486B5C] dark:text-[#A5CCB9]',
                        plusStrong: 'bg-[#6B9080]/22 dark:bg-[#7FA393]/26 text-[#3E5E50] dark:text-[#BCE0CE]',
                      },
                      {
                        id: 'bottle-mixed-formula-ml',
                        label: '配方奶（ml）',
                        valStr: formulaMlStr,
                        setStr: setFormulaMlStr,
                        accentText: 'text-[#E09F67] dark:text-[#D89D6A]',
                        accentBorder: 'focus:border-[#E09F67] focus:ring-[#E09F67]/30',
                        plusSoft: 'bg-[#E09F67]/14 dark:bg-[#D89D6A]/18 text-[#B87339] dark:text-[#EBB889]',
                        plusStrong: 'bg-[#E09F67]/22 dark:bg-[#D89D6A]/26 text-[#9E5F29] dark:text-[#F2C79D]',
                      },
                    ].map((field) => {
                      const valNum = parseClampedInt(field.valStr, 0, 500, 0);
                      return (
                        <div
                          key={field.id}
                          className="rounded-2xl bg-theme-card border border-theme-border p-3 text-center space-y-2.5"
                        >
                          <label
                            htmlFor={field.id}
                            className="block text-xs font-semibold text-theme-muted"
                          >
                            {field.label}
                          </label>

                          <div className="relative">
                            <input
                              id={field.id}
                              type="text"
                              inputMode="numeric"
                              value={field.valStr}
                              placeholder="0"
                              onChange={(e) => field.setStr(sanitizeInt(e.target.value))}
                              onBlur={() =>
                                field.setStr(String(parseClampedInt(field.valStr, 0, 500, 0)))
                              }
                              aria-label={field.label}
                              className={`w-full py-1.5 px-2 rounded-xl bg-theme-bg/70 border border-theme-border text-center text-2xl font-bold font-num focus:outline-none focus:ring-2 ${field.accentText} ${field.accentBorder}`}
                            />
                          </div>

                          <div className="space-y-1.5">
                            <div className="grid grid-cols-2 gap-1.5">
                              <button
                                type="button"
                                onClick={() => field.setStr(String(Math.max(0, valNum - 5)))}
                                className="min-h-[38px] rounded-xl bg-theme-bg border border-theme-border text-xs font-num font-bold text-theme-text active:scale-95 transition-transform"
                              >
                                -5
                              </button>
                              <button
                                type="button"
                                onClick={() => field.setStr(String(Math.min(500, valNum + 5)))}
                                className={`min-h-[38px] rounded-xl text-xs font-num font-bold active:scale-95 transition-transform ${field.plusSoft}`}
                              >
                                +5
                              </button>
                            </div>
                            <div className="grid grid-cols-2 gap-1.5">
                              <button
                                type="button"
                                onClick={() => field.setStr(String(Math.max(0, valNum - 10)))}
                                className="min-h-[38px] rounded-xl bg-theme-bg border border-theme-border text-xs font-num font-bold text-theme-text active:scale-95 transition-transform"
                              >
                                -10
                              </button>
                              <button
                                type="button"
                                onClick={() => field.setStr(String(Math.min(500, valNum + 10)))}
                                className={`min-h-[38px] rounded-xl text-xs font-num font-bold active:scale-95 transition-transform ${field.plusStrong}`}
                              >
                                +10
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Prominent Auto-Sum Total Readout */}
                  <div className="rounded-2xl bg-[#E09F67]/14 dark:bg-[#D89D6A]/18 border border-[#E09F67]/45 px-4 py-3 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-[#9A5B25] dark:text-[#F0C196]">
                        本次總量（自動加總寫入當日總奶量）
                      </div>
                      <div className="text-[11px] font-num text-theme-muted mt-0.5">
                        母乳 {parseClampedInt(breastMilkMlStr, 0, 500, 0)}ml + 配方奶{' '}
                        {parseClampedInt(formulaMlStr, 0, 500, 0)}ml
                      </div>
                    </div>
                    <div className="text-xl font-extrabold font-num text-[#C88449] dark:text-[#F2C399] whitespace-nowrap shrink-0">
                      本次總量：
                      {parseClampedInt(breastMilkMlStr, 0, 500, 0) +
                        parseClampedInt(formulaMlStr, 0, 500, 0)}{' '}
                      ml
                    </div>
                  </div>
                </div>
              )}

              {/* Direct nursing section (shown for pure 親餵 or 混餵) */}
              {(milkMethod === 'breast_direct' || milkMethod === 'mixed') && (
                <div
                  className={
                    milkMethod === 'mixed'
                      ? 'rounded-2xl bg-theme-card border border-theme-border p-4 space-y-3'
                      : 'space-y-3'
                  }
                >
                  {milkMethod === 'mixed' && (
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-theme-text">
                        親餵區塊
                      </span>
                      <span className="text-xs font-num font-semibold text-[#C88449] dark:text-[#D89D6A]">
                        合計 {leftMinutes + rightMinutes} 分鐘
                      </span>
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-3">
                    {[
                      { label: '左側親餵（分鐘）', val: leftMinutes, set: setLeftMinutes },
                      { label: '右側親餵（分鐘）', val: rightMinutes, set: setRightMinutes },
                    ].map((side) => (
                      <div
                        key={side.label}
                        className={`rounded-2xl p-3.5 text-center border ${
                          milkMethod === 'mixed'
                            ? 'bg-theme-bg border-theme-border'
                            : 'bg-theme-card border-theme-border'
                        }`}
                      >
                        <div className="text-xs text-theme-muted mb-2">
                          {side.label}
                        </div>
                        <div className="text-2xl font-bold font-num text-[#E09F67] dark:text-[#D89D6A] mb-3">
                          {side.val} 分
                        </div>
                        <div className="flex items-center justify-center gap-2">
                          <button
                            type="button"
                            onClick={() => side.set(Math.max(0, side.val - 5))}
                            className="min-w-[44px] min-h-[44px] rounded-xl bg-theme-card border border-theme-border font-num font-bold text-base"
                          >
                            -5
                          </button>
                          <button
                            type="button"
                            onClick={() => side.set(Math.min(90, side.val + 5))}
                            className="min-w-[44px] min-h-[44px] rounded-xl bg-[#E09F67]/15 text-[#C88449] dark:text-[#D89D6A] font-num font-bold text-base"
                          >
                            +5
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>

                  {milkMethod === 'mixed' && (
                    <div className="flex items-center justify-between gap-3 pt-1 border-t border-theme-border">
                      <div>
                        <span className="text-xs font-medium text-theme-text block">
                          預估親餵奶量（選填）
                        </span>
                        <span className="text-[11px] text-theme-muted">
                          預設 0 ml，若填寫會一併計入母乳總量
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 bg-theme-bg border border-theme-border rounded-xl px-2.5 py-1.5 focus-within:ring-2 focus-within:ring-[#E09F67]">
                        <input
                          type="text"
                          inputMode="numeric"
                          value={estimatedDirectMlStr}
                          placeholder="0"
                          onChange={(e) => setEstimatedDirectMlStr(sanitizeInt(e.target.value))}
                          onBlur={() =>
                            setEstimatedDirectMlStr(
                              String(parseClampedInt(estimatedDirectMlStr, 0, 300, 0))
                            )
                          }
                          aria-label="預估親餵奶量毫升數"
                          className="w-12 text-right text-base font-bold font-num text-theme-text bg-transparent focus:outline-none"
                        />
                        <span className="text-xs font-semibold text-theme-muted">
                          ml
                        </span>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Bottle / Supplement bottle section (shown for 瓶餵配方奶, 瓶餵母乳, or 混餵) */}
              {milkMethod !== 'breast_direct' && milkMethod !== 'bottle_mixed' && (
                <div className="rounded-2xl bg-theme-card border border-theme-border p-4 space-y-4">
                  {milkMethod === 'mixed' && (
                    <div className="space-y-2 pb-3 border-b border-theme-border">
                      <span className="text-xs font-bold text-theme-text block">
                        補瓶餵區塊
                      </span>
                      <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-theme-soft">
                        {(
                          [
                            { key: 'formula', label: '補餵配方奶' },
                            { key: 'breast_bottle', label: '補餵母乳' },
                          ] as const
                        ).map((opt) => (
                          <button
                            key={opt.key}
                            type="button"
                            onClick={() => setSupplementMethod(opt.key)}
                            className={`min-h-[40px] rounded-lg text-xs font-semibold transition-all ${
                              supplementMethod === opt.key
                                ? 'bg-theme-card text-[#C88449] dark:text-[#D89D6A] shadow-xs'
                                : 'text-theme-muted'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Direct numeric input synced with presets & slider */}
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <span className="text-xs font-semibold text-theme-text block">
                        {milkMethod === 'mixed' ? '補餵奶量（三合一連動）' : '本次奶量（三合一連動）'}
                      </span>
                      <span className="text-[11px] text-theme-muted">
                        可點右側數字框直接輸入任意 ml
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 bg-theme-bg border border-[#E09F67]/50 rounded-xl px-3 py-1.5 focus-within:ring-2 focus-within:ring-[#E09F67]">
                      <input
                        type="text"
                        inputMode="numeric"
                        value={amountMlStr}
                        placeholder="120"
                        onChange={(e) => setAmountMlStr(sanitizeInt(e.target.value))}
                        onBlur={() =>
                          setAmountMlStr(String(parseClampedInt(amountMlStr, 0, 500, 120)))
                        }
                        aria-label="直接輸入奶量毫升數"
                        className="w-16 text-right text-2xl font-bold font-num text-[#E09F67] dark:text-[#D89D6A] bg-transparent focus:outline-none"
                      />
                      <span className="text-xs font-semibold text-theme-muted">
                        ml
                      </span>
                    </div>
                  </div>

                  {/* (a) Quick ml buttons */}
                  <div className="grid grid-cols-5 gap-1.5">
                    {QUICK_ML_PRESETS.map((ml) => {
                      const activeMl =
                        amountMlStr.trim() !== '' && Number(amountMlStr) === ml;
                      return (
                        <button
                          key={ml}
                          type="button"
                          onClick={() => setAmountMlStr(String(ml))}
                          className={`min-h-[44px] rounded-xl text-sm font-num font-semibold border transition-colors ${
                            activeMl
                              ? 'bg-[#E09F67] dark:bg-[#D89D6A] text-white border-transparent'
                              : 'bg-theme-bg text-theme-text border-theme-border'
                          }`}
                        >
                          {ml}
                        </button>
                      );
                    })}
                  </div>

                  {/* (b) Smooth range slider (5ml step) */}
                  <div className="pt-1">
                    <input
                      type="range"
                      min={10}
                      max={300}
                      step={5}
                      value={Math.min(
                        300,
                        Math.max(10, parseClampedInt(amountMlStr, 10, 300, 120))
                      )}
                      onChange={(e) => setAmountMlStr(e.target.value)}
                      aria-label="拉霸微調奶量"
                      className="w-full nordic-slider"
                    />
                    <div className="flex justify-between text-[11px] font-num text-theme-muted mt-1.5">
                      <span>10 ml</span>
                      <span>刻度 5ml 拉霸</span>
                      <span>300 ml</span>
                    </div>
                  </div>
                </div>
              )}

              {milkMethod !== 'breast_direct' && (
                <div>
                  <label className="block text-xs font-medium text-theme-muted mb-2">
                    奶嘴尺寸（選填）
                  </label>
                  <div className="grid grid-cols-4 gap-2">
                    {(['SS', 'S', 'M', ''] as NippleSize[]).map((sz) => (
                      <button
                        key={sz || 'none'}
                        type="button"
                        onClick={() => setNippleSize(sz)}
                        className={`min-h-[44px] rounded-xl text-sm font-semibold border transition-colors ${
                          nippleSize === sz
                            ? 'bg-theme-text text-theme-bg border-transparent'
                            : 'bg-theme-card text-theme-text border-theme-border'
                        }`}
                      >
                        {sz || '不指定'}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {(milkMethod === 'formula' || milkMethod === 'bottle_mixed' || milkMethod === 'mixed') && (
                <div>
                  <QuickTagSectionHeader
                    label="配方奶品牌 / 常用型號"
                    onCustomize={() => setManagingTagCategory('milk_brand')}
                  />
                  {quickTags.milk_brand.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 mb-2">
                      {quickTags.milk_brand.map((tag) => (
                        <button
                          key={tag}
                          type="button"
                          onClick={() => setBrand(tag)}
                          className={`min-h-[34px] px-2.5 rounded-xl text-xs font-semibold border transition-colors ${
                            brand === tag
                              ? 'bg-[#E09F67] dark:bg-[#C68652] text-white border-transparent'
                              : 'bg-theme-card border-theme-border text-theme-text'
                          }`}
                        >
                          {tag}
                        </button>
                      ))}
                    </div>
                  )}
                  <input
                    type="text"
                    value={brand}
                    onChange={(e) => setBrand(e.target.value)}
                    placeholder="例如：啟賦水解 1 號、有添加益生菌"
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-theme-card border border-theme-border text-sm text-theme-text placeholder:text-[#9AA7A0] focus:outline-none focus:ring-2 focus:ring-[#E09F67]"
                  />
                </div>
              )}

              <div>
                <QuickTagSectionHeader
                  label="喝奶快捷備註"
                  onCustomize={() => setManagingTagCategory('milk_note')}
                />
                <div className="flex flex-wrap gap-1.5">
                  {quickTags.milk_note.map((tag) => {
                    const active = note.includes(tag);
                    return (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => toggleNoteQuickTag(tag)}
                        className={`min-h-[34px] px-2.5 rounded-xl text-xs font-semibold border transition-colors ${
                          active
                            ? 'bg-theme-accent text-white border-transparent'
                            : 'bg-theme-card border-theme-border text-theme-text'
                        }`}
                      >
                        {tag}
                      </button>
                    );
                  })}
                </div>
              </div>
            </>
          )}

          {/* 2. DIAPER FORM */}
          {activeType === 'diaper' && (
            <>
              <div>
                <label className="block text-xs font-medium text-theme-muted mb-2">
                  尿布狀態
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { key: 'pee', label: '噓噓' },
                      { key: 'poop', label: '便便' },
                      { key: 'both', label: '都有' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => setDiaperKind(opt.key)}
                      className={`min-h-[52px] rounded-2xl text-sm font-semibold border transition-colors ${
                        diaperKind === opt.key
                          ? 'bg-theme-accent text-white border-transparent'
                          : 'bg-theme-card text-theme-text border-theme-border'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {(diaperKind === 'poop' || diaperKind === 'both') && (
                <div className="space-y-4 rounded-2xl bg-theme-card border border-theme-border p-4">
                  <div>
                    <label className="block text-xs font-medium text-theme-muted mb-2">
                      便便顏色（大便卡觀察）
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      {STOOL_COLORS.map((c) => (
                        <button
                          key={c.key}
                          type="button"
                          onClick={() => setStoolColor(c.key)}
                          className={`min-h-[46px] px-3 rounded-xl border flex items-center gap-2.5 text-sm font-medium transition-colors ${
                            stoolColor === c.key
                              ? c.warning
                                ? 'bg-[#D68C7C]/15 border-[#D68C7C] text-[#B85745] dark:text-[#E6A090]'
                                : 'bg-[#6B9080]/12 border-[#6B9080] text-theme-text'
                              : 'bg-theme-bg border-theme-border text-theme-text'
                          }`}
                        >
                          <span
                            className="w-5 h-5 rounded-full border border-black/15 shrink-0"
                            style={{ backgroundColor: c.swatch }}
                          />
                          <span className="truncate">{c.label}</span>
                        </button>
                      ))}
                    </div>
                    {stoolColor === 'pale_warning' && (
                      <div className="mt-2.5 p-3 rounded-xl bg-[#D68C7C]/15 border border-[#D68C7C]/40 flex items-start gap-2 text-xs text-[#9E4634] dark:text-[#F0B0A2] leading-relaxed">
                        <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                        <span>
                          衛福部嬰兒大便卡警訊：若出現偏白、灰白或淡黃色大便，建議拍照記錄並儘速帶寶寶至小兒科檢查。
                        </span>
                      </div>
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-theme-muted mb-2">
                      便便性狀
                    </label>
                    <div className="grid grid-cols-3 gap-2">
                      {(
                        [
                          { key: 'pasty', label: '糊狀' },
                          { key: 'watery', label: '水便' },
                          { key: 'firm', label: '偏硬' },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.key}
                          type="button"
                          onClick={() => setStoolConsistency(opt.key)}
                          className={`min-h-[44px] rounded-xl text-sm font-medium border transition-colors ${
                            stoolConsistency === opt.key
                              ? 'bg-theme-text text-theme-bg border-transparent'
                              : 'bg-theme-bg text-theme-text border-theme-border'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}
              <div>
                <QuickTagSectionHeader
                  label="換尿布照護快捷備註"
                  onCustomize={() => setManagingTagCategory('diaper_note')}
                />
                <div className="flex flex-wrap gap-1.5">
                  {quickTags.diaper_note.map((tag) => {
                    const active = note.includes(tag);
                    return (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => toggleNoteQuickTag(tag)}
                        className={`min-h-[34px] px-2.5 rounded-xl text-xs font-semibold border transition-colors ${
                          active
                            ? 'bg-theme-accent text-white border-transparent'
                            : 'bg-theme-card border-theme-border text-theme-text'
                        }`}
                      >
                        {tag}
                      </button>
                    );
                  })}
                </div>
              </div>
            </>
          )}

          {/* 3. SLEEP FORM */}
          {activeType === 'sleep' && (
            <>
              {!editingItem && !isNonTodayDate && (
                <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-theme-soft">
                  <button
                    type="button"
                    onClick={() => setSleepTab('timer')}
                    className={`min-h-[44px] rounded-xl text-xs font-semibold transition-all ${
                      sleepTab === 'timer'
                        ? 'bg-theme-card text-theme-text shadow-xs'
                        : 'text-theme-muted'
                    }`}
                  >
                    即時碼表計時
                  </button>
                  <button
                    type="button"
                    onClick={() => setSleepTab('manual')}
                    className={`min-h-[44px] rounded-xl text-xs font-semibold transition-all ${
                      sleepTab === 'manual'
                        ? 'bg-theme-card text-theme-text shadow-xs'
                        : 'text-theme-muted'
                    }`}
                  >
                    手動輸入時間
                  </button>
                </div>
              )}

              {sleepTab === 'timer' && !editingItem && !isNonTodayDate ? (
                <div className="rounded-2xl bg-theme-card border border-theme-border p-6 text-center space-y-4">
                  <div className="text-xs text-theme-muted">
                    {activeSleep ? '寶寶正在熟睡中' : '點擊開始即時記錄本次睡眠'}
                  </div>
                  <div className="text-4xl font-bold font-num tracking-tight text-[#6D8EA0] dark:text-[#80A2B5]">
                    {activeSleep ? formatStopwatch(activeSleep.startTime, nowMs) : '00:00:00'}
                  </div>
                  {activeSleep ? (
                    <div className="space-y-3">
                      <input
                        type="text"
                        value={note}
                        onChange={(e) => setNote(e.target.value)}
                        placeholder="睡醒備註（選填，如：自己入睡、中途醒一次）"
                        className="w-full min-h-[44px] px-3.5 rounded-xl bg-theme-bg border border-theme-border text-sm"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          onStopSleepTimer(note);
                          onClose();
                        }}
                        className="w-full min-h-[52px] rounded-2xl bg-[#6D8EA0] dark:bg-[#80A2B5] text-white font-semibold text-base flex items-center justify-center gap-2 active:scale-[0.98] transition-transform"
                      >
                        <Square className="w-4 h-4 fill-current" />
                        <span>結束計時並儲存</span>
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        onStartSleepTimer();
                        onClose();
                      }}
                      className="w-full min-h-[52px] rounded-2xl bg-[#6D8EA0] dark:bg-[#80A2B5] text-white font-semibold text-base flex items-center justify-center gap-2 active:scale-[0.98] transition-transform"
                    >
                      <Play className="w-4 h-4 fill-current" />
                      <span>開始睡眠計時</span>
                    </button>
                  )}
                </div>
              ) : (
                <div className="rounded-2xl bg-theme-card border border-theme-border p-4 space-y-3">
                  <div>
                    <label className="block text-xs font-medium text-theme-muted mb-1.5">
                      入睡時間
                    </label>
                    <input
                      type="datetime-local"
                      value={sleepStartLocal}
                      onChange={(e) => setSleepStartLocal(e.target.value)}
                      required
                      className="w-full min-h-[44px] px-3 rounded-xl bg-theme-bg border border-theme-border text-sm font-num"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-theme-muted mb-1.5">
                      醒來時間
                    </label>
                    <input
                      type="datetime-local"
                      value={sleepEndLocal}
                      onChange={(e) => setSleepEndLocal(e.target.value)}
                      required
                      className="w-full min-h-[44px] px-3 rounded-xl bg-theme-bg border border-theme-border text-sm font-num"
                    />
                  </div>
                  <div className="pt-1 flex items-center justify-between text-xs text-theme-muted">
                    <span>計算睡眠時長</span>
                    <span className="font-num font-semibold text-sm text-[#6D8EA0] dark:text-[#80A2B5]">
                      {manualSleepDuration > 0
                        ? formatDurationMinutes(manualSleepDuration)
                        : '請確認醒來時間晚於入睡時間'}
                    </span>
                  </div>
                </div>
              )}
            </>
          )}

          {/* 4. TEMPERATURE FORM */}
          {activeType === 'temperature' && (
            <div className="space-y-3">
              {/* Inline Temperature Measurement Reminder Controls */}
              {tempReminderPanelOpen && onSaveTempReminder && (() => {
                const cfg: TempReminderConfig = {
                  enabled: Boolean(tempReminder?.enabled),
                  mode: tempReminder?.mode === 'vaccine_4h' ? 'vaccine_4h' : 'daily',
                  times:
                    tempReminder?.times && tempReminder.times.length > 0
                      ? tempReminder.times.slice(0, 2)
                      : ['09:00', '19:00'],
                  vaccineStartedAt: tempReminder?.vaccineStartedAt,
                };

                const requestNotifIfNeeded = () => {
                  if (
                    typeof window !== 'undefined' &&
                    'Notification' in window &&
                    Notification.permission === 'default'
                  ) {
                    Notification.requestPermission().catch(() => {});
                  }
                };

                const toggleTempReminder = () => {
                  const nextEnabled = !cfg.enabled;
                  if (nextEnabled) requestNotifIfNeeded();
                  onSaveTempReminder({
                    ...cfg,
                    enabled: nextEnabled,
                    vaccineStartedAt:
                      nextEnabled && cfg.mode === 'vaccine_4h'
                        ? cfg.vaccineStartedAt || new Date().toISOString()
                        : cfg.vaccineStartedAt,
                  });
                };

                const setMode = (mode: TempReminderMode) => {
                  onSaveTempReminder({
                    ...cfg,
                    enabled: true,
                    mode,
                    vaccineStartedAt:
                      mode === 'vaccine_4h'
                        ? cfg.vaccineStartedAt || new Date().toISOString()
                        : cfg.vaccineStartedAt,
                  });
                };

                const updateTimeSlot = (idx: number, val: string) => {
                  if (!val) return;
                  const nextTimes = [...cfg.times];
                  nextTimes[idx] = val;
                  onSaveTempReminder({ ...cfg, times: nextTimes });
                };

                const addSecondSlot = () => {
                  if (cfg.times.length >= 2) return;
                  const first = cfg.times[0] || '09:00';
                  onSaveTempReminder({
                    ...cfg,
                    times: [first, first === '19:00' ? '09:00' : '19:00'],
                  });
                };

                const removeSecondSlot = () => {
                  if (cfg.times.length <= 1) return;
                  onSaveTempReminder({ ...cfg, times: [cfg.times[0]] });
                };

                return (
                  <div className="rounded-2xl bg-theme-card border border-[#D68C7C]/45 p-3.5 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-theme-text">體溫測量提醒</div>
                        <div className="text-[11px] text-theme-muted mt-0.5">
                          預設關閉・支援平時定時或疫苗後每 4 小時追蹤
                        </div>
                      </div>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={cfg.enabled}
                        aria-label="切換體溫測量提醒"
                        onClick={toggleTempReminder}
                        className={`relative w-11 h-6 rounded-full transition-colors shrink-0 ${
                          cfg.enabled ? 'bg-[#D68C7C]' : 'bg-[#CBD5CE] dark:bg-[#3F4B46]'
                        }`}
                      >
                        <span
                          className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow-xs transition-transform ${
                            cfg.enabled ? 'translate-x-5' : 'translate-x-0'
                          }`}
                        />
                      </button>
                    </div>

                    {cfg.enabled && (
                      <div className="pt-2.5 border-t border-theme-border space-y-2.5">
                        <div className="grid grid-cols-2 gap-1.5">
                          <button
                            type="button"
                            onClick={() => setMode('daily')}
                            className={`min-h-[38px] px-2.5 py-1.5 rounded-xl border text-xs font-bold flex items-center justify-center gap-1 transition-colors ${
                              cfg.mode === 'daily'
                                ? 'bg-[#D68C7C]/15 border-[#D68C7C] text-[#9E4634] dark:text-[#F0B0A2]'
                                : 'bg-theme-bg border-theme-border text-theme-muted'
                            }`}
                          >
                            {cfg.mode === 'daily' && <Check className="w-3.5 h-3.5 shrink-0" />}
                            <span>每日固定時段</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setMode('vaccine_4h')}
                            className={`min-h-[38px] px-2.5 py-1.5 rounded-xl border text-xs font-bold flex items-center justify-center gap-1 transition-colors ${
                              cfg.mode === 'vaccine_4h'
                                ? 'bg-[#D68C7C]/15 border-[#D68C7C] text-[#9E4634] dark:text-[#F0B0A2]'
                                : 'bg-theme-bg border-theme-border text-theme-muted'
                            }`}
                          >
                            {cfg.mode === 'vaccine_4h' && <Check className="w-3.5 h-3.5 shrink-0" />}
                            <span>疫苗後每 4 小時</span>
                          </button>
                        </div>

                        {cfg.mode === 'daily' ? (
                          <div className="space-y-2">
                            {cfg.times.map((t, idx) => (
                              <div key={idx} className="flex items-center justify-between gap-2">
                                <span className="text-xs text-theme-muted">
                                  第 {idx + 1} 次提醒
                                </span>
                                <div className="flex items-center gap-1.5">
                                  <input
                                    type="time"
                                    value={t}
                                    onChange={(e) => updateTimeSlot(idx, e.target.value)}
                                    aria-label={`第 ${idx + 1} 次體溫測量時間`}
                                    className="min-h-[38px] px-2.5 rounded-xl bg-theme-bg border border-theme-border text-xs font-bold font-num text-theme-text"
                                  />
                                  {idx === 1 && (
                                    <button
                                      type="button"
                                      onClick={removeSecondSlot}
                                      aria-label="移除第 2 時段"
                                      className="w-8 h-8 rounded-lg bg-theme-bg border border-theme-border flex items-center justify-center text-theme-muted"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  )}
                                </div>
                              </div>
                            ))}
                            {cfg.times.length < 2 && (
                              <button
                                type="button"
                                onClick={addSecondSlot}
                                className="text-xs font-semibold text-theme-accent-strong flex items-center gap-1"
                              >
                                <Plus className="w-3.5 h-3.5" />
                                <span>新增第 2 個每日提醒時段</span>
                              </button>
                            )}
                          </div>
                        ) : (
                          <div className="rounded-xl bg-[#D68C7C]/10 px-3 py-2 text-[11px] text-[#9E4634] dark:text-[#F0B0A2] leading-relaxed">
                            已開啟疫苗後 48 小時發燒追蹤：系統將依每次體溫紀錄自動每 4 小時提醒一次，滿 48 小時自動結束。
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })()}

            <div className="rounded-2xl bg-theme-card border border-theme-border p-4 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-theme-muted">
                  量測體溫 (°C)
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const curr = parseClampedDecimal(temperatureCStr, 34, 42, 36.8, 1);
                      setTemperatureCStr(Math.max(34, Number((curr - 0.1).toFixed(1))).toFixed(1));
                    }}
                    className="w-10 h-10 rounded-xl bg-theme-bg border border-theme-border font-num font-bold text-sm"
                  >
                    -0.1
                  </button>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={temperatureCStr}
                    placeholder="36.8"
                    onChange={(e) => setTemperatureCStr(sanitizeDecimal(e.target.value))}
                    onBlur={() =>
                      setTemperatureCStr(
                        parseClampedDecimal(temperatureCStr, 34, 42, 36.8, 1).toFixed(1)
                      )
                    }
                    className="w-20 min-h-[44px] text-center text-2xl font-bold font-num rounded-xl bg-theme-bg border border-[#D68C7C]/50 text-[#D68C7C] dark:text-[#D99586]"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const curr = parseClampedDecimal(temperatureCStr, 34, 42, 36.8, 1);
                      setTemperatureCStr(Math.min(42, Number((curr + 0.1).toFixed(1))).toFixed(1));
                    }}
                    className="w-10 h-10 rounded-xl bg-[#D68C7C]/15 text-[#BF7160] dark:text-[#D99586] font-num font-bold text-sm"
                  >
                    +0.1
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-5 gap-1.5">
                {[36.5, 36.8, 37.2, 37.8, 38.2].map((t) => {
                  const parsedTemp = Number(temperatureCStr);
                  const isActiveTemp =
                    temperatureCStr.trim() !== '' &&
                    !Number.isNaN(parsedTemp) &&
                    Math.abs(parsedTemp - t) < 0.05;
                  return (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setTemperatureCStr(t.toFixed(1))}
                      className={`min-h-[40px] rounded-xl text-xs font-num font-semibold border ${
                        isActiveTemp
                          ? 'bg-[#D68C7C] text-white border-transparent'
                          : 'bg-theme-bg border-theme-border'
                      }`}
                    >
                      {t.toFixed(1)}
                    </button>
                  );
                })}
              </div>

              {(() => {
                const parsedTemp = Number(temperatureCStr);
                if (!temperatureCStr.trim() || Number.isNaN(parsedTemp) || parsedTemp < 38.0) {
                  return null;
                }
                return (
                  <div className="p-3 rounded-xl bg-[#D68C7C]/15 border border-[#D68C7C]/40 flex items-start gap-2 text-xs text-[#9E4634] dark:text-[#F0B0A2]">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>
                      體溫達 {parsedTemp.toFixed(1)}°C，3 個月以下嬰兒發燒建議儘速就醫評估。
                    </span>
                  </div>
                );
              })()}

              <div>
                <label className="block text-xs font-medium text-theme-muted mb-2">
                  量測部位
                </label>
                <div className="grid grid-cols-4 gap-1.5">
                  {(
                    [
                      { key: 'ear', label: '耳溫' },
                      { key: 'forehead', label: '額溫' },
                      { key: 'rectal', label: '肛溫' },
                      { key: 'armpit', label: '腋溫' },
                    ] as const
                  ).map((site) => (
                    <button
                      key={site.key}
                      type="button"
                      onClick={() => setMeasureSite(site.key)}
                      className={`min-h-[42px] rounded-xl text-xs font-semibold border ${
                        measureSite === site.key
                          ? 'bg-theme-text text-theme-bg border-transparent'
                          : 'bg-theme-bg border-theme-border'
                      }`}
                    >
                      {site.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
            </div>
          )}

          {/* 5. MEDICINE / HEALTH FORM (with Vitamin D3 Daily Counter) */}
          {activeType === 'medicine' && (
            <div className="space-y-4">
              <div className="rounded-2xl bg-[#6B9080]/12 dark:bg-[#7FA393]/16 border border-theme-accent/30 px-4 py-3 flex items-center justify-between">
                <div>
                  <div className="text-xs font-bold text-theme-accent-strong">
                    維生素 D3 每日打卡計數
                  </div>
                  <div className="text-[11px] text-theme-muted mt-0.5">
                    台灣兒科醫學會建議每日補充 400 IU
                  </div>
                </div>
                <div className="text-right font-num">
                  <span className="text-lg font-bold text-[#55796A] dark:text-[#8FB7A5]">
                    {dayVitaminD3Count}
                  </span>
                  <span className="text-xs text-theme-muted ml-0.5">次</span>
                </div>
              </div>

              <div>
                <QuickTagSectionHeader
                  label="常用餵藥 / 保健品快選"
                  onCustomize={() => setManagingTagCategory('medicine_item')}
                />
                <div className="grid grid-cols-2 gap-2">
                  {quickTags.medicine_item.map((itemLabel) => {
                    const isD3 = /d3|維生素\s*d|維他命\s*d/i.test(itemLabel);
                    const defaultDose = MEDICINE_DEFAULT_DOSAGE[itemLabel] || '';
                    return (
                      <button
                        key={itemLabel}
                        type="button"
                        onClick={() => {
                          setMedicineName(itemLabel);
                          if (defaultDose) setDosage(defaultDose);
                          setIsVitaminD3(isD3);
                        }}
                        className={`min-h-[44px] px-3 rounded-xl text-xs font-semibold border text-left transition-colors ${
                          medicineName === itemLabel
                            ? 'bg-theme-accent text-white border-transparent'
                            : 'bg-theme-card border-theme-border'
                        }`}
                      >
                        <div className="truncate">{itemLabel}</div>
                        {defaultDose && (
                          <div
                            className={`text-[10px] font-normal ${
                              medicineName === itemLabel
                                ? 'text-white/85'
                                : 'text-theme-muted'
                            }`}
                          >
                            {defaultDose}
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-medium text-theme-muted mb-1">
                    名稱
                  </label>
                  <input
                    type="text"
                    value={medicineName}
                    onChange={(e) => {
                      const val = e.target.value;
                      setMedicineName(val);
                      if (/d3|維生素\s*d|維他命\s*d/i.test(val)) setIsVitaminD3(true);
                    }}
                    required
                    className="w-full min-h-[44px] px-3 rounded-xl bg-theme-card border border-theme-border text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-theme-muted mb-1">
                    劑量（選填）
                  </label>
                  <input
                    type="text"
                    value={dosage}
                    onChange={(e) => setDosage(e.target.value)}
                    placeholder="如：1 滴 / 2 ml"
                    className="w-full min-h-[44px] px-3 rounded-xl bg-theme-card border border-theme-border text-sm"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2.5 text-xs font-medium text-theme-text cursor-pointer">
                <input
                  type="checkbox"
                  checked={isVitaminD3}
                  onChange={(e) => setIsVitaminD3(e.target.checked)}
                  className="w-4 h-4 accent-[#6B9080] rounded"
                />
                <span>計入當日「維生素 D3」每日打卡次數</span>
              </label>
            </div>
          )}

          {/* 6. BATH FORM */}
          {activeType === 'bath' && (
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-theme-muted mb-2">
                  清潔方式
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { key: 'tub', label: '盆浴洗澡' },
                      { key: 'sponge', label: '溫水擦澡' },
                      { key: 'hair', label: '洗頭清潔' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => setBathType(opt.key)}
                      className={`min-h-[48px] rounded-2xl text-xs font-semibold border ${
                        bathType === opt.key
                          ? 'bg-[#6A96A6] text-white border-transparent'
                          : 'bg-theme-card border-theme-border'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-theme-muted mb-1.5">
                  水溫紀錄 (°C，建議 37–40°C)
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  value={waterTempC}
                  placeholder="38"
                  onChange={(e) => setWaterTempC(sanitizeDecimal(e.target.value))}
                  onBlur={() => {
                    if (!waterTempC.trim()) return;
                    setWaterTempC(String(parseClampedDecimal(waterTempC, 34, 43, 38, 1)));
                  }}
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-theme-card border border-theme-border text-sm font-num"
                />
              </div>

              <div>
                <QuickTagSectionHeader
                  label="洗澡護理快捷標籤"
                  onCustomize={() => setManagingTagCategory('bath_note')}
                />
                <div className="flex flex-wrap gap-1.5">
                  {quickTags.bath_note.map((tag) => {
                    const active = note.includes(tag);
                    return (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => toggleNoteQuickTag(tag)}
                        className={`min-h-[36px] px-2.5 rounded-xl text-xs font-semibold border transition-colors ${
                          active
                            ? 'bg-[#6A96A6] text-white border-transparent'
                            : 'bg-theme-card border-theme-border text-theme-text'
                        }`}
                      >
                        {tag}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* 7. SOLID FOOD FORM */}
          {activeType === 'solid' && (
            <div className="space-y-4">
              <div>
                <QuickTagSectionHeader
                  label="副食品食材快選"
                  onCustomize={() => setManagingTagCategory('solid_food')}
                />
                <div className="flex flex-wrap gap-1.5">
                  {quickTags.solid_food.map((item) => (
                    <button
                      key={item}
                      type="button"
                      onClick={() => setFoodName(item)}
                      className={`min-h-[38px] px-3 rounded-xl text-xs font-semibold border ${
                        foodName === item
                          ? 'bg-[#D4955E] text-white border-transparent'
                          : 'bg-theme-card border-theme-border'
                      }`}
                    >
                      {item}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-medium text-theme-muted mb-1">
                    副食品內容
                  </label>
                  <input
                    type="text"
                    value={foodName}
                    onChange={(e) => setFoodName(e.target.value)}
                    required
                    placeholder="如：十倍粥＋南瓜泥"
                    className="w-full min-h-[44px] px-3 rounded-xl bg-theme-card border border-theme-border text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-theme-muted mb-1">
                    食用量
                  </label>
                  <input
                    type="text"
                    value={foodAmount}
                    onChange={(e) => setFoodAmount(e.target.value)}
                    placeholder="如：30 ml / 3 湯匙"
                    className="w-full min-h-[44px] px-3 rounded-xl bg-theme-card border border-theme-border text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-theme-muted mb-2">
                  試敏反應觀察
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { key: 'none', label: '無過敏' },
                      { key: 'mild_watch', label: '微紅疹觀察' },
                      { key: 'allergic', label: '過敏反應' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => setAllergyReaction(opt.key)}
                      className={`min-h-[42px] rounded-xl text-xs font-semibold border ${
                        allergyReaction === opt.key
                          ? opt.key === 'none'
                            ? 'bg-[#6B9080] text-white border-transparent'
                            : 'bg-[#D68C7C] text-white border-transparent'
                          : 'bg-theme-card border-theme-border'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <QuickTagSectionHeader
                  label="進食與試敏狀況快捷字"
                  onCustomize={() => setManagingTagCategory('solid_note')}
                />
                <div className="flex flex-wrap gap-1.5">
                  {quickTags.solid_note.map((tag) => {
                    const active = note.includes(tag);
                    return (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => toggleNoteQuickTag(tag)}
                        className={`min-h-[34px] px-2.5 rounded-xl text-xs font-semibold border transition-colors ${
                          active
                            ? 'bg-theme-accent text-white border-transparent'
                            : 'bg-theme-card border-theme-border text-theme-text'
                        }`}
                      >
                        {tag}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* 8. SYMPTOM FORM */}
          {activeType === 'symptom' && (
            <div className="space-y-2">
              <QuickTagSectionHeader
                label="常見症狀 / 異常（可複選）"
                onCustomize={() => setManagingTagCategory('symptom_tag')}
              />
              <div className="grid grid-cols-2 gap-2">
                {quickTags.symptom_tag.map((tag) => {
                  const selected = symptomTags.includes(tag);
                  return (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => toggleSymptomTag(tag)}
                      className={`min-h-[44px] px-3 rounded-xl text-xs font-semibold border transition-colors ${
                        selected
                          ? 'bg-[#C97363] text-white border-transparent'
                          : 'bg-theme-card border-theme-border'
                      }`}
                    >
                      {tag}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* 9. PHOTO / MOMENT FORM */}
          {activeType === 'photo' && (
            <div>
              <label className="block text-xs font-medium text-theme-muted mb-1.5">
                隨手拍標題 / 成長里程碑
              </label>
              <input
                type="text"
                value={photoCaption}
                onChange={(e) => setPhotoCaption(e.target.value)}
                placeholder="例如：第一次抬頭笑得好開心、趴睡練習"
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-theme-card border border-theme-border text-sm"
              />
            </div>
          )}

          {/* 10. PUMP FORM */}
          {activeType === 'pump' && (
            <>
              <div className="grid grid-cols-2 gap-3">
                {[
                  {
                    id: 'pump-left-ml',
                    label: '左側擠奶 (ml)',
                    valStr: pumpLeftMlStr,
                    setStr: setPumpLeftMlStr,
                  },
                  {
                    id: 'pump-right-ml',
                    label: '右側擠奶 (ml)',
                    valStr: pumpRightMlStr,
                    setStr: setPumpRightMlStr,
                  },
                ].map((side) => {
                  const sideNum = parseClampedInt(side.valStr, 0, 500, 0);
                  return (
                    <div
                      key={side.id}
                      className="rounded-2xl bg-theme-card border border-theme-border p-3 text-center space-y-2.5"
                    >
                      <label
                        htmlFor={side.id}
                        className="block text-xs font-medium text-theme-muted"
                      >
                        {side.label}
                      </label>

                      <div className="relative">
                        <input
                          id={side.id}
                          type="text"
                          inputMode="numeric"
                          value={side.valStr}
                          placeholder="0"
                          onChange={(e) => side.setStr(sanitizeInt(e.target.value))}
                          onBlur={() =>
                            side.setStr(String(parseClampedInt(side.valStr, 0, 500, 0)))
                          }
                          aria-label={side.label}
                          className="w-full py-1.5 px-2 rounded-xl bg-theme-bg/70 border border-theme-border text-center text-2xl font-bold font-num text-[#D68C7C] dark:text-[#D99586] placeholder:text-[#D68C7C]/55 dark:placeholder:text-[#D99586]/55 focus:outline-none focus:border-[#D68C7C] focus:ring-2 focus:ring-[#D68C7C]/30"
                        />
                      </div>

                      {/* Dual-row fine-tuning controls: -5 / +5 and -10 / +10 */}
                      <div className="space-y-1.5">
                        <div className="grid grid-cols-2 gap-1.5">
                          <button
                            type="button"
                            onClick={() => side.setStr(String(Math.max(0, sideNum - 5)))}
                            className="min-h-[40px] rounded-xl bg-theme-bg border border-theme-border text-xs font-num font-bold text-theme-text active:scale-95 transition-transform"
                          >
                            -5
                          </button>
                          <button
                            type="button"
                            onClick={() => side.setStr(String(Math.min(500, sideNum + 5)))}
                            className="min-h-[40px] rounded-xl bg-[#D68C7C]/14 dark:bg-[#D99586]/18 text-xs font-num font-bold text-[#BF7160] dark:text-[#E5A798] active:scale-95 transition-transform"
                          >
                            +5
                          </button>
                        </div>
                        <div className="grid grid-cols-2 gap-1.5">
                          <button
                            type="button"
                            onClick={() => side.setStr(String(Math.max(0, sideNum - 10)))}
                            className="min-h-[40px] rounded-xl bg-theme-bg border border-theme-border text-xs font-num font-bold text-theme-text active:scale-95 transition-transform"
                          >
                            -10
                          </button>
                          <button
                            type="button"
                            onClick={() => side.setStr(String(Math.min(500, sideNum + 10)))}
                            className="min-h-[40px] rounded-xl bg-[#D68C7C]/20 dark:bg-[#D99586]/24 text-xs font-num font-bold text-[#B3604E] dark:text-[#EDB2A4] active:scale-95 transition-transform"
                          >
                            +10
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="rounded-2xl bg-theme-card border border-theme-border px-4 py-3 flex items-center justify-between">
                <span className="text-xs font-medium text-theme-muted">
                  本次合計擠奶量
                </span>
                <span className="text-lg font-bold font-num text-[#D68C7C] dark:text-[#D99586]">
                  {parseClampedInt(pumpLeftMlStr, 0, 500, 0) +
                    parseClampedInt(pumpRightMlStr, 0, 500, 0)}{' '}
                  ml
                </span>
              </div>

              <div>
                <label className="block text-xs font-medium text-theme-muted mb-2">
                  母乳保存方式
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {(
                    [
                      { key: 'fridge', label: '冷藏保存' },
                      { key: 'freezer', label: '冷凍庫存' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => setPumpStorage(opt.key)}
                      className={`min-h-[48px] rounded-2xl text-sm font-semibold border transition-colors ${
                        pumpStorage === opt.key
                          ? 'bg-[#D68C7C] dark:bg-[#D99586] text-white border-transparent'
                          : 'bg-theme-card text-theme-text border-theme-border'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}

          {/* Photo Attachment Block (Diaper, Symptom, Photo) */}
          {showPhotoSection && (
            <div className="rounded-2xl bg-theme-card border border-theme-border p-3.5 space-y-2.5">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handlePhotoPicked}
                className="hidden"
              />
              {previewPhotoSrc ? (
                <div className="space-y-2">
                  <div className="relative rounded-xl overflow-hidden bg-theme-bg border border-theme-border">
                    <img
                      src={previewPhotoSrc}
                      alt="現場附加照片預覽"
                      referrerPolicy="no-referrer"
                      onError={handleDriveImageError}
                      className="w-full max-h-52 object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        setPhotoDataUrl(undefined);
                        setPhotoDriveUrl(undefined);
                        setPhotoError(null);
                      }}
                      aria-label="移除照片"
                      className="absolute top-2 right-2 w-8 h-8 rounded-full bg-black/60 text-white flex items-center justify-center"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-theme-muted">
                    <span>
                      {photoDriveUrl && !photoDataUrl
                        ? '已同步至雲端 Google Drive，跨手機皆可檢視'
                        : isCloudMode
                          ? '已自動壓縮（最長邊 1080px），儲存後將同步上傳至 Google Drive'
                          : '體驗模式：已壓縮暫存於本機預覽'}
                    </span>
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="font-semibold text-theme-accent shrink-0 ml-2"
                    >
                      更換照片
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={compressingPhoto}
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full min-h-[48px] px-3.5 rounded-xl border border-dashed border-[#B7C7BE] dark:border-[#49544E] bg-theme-bg text-xs font-semibold text-theme-text flex items-center justify-center gap-2 active:scale-[0.98] transition-transform"
                >
                  <ImageIcon className="w-4 h-4 text-[#6B9080]" />
                  <span>
                    {compressingPhoto
                      ? '壓縮照片中...'
                      : '附上現場照片（選填，自動壓縮並同步至 Google Drive）'}
                  </span>
                </button>
              )}
              {photoError && (
                <p className="text-[11px] text-[#B85745] dark:text-[#F0A595] font-medium">
                  {photoError}
                </p>
              )}
            </div>
          )}

          {/* Shared Time Picker & Note */}
          {!(activeType === 'sleep' && sleepTab === 'timer' && !editingItem && !isNonTodayDate) && (
            <>
              {activeType !== 'sleep' && (
                <div>
                  <label className="flex items-center gap-1.5 text-xs font-medium text-theme-muted mb-1.5">
                    <Clock className="w-3.5 h-3.5" />
                    <span>
                      {activeType === 'photo'
                        ? '拍攝日期與時間（修改後將自動歸位對應月份）'
                        : '紀錄時間（支援補登過去時間）'}
                    </span>
                  </label>
                  <input
                    type="datetime-local"
                    value={timeLocal}
                    onChange={(e) => setTimeLocal(e.target.value)}
                    required
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-theme-card border border-theme-border text-sm font-num text-theme-text"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-theme-muted mb-1.5">
                  照顧備註（選填）
                </label>
                <input
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="例如：喝完拍嗝順暢、微吐奶、心情很好"
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-theme-card border border-theme-border text-sm text-theme-text placeholder:text-[#9AA7A0] focus:outline-none focus:ring-2 focus:ring-theme-accent"
                />
              </div>

              {/* Footer Actions (with 2-step delete confirmation) */}
              {editingItem && confirmingDelete ? (
                <div className="pt-2 pb-safe rounded-2xl bg-[#D68C7C]/12 border border-[#D68C7C]/40 p-3 space-y-2.5">
                  <p className="text-xs font-semibold text-[#B85745] dark:text-[#F0A595]">
                    {activeType === 'photo'
                      ? '確定要刪除這張隨手拍照片嗎？刪除後將從時間軸與相簿移除並同步雲端。'
                      : '確定要刪除這筆紀錄嗎？刪除後將同步移除雲端資料。'}
                  </p>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setConfirmingDelete(false)}
                      className="flex-1 min-h-[44px] rounded-xl bg-theme-card border border-theme-border text-xs font-semibold text-theme-muted"
                    >
                      取消
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onDelete(editingItem.id);
                        setConfirmingDelete(false);
                        onClose();
                      }}
                      className="flex-1 min-h-[44px] rounded-xl bg-[#D68C7C] text-white text-xs font-bold active:scale-95 transition-transform"
                    >
                      確認刪除
                    </button>
                  </div>
                </div>
              ) : (
                <div className="pt-2 pb-safe flex items-center gap-2.5">
                  {editingItem && (
                    <button
                      type="button"
                      onClick={() => setConfirmingDelete(true)}
                      className="min-h-[50px] px-4 rounded-2xl bg-[#D68C7C]/15 text-[#B85745] dark:text-[#F0A595] font-semibold text-sm flex items-center justify-center gap-1.5 active:scale-95 transition-transform"
                    >
                      <Trash2 className="w-4 h-4" />
                      <span>刪除</span>
                    </button>
                  )}
                  <button
                    type="submit"
                    className="flex-1 min-h-[50px] rounded-2xl bg-theme-accent text-white font-semibold text-base active:scale-[0.98] transition-transform"
                  >
                    {editingItem ? '儲存修改' : '儲存紀錄'}
                  </button>
                </div>
              )}
            </>
          )}
        </form>
          </>
        )}
      </div>
    </div>
  );
};
