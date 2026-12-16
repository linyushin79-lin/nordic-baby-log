import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

function getAiClient(customApiKey?: string) {
  const apiKey = (customApiKey && customApiKey.trim()) || process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('尚未設定 Gemini API Key，請於「成員與設定」填入選填金鑰或確認伺服器環境變數。');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

const PARSE_SYSTEM_INSTRUCTION = `你是「寶寶成長日誌（Nordic Baby Log）」的台灣育兒記錄解析專家。
使用者會用自然的台灣繁體中文口語或文字描述一次或多次寶寶照顧事件（可能包含喝奶、換尿布、睡眠、體溫、餵藥/保健、洗澡、副食品、症狀/異常、隨手拍、擠奶）。
請將內容精準拆解成多筆結構化紀錄陣列（items）。

規則：
1. 若使用者有提供音訊，請先完整轉錄成繁體中文 transcript，再拆解成 items。
2. 時間處理：每筆紀錄的 timeHHMM 格式為 "HH:MM"（24小時制）。若句子中提到時間（如「14:10」、「下午三點」、「剛剛」），請依提供的基準日期與目前時間推算最合理的 HH:MM；若沒提時間則使用目前時間。
3. 類別（type）僅能使用以下值之一：
   - "milk"：喝奶。填 method（"formula" 配方奶 / "breast_bottle" 瓶餵母乳 / "breast_direct" 親餵，未指明預設 "formula"）、amountMl（數字，瓶餵時）、leftMinutes / rightMinutes（親餵時）、brand、nippleSize（"SS"/"S"/"M"/""）。
   - "diaper"：換尿布。填 kind（"pee" 噓噓/純尿尿 / "poop" 便便 / "both" 都有）、stoolColor（"golden"/"ochre"/"dark_green"/"pale_warning"）、stoolConsistency（"pasty"/"watery"/"firm"）。
   - "sleep"：睡眠。填 durationMinutes（睡眠分鐘數，預設 60）。
   - "temperature"：量體溫。填 temperatureC（攝氏數字，如 36.8）、measureSite（"ear" 耳溫 / "forehead" 額溫 / "rectal" 肛溫 / "armpit" 腋溫，預設 "ear"）。
   - "medicine"：餵藥或保健品。填 medicineName（如「維生素 D3」、「益生菌」、「退燒藥水」）、dosage（如「1 滴」、「400 IU」、「2 ml」）、isVitaminD3（若提到 D3 / 維生素D / 維他命D 設為 true，否則 false）。
   - "bath"：洗澡。填 bathType（"tub" 盆浴 / "sponge" 擦澡 / "hair" 洗頭，預設 "tub"）。
   - "solid"：副食品。填 foodName（如「十倍粥」、「紅蘿蔔泥」）、foodAmount（如「30 ml」、「3 湯匙」）、allergyReaction（"none" 無過敏 / "mild_watch" 微紅疹觀察 / "allergic" 過敏反應，預設 "none"）。
   - "symptom"：症狀/異常（如溢奶、吐奶、紅屁屁、起疹子、鼻塞、發燒不適、哭鬧）。填 symptomTags（字串陣列，如 ["溢奶/吐奶"]）。若一句話同時講「喝奶130ml有小溢奶」，可把小溢奶寫在喝奶 note 中，或若症狀明確則另拆一筆 symptom，請依語意自然判斷（例如「有小溢奶」寫進喝奶 note 即可，若另外描述「紅屁屁擦藥」可拆出）。
   - "photo"：隨手拍/成長里程碑。
   - "pump"：擠奶。填 leftMl、rightMl。
4. 所有 note 欄位使用自然簡潔的台灣繁體中文。`;

const PARSE_RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    transcript: {
      type: Type.STRING,
      description: '輸入的文字或語音轉錄全文（繁體中文）',
    },
    items: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          type: {
            type: Type.STRING,
            description:
              'milk | diaper | sleep | temperature | medicine | bath | solid | symptom | photo | pump',
          },
          timeHHMM: {
            type: Type.STRING,
            description: '24小時制時間，例如 14:10',
          },
          summary: {
            type: Type.STRING,
            description: '給使用者預覽確認的簡短中文摘要',
          },
          note: { type: Type.STRING },
          // milk
          method: { type: Type.STRING },
          amountMl: { type: Type.NUMBER },
          leftMinutes: { type: Type.NUMBER },
          rightMinutes: { type: Type.NUMBER },
          nippleSize: { type: Type.STRING },
          brand: { type: Type.STRING },
          // diaper
          kind: { type: Type.STRING },
          stoolColor: { type: Type.STRING },
          stoolConsistency: { type: Type.STRING },
          // sleep
          durationMinutes: { type: Type.NUMBER },
          // temperature
          temperatureC: { type: Type.NUMBER },
          measureSite: { type: Type.STRING },
          // medicine
          medicineName: { type: Type.STRING },
          dosage: { type: Type.STRING },
          isVitaminD3: { type: Type.BOOLEAN },
          // bath
          bathType: { type: Type.STRING },
          // solid
          foodName: { type: Type.STRING },
          foodAmount: { type: Type.STRING },
          allergyReaction: { type: Type.STRING },
          // symptom
          symptomTags: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          // pump
          leftMl: { type: Type.NUMBER },
          rightMl: { type: Type.NUMBER },
        },
        required: ['type', 'timeHHMM', 'summary'],
      },
    },
  },
  required: ['items'],
};

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '12mb' }));

  // AI Smart Log Splitter endpoint (text & audio)
  app.post('/api/ai/parse-logs', async (req, res) => {
    try {
      const { text, audioBase64, audioMimeType, targetDate, currentTimeHHMM } = req.body ?? {};
      const hasText = typeof text === 'string' && text.trim().length > 0;
      const hasAudio = typeof audioBase64 === 'string' && audioBase64.length > 0;

      if (!hasText && !hasAudio) {
        res.status(400).json({ ok: false, error: '請提供要解析的文字或語音內容。' });
        return;
      }

      const headerKey =
        typeof req.headers['x-gemini-api-key'] === 'string'
          ? req.headers['x-gemini-api-key'].trim()
          : '';
      const ai = getAiClient(headerKey || undefined);
      const contextLine = `基準日期：${String(targetDate || '')}，目前時間：${String(currentTimeHHMM || '12:00')}。請拆解以下育兒記錄內容：`;

      const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [
        { text: contextLine },
      ];

      if (hasAudio) {
        parts.push({
          inlineData: {
            mimeType: typeof audioMimeType === 'string' && audioMimeType ? audioMimeType : 'audio/webm',
            data: audioBase64,
          },
        });
      }

      if (hasText) {
        parts.push({ text: text.trim() });
      }

      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: { parts },
        config: {
          systemInstruction: PARSE_SYSTEM_INSTRUCTION,
          responseMimeType: 'application/json',
          responseSchema: PARSE_RESPONSE_SCHEMA,
        },
      });

      const raw = (response.text ?? '{}').trim();
      const parsed = JSON.parse(raw);
      const items = Array.isArray(parsed.items) ? parsed.items : [];

      res.json({
        ok: true,
        transcript: parsed.transcript || (hasText ? text.trim() : ''),
        items,
      });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'AI 解析失敗，請稍後再試或檢查網路連線。';
      console.error('[api/ai/parse-logs] error:', err);
      res.status(500).json({ ok: false, error: message });
    }
  });

  if (!isProduction) {
    // HMR & WebSocket are intentionally disabled in middleware mode;
    // serve a zero-WebSocket /@vite/client shim implementing all 5 Vite client exports
    // so CSS injection & module transforms work without Vite 8 opening a failing WebSocket.
    app.get('/@vite/client', (_req, res) => {
      res.type('application/javascript').send(`
const sheetsMap = new Map();
export function updateStyle(id, content) {
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.setAttribute('data-vite-dev-id', id);
    style.textContent = content;
    document.head.appendChild(style);
  } else if (style.textContent !== content) {
    style.textContent = content;
  }
  sheetsMap.set(id, style);
}
export function removeStyle(id) {
  const style = sheetsMap.get(id);
  if (style) {
    document.head.removeChild(style);
    sheetsMap.delete(id);
  }
}
export function createHotContext() {
  return {
    data: {},
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    decline() {},
    invalidate() {},
    on() {},
    off() {},
    send() {},
  };
}
export function injectQuery(url, queryToInject) {
  if (!url || (url[0] !== '.' && url[0] !== '/')) return url;
  const pathname = url.replace(/[?#].*$/, '');
  const { search, hash } = new URL(url, 'http://vite.dev');
  return pathname + '?' + queryToInject + (search ? '&' + search.slice(1) : '') + (hash || '');
}
export class ErrorOverlay extends HTMLElement {}
`);
    });

    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    const setNoCacheHeaders = (res: express.Response) => {
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');
      res.setHeader('Pragma', 'no-cache');
      res.setHeader('Expires', '0');
    };
    app.use(
      express.static(distPath, {
        setHeaders(res, filePath) {
          const base = path.basename(filePath);
          if (base === 'index.html' || base === 'version.json' || base === 'sw.js' || base === 'registerSW.js') {
            setNoCacheHeaders(res);
          }
        },
      })
    );
    app.get('*', (_req, res) => {
      setNoCacheHeaders(res);
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Nordic Baby Log server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
