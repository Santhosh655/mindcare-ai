const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const DATA_DIR = path.resolve(process.env.DATA_DIR || './data');
const STORE_FILE = path.join(DATA_DIR, 'store.json');
const MAX_CLIENTS = 500;
const MAX_MESSAGES_PER_CHAT = 200;
const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

let db = { clients: {} };
let saveTimer = null;

function ensureDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function defaultClient() {
  return {
    lastSeen: Date.now(),
    chats: [],
    moods: [],
    screenings: [],
    stats: {
      messages: 0,
      checkins: 0,
      byMode: { normal: 0, medium: 0, pro: 0, calm: 0 }
    }
  };
}

function pruneOldData() {
  const cutoff = Date.now() - THIRTY_DAYS_MS;
  for (const [cid, client] of Object.entries(db.clients)) {
    if (!client || typeof client !== 'object' || (client.lastSeen && client.lastSeen < cutoff)) {
      delete db.clients[cid];
      continue;
    }
    client.chats = (client.chats || []).filter((c) => (c.updatedAt || c.createdAt || 0) >= cutoff);
    client.moods = (client.moods || []).filter((m) => (m.ts || 0) >= cutoff);
    client.screenings = (client.screenings || []).filter((s) => (s.ts || 0) >= cutoff);
  }

  // Evict oldest clients if over MAX_CLIENTS
  const entries = Object.entries(db.clients);
  if (entries.length > MAX_CLIENTS) {
    entries.sort((a, b) => (a[1].lastSeen || 0) - (b[1].lastSeen || 0));
    const removeCount = entries.length - MAX_CLIENTS;
    for (let i = 0; i < removeCount; i++) {
      delete db.clients[entries[i][0]];
    }
  }
}

function load() {
  ensureDir();
  try {
    if (fs.existsSync(STORE_FILE)) {
      const raw = fs.readFileSync(STORE_FILE, 'utf8');
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object' && parsed.clients && typeof parsed.clients === 'object') {
        db = parsed;
      } else {
        db = { clients: {} };
      }
    }
  } catch {
    // Corrupt file: start fresh without crashing
    db = { clients: {} };
  }
  pruneOldData();
}

function writeAtomicSync() {
  try {
    ensureDir();
    pruneOldData();
    const tmpFile = `${STORE_FILE}.${process.pid}.tmp`;
    fs.writeFileSync(tmpFile, JSON.stringify(db), 'utf8');
    try {
      fs.renameSync(tmpFile, STORE_FILE);
    } catch {
      fs.copyFileSync(tmpFile, STORE_FILE);
      try { fs.unlinkSync(tmpFile); } catch {}
    }
  } catch {
    // Ignore transient write errors rather than crashing the request loop
  }
}

function scheduleSave() {
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    saveTimer = null;
    writeAtomicSync();
  }, 25);
}

function flushSync() {
  if (saveTimer) {
    clearTimeout(saveTimer);
    saveTimer = null;
  }
  writeAtomicSync();
}

function getClient(clientId, create = true) {
  if (!clientId) return null;
  let client = db.clients[clientId];
  if (!client && create) {
    client = defaultClient();
    db.clients[clientId] = client;
  }
  if (client) {
    client.lastSeen = Date.now();
    if (!client.stats) client.stats = defaultClient().stats;
    if (!client.stats.byMode) client.stats.byMode = { normal: 0, medium: 0, pro: 0, calm: 0 };
    if (!Array.isArray(client.chats)) client.chats = [];
    if (!Array.isArray(client.moods)) client.moods = [];
    if (!Array.isArray(client.screenings)) client.screenings = [];
  }
  return client;
}

function listChats(clientId) {
  const client = getClient(clientId, false);
  if (!client) return [];
  return [...client.chats]
    .sort((a, b) => (b.updatedAt || b.createdAt) - (a.updatedAt || a.createdAt))
    .map((c) => ({
      id: c.id,
      title: c.title,
      createdAt: c.createdAt,
      updatedAt: c.updatedAt,
      crisisFlag: Boolean(c.crisisFlag),
      messageCount: (c.messages || []).length
    }));
}

function createChat(clientId, title = 'New chat') {
  const client = getClient(clientId, true);
  const now = Date.now();
  const chat = {
    id: crypto.randomUUID(),
    title: String(title || 'New chat').trim().slice(0, 80) || 'New chat',
    createdAt: now,
    updatedAt: now,
    crisisFlag: false,
    messages: []
  };
  client.chats.unshift(chat);
  scheduleSave();
  return chat;
}

function getChat(clientId, chatId) {
  const client = getClient(clientId, false);
  if (!client) return null;
  return client.chats.find((c) => c.id === chatId) || null;
}

function renameChat(clientId, chatId, title) {
  const chat = getChat(clientId, chatId);
  if (!chat) return null;
  const clean = String(title || '').trim().slice(0, 80);
  if (!clean) return null;
  chat.title = clean;
  chat.updatedAt = Date.now();
  scheduleSave();
  return chat;
}

function deleteChat(clientId, chatId) {
  const client = getClient(clientId, false);
  if (!client) return false;
  const idx = client.chats.findIndex((c) => c.id === chatId);
  if (idx === -1) return false;
  client.chats.splice(idx, 1);
  scheduleSave();
  return true;
}

function clearChats(clientId) {
  const client = getClient(clientId, false);
  if (!client) return;
  client.chats = [];
  scheduleSave();
}

function addMessage(clientId, chatId, { role, content, mode = 'normal', risk = null }) {
  const client = getClient(clientId, true);
  const chat = client.chats.find((c) => c.id === chatId);
  if (!chat) return null;
  const now = Date.now();
  const msg = {
    id: crypto.randomUUID(),
    role,
    content: String(content || ''),
    mode,
    risk,
    ts: now
  };
  chat.messages.push(msg);
  if (chat.messages.length > MAX_MESSAGES_PER_CHAT) {
    chat.messages = chat.messages.slice(-MAX_MESSAGES_PER_CHAT);
  }
  chat.updatedAt = now;
  if (role === 'user') {
    client.stats.messages = (client.stats.messages || 0) + 1;
    if (Object.prototype.hasOwnProperty.call(client.stats.byMode, mode)) {
      client.stats.byMode[mode] += 1;
    }
  }
  scheduleSave();
  return msg;
}

function setCrisisFlag(clientId, chatId, flag = true) {
  const chat = getChat(clientId, chatId);
  if (!chat) return null;
  chat.crisisFlag = Boolean(flag);
  chat.updatedAt = Date.now();
  scheduleSave();
  return chat;
}

function addMood(clientId, { score, note = '', tags = [] }) {
  const client = getClient(clientId, true);
  const entry = {
    id: crypto.randomUUID(),
    ts: Date.now(),
    score: Number(score),
    note: String(note || '').trim().slice(0, 300),
    tags: Array.isArray(tags) ? tags.map((t) => String(t).trim().slice(0, 30)).filter(Boolean).slice(0, 8) : []
  };
  client.moods.push(entry);
  client.stats.checkins = (client.stats.checkins || 0) + 1;
  scheduleSave();
  return entry;
}

function listMoods(clientId, days = 30) {
  const client = getClient(clientId, false);
  if (!client) return [];
  const d = Math.max(1, Math.min(30, Number(days) || 30));
  const cutoff = Date.now() - d * 24 * 60 * 60 * 1000;
  return client.moods.filter((m) => m.ts >= cutoff).sort((a, b) => a.ts - b.ts);
}

function addScreening(clientId, { type, score }) {
  const client = getClient(clientId, true);
  const entry = {
    ts: Date.now(),
    type,
    score: Number(score)
  };
  client.screenings.push(entry);
  scheduleSave();
  return entry;
}

function getStats(clientId) {
  const client = getClient(clientId, false);
  if (!client) {
    return {
      messages: 0,
      checkins: 0,
      chats: 0,
      avgMood: null,
      byMode: { normal: 0, medium: 0, pro: 0, calm: 0 },
      themes: {},
      screenings: []
    };
  }
  const moods = client.moods || [];
  const avgMood = moods.length
    ? Number((moods.reduce((sum, m) => sum + m.score, 0) / moods.length).toFixed(2))
    : null;
  const themes = {};
  for (const chat of client.chats || []) {
    for (const m of chat.messages || []) {
      if (m.role === 'user' && m.risk && Array.isArray(m.risk.themes)) {
        for (const th of m.risk.themes) {
          themes[th] = (themes[th] || 0) + 1;
        }
      }
    }
  }
  return {
    messages: client.stats.messages || 0,
    checkins: moods.length,
    chats: (client.chats || []).length,
    avgMood,
    byMode: { ...client.stats.byMode },
    themes,
    screenings: (client.screenings || []).slice(-10)
  };
}

function exportAll(clientId) {
  const client = getClient(clientId, false);
  if (!client) {
    return { exportedAt: new Date().toISOString(), chats: [], moods: [], screenings: [], stats: getStats(clientId) };
  }
  return {
    exportedAt: new Date().toISOString(),
    chats: client.chats,
    moods: client.moods,
    screenings: client.screenings,
    stats: getStats(clientId)
  };
}

function deleteEverything(clientId) {
  if (!clientId) return false;
  const existed = Boolean(db.clients[clientId]);
  delete db.clients[clientId];
  scheduleSave();
  return existed;
}

load();

module.exports = {
  DATA_DIR,
  listChats,
  createChat,
  getChat,
  renameChat,
  deleteChat,
  clearChats,
  addMessage,
  setCrisisFlag,
  addMood,
  listMoods,
  addScreening,
  getStats,
  exportAll,
  deleteEverything,
  flushSync
};
