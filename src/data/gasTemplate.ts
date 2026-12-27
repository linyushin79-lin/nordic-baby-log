export const GAS_BACKEND_CODE = `/**
 * 寶寶成長日誌（Nordic Baby Log）Google Apps Script 雲端同步後端（v2.6.0）
 * 含：一鍵建表 setupAll、瓶餵混餵（bottle_mixed）紀錄摘要、Members 金鑰與分頁權限驗證（allowedTabs）、照片留言互動、私人 Google Drive 照片自動備份
 */

const SHEET_STATE = 'NordicBabyState';
const SHEET_LOGS = 'DailyLogs';
const SHEET_MEMBERS = 'Members';
const DRIVE_FOLDER_NAME = 'NordicBabyLog_Photos';
const ALL_TABS = ['daily', 'album', 'analytics', 'health', 'settings'];

function generateKey_(prefix) {
  const raw = Utilities.getUuid().replace(/-/g, '').slice(0, 12);
  return (prefix || 'key') + '-' + raw;
}

function setupAll() {
  const sheets = getOrCreateSheets_();
  getOrCreatePhotoFolder_();
  fixExistingPhotosSharing();

  const memberSheet = sheets.memberSheet;
  if (memberSheet.getLastRow() <= 1) {
    const nowIso = new Date().toISOString();
    memberSheet.getRange(2, 1, 2, 8).setValues([
      ['mem-mom', '媽媽', 'admin', 'active', '不限', generateKey_('adm-mom'), nowIso, 'all'],
      ['mem-dad', '爸爸', 'admin', 'active', '不限', generateKey_('adm-dad'), nowIso, 'all'],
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
    memberSheet.getRange(1, 1, 1, 8).setValues([
      ['memberId', '成員名稱', '角色', '狀態', '可看天數', '專屬連線金鑰', '建立時間', '允許分頁'],
    ]);
  } else if (memberSheet.getLastColumn() < 8) {
    memberSheet.getRange(1, 8).setValue('允許分頁');
  }

  return { stateSheet, logSheet, memberSheet };
}

function parseAllowedTabs_(rawVal, role) {
  if (role === 'admin') return ALL_TABS.slice();
  const str = String(rawVal || '').trim();
  if (!str || str === 'all' || str === '全部') {
    return role === 'viewer' ? ['daily', 'album'] : ['daily', 'album', 'analytics', 'health'];
  }
  const parsed = str.split(',').map(function (s) { return s.trim(); }).filter(Boolean);
  return parsed.length > 0 ? parsed : ['album'];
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
      const rawRole = String(row[2] || 'collaborator').trim();
      const role = rawRole === 'admin' ? 'admin' : rawRole === 'viewer' ? 'viewer' : 'collaborator';
      return {
        valid: true,
        member: {
          id: String(row[0] || ''),
          name: String(row[1] || ''),
          role: role,
          status: 'active',
          viewDaysLimit: row[4] === '不限' || row[4] === '' ? null : Number(row[4]) || 7,
          token: rowKey,
          allowedTabs: parseAllowedTabs_(row[7], role),
        },
      };
    }
  }
  return { valid: false, error: '專屬連線金鑰不正確，請確認 Members 分頁內容' };
}

function readAllMembersForAdmin_(memberSheet) {
  const values = memberSheet.getDataRange().getValues();
  if (values.length <= 1) return [];
  const list = [];
  for (let i = 1; i < values.length; i++) {
    const row = values[i];
    const token = String(row[5] || '').trim();
    const name = String(row[1] || '').trim();
    if (!token || !name) continue;
    const rawRole = String(row[2] || 'collaborator').trim();
    const role = rawRole === 'admin' ? 'admin' : rawRole === 'viewer' ? 'viewer' : 'collaborator';
    list.push({
      id: String(row[0] || 'mem-' + i),
      name: name,
      role: role,
      status: String(row[3] || 'active').trim() === 'disabled' ? 'disabled' : 'active',
      viewDaysLimit: row[4] === '不限' || row[4] === '' ? null : Number(row[4]) || 7,
      token: token,
      createdAt: String(row[6] || ''),
      allowedTabs: parseAllowedTabs_(row[7], role),
    });
  }
  return list;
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
      } catch (e) {}
    }
  } catch (err) {}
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
  } catch (err) {}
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
    const reqKey = e && e.parameter ? (e.parameter.key || e.parameter.token || '') : '';
    const auth = validateAccessKey_(memberSheet, reqKey);
    if (!auth.valid) {
      return jsonResponse_({ ok: false, error: auth.error });
    }

    const data = readStateSnapshot_(stateSheet) || {};
    if (Array.isArray(data.logs)) {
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

    if (!auth.member || auth.member.role === 'admin') {
      const sheetMembers = readAllMembersForAdmin_(memberSheet);
      if (sheetMembers.length > 0) {
        data.members = sheetMembers;
      }
    } else {
      delete data.members;
    }

    return jsonResponse_({ ok: true, member: auth.member, data: data });
  } catch (err) {
    return jsonResponse_({ ok: false, error: String(err) });
  }
}

/**
 * 合併並保留試算表既有的最新照片留言（避免爸媽推送 save_snapshot 時覆蓋親友剛送出的留言）
 */
function mergeExistingComments_(existingLog, incomingComments) {
  const clientClean = Array.isArray(incomingComments)
    ? incomingComments.filter(function (c) {
        return c && typeof c.id === 'string' && c.id.indexOf('cmt-local-') !== 0;
      })
    : [];

  // 若雲端尚未存在此筆紀錄（全新照片），沿用傳入的非暫存留言
  if (!existingLog) {
    return clientClean;
  }

  // 若雲端已有此筆紀錄，雲端透過 add_comment / edit_comment / delete_comment 寫入的 comments 為準
  const serverComments = Array.isArray(existingLog.comments) ? existingLog.comments : null;
  if (serverComments !== null) {
    return serverComments;
  }
  return clientClean;
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  let hasLock = false;
  try {
    hasLock = lock.tryLock(10000);
    const { stateSheet, logSheet, memberSheet } = getOrCreateSheets_();
    const body = JSON.parse(e.postData.contents);
    const reqKey = body.key || body.token || (e && e.parameter ? (e.parameter.key || e.parameter.token || '') : '');
    const auth = validateAccessKey_(memberSheet, reqKey);
    if (!auth.valid) {
      return jsonResponse_({ ok: false, error: auth.error });
    }

    // 允許所有驗證通過的成員（包含 viewer 僅檢視親友）進行照片留言互動
    if (body.action === 'add_comment' || body.action === 'edit_comment' || body.action === 'delete_comment') {
      return handlePhotoComment_(stateSheet, logSheet, body, auth.member);
    }

    if (auth.member && auth.member.role === 'viewer') {
      return jsonResponse_({ ok: false, error: '目前為「僅檢視」權限，無法新增或修改日誌資料' });
    }

    const snapshot = body.snapshot;
    const uploadedPhotos = {};
    const mergedCommentsByLogId = {};

    if (snapshot) {
      // 寫入 snapshot 前先讀取雲端現有狀態，合併保留親友／管理員最新留言，避免覆蓋遺失
      const existingState = readStateSnapshot_(stateSheet);
      const existingLogsById = {};
      if (existingState && Array.isArray(existingState.logs)) {
        existingState.logs.forEach(function (existingItem) {
          if (existingItem && existingItem.id) {
            existingLogsById[existingItem.id] = existingItem;
          }
        });
      }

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
          const existingLog = uploaded && uploaded.id ? existingLogsById[uploaded.id] : null;
          const prevClientJson = JSON.stringify(Array.isArray(uploaded.comments) ? uploaded.comments : []);
          const mergedComments = mergeExistingComments_(existingLog, uploaded.comments);
          if (mergedComments.length > 0 || (existingLog && Array.isArray(existingLog.comments))) {
            uploaded.comments = mergedComments;
            if (JSON.stringify(mergedComments) !== prevClientJson) {
              mergedCommentsByLogId[uploaded.id] = mergedComments;
            }
          }
          return uploaded;
        });
      }

      const jsonStr = JSON.stringify(snapshot);
      writeStateSnapshot_(stateSheet, jsonStr);

      if (Array.isArray(snapshot.members) && snapshot.members.length > 0 && (!auth.member || auth.member.role === 'admin')) {
        const hasCurrentKey = !reqKey || snapshot.members.some(function (m) { return m.token === reqKey; });
        const memberRows = [['memberId', '成員名稱', '角色', '狀態', '可看天數', '專屬連線金鑰', '建立時間', '允許分頁']];
        snapshot.members.forEach(function (m) {
          const mRole = m.role === 'admin' ? 'admin' : m.role === 'viewer' ? 'viewer' : 'collaborator';
          const tabsStr = mRole === 'admin'
            ? 'all'
            : (Array.isArray(m.allowedTabs) && m.allowedTabs.length > 0 ? m.allowedTabs.join(',') : 'daily,album');
          memberRows.push([
            m.id || '',
            m.name || '',
            mRole,
            m.status || 'active',
            mRole === 'admin' || m.viewDaysLimit === null || m.viewDaysLimit === '' ? '不限' : String(m.viewDaysLimit),
            m.token || '',
            m.createdAt || '',
            tabsStr,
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
            'all',
          ]);
        }
        memberSheet.clearContents();
        memberSheet.getRange(1, 1, memberRows.length, 8).setValues(memberRows);
      }

      if (Array.isArray(snapshot.logs)) {
        logSheet.clearContents();
        const rows = [['id', 'timestamp', 'type', 'caregiver', 'summary', 'photoDriveUrl', 'rawJson']];
        snapshot.logs.slice(0, 500).forEach(function (item) {
          let summary = '';
          if (item.type === 'milk') {
            if (item.method === 'breast_direct') {
              summary = '親餵 左' + (item.leftMinutes || 0) + '分/右' + (item.rightMinutes || 0) + '分';
            } else if (item.method === 'bottle_mixed') {
              var bm = Number(item.breastMilkMl || 0);
              var fm = Number(item.formulaMl || 0);
              var totalMix = Number(item.amountMl != null ? item.amountMl : bm + fm);
              summary = '瓶餵混餵：母乳 ' + bm + 'ml + 配方奶 ' + fm + 'ml（共 ' + totalMix + 'ml）';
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
      mergedCommentsByLogId: mergedCommentsByLogId,
    });
  } catch (err) {
    return jsonResponse_({ ok: false, error: String(err) });
  } finally {
    if (hasLock) {
      try {
        lock.releaseLock();
      } catch (releaseErr) {}
    }
  }
}

function handlePhotoComment_(stateSheet, logSheet, body, member) {
  const snapshot = readStateSnapshot_(stateSheet) || {};
  if (!Array.isArray(snapshot.logs)) {
    return jsonResponse_({ ok: false, error: '找不到照片紀錄' });
  }

  const logId = String(body.logId || '').trim();
  const targetLog = snapshot.logs.find(function (item) { return item.id === logId; });
  if (!targetLog) {
    return jsonResponse_({ ok: false, error: '該張照片紀錄不存在' });
  }

  if (!Array.isArray(targetLog.comments)) {
    targetLog.comments = [];
  }

  const actorName = (member && member.name) ? member.name : (String(body.author || '').trim() || '家人');
  const actorRole = (member && member.role) ? member.role : 'admin';
  const actorId = (member && member.id)
    ? member.id
    : (String(body.memberId || '').trim() || (actorRole === 'admin' ? 'admin' : ''));
  const nowIso = new Date().toISOString();
  let affectedComment = null;

  if (body.action === 'add_comment') {
    const text = String(body.text || '').trim();
    if (!text) return jsonResponse_({ ok: false, error: '留言內容不可為空' });
    affectedComment = {
      id: 'cmt-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6),
      author: actorName,
      authorId: actorId || 'member',
      text: text,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    targetLog.comments.push(affectedComment);
  } else if (body.action === 'edit_comment') {
    const cmt = targetLog.comments.find(function (c) { return c.id === body.commentId; });
    if (!cmt) return jsonResponse_({ ok: false, error: '找不到該則留言' });
    if (actorRole !== 'admin' && cmt.authorId !== actorId) {
      return jsonResponse_({ ok: false, error: '只能修改自己的留言' });
    }
    const nextText = String(body.text || '').trim();
    if (!nextText) return jsonResponse_({ ok: false, error: '留言內容不可為空' });
    cmt.text = nextText;
    cmt.updatedAt = nowIso;
    affectedComment = cmt;
  } else if (body.action === 'delete_comment') {
    const idx = targetLog.comments.findIndex(function (c) { return c.id === body.commentId; });
    if (idx < 0) return jsonResponse_({ ok: false, error: '找不到該則留言' });
    const cmt = targetLog.comments[idx];
    if (actorRole !== 'admin' && cmt.authorId !== actorId) {
      return jsonResponse_({ ok: false, error: '只能刪除自己的留言' });
    }
    affectedComment = cmt;
    targetLog.comments.splice(idx, 1);
  }

  writeStateSnapshot_(stateSheet, JSON.stringify(snapshot));

  // 同步更新 DailyLogs 分頁中對應照片的 rawJson（維持兩邊一致）
  try {
    const logRows = logSheet.getDataRange().getValues();
    for (let i = 1; i < logRows.length; i++) {
      if (String(logRows[i][0] || '').trim() === logId) {
        let rawJson = JSON.stringify(targetLog);
        if (rawJson.length > 45000 && targetLog.photoDataUrl) {
          const safeCopy = Object.assign({}, targetLog);
          delete safeCopy.photoDataUrl;
          rawJson = JSON.stringify(safeCopy);
        }
        logSheet.getRange(i + 1, 7).setValue(rawJson);
        break;
      }
    }
  } catch (syncLogErr) {}

  return jsonResponse_({
    ok: true,
    action: body.action,
    logId: logId,
    deleted: body.action === 'delete_comment',
    comment: affectedComment,
    comments: targetLog.comments,
  });
}`;
