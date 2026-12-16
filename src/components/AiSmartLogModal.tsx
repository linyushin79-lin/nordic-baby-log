import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  CalendarClock,
  Check,
  CheckSquare,
  Loader2,
  Mic,
  Sparkles,
  Square,
  Square as EmptySquare,
  X,
} from 'lucide-react';
import { useSwipeToDismiss } from '../hooks/useSwipeToDismiss';
import {
  AllergyReaction,
  BathType,
  DailyLogItem,
  DiaperKind,
  LogType,
  MilkMethod,
  NippleSize,
  StoolColor,
  StoolConsistency,
  TemperatureSite,
} from '../types/baby';
import { pad2 } from '../utils/formatters';

interface AiParsedDraft {
  type: LogType;
  timeHHMM: string;
  summary: string;
  note?: string;
  method?: string;
  amountMl?: number;
  leftMinutes?: number;
  rightMinutes?: number;
  nippleSize?: string;
  brand?: string;
  kind?: string;
  stoolColor?: string;
  stoolConsistency?: string;
  durationMinutes?: number;
  temperatureC?: number;
  measureSite?: string;
  medicineName?: string;
  dosage?: string;
  isVitaminD3?: boolean;
  bathType?: string;
  foodName?: string;
  foodAmount?: string;
  allergyReaction?: string;
  symptomTags?: string[];
  leftMl?: number;
  rightMl?: number;
}

interface AiSmartLogModalProps {
  open: boolean;
  initialMode: 'voice' | 'text';
  selectedDateKey: string;
  todayKey: string;
  caregiver: string;
  geminiApiKey?: string;
  onClose: () => void;
  onConfirmLogs: (items: DailyLogItem[]) => void;
}

const TYPE_LABEL: Record<LogType, string> = {
  milk: '喝奶',
  diaper: '換尿布',
  sleep: '睡眠',
  temperature: '體溫',
  medicine: '餵藥/保健',
  bath: '洗澡',
  solid: '副食品',
  symptom: '症狀/異常',
  photo: '隨手拍',
  pump: '擠奶',
};

const EXAMPLE_PROMPTS = [
  '剛剛14:10喝奶130ml有小溢奶，15:00換尿布純尿尿',
  '早上08:30量耳溫36.8度，順便滴了1滴維生素D3，09:15喝母乳120ml',
  '中午12:00吃了3湯匙十倍粥無過敏，下午13:30睡了1小時，18:00幫寶寶盆浴洗澡',
];

function buildTimestampIso(dateKey: string, timeHHMM: string): string {
  const match = String(timeHHMM || '').match(/^(\d{1,2}):(\d{2})$/);
  const now = new Date();
  const hh = match ? Math.min(23, Math.max(0, Number(match[1]))) : now.getHours();
  const mm = match ? Math.min(59, Math.max(0, Number(match[2]))) : now.getMinutes();
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1, hh, mm, 0, 0);
  return dt.toISOString();
}

function draftToLogItem(
  draft: AiParsedDraft,
  idx: number,
  dateKey: string,
  caregiver: string
): DailyLogItem {
  const id = `ai-${draft.type}-${Date.now()}-${idx}`;
  const ts = buildTimestampIso(dateKey, draft.timeHHMM);
  const base = {
    id,
    timestamp: ts,
    caregiver,
    note: draft.note?.trim() || undefined,
  };

  switch (draft.type) {
    case 'milk': {
      const method: MilkMethod =
        draft.method === 'breast_bottle' || draft.method === 'breast_direct'
          ? draft.method
          : 'formula';
      const nipple: NippleSize =
        draft.nippleSize === 'SS' || draft.nippleSize === 'S' || draft.nippleSize === 'M'
          ? draft.nippleSize
          : '';
      return {
        ...base,
        type: 'milk',
        method,
        amountMl: method === 'breast_direct' ? undefined : Math.round(draft.amountMl || 120),
        leftMinutes: method === 'breast_direct' ? Math.round(draft.leftMinutes || 10) : undefined,
        rightMinutes: method === 'breast_direct' ? Math.round(draft.rightMinutes || 10) : undefined,
        nippleSize: method === 'breast_direct' ? undefined : nipple,
        brand: draft.brand?.trim() || undefined,
      };
    }
    case 'diaper': {
      const kind: DiaperKind =
        draft.kind === 'poop' || draft.kind === 'both' ? draft.kind : 'pee';
      const hasPoop = kind === 'poop' || kind === 'both';
      const stoolColor: StoolColor | undefined = hasPoop
        ? draft.stoolColor === 'ochre' ||
          draft.stoolColor === 'dark_green' ||
          draft.stoolColor === 'pale_warning'
          ? draft.stoolColor
          : 'golden'
        : undefined;
      const stoolConsistency: StoolConsistency | undefined = hasPoop
        ? draft.stoolConsistency === 'watery' || draft.stoolConsistency === 'firm'
          ? draft.stoolConsistency
          : 'pasty'
        : undefined;
      return {
        ...base,
        type: 'diaper',
        kind,
        stoolColor,
        stoolConsistency,
      };
    }
    case 'sleep': {
      const dur = Math.max(5, Math.round(draft.durationMinutes || 60));
      const endIso = new Date(new Date(ts).getTime() + dur * 60_000).toISOString();
      return {
        ...base,
        type: 'sleep',
        startTime: ts,
        endTime: endIso,
        durationMinutes: dur,
      };
    }
    case 'temperature': {
      const site: TemperatureSite =
        draft.measureSite === 'forehead' ||
        draft.measureSite === 'rectal' ||
        draft.measureSite === 'armpit'
          ? draft.measureSite
          : 'ear';
      return {
        ...base,
        type: 'temperature',
        temperatureC: Number((draft.temperatureC || 36.8).toFixed(1)),
        measureSite: site,
      };
    }
    case 'medicine': {
      const name = draft.medicineName?.trim() || (draft.isVitaminD3 ? '維生素 D3' : '保健/用藥');
      const isD3 = Boolean(draft.isVitaminD3) || /d3|維生素\s*d|維他命\s*d/i.test(name);
      return {
        ...base,
        type: 'medicine',
        medicineName: name,
        dosage: draft.dosage?.trim() || (isD3 ? '1 滴 (400 IU)' : undefined),
        isVitaminD3: isD3,
      };
    }
    case 'bath': {
      const bathType: BathType =
        draft.bathType === 'sponge' || draft.bathType === 'hair' ? draft.bathType : 'tub';
      return {
        ...base,
        type: 'bath',
        bathType,
      };
    }
    case 'solid': {
      const allergy: AllergyReaction =
        draft.allergyReaction === 'mild_watch' || draft.allergyReaction === 'allergic'
          ? draft.allergyReaction
          : 'none';
      return {
        ...base,
        type: 'solid',
        foodName: draft.foodName?.trim() || '副食品',
        foodAmount: draft.foodAmount?.trim() || undefined,
        allergyReaction: allergy,
      };
    }
    case 'symptom': {
      const tags =
        Array.isArray(draft.symptomTags) && draft.symptomTags.length > 0
          ? draft.symptomTags
          : ['異常觀察'];
      return {
        ...base,
        type: 'symptom',
        symptomTags: tags,
      };
    }
    case 'photo': {
      return {
        ...base,
        type: 'photo',
        caption: draft.summary || draft.note || '成長隨手拍',
      };
    }
    case 'pump': {
      const left = Math.round(draft.leftMl || 60);
      const right = Math.round(draft.rightMl || 60);
      return {
        ...base,
        type: 'pump',
        leftMl: left,
        rightMl: right,
        totalMl: left + right,
        storage: 'fridge',
      };
    }
    default:
      return {
        ...base,
        type: 'symptom',
        symptomTags: ['照顧筆記'],
        note: draft.summary || draft.note,
      };
  }
}

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}
interface SpeechRecognitionResultLike {
  0: SpeechRecognitionAlternativeLike;
}
interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}
interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: ((ev: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export const AiSmartLogModal: React.FC<AiSmartLogModalProps> = ({
  open,
  initialMode,
  selectedDateKey,
  todayKey,
  caregiver,
  geminiApiKey,
  onClose,
  onConfirmLogs,
}) => {
  const [mode, setMode] = useState<'voice' | 'text'>(initialMode);
  const [inputText, setInputText] = useState('');
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [isParsing, setIsParsing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<AiParsedDraft[]>([]);
  const [selectedIdx, setSelectedIdx] = useState<Set<number>>(new Set());

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const speechRecRef = useRef<SpeechRecognitionLike | null>(null);
  const recTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (!open) return;
    setMode(initialMode);
    setErrorMsg(null);
    setDrafts([]);
    setSelectedIdx(new Set());
  }, [open, initialMode]);

  useEffect(() => {
    return () => {
      if (recTimerRef.current) window.clearInterval(recTimerRef.current);
      if (speechRecRef.current) {
        try {
          speechRecRef.current.stop();
        } catch {
          // ignore
        }
      }
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        try {
          mediaRecorderRef.current.stop();
        } catch {
          // ignore
        }
      }
    };
  }, []);

  const swipe = useSwipeToDismiss({ open, onClose });

  if (!open) return null;

  const isBackdating = selectedDateKey !== todayKey;

  const callParseApi = async (payload: {
    text?: string;
    audioBase64?: string;
    audioMimeType?: string;
  }) => {
    setIsParsing(true);
    setErrorMsg(null);
    setDrafts([]);
    try {
      const now = new Date();
      const currentTimeHHMM = `${pad2(now.getHours())}:${pad2(now.getMinutes())}`;
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (geminiApiKey && geminiApiKey.trim()) {
        headers['x-gemini-api-key'] = geminiApiKey.trim();
      }
      const res = await fetch('/api/ai/parse-logs', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          ...payload,
          targetDate: selectedDateKey,
          currentTimeHHMM,
          caregiver,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        throw new Error(json?.error || `AI 解析失敗 (HTTP ${res.status})`);
      }
      if (json.transcript && !inputText.trim()) {
        setInputText(json.transcript);
      }
      const items: AiParsedDraft[] = Array.isArray(json.items) ? json.items : [];
      if (items.length === 0) {
        setErrorMsg('AI 未偵測到明確的育兒紀錄，請試著補充時間或事件描述。');
      } else {
        setDrafts(items);
        setSelectedIdx(new Set(items.map((_, i) => i)));
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'AI 解析發生錯誤，請稍後再試。');
    } finally {
      setIsParsing(false);
    }
  };

  const startVoiceCapture = async () => {
    setErrorMsg(null);
    setDrafts([]);
    setRecordingSeconds(0);

    // Prefer native browser SpeechRecognition if available for instant live zh-TW transcript
    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;

    if (SpeechRec) {
      try {
        const rec = new SpeechRec();
        rec.lang = 'zh-TW';
        rec.continuous = true;
        rec.interimResults = true;
        let finalTranscript = '';

        rec.onresult = (event) => {
          let combined = '';
          for (let i = 0; i < event.results.length; i++) {
            combined += event.results[i][0].transcript;
          }
          finalTranscript = combined;
          setInputText(combined);
        };
        rec.onerror = (ev) => {
          setIsRecording(false);
          if (recTimerRef.current) window.clearInterval(recTimerRef.current);
          setErrorMsg(
            ev.error === 'not-allowed'
              ? '未取得麥克風權限，請允許瀏覽器使用麥克風，或改用「文字 AI 拆單」。'
              : '語音辨識中斷，您可直接編輯文字或改用文字拆單。'
          );
        };
        rec.onend = () => {
          setIsRecording(false);
          if (recTimerRef.current) window.clearInterval(recTimerRef.current);
          if (finalTranscript.trim()) {
            void callParseApi({ text: finalTranscript.trim() });
          }
        };

        speechRecRef.current = rec;
        rec.start();
        setIsRecording(true);
        recTimerRef.current = window.setInterval(() => {
          setRecordingSeconds((s) => s + 1);
        }, 1000);
        return;
      } catch {
        // Fallback to MediaRecorder below
      }
    }

    // Fallback: record audio via MediaRecorder and send inline audio directly to Gemini 2.5 Flash
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setErrorMsg('目前瀏覽器不支援麥克風錄音，請切換到「文字 AI 拆單」輸入。');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = MediaRecorder.isTypeSupported('audio/webm')
        ? 'audio/webm'
        : MediaRecorder.isTypeSupported('audio/mp4')
          ? 'audio/mp4'
          : '';
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);

      audioChunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) audioChunksRef.current.push(ev.data);
      };
      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(audioChunksRef.current, {
          type: recorder.mimeType || 'audio/webm',
        });
        const reader = new FileReader();
        reader.onloadend = () => {
          const dataUrl = String(reader.result || '');
          const base64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : '';
          if (base64) {
            void callParseApi({
              audioBase64: base64,
              audioMimeType: blob.type || 'audio/webm',
            });
          }
        };
        reader.readAsDataURL(blob);
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setIsRecording(true);
      recTimerRef.current = window.setInterval(() => {
        setRecordingSeconds((s) => s + 1);
      }, 1000);
    } catch {
      setErrorMsg('無法啟動麥克風，請檢查裝置權限或改用「文字 AI 拆單」。');
    }
  };

  const stopVoiceCapture = () => {
    setIsRecording(false);
    if (recTimerRef.current) {
      window.clearInterval(recTimerRef.current);
      recTimerRef.current = null;
    }
    if (speechRecRef.current) {
      try {
        speechRecRef.current.stop();
      } catch {
        // ignore
      }
      speechRecRef.current = null;
      return;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
      mediaRecorderRef.current = null;
    }
  };

  const toggleDraftSelection = (idx: number) => {
    setSelectedIdx((prev) => {
      const next = new Set(prev);
      if (next.has(idx)) next.delete(idx);
      else next.add(idx);
      return next;
    });
  };

  const handleConfirmSave = () => {
    const chosen = drafts
      .filter((_, i) => selectedIdx.has(i))
      .map((d, i) => draftToLogItem(d, i, selectedDateKey, caregiver));
    if (chosen.length === 0) return;
    onConfirmLogs(chosen);
    setInputText('');
    setDrafts([]);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 backdrop-blur-xs"
      style={swipe.backdropStyle}
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="AI 智慧懶人拆單"
        className="w-full max-w-md max-h-[90vh] flex flex-col rounded-t-3xl bg-theme-bg dark:bg-theme-card border-t border-x border-theme-border shadow-2xl overflow-hidden"
        style={swipe.sheetStyle}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          {...swipe.headerTouchHandlers}
          className="pt-3 pb-1.5 flex justify-center shrink-0 touch-none select-none cursor-grab active:cursor-grabbing"
        >
          <div className="w-10 h-1.5 rounded-full bg-[#CBD5CE] dark:bg-[#49514C]" />
        </div>

        <div
          {...swipe.headerTouchHandlers}
          className="px-5 py-2.5 flex items-center justify-between border-b border-theme-border shrink-0 touch-none select-none"
        >
          <div className="flex items-center gap-2 font-bold text-base text-theme-text">
            <Sparkles className="w-5 h-5 text-[#E09F67]" />
            <span>AI 智慧懶人拆單</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="關閉"
            className="w-10 h-10 rounded-full flex items-center justify-center text-theme-muted"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div
          ref={swipe.scrollContainerRef}
          {...swipe.contentTouchHandlers}
          className="flex-1 overflow-y-auto px-5 py-4 space-y-4"
        >
          {isBackdating && (
            <div className="p-3 rounded-xl bg-[#E09F67]/15 border border-[#E09F67]/40 text-xs font-semibold text-[#9C5C24] dark:text-[#F0C196] flex items-center gap-2">
              <CalendarClock className="w-4 h-4 shrink-0" />
              <span>您目前正在補記 {selectedDateKey} 的歷史紀錄，請確認時間後儲存</span>
            </div>
          )}

          {/* Mode Toggle */}
          <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-theme-soft">
            <button
              type="button"
              onClick={() => setMode('voice')}
              className={`min-h-[42px] rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-all ${
                mode === 'voice'
                  ? 'bg-theme-card text-theme-text shadow-xs'
                  : 'text-theme-muted'
              }`}
            >
              <Mic className="w-3.5 h-3.5" />
              <span>語音 AI 秒記</span>
            </button>
            <button
              type="button"
              onClick={() => setMode('text')}
              className={`min-h-[42px] rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-all ${
                mode === 'text'
                  ? 'bg-theme-card text-theme-text shadow-xs'
                  : 'text-theme-muted'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>文字 AI 拆單</span>
            </button>
          </div>

          {/* Voice Recorder Box */}
          {mode === 'voice' && (
            <div className="rounded-2xl bg-theme-card border border-theme-border p-5 text-center space-y-3">
              <p className="text-xs text-theme-muted leading-relaxed">
                按下錄音直接說出多件事情，例如：「剛剛 14:10 喝奶 130ml 有小溢奶，15:00 換尿布純尿尿」
              </p>

              <button
                type="button"
                disabled={isParsing}
                onClick={isRecording ? stopVoiceCapture : startVoiceCapture}
                className={`mx-auto w-20 h-20 rounded-full flex items-center justify-center shadow-md active:scale-95 transition-all ${
                  isRecording
                    ? 'bg-[#D68C7C] text-white ring-4 ring-[#D68C7C]/30'
                    : 'bg-theme-accent text-white'
                }`}
              >
                {isRecording ? (
                  <Square className="w-7 h-7 fill-current" />
                ) : (
                  <Mic className="w-8 h-8" />
                )}
              </button>

              <div className="text-xs font-semibold font-num text-theme-text">
                {isRecording
                  ? `錄音中 00:${pad2(recordingSeconds)}（點擊停止並送出解析）`
                  : '點擊麥克風開始說話'}
              </div>

              {inputText && (
                <div className="text-left p-3 rounded-xl bg-theme-bg text-xs text-theme-text">
                  <span className="text-theme-muted block mb-1">辨識文字：</span>
                  {inputText}
                </div>
              )}
            </div>
          )}

          {/* Text Input Box */}
          {mode === 'text' && (
            <div className="space-y-3">
              <textarea
                rows={3}
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                placeholder="輸入一整句照顧紀錄，AI 會自動拆成多筆時間軸卡片..."
                className="w-full p-3.5 rounded-2xl bg-theme-card border border-theme-border text-sm text-theme-text placeholder:text-[#9AA7A0] focus:outline-none focus:ring-2 focus:ring-theme-accent"
              />

              <div className="space-y-1.5">
                <div className="text-[11px] text-theme-muted">
                  一鍵試用範例句：
                </div>
                <div className="space-y-1.5">
                  {EXAMPLE_PROMPTS.map((ex) => (
                    <button
                      key={ex}
                      type="button"
                      onClick={() => setInputText(ex)}
                      className="w-full text-left px-3 py-2 rounded-xl bg-theme-card border border-theme-border text-xs text-theme-text hover:border-[#6B9080] transition-colors"
                    >
                      「{ex}」
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="button"
                disabled={isParsing || !inputText.trim()}
                onClick={() => void callParseApi({ text: inputText })}
                className="w-full min-h-[48px] rounded-2xl bg-theme-accent text-white text-sm font-semibold flex items-center justify-center gap-2 disabled:opacity-50 active:scale-[0.98] transition-transform"
              >
                {isParsing ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Gemini 2.5 Flash 智慧拆單中...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" />
                    <span>開始 AI 智慧拆單</span>
                  </>
                )}
              </button>
            </div>
          )}

          {/* Loading state when parsing voice */}
          {mode === 'voice' && isParsing && (
            <div className="p-4 rounded-2xl bg-theme-card border border-theme-border flex items-center justify-center gap-2 text-xs font-semibold text-theme-accent">
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Gemini 2.5 Flash 正在解析語音內容...</span>
            </div>
          )}

          {/* Error Notice */}
          {errorMsg && (
            <div className="p-3.5 rounded-2xl bg-[#D68C7C]/15 border border-[#D68C7C]/40 flex items-start gap-2 text-xs text-[#9E4634] dark:text-[#F0B0A2] leading-relaxed">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Parsed Confirmation Checklist */}
          {drafts.length > 0 && (
            <div className="space-y-3 pt-1">
              <div className="flex items-center justify-between">
                <div className="text-xs font-bold text-theme-text">
                  解析結果預覽（勾選要寫入的紀錄）
                </div>
                <span className="text-xs font-num text-theme-accent">
                  已選 {selectedIdx.size} / {drafts.length} 筆
                </span>
              </div>

              <div className="rounded-2xl bg-theme-card border border-theme-border divide-y divide-theme-border overflow-hidden">
                {drafts.map((d, idx) => {
                  const checked = selectedIdx.has(idx);
                  return (
                    <button
                      key={`${d.type}-${idx}`}
                      type="button"
                      onClick={() => toggleDraftSelection(idx)}
                      className="w-full px-3.5 py-3 flex items-start gap-3 text-left hover:bg-theme-hover/70 transition-colors"
                    >
                      <div className="mt-0.5 text-theme-accent shrink-0">
                        {checked ? (
                          <CheckSquare className="w-4 h-4" />
                        ) : (
                          <EmptySquare className="w-4 h-4 text-[#B8C4BC]" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 text-xs">
                          <span className="font-num font-bold text-[#E09F67] dark:text-[#D89D6A]">
                            {d.timeHHMM}
                          </span>
                          <span className="font-semibold text-theme-muted">
                            {TYPE_LABEL[d.type] || d.type}
                          </span>
                        </div>
                        <div className="text-sm font-semibold text-theme-text mt-0.5">
                          {d.summary}
                        </div>
                        {d.note && (
                          <div className="text-xs text-theme-muted mt-0.5">
                            備註：{d.note}
                          </div>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="pb-safe">
                <button
                  type="button"
                  disabled={selectedIdx.size === 0}
                  onClick={handleConfirmSave}
                  className="w-full min-h-[50px] rounded-2xl bg-theme-accent text-white text-sm font-bold flex items-center justify-center gap-2 disabled:opacity-50 active:scale-[0.98] transition-transform"
                >
                  <Check className="w-4 h-4" />
                  <span>確認並一鍵寫入時間軸（共 {selectedIdx.size} 筆）</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
