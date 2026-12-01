require('dotenv').config();

const path = require('path');
const express = require('express');
const cors = require('cors');

const { assess, redact } = require('./lib/crisis');
const { get: getHelplines } = require('./lib/helplines');
const { MODES } = require('./lib/modes');
const { generate } = require('./lib/gemini');
const store = require('./lib/store');
const wellness = require('./lib/wellness');

const app = express();
app.set('trust proxy', 1);
app.disable('x-powered-by');

const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';
const ALLOW_EMBED = process.env.ALLOW_EMBED === 'true';
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

// Security headers (no external dependencies)
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  const cspParts = [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com",
    "img-src 'self' data:",
    "connect-src 'self'"
  ];
  if (!ALLOW_EMBED) {
    res.setHeader('X-Frame-Options', 'DENY');
    cspParts.push("frame-ancestors 'none'");
  }
  res.setHeader('Content-Security-Policy', cspParts.join('; '));
  next();
});

// CORS: same-origin by default, optional ALLOWED_ORIGIN allowlist
const allowedOrigins = (process.env.ALLOWED_ORIGIN || '')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

app.use(
  cors({
    origin: allowedOrigins.length ? allowedOrigins : false,
    allowedHeaders: ['Content-Type', 'X-Client-Id']
  })
);

app.use(express.json({ limit: '100kb' }));

// Static frontend
app.use(express.static(path.join(__dirname, 'public')));

// Health checks (exempt from X-Client-Id)
function hasValidKey() {
  const key = (process.env.GEMINI_API_KEY || '').trim();
  return Boolean(key && !key.startsWith('your_'));
}

app.get('/healthz', (req, res) => {
  res.json({ ok: true });
});

app.get('/api/health', (req, res) => {
  const hasKey = hasValidKey();
  const model = (process.env.GEMINI_MODEL || 'gemini-2.5-flash').trim();
  res.json({
    ok: true,
    model,
    hasKey,
    mode: hasKey ? 'live' : 'demo'
  });
});

// Validate X-Client-Id on all remaining /api routes
app.use('/api', (req, res, next) => {
  const clientId = req.get('X-Client-Id');
  if (!clientId || !UUID_RE.test(clientId)) {
    return res.status(400).json({ ok: false, message: 'Valid X-Client-Id UUID header is required.' });
  }
  req.clientId = clientId;
  next();
});

// Simple in-memory rate limiter for POST /api/chat: 30 requests/min per IP
const rateBuckets = new Map();
const RATE_WINDOW_MS = 60 * 1000;
const RATE_MAX = 30;

function chatRateLimit(req, res, next) {
  const ip = req.ip || 'unknown';
  const now = Date.now();
  let bucket = rateBuckets.get(ip);
  if (!bucket || now - bucket.start >= RATE_WINDOW_MS) {
    bucket = { start: now, count: 0 };
    rateBuckets.set(ip, bucket);
  }
  bucket.count += 1;
  if (bucket.count > RATE_MAX) {
    return res.status(429).json({
      ok: false,
      message: 'You are sending messages very quickly. Please take a slow breath and try again in a minute.'
    });
  }
  // Periodic cleanup
  if (rateBuckets.size > 1000) {
    for (const [k, b] of rateBuckets.entries()) {
      if (now - b.start >= RATE_WINDOW_MS) rateBuckets.delete(k);
    }
  }
  next();
}

app.get('/api/helplines', (req, res) => {
  const region = String(req.query.region || 'IN').toUpperCase();
  res.json(getHelplines(region));
});

app.get('/api/modes', (req, res) => {
  const modes = Object.entries(MODES).map(([id, m]) => ({ id, label: m.label }));
  res.json({ modes });
});

// Chats CRUD
app.get('/api/chats', (req, res) => {
  res.json({ chats: store.listChats(req.clientId) });
});

app.post('/api/chats', (req, res) => {
  const title = req.body && typeof req.body.title === 'string' ? req.body.title : 'New chat';
  const chat = store.createChat(req.clientId, title);
  res.status(201).json({ chat });
});

app.get('/api/chats/:id', (req, res) => {
  const chat = store.getChat(req.clientId, req.params.id);
  if (!chat) return res.status(404).json({ ok: false, message: 'Chat not found.' });
  res.json({ chat });
});

app.patch('/api/chats/:id', (req, res) => {
  const title = req.body && typeof req.body.title === 'string' ? req.body.title.trim() : '';
  if (!title) return res.status(400).json({ ok: false, message: 'Title is required.' });
  const chat = store.renameChat(req.clientId, req.params.id, title);
  if (!chat) return res.status(404).json({ ok: false, message: 'Chat not found.' });
  res.json({ chat });
});

app.delete('/api/chats/:id', (req, res) => {
  const deleted = store.deleteChat(req.clientId, req.params.id);
  if (!deleted) return res.status(404).json({ ok: false, message: 'Chat not found.' });
  res.json({ ok: true });
});

app.delete('/api/chats', (req, res) => {
  store.clearChats(req.clientId);
  res.json({ ok: true });
});

// Mood tracking
app.post('/api/mood', (req, res) => {
  const score = Number(req.body?.score);
  if (!Number.isFinite(score) || score < 1 || score > 5) {
    return res.status(400).json({ ok: false, message: 'Mood score must be between 1 and 5.' });
  }
  const note = typeof req.body?.note === 'string' ? req.body.note : '';
  const tags = Array.isArray(req.body?.tags) ? req.body.tags : [];
  const entry = store.addMood(req.clientId, { score: Math.round(score), note, tags });
  res.status(201).json({ entry });
});

app.get('/api/mood', (req, res) => {
  const days = Number(req.query.days) || 30;
  res.json({ moods: store.listMoods(req.clientId, days) });
});

// Self-check screening
app.post('/api/screening', (req, res) => {
  const type = req.body?.type;
  const score = Number(req.body?.score);
  if (!['phq2', 'gad2'].includes(type)) {
    return res.status(400).json({ ok: false, message: 'Screening type must be phq2 or gad2.' });
  }
  if (!Number.isFinite(score) || score < 0 || score > 6) {
    return res.status(400).json({ ok: false, message: 'Screening score must be between 0 and 6.' });
  }
  const entry = store.addScreening(req.clientId, { type, score: Math.round(score) });
  res.status(201).json({ entry });
});

// Stats & Export & Wipe
app.get('/api/stats', (req, res) => {
  res.json({ stats: store.getStats(req.clientId) });
});

app.get('/api/export', (req, res) => {
  const data = store.exportAll(req.clientId);
  res.setHeader('Content-Disposition', 'attachment; filename="mindcare-export.json"');
  res.json(data);
});

app.delete('/api/me', (req, res) => {
  store.deleteEverything(req.clientId);
  res.json({ ok: true });
});

// Map Gemini / upstream error into a safe, user-friendly message
function friendlyApiError(err) {
  if (err && err.code === 'TIMEOUT') {
    return 'The AI service took too long to respond. Please try again in a moment.';
  }
  if (err && (err.status === 401 || err.status === 403 || (err.status === 400 && /api[_ ]?key/i.test(err.message || '')))) {
    return 'The AI API key could not be verified. Please check your GEMINI_API_KEY configuration.';
  }
  if (err && err.status === 429) {
    return 'The AI service is temporarily busy (rate limit reached). Please wait a moment and try again.';
  }
  if (err && err.status === 503) {
    return 'The AI model is temporarily experiencing high demand. Please try again in a moment.';
  }
  if (err && err.status === 404) {
    return 'The configured AI model is currently unavailable. Please check GEMINI_MODEL in .env.';
  }
  return 'I could not reach the AI service right now. Please try again shortly.';
}

// Chat endpoint
app.post('/api/chat', chatRateLimit, async (req, res) => {
  const { chatId, message, mode: rawMode, light, region: rawRegion, retry, regenerate } = req.body || {};

  if (typeof message !== 'string') {
    return res.status(400).json({ ok: false, message: 'Please enter a message.' });
  }
  const trimmed = message.trim();
  if (!trimmed) {
    return res.status(400).json({ ok: false, message: 'Please enter a message before sending.' });
  }
  if (message.length > 3000) {
    return res.status(400).json({ ok: false, message: 'Message must be 3000 characters or fewer.' });
  }

  const mode = Object.prototype.hasOwnProperty.call(MODES, rawMode) ? rawMode : 'normal';
  const region = String(rawRegion || 'IN').toUpperCase();

  let chat;
  if (chatId) {
    chat = store.getChat(req.clientId, String(chatId));
    if (!chat) {
      return res.status(404).json({ ok: false, message: 'Chat not found.' });
    }
  } else {
    chat = store.createChat(req.clientId, trimmed.slice(0, 40));
  }

  // Handle regenerate (drop the last assistant reply before re-generating) or retry (avoid duplicate user msg)
  if (regenerate && chat.messages.length > 0 && chat.messages[chat.messages.length - 1].role === 'assistant') {
    chat.messages.pop();
  }

  const assessment = assess(trimmed);
  const riskSummary = {
    level: assessment.level,
    score: assessment.score,
    categories: assessment.categories,
    themes: assessment.themes
  };

  const lastMsg = chat.messages[chat.messages.length - 1];
  const isDuplicateLastUser =
    (retry || regenerate) && lastMsg && lastMsg.role === 'user' && lastMsg.content === trimmed;

  if (!isDuplicateLastUser) {
    store.addMessage(req.clientId, chat.id, {
      role: 'user',
      content: trimmed,
      mode,
      risk: riskSummary
    });
  }

  // A) Crisis rule: fixed pre-written response, NO AI call
  if (assessment.crisis) {
    store.setCrisisFlag(req.clientId, chat.id, true);
    const reply = wellness.crisisReply(assessment, region);
    const helplines = getHelplines(region);
    store.addMessage(req.clientId, chat.id, {
      role: 'assistant',
      content: reply,
      mode,
      risk: { level: assessment.level, crisis: true }
    });
    return res.json({
      chatId: chat.id,
      reply,
      risk: riskSummary,
      crisis: true,
      helplines,
      showHelplines: true,
      mode,
      demo: false
    });
  }

  // B) Build redacted history (last 12 messages total including current)
  const prior = chat.messages.slice(0, -1).slice(-11);
  const history = prior.map((m) => ({
    role: m.role,
    content: m.role === 'user' ? redact(m.content) : m.content
  }));
  history.push({
    role: 'user',
    content: `<user_message>\n${redact(trimmed)}\n</user_message>`
  });

  const system =
    MODES[mode].system +
    (chat.crisisFlag
      ? '\nNOTE: this person earlier expressed thoughts of self-harm or crisis. Be especially gentle, keep replies short, and gently remind them of the helplines.'
      : '');

  let reply = '';
  let demo = false;

  // C) Call Gemini (or fallback to Demo / safe fallback / 502)
  try {
    reply = await generate({
      system,
      history,
      temperature: MODES[mode].temperature,
      maxOutputTokens: MODES[mode].maxOutputTokens
    });
  } catch (err) {
    if (err && err.code === 'NO_KEY') {
      demo = true;
      reply = wellness.demoReply(assessment, trimmed, mode);
    } else if (err && err.code === 'EMPTY') {
      reply = wellness.fallbackSupport();
    } else {
      const errBody = {
        ok: false,
        chatId: chat.id,
        message: friendlyApiError(err)
      };
      if (assessment.level === 'high' || assessment.level === 'critical') {
        errBody.helplines = getHelplines(region);
        errBody.showHelplines = true;
      }
      return res.status(502).json(errBody);
    }
  }

  // D) Light-hearted line ONLY when light === true, risk is none/low, and chat has no crisisFlag
  if (
    light === true &&
    (assessment.level === 'none' || assessment.level === 'low') &&
    !chat.crisisFlag
  ) {
    const line = wellness.LIGHT_LINES[Math.floor(Math.random() * wellness.LIGHT_LINES.length)];
    reply += `\n\n---\n💛 ${line}`;
  }

  // E) High risk includes helplines
  const showHelplines = assessment.level === 'high';
  const helplines = showHelplines ? getHelplines(region) : undefined;

  store.addMessage(req.clientId, chat.id, {
    role: 'assistant',
    content: reply,
    mode,
    risk: { level: assessment.level, crisis: false }
  });

  const payload = {
    chatId: chat.id,
    reply,
    risk: riskSummary,
    crisis: false,
    mode,
    demo
  };
  if (showHelplines) {
    payload.helplines = helplines;
    payload.showHelplines = true;
  }
  return res.json(payload);
});

// 404 handler for /api/*
app.use('/api', (req, res) => {
  res.status(404).json({ ok: false, message: 'API route not found.' });
});

// Global error handler (never leak stack traces)
app.use((err, req, res, next) => {
  if (err && err.type === 'entity.parse.failed') {
    return res.status(400).json({ ok: false, message: 'Invalid JSON request body.' });
  }
  res.status(500).json({ ok: false, message: 'Something went wrong. Please try again.' });
});

const server = app.listen(PORT, HOST, () => {
  const modeLabel = hasValidKey() ? 'LIVE (Gemini API)' : 'DEMO (no GEMINI_API_KEY)';
  console.log(`\n  MindCare AI running at http://localhost:${PORT}`);
  console.log(`  Mode: ${modeLabel}`);
  console.log(`  Data dir: ${store.DATA_DIR}\n`);
});

function shutdown() {
  store.flushSync();
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 2000).unref();
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
