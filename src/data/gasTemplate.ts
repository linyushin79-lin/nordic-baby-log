export const GAS_BACKEND_CODE = `/**
 * 寶寶成長日誌（Nordic Baby Log）Google Apps Script 雲端同步後端
 * 含：一鍵建表 setupAll、Members 金鑰權限驗證、私人 Google Drive 照片自動備份
 *
 * 【3 步驟部署說明】
 * 1. 建立空白 Google 試算表 → 點上方「擴充功能」>「Apps Script」，清空文字後貼上本程式並儲存。
 * 2. 上方函式選單改選「setupAll」→ 按「▶ 執行」（點進階允許授權），系統會自動建立所有分頁與初始金鑰。
 * 3. 右上角「部署」>「新增部署作業」→ 類型選「網頁應用程式」、執行身分「我」、存取權限「所有人」，複製網址！
 * 4. 到試算表下方「Members」分頁複製『爸爸』或『媽媽』的金鑰，貼回 App 即完成綁定。
 */

const SHEET_STATE = 'NordicBabyState';
const SHEET_LOGS = 'DailyLogs';
const SHEET_MEMBERS = 'Members';
const DRIVE_FOLDER_NAME = 'NordicBabyLog_Photos';

function generateKey_(prefix) {
  const raw = Utilities.getUuid().replace(/-/g, '').slice(0, 12);
  return (prefix || 'key') + '-' + raw;
}

/**
 * 步驟 2 請選擇此函式並按「▶ 執行」：一鍵建立所有分頁、預設成員金鑰與照片資料夾
 */
function setupAll() {
  const sheets = getOrCreateSheets_();
  getOrCreatePhotoFolder_();
  fixExistingPhotosSharing();

  const memberSheet = sheets.memberSheet;
  if (memberSheet.getLastRow() <= 1) {
    const nowIso = new Date().toISOString();
    memberSheet.getRange(2, 1, 3, 7).setValues([
      ['mem-mom', '媽媽', 'admin', 'active', '不限', generateKey_('adm-mom'), nowIso],
      ['mem-dad', '爸爸', 'admin', 'active', '不限', generateKey_('adm-dad'), nowIso],
      ['mem-nanny', '陳保母', 'collaborator', 'active', '7', generateKey_('col-nanny'), nowIso],
    ]);
  }
  SpreadsheetApp.flush();
  Logger.log('Nordic Baby Log 初始化完成！請至 Members 分頁複製連線金鑰，並部署為網頁應用程式。');
}

function getOrCreateSheets_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();

  let stateSheet = ss.getSheetByName(SHEET_STATE);
  if (!stateSheet) {
    stateSheet = ss.insertSheet(SHEET_STATE);
    stateSheet.getRange(1, 1, 1, 2).setValues([['key', 'json']]);
  }

  let logSheet = ss.getSheetByName(SHEET_LOGS);
  if (!logSheet) {
    logSheet = ss.insertSheet(SHEET_LOGS);
    logSheet.getRange(1, 1, 1, 7).setValues([
      ['id', 'timestamp', 'type', 'caregiver', 'summary', 'photoDriveUrl', 'rawJson'],
    ]);
  }

  let memberSheet = ss.getSheetByName(SHEET_MEMBERS);
  if (!memberSheet) {
    memberSheet = ss.insertSheet(SHEET_MEMBERS);
    memberSheet.getRange(1, 1, 1, 7).setValues([
      ['memberId', '成員名稱', '角色', '狀態', '可看天數', '專屬連線金鑰', '建立時間'],
    ]);
  }

  return { stateSheet, logSheet, memberSheet };
}

function validateAccessKey_(memberSheet, key) {
  const values = memberSheet.getDataRange().getValues();
  if (values.length <= 1) {
    return { valid: true, member: null };
  }
  const cleanKey = String(key || '').trim();
  if (!cleanKey) {
    return { valid: false, error: '請填寫試算表 Members 分頁中的「專屬連線金鑰」' };
  }
  for (let i = 1; i < values.length; i++) {
    const row = values[i];
    const rowKey = String(row[5] || '').trim();
    if (rowKey && rowKey === cleanKey) {
      const status = String(row[3] || 'active').trim();
      if (status === 'disabled') {
        return { valid: false, error: '此連線金鑰已被管理員停用' };
      }
      return {
        valid: true,
        member: {
          id: String(row[0] || ''),
          name: String(row[1] || ''),
          role: String(row[2] || 'collaborator') === 'admin' ? 'admin' : 'collaborator',
          status: 'active',
          viewDaysLimit: row[4] === '不限' || row[4] === '' ? null : Number(row[4]) || 7,
          token: rowKey,
        },
      };
    }
  }
  return { valid: false, error: '專屬連線金鑰不正確，請確認 Members 分頁內容' };
}

function getOrCreatePhotoFolder_() {
  const folders = DriveApp.getFoldersByName(DRIVE_FOLDER_NAME);
  if (folders.hasNext()) {
    return folders.next();
  }
  return DriveApp.createFolder(DRIVE_FOLDER_NAME);
}

function normalizeDriveDisplayUrl_(rawUrl) {
  if (!rawUrl) return '';
  const str = String(rawUrl).trim();
  if (!str || str.indexOf('data:') === 0) return str;
  const pathMatch = str.match(/(?:drive\\.google\\.com\\/(?:file\\/)?d\\/|lh3\\.googleusercontent\\.com\\/d\\/)([a-zA-Z0-9_-]{15,})/i);
  if (pathMatch && pathMatch[1]) {
    return 'https://lh3.googleusercontent.com/d/' + pathMatch[1];
  }
  const qsMatch = str.match(/[?&]id=([a-zA-Z0-9_-]{15,})/);
  if (qsMatch && qsMatch[1] && str.indexOf('drive.google.com') >= 0) {
    return 'https://lh3.googleusercontent.com/d/' + qsMatch[1];
  }
  if (str.indexOf('/') === -1 && str.indexOf(':') === -1 && /^[a-zA-Z0-9_-]{20,64}$/.test(str)) {
    return 'https://lh3.googleusercontent.com/d/' + str;
  }
  return str;
}

function fixExistingPhotosSharing() {
  try {
    const folder = getOrCreatePhotoFolder_();
    const files = folder.getFiles();
    while (files.hasNext()) {
      const f = files.next();
      try {
        f.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
      } catch (e) {
        // 略過無權限修改的檔案
      }
    }
  } catch (err) {
    // 若 Drive 尚未授權則略過
  }
}

function saveBase64PhotoToDrive_(item) {
  if (item.photoDriveUrl) {
    item.photoDriveUrl = normalizeDriveDisplayUrl_(item.photoDriveUrl);
    return item;
  }
  if (!item.photoDataUrl) return item;
  const match = String(item.photoDataUrl).match(/^data:(image\\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
  if (!match) return item;
  try {
    const mimeType = match[1];
    const base64Data = match[2];
    const bytes = Utilities.base64Decode(base64Data);
    const ext = mimeType.indexOf('png') >= 0 ? 'png' : 'jpg';
    const fileName = 'baby_' + item.type + '_' + item.id + '.' + ext;
    const folder = getOrCreatePhotoFolder_();
    const blob = Utilities.newBlob(bytes, mimeType, fileName);
    const file = folder.createFile(blob);
    file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
    item.photoDriveUrl = 'https://lh3.googleusercontent.com/d/' + file.getId();
  } catch (err) {
    // 若 Drive 尚未授權，仍保留原本資料不中斷同步
  }
  return item;
}

function jsonResponse_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function readStateSnapshot_(stateSheet) {
  const values = stateSheet.getDataRange().getValues();
  const chunks = [];
  let singleSnapshot = '';
  for (let i = 1; i < values.length; i++) {
    const k = String(values[i][0] || '');
    const v = String(values[i][1] || '');
    if (k === 'snapshot' && v) {
      singleSnapshot = v;
    } else if (k.indexOf('snapshot_chunk_') === 0) {
      const idx = Number(k.replace('snapshot_chunk_', ''));
      if (!isNaN(idx)) {
        chunks.push({ idx: idx, text: v });
      }
    }
  }
  if (chunks.length > 0) {
    chunks.sort(function (a, b) { return a.idx - b.idx; });
    const joined = chunks.map(function (c) { return c.text; }).join('');
    if (joined) return JSON.parse(joined);
  }
  if (singleSnapshot) {
    return JSON.parse(singleSnapshot);
  }
  return null;
}

function writeStateSnapshot_(stateSheet, jsonStr) {
  const CHUNK_SIZE = 45000;
  stateSheet.clearContents();
  const rows = [['key', 'json']];
  if (jsonStr.length <= CHUNK_SIZE) {
    rows.push(['snapshot', jsonStr]);
  } else {
    let idx = 0;
    for (let pos = 0; pos < jsonStr.length; pos += CHUNK_SIZE) {
      rows.push(['snapshot_chunk_' + idx, jsonStr.slice(pos, pos + CHUNK_SIZE)]);
      idx++;
    }
  }
  stateSheet.getRange(1, 1, rows.length, 2).setValues(rows);
}

function doGet(e) {
  try {
    const { stateSheet, logSheet, memberSheet } = getOrCreateSheets_();
    const reqKey = e && e.parameter ? e.parameter.key : '';
    const auth = validateAccessKey_(memberSheet, reqKey);
    if (!auth.valid) {
      return jsonResponse_({ ok: false, error: auth.error });
    }

    const data = readStateSnapshot_(stateSheet);
    if (data && Array.isArray(data.logs)) {
      // 交叉比對 DailyLogs 分頁的 photoDriveUrl，並統一轉為跨手機直連縮圖格式
      const driveUrlById = {};
      const logRows = logSheet.getDataRange().getValues();
      for (let i = 1; i < logRows.length; i++) {
        const rowId = String(logRows[i][0] || '').trim();
        const rowPhoto = String(logRows[i][5] || '').trim();
        if (rowId && rowPhoto) {
          driveUrlById[rowId] = normalizeDriveDisplayUrl_(rowPhoto);
        }
      }
      data.logs = data.logs.map(function (item) {
        const resolved = normalizeDriveDisplayUrl_(item.photoDriveUrl || driveUrlById[item.id] || '');
        if (resolved) {
          item.photoDriveUrl = resolved;
        }
        return item;
      });
    }
    return jsonResponse_({ ok: true, member: auth.member, data: data });
  } catch (err) {
    return jsonResponse_({ ok: false, error: String(err) });
  }
}

function doPost(e) {
  try {
    const { stateSheet, logSheet, memberSheet } = getOrCreateSheets_();
    const body = JSON.parse(e.postData.contents);
    const reqKey = body.key || (e && e.parameter ? e.parameter.key : '');
    const auth = validateAccessKey_(memberSheet, reqKey);
    if (!auth.valid) {
      return jsonResponse_({ ok: false, error: auth.error });
    }

    const snapshot = body.snapshot;
    const uploadedPhotos = {};

    if (snapshot) {
      if (Array.isArray(snapshot.logs)) {
        snapshot.logs = snapshot.logs.map(function (item) {
          const uploaded = saveBase64PhotoToDrive_(item);
          if (uploaded && uploaded.photoDriveUrl) {
            uploaded.photoDriveUrl = normalizeDriveDisplayUrl_(uploaded.photoDriveUrl);
            uploadedPhotos[uploaded.id] = uploaded.photoDriveUrl;
            if (uploaded.photoDataUrl) {
              delete uploaded.photoDataUrl;
            }
          }
          return uploaded;
        });
      }

      const jsonStr = JSON.stringify(snapshot);
      writeStateSnapshot_(stateSheet, jsonStr);

      // 同步成員與連線金鑰至 Members 分頁（保留原本已驗證金鑰不遺失）
      if (Array.isArray(snapshot.members) && snapshot.members.length > 0 && (!auth.member || auth.member.role === 'admin')) {
        const hasCurrentKey = !reqKey || snapshot.members.some(function (m) { return m.token === reqKey; });
        const memberRows = [['memberId', '成員名稱', '角色', '狀態', '可看天數', '專屬連線金鑰', '建立時間']];
        snapshot.members.forEach(function (m) {
          memberRows.push([
            m.id || '',
            m.name || '',
            m.role || 'collaborator',
            m.status || 'active',
            m.role === 'admin' || m.viewDaysLimit === null ? '不限' : String(m.viewDaysLimit),
            m.token || '',
            m.createdAt || '',
          ]);
        });
        if (!hasCurrentKey && auth.member) {
          memberRows.push([
            auth.member.id || 'mem-owner',
            auth.member.name || '管理員',
            'admin',
            'active',
            '不限',
            reqKey,
            new Date().toISOString(),
          ]);
        }
        memberSheet.clearContents();
        memberSheet.getRange(1, 1, memberRows.length, 7).setValues(memberRows);
      }

      // 展開至 DailyLogs 分頁（支援 9 大紀錄、混餵與 Drive 照片連結）
      if (Array.isArray(snapshot.logs)) {
        logSheet.clearContents();
        const rows = [['id', 'timestamp', 'type', 'caregiver', 'summary', 'photoDriveUrl', 'rawJson']];
        snapshot.logs.slice(0, 500).forEach(function (item) {
          let summary = '';
          if (item.type === 'milk') {
            if (item.method === 'breast_direct') {
              summary = '親餵 左' + (item.leftMinutes || 0) + '分/右' + (item.rightMinutes || 0) + '分';
            } else if (item.method === 'mixed') {
              var directMins = (item.leftMinutes || 0) + (item.rightMinutes || 0);
              var suppLabel = item.supplementMethod === 'breast_bottle' ? '母乳' : '配方奶';
              summary = '混餵：親餵 ' + directMins + ' 分 + ' + suppLabel + ' ' + (item.amountMl || 0) + ' ml';
            } else {
              summary = (item.method === 'formula' ? '配方奶 ' : '瓶餵母乳 ') + (item.amountMl || 0) + 'ml';
            }
          } else if (item.type === 'diaper') {
            summary = item.kind === 'pee' ? '噓噓' : item.kind === 'poop' ? '便便' : '噓噓+便便';
          } else if (item.type === 'sleep') {
            summary = '睡眠 ' + (item.durationMinutes || 0) + ' 分鐘';
          } else if (item.type === 'temperature') {
            summary = '體溫 ' + (item.temperatureC || '') + '°C';
          } else if (item.type === 'medicine') {
            summary = (item.medicineName || '餵藥/保健') + (item.dosage ? ' ' + item.dosage : '');
          } else if (item.type === 'bath') {
            summary = '洗澡';
          } else if (item.type === 'solid') {
            summary = '副食品 ' + (item.foodName || '') + (item.foodAmount ? ' ' + item.foodAmount : '');
          } else if (item.type === 'symptom') {
            summary = '症狀 ' + ((item.symptomTags || []).join('、') || '');
          } else if (item.type === 'photo') {
            summary = '隨手拍 ' + (item.caption || '');
          } else if (item.type === 'pump') {
            summary = '擠奶 ' + (item.totalMl || 0) + 'ml';
          }
          let rawItemJson = JSON.stringify(item);
          if (rawItemJson.length > 45000 && item.photoDataUrl) {
            const safeCopy = Object.assign({}, item);
            delete safeCopy.photoDataUrl;
            rawItemJson = JSON.stringify(safeCopy);
          }
          rows.push([
            item.id,
            item.timestamp,
            item.type,
            item.caregiver || '',
            summary,
            item.photoDriveUrl || '',
            rawItemJson,
          ]);
        });
        logSheet.getRange(1, 1, rows.length, 7).setValues(rows);
      }
    }

    return jsonResponse_({
      ok: true,
      updatedAt: new Date().toISOString(),
      uploadedPhotos: uploadedPhotos,
    });
  } catch (err) {
    return jsonResponse_({ ok: false, error: String(err) });
  }
}
`;
