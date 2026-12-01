(() => {
  // ---------- Safe Storage (with in-memory fallback) ----------
  const memStore = new Map();
  function storageGet(key) {
    try {
      return localStorage.getItem(key);
    } catch {
      return memStore.has(key) ? memStore.get(key) : null;
    }
  }
  function storageSet(key, val) {
    try {
      localStorage.setItem(key, String(val));
    } catch {
      memStore.set(key, String(val));
    }
  }
  function storageRemove(key) {
    try {
      localStorage.removeItem(key);
    } catch {
      memStore.delete(key);
    }
  }

  function makeUuid() {
    if (window.crypto && typeof window.crypto.randomUUID === 'function') {
      return window.crypto.randomUUID();
    }
    const bytes = new Uint8Array(16);
    if (window.crypto && window.crypto.getRandomValues) {
      window.crypto.getRandomValues(bytes);
    } else {
      for (let i = 0; i < 16; i++) bytes[i] = Math.floor(Math.random() * 256);
    }
    bytes[6] = (bytes[6] & 0x0f) | 0x40;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;
    const hex = [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
  }

  let clientId = storageGet('mindcare:clientId');
  if (!clientId || !/^[0-9a-f-]{36}$/i.test(clientId)) {
    clientId = makeUuid();
    storageSet('mindcare:clientId', clientId);
  }

  // ---------- Splash Screen (never gets stuck) ----------
  const splash = document.getElementById('splash');
  let splashHidden = false;
  function hideSplash() {
    if (splashHidden || !splash) return;
    splashHidden = true;
    splash.classList.add('done');
    setTimeout(() => {
      splash.hidden = true;
    }, 300);
  }
  window.addEventListener('load', () => setTimeout(hideSplash, 800), { once: true });
  setTimeout(hideSplash, 2000);

  // ---------- Shared API Fetch (never returns null) ----------
  async function apiFetch(url, options = {}) {
    const headers = {
      ...(options.headers || {}),
      'X-Client-Id': clientId
    };
    if (options.body && !headers['Content-Type']) {
      headers['Content-Type'] = 'application/json';
    }
    try {
      const res = await fetch(url, { ...options, headers });
      let data = null;
      const ct = res.headers.get('content-type') || '';
      if (ct.includes('application/json')) {
        data = await res.json().catch(() => null);
      }
      if (!res.ok) {
        return {
          ok: false,
          status: res.status,
          message: (data && data.message) || `Request failed (${res.status}). Please try again.`,
          chatId: data && data.chatId ? data.chatId : null,
          helplines: data && data.helplines ? data.helplines : null,
          showHelplines: Boolean(data && data.showHelplines)
        };
      }
      return { ok: true, status: res.status, ...(data || {}) };
    } catch (err) {
      if (err && err.name === 'AbortError') {
        return { ok: false, status: 0, aborted: true, message: 'Response stopped.' };
      }
      return {
        ok: false,
        status: 0,
        message: navigator.onLine === false
          ? 'You appear to be offline. Please check your connection and try again.'
          : 'Could not reach the server. Please try again.'
      };
    }
  }

  // ---------- DOM References ----------
  const sidebar = document.getElementById('sidebar');
  const backdrop = document.getElementById('backdrop');
  const toggleBtn = document.getElementById('sidebarToggle');
  const closeBtn = document.getElementById('sidebarClose');
  const mobile = matchMedia('(max-width: 820px)');

  const dashboard = document.getElementById('dashboardPanel');
  const dashToggle = document.getElementById('dashboardToggle');
  const dashClose = document.getElementById('dashboardClose');
  const dashMobile = matchMedia('(max-width: 1120px)');

  const themeToggle = document.getElementById('themeToggle');
  const lightToggle = document.getElementById('lightToggle');
  const statusPill = document.getElementById('statusPill');
  const helpNowBtn = document.getElementById('helpNowBtn');
  const quickExitBtn = document.getElementById('quickExitBtn');

  const newChatBtn = document.getElementById('newChatBtn');
  const chatSearch = document.getElementById('chatSearch');
  const chatList = document.getElementById('chatList');
  const exportDataBtn = document.getElementById('exportDataBtn');
  const clearHistoryBtn = document.getElementById('clearHistoryBtn');
  const deleteAllBtn = document.getElementById('deleteAllBtn');
  const exportChatBtn = document.getElementById('exportChatBtn');

  const chatLog = document.getElementById('chatLog');
  const chatForm = document.getElementById('chatForm');
  const msgInput = document.getElementById('msgInput');
  const charCounter = document.getElementById('charCounter');
  const sendBtn = document.getElementById('sendBtn');
  const stopBtn = document.getElementById('stopBtn');
  const micBtn = document.getElementById('micBtn');
  const modeBtns = [...document.querySelectorAll('.mode-btn')];

  const onboardingModal = document.getElementById('onboardingModal');
  const onboardRegion = document.getElementById('onboardRegion');
  const onboardAcceptBtn = document.getElementById('onboardAcceptBtn');

  const helplinesModal = document.getElementById('helplinesModal');
  const helplinesClose = document.getElementById('helplinesClose');
  const helplinesRegion = document.getElementById('helplinesRegion');
  const helplinesBody = document.getElementById('helplinesBody');

  const dialogModal = document.getElementById('dialogModal');
  const dialogTitle = document.getElementById('dialogTitle');
  const dialogMessage = document.getElementById('dialogMessage');
  const dialogInput = document.getElementById('dialogInput');
  const dialogCancel = document.getElementById('dialogCancel');
  const dialogConfirm = document.getElementById('dialogConfirm');

  const statCheckins = document.getElementById('statCheckins');
  const statAvgMood = document.getElementById('statAvgMood');
  const statChats = document.getElementById('statChats');
  const statMode = document.getElementById('statMode');
  const moodChartWrap = document.getElementById('moodChartWrap');
  const themesList = document.getElementById('themesList');
  const moodRangeBtns = [...document.querySelectorAll('[data-days]')];

  // ---------- State ----------
  const MODE_LABELS = { normal: 'Normal', medium: 'Medium', pro: 'Pro', calm: 'Calm' };
  const PROMPT_CHIPS = [
    "I'm anxious about exams",
    "I can't sleep lately",
    'Guide me through breathing',
    'I feel lonely'
  ];
  const TYPING_LINES = ['Listening…', 'Taking a breath…', 'Finding the right words…'];
  const LIGHT_WELCOME_LINES = [
    'Small steps still count as steps. 🌱',
    'Glad you checked in today. 💛',
    'Take a sip of water whenever you need a tiny reset. 💧'
  ];

  const state = {
    accepted: storageGet('mindcare:accepted') === '1',
    region: storageGet('mindcare:region') || 'IN',
    mode: MODE_LABELS[storageGet('mindcare:mode')] ? storageGet('mindcare:mode') : 'normal',
    light: storageGet('mindcare:light') === '1',
    chats: [],
    activeChatId: null,
    activeChat: null,
    searchQuery: '',
    moodDays: 7,
    isSending: false,
    abortController: null,
    reqCounter: 0,
    lastMoodSaved: null
  };

  // ---------- Theme ----------
  function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    storageSet('mindcare:theme', theme);
    if (window.MindCareBackground) window.MindCareBackground.refresh();
  }
  const savedTheme = storageGet('mindcare:theme');
  const systemDark = matchMedia('(prefers-color-scheme: dark)').matches;
  applyTheme(savedTheme || (systemDark ? 'dark' : 'light'));

  themeToggle.addEventListener('click', () => {
    const cur = document.documentElement.getAttribute('data-theme');
    applyTheme(cur === 'dark' ? 'light' : 'dark');
  });

  // ---------- Sidebar & Dashboard (Single Source of Truth) ----------
  function updateBackdrop() {
    const openDrawer =
      (mobile.matches && sidebar.classList.contains('open')) ||
      (dashMobile.matches && dashboard.classList.contains('open'));
    backdrop.hidden = !openDrawer;
    document.body.classList.toggle('no-scroll', openDrawer);
  }

  function setSidebar(open) {
    if (mobile.matches) {
      if (open && dashMobile.matches) {
        dashboard.classList.remove('open');
        dashToggle.setAttribute('aria-expanded', 'false');
      }
      sidebar.classList.toggle('open', open);
      updateBackdrop();
    } else {
      sidebar.classList.remove('open');
      document.body.classList.toggle('sidebar-collapsed', !open);
      updateBackdrop();
    }
    toggleBtn.setAttribute('aria-expanded', String(open));
    try { localStorage.setItem('mindcare:sidebar', open ? '1' : '0'); } catch {}
  }

  function setDashboard(open) {
    if (dashMobile.matches) {
      if (open && mobile.matches) {
        sidebar.classList.remove('open');
        toggleBtn.setAttribute('aria-expanded', 'false');
      }
      dashboard.classList.toggle('open', open);
      updateBackdrop();
    } else {
      dashboard.classList.remove('open');
      document.body.classList.toggle('dashboard-collapsed', !open);
      updateBackdrop();
    }
    dashToggle.setAttribute('aria-expanded', String(open));
    storageSet('mindcare:dashboard', open ? '1' : '0');
  }

  toggleBtn.addEventListener('click', () => {
    const isOpen = mobile.matches
      ? sidebar.classList.contains('open')
      : !document.body.classList.contains('sidebar-collapsed');
    setSidebar(!isOpen);
  });
  closeBtn.addEventListener('click', () => setSidebar(false));

  dashToggle.addEventListener('click', () => {
    const isOpen = dashMobile.matches
      ? dashboard.classList.contains('open')
      : !document.body.classList.contains('dashboard-collapsed');
    setDashboard(!isOpen);
  });
  dashClose.addEventListener('click', () => setDashboard(false));

  backdrop.addEventListener('click', () => {
    if (mobile.matches && sidebar.classList.contains('open')) setSidebar(false);
    if (dashMobile.matches && dashboard.classList.contains('open')) setDashboard(false);
  });

  function syncLayoutOnBreakpoint() {
    if (mobile.matches) {
      document.body.classList.remove('sidebar-collapsed');
      setSidebar(false);
    } else {
      sidebar.classList.remove('open');
      const saved = storageGet('mindcare:sidebar');
      setSidebar(saved !== '0');
    }
    if (dashMobile.matches) {
      document.body.classList.remove('dashboard-collapsed');
      setDashboard(false);
    } else {
      dashboard.classList.remove('open');
      const savedDash = storageGet('mindcare:dashboard');
      setDashboard(savedDash !== '0');
    }
    updateBackdrop();
  }

  mobile.addEventListener('change', syncLayoutOnBreakpoint);
  dashMobile.addEventListener('change', syncLayoutOnBreakpoint);
  syncLayoutOnBreakpoint();

  // ---------- Accessible Dialog Modal ----------
  function showDialog({ title, message, inputDefault = null, confirmLabel = 'Confirm' }) {
    return new Promise((resolve) => {
      dialogTitle.textContent = title;
      dialogMessage.textContent = message;
      dialogConfirm.textContent = confirmLabel;

      const isPrompt = inputDefault !== null;
      dialogInput.hidden = !isPrompt;
      if (isPrompt) {
        dialogInput.value = inputDefault;
      }

      dialogModal.hidden = false;
      if (isPrompt) {
        dialogInput.focus();
        dialogInput.select();
      } else {
        dialogConfirm.focus();
      }

      function cleanup(val) {
        dialogModal.hidden = true;
        dialogConfirm.removeEventListener('click', onConfirm);
        dialogCancel.removeEventListener('click', onCancel);
        dialogInput.removeEventListener('keydown', onKey);
        resolve(val);
      }

      function onConfirm() {
        cleanup(isPrompt ? dialogInput.value.trim() : true);
      }
      function onCancel() {
        cleanup(isPrompt ? null : false);
      }
      function onKey(e) {
        if (e.key === 'Enter') { e.preventDefault(); onConfirm(); }
      }

      dialogConfirm.addEventListener('click', onConfirm);
      dialogCancel.addEventListener('click', onCancel);
      if (isPrompt) dialogInput.addEventListener('keydown', onKey);
    });
  }

  // ---------- Mode & Light-hearted Controls ----------
  function updateModeUI() {
    modeBtns.forEach((b) => {
      const active = b.dataset.mode === state.mode;
      b.classList.toggle('active', active);
      b.setAttribute('aria-checked', String(active));
    });
    if (statMode) statMode.textContent = MODE_LABELS[state.mode] || 'Normal';
  }

  function isCrisisChatActive() {
    return Boolean(state.activeChat && state.activeChat.crisisFlag);
  }

  function updateLightUI() {
    const suppressed = isCrisisChatActive();
    const effective = state.light && !suppressed;
    lightToggle.setAttribute('aria-pressed', String(effective));
    lightToggle.disabled = suppressed;
    lightToggle.title = suppressed
      ? 'Light-hearted notes are paused while safety support is active for this chat'
      : 'Light-hearted mode: adds gentle uplifting notes when you are doing okay';
  }

  modeBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      state.mode = btn.dataset.mode;
      storageSet('mindcare:mode', state.mode);
      updateModeUI();
    });
  });

  lightToggle.addEventListener('click', () => {
    if (isCrisisChatActive()) return;
    state.light = !state.light;
    storageSet('mindcare:light', state.light ? '1' : '0');
    updateLightUI();
    if (!state.activeChat || !state.activeChat.messages.length) {
      renderMessages();
    }
  });

  updateModeUI();
  updateLightUI();

  // ---------- Helplines Modal & Support Card ----------
  function createHelplineNodes(data) {
    const frag = document.createDocumentFragment();
    if (!data) return frag;

    if (data.emergency && data.emergency.number) {
      const a = document.createElement('a');
      a.className = 'helpline-call-btn emergency';
      a.href = `tel:${data.emergency.tel}`;
      const left = document.createElement('span');
      left.textContent = data.emergency.name;
      const right = document.createElement('strong');
      right.textContent = `Call ${data.emergency.number}`;
      a.append(left, right);
      frag.appendChild(a);
    } else if (data.emergency && data.emergency.name) {
      const div = document.createElement('div');
      div.className = 'helpline-call-btn emergency';
      div.textContent = data.emergency.name;
      frag.appendChild(div);
    }

    (data.lines || []).forEach((line) => {
      const a = document.createElement('a');
      a.className = 'helpline-call-btn';
      a.href = `tel:${line.tel}`;
      const left = document.createElement('div');
      const title = document.createElement('span');
      title.textContent = line.name;
      left.appendChild(title);
      if (line.note) {
        const sub = document.createElement('span');
        sub.className = 'helpline-sub';
        sub.textContent = line.note;
        left.appendChild(sub);
      }
      const right = document.createElement('strong');
      right.textContent = line.number;
      a.append(left, right);
      frag.appendChild(a);
    });

    if (data.directory) {
      const a = document.createElement('a');
      a.className = 'helpline-call-btn';
      a.href = data.directory;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      const left = document.createElement('span');
      left.textContent = 'Find a helpline in your country';
      const right = document.createElement('strong');
      right.textContent = 'findahelpline.com';
      a.append(left, right);
      frag.appendChild(a);
    }

    return frag;
  }

  async function openHelplinesModal(regionOverride) {
    const reg = regionOverride || state.region || 'IN';
    helplinesRegion.value = reg;
    helplinesModal.hidden = false;
    helplinesBody.innerHTML = '<p class="muted-sm">Loading helplines…</p>';
    const res = await apiFetch(`/api/helplines?region=${encodeURIComponent(reg)}`);
    helplinesBody.innerHTML = '';
    if (!res.ok) {
      helplinesBody.innerHTML = '<p class="muted-sm">Could not load helplines. In an emergency call 112 or your local emergency number.</p>';
      return;
    }
    helplinesBody.appendChild(createHelplineNodes(res));
  }

  helpNowBtn.addEventListener('click', () => openHelplinesModal());
  helplinesClose.addEventListener('click', () => { helplinesModal.hidden = true; });
  helplinesRegion.addEventListener('change', () => {
    state.region = helplinesRegion.value;
    storageSet('mindcare:region', state.region);
    openHelplinesModal(state.region);
  });

  // Quick Exit
  quickExitBtn.addEventListener('click', () => {
    state.chats = [];
    state.activeChat = null;
    state.activeChatId = null;
    chatLog.innerHTML = '';
    chatList.innerHTML = '';
    msgInput.value = '';
    window.location.replace('https://www.google.com');
  });

  // ---------- Onboarding ----------
  function syncAcceptUI() {
    onboardingModal.hidden = state.accepted;
    msgInput.disabled = !state.accepted;
    sendBtn.disabled = !state.accepted || state.isSending;
    onboardRegion.value = state.region;
    if (state.accepted) {
      msgInput.focus();
    }
  }

  onboardAcceptBtn.addEventListener('click', () => {
    state.accepted = true;
    state.region = onboardRegion.value || 'IN';
    storageSet('mindcare:accepted', '1');
    storageSet('mindcare:region', state.region);
    syncAcceptUI();
  });

  syncAcceptUI();

  // ---------- Escape Key Handling ----------
  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      if (state.accepted) msgInput.focus();
      return;
    }
    if (e.key === 'Escape') {
      if (!dialogModal.hidden) {
        dialogCancel.click();
        return;
      }
      if (!helplinesModal.hidden) {
        helplinesModal.hidden = true;
        return;
      }
      if (mobile.matches && sidebar.classList.contains('open')) {
        setSidebar(false);
        return;
      }
      if (dashMobile.matches && dashboard.classList.contains('open')) {
        setDashboard(false);
      }
    }
  });

  // ---------- Chat History Sidebar ----------
  function dateGroup(ts) {
    const d = new Date(ts);
    const now = new Date();
    const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const startYesterday = startToday - 86400000;
    if (d.getTime() >= startToday) return 'Today';
    if (d.getTime() >= startYesterday) return 'Yesterday';
    return 'Earlier';
  }

  function renderChatList() {
    const q = state.searchQuery.trim().toLowerCase();
    const filtered = state.chats.filter((c) => !q || c.title.toLowerCase().includes(q));
    chatList.innerHTML = '';

    if (!filtered.length) {
      const p = document.createElement('p');
      p.className = 'muted-sm';
      p.style.padding = '12px 8px';
      p.textContent = q ? 'No matching conversations.' : 'No saved chats yet.';
      chatList.appendChild(p);
      return;
    }

    const groups = { Today: [], Yesterday: [], Earlier: [] };
    filtered.forEach((c) => {
      groups[dateGroup(c.updatedAt || c.createdAt)].push(c);
    });

    ['Today', 'Yesterday', 'Earlier'].forEach((label) => {
      const items = groups[label];
      if (!items.length) return;

      const head = document.createElement('div');
      head.className = 'chat-group-label';
      head.textContent = label;
      chatList.appendChild(head);

      items.forEach((c) => {
        const row = document.createElement('div');
        row.className = 'chat-item' + (c.id === state.activeChatId ? ' active' : '');

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'chat-item-btn';
        const titleSpan = document.createElement('span');
        titleSpan.className = 'chat-item-title';
        titleSpan.textContent = c.title || 'New chat';
        btn.appendChild(titleSpan);
        btn.addEventListener('click', () => loadChat(c.id));

        const actions = document.createElement('div');
        actions.className = 'chat-item-actions';

        const ren = document.createElement('button');
        ren.type = 'button';
        ren.className = 'mini-action-btn';
        ren.title = 'Rename chat';
        ren.setAttribute('aria-label', `Rename ${c.title}`);
        ren.innerHTML = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>';
        ren.addEventListener('click', async (e) => {
          e.stopPropagation();
          const next = await showDialog({
            title: 'Rename conversation',
            message: 'Enter a new title for this conversation:',
            inputDefault: c.title || '',
            confirmLabel: 'Save'
          });
          if (next) {
            const res = await apiFetch(`/api/chats/${encodeURIComponent(c.id)}`, {
              method: 'PATCH',
              body: JSON.stringify({ title: next })
            });
            if (res.ok && res.chat) {
              if (state.activeChat && state.activeChat.id === c.id) state.activeChat.title = res.chat.title;
              await refreshChatList();
            }
          }
        });

        const del = document.createElement('button');
        del.type = 'button';
        del.className = 'mini-action-btn';
        del.title = 'Delete chat';
        del.setAttribute('aria-label', `Delete ${c.title}`);
        del.innerHTML = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/></svg>';
        del.addEventListener('click', async (e) => {
          e.stopPropagation();
          const res = await apiFetch(`/api/chats/${encodeURIComponent(c.id)}`, { method: 'DELETE' });
          if (res.ok) {
            if (state.activeChatId === c.id) {
              startNewChat(false);
            }
            await refreshChatList();
            await refreshDashboard();
          }
        });

        actions.append(ren, del);
        row.append(btn, actions);
        chatList.appendChild(row);
      });
    });
  }

  chatSearch.addEventListener('input', () => {
    state.searchQuery = chatSearch.value;
    renderChatList();
  });

  async function refreshChatList() {
    const res = await apiFetch('/api/chats');
    if (res.ok && Array.isArray(res.chats)) {
      state.chats = res.chats;
      renderChatList();
    }
  }

  async function loadChat(chatId) {
    if (state.abortController) {
      state.abortController.abort();
      state.abortController = null;
    }
    state.reqCounter += 1;
    setSendingState(false);

    const res = await apiFetch(`/api/chats/${encodeURIComponent(chatId)}`);
    if (!res.ok || !res.chat) {
      storageRemove('mindcare:lastChat');
      startNewChat(false);
      return;
    }
    state.activeChatId = res.chat.id;
    state.activeChat = res.chat;
    storageSet('mindcare:lastChat', res.chat.id);
    if (mobile.matches) setSidebar(false);

    if (window.MindyRobot) {
      window.MindyRobot.setState(res.chat.crisisFlag ? 'calm' : 'idle');
    }

    updateLightUI();
    renderChatList();
    renderMessages();
    await renderCrisisSupportIfNeeded();
  }

  function startNewChat(closeDrawer = true) {
    if (state.abortController) {
      state.abortController.abort();
      state.abortController = null;
    }
    state.reqCounter += 1;
    setSendingState(false);

    state.activeChatId = null;
    state.activeChat = null;
    storageRemove('mindcare:lastChat');
    if (closeDrawer && mobile.matches) setSidebar(false);
    if (window.MindyRobot) window.MindyRobot.setState('idle');
    updateLightUI();
    renderChatList();
    renderMessages();
  }

  newChatBtn.addEventListener('click', () => startNewChat(true));

  clearHistoryBtn.addEventListener('click', async () => {
    const ok = await showDialog({
      title: 'Clear all history',
      message: 'This will permanently remove all your saved conversations from this device and server.',
      confirmLabel: 'Clear history'
    });
    if (!ok) return;
    const res = await apiFetch('/api/chats', { method: 'DELETE' });
    if (res.ok) {
      startNewChat(false);
      await refreshChatList();
      await refreshDashboard();
    }
  });

  deleteAllBtn.addEventListener('click', async () => {
    const ok = await showDialog({
      title: 'Delete all my data',
      message: 'This will permanently wipe all your chats, mood check-ins, and screening records.',
      confirmLabel: 'Delete everything'
    });
    if (!ok) return;
    const res = await apiFetch('/api/me', { method: 'DELETE' });
    if (res.ok) {
      storageRemove('mindcare:lastChat');
      state.lastMoodSaved = null;
      startNewChat(false);
      await refreshChatList();
      await refreshDashboard();
    }
  });

  exportDataBtn.addEventListener('click', async () => {
    const res = await apiFetch('/api/export');
    if (!res.ok) return;
    const { ok, status, ...clean } = res;
    const blob = new Blob([JSON.stringify(clean, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `mindcare-data-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  });

  exportChatBtn.addEventListener('click', () => {
    if (!state.activeChat || !state.activeChat.messages.length) return;
    const lines = [
      `# ${state.activeChat.title || 'MindCare AI Chat'}`,
      `Exported: ${new Date().toLocaleString()}`,
      ''
    ];
    state.activeChat.messages.forEach((m) => {
      const who = m.role === 'user' ? 'You' : 'MindCare AI';
      lines.push(`## ${who} (${new Date(m.ts).toLocaleTimeString()})`);
      lines.push(m.content);
      lines.push('');
    });
    const blob = new Blob([lines.join('\n')], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(state.activeChat.title || 'mindcare-chat').replace(/[^a-z0-9-_]+/gi, '_')}.md`;
    a.click();
    URL.revokeObjectURL(url);
  });

  // ---------- Rendering Messages & Welcome Screen ----------
  function riskLabelFor(level) {
    if (level === 'medium') return 'Needs care';
    if (level === 'high') return 'Support suggested';
    if (level === 'critical') return 'Crisis support';
    return '';
  }

  function renderWelcome() {
    const wrap = document.createElement('div');
    wrap.className = 'welcome-view';

    const logo = document.createElement('img');
    logo.src = '/assets/logo.svg';
    logo.alt = 'MindCare AI';
    logo.className = 'welcome-logo';

    const h1 = document.createElement('h1');
    h1.className = 'welcome-title';
    h1.textContent = 'MindCare AI';

    const tag = document.createElement('p');
    tag.className = 'welcome-tagline';
    tag.textContent = 'A calm space to talk. You are not alone.';

    wrap.append(logo, h1, tag);

    if (state.light && !isCrisisChatActive()) {
      const note = document.createElement('p');
      note.className = 'welcome-light-note';
      note.textContent = LIGHT_WELCOME_LINES[Math.floor(Math.random() * LIGHT_WELCOME_LINES.length)];
      wrap.appendChild(note);
    }

    // Quick Mood Check-in
    const moodBox = document.createElement('div');
    moodBox.className = 'mood-checkin-box';
    const moodLabel = document.createElement('div');
    moodLabel.className = 'mood-checkin-label';
    moodLabel.textContent = 'Quick mood check-in: how are you feeling right now?';
    const emojisRow = document.createElement('div');
    emojisRow.className = 'mood-emojis';

    const MOODS = [
      { score: 1, emoji: '😞', label: 'Very low (1/5)' },
      { score: 2, emoji: '😕', label: 'Low (2/5)' },
      { score: 3, emoji: '😐', label: 'Okay (3/5)' },
      { score: 4, emoji: '🙂', label: 'Good (4/5)' },
      { score: 5, emoji: '😄', label: 'Great (5/5)' }
    ];

    const savedNote = document.createElement('p');
    savedNote.className = 'mood-saved-msg';
    if (state.lastMoodSaved) {
      savedNote.textContent = `Check-in saved (${state.lastMoodSaved}/5).`;
    } else {
      savedNote.hidden = true;
    }

    MOODS.forEach((m) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'mood-emoji-btn' + (state.lastMoodSaved === m.score ? ' selected' : '');
      btn.textContent = m.emoji;
      btn.setAttribute('aria-label', m.label);
      btn.title = m.label;
      btn.addEventListener('click', async () => {
        const res = await apiFetch('/api/mood', {
          method: 'POST',
          body: JSON.stringify({ score: m.score })
        });
        if (res.ok) {
          state.lastMoodSaved = m.score;
          [...emojisRow.children].forEach((el) => el.classList.remove('selected'));
          btn.classList.add('selected');
          savedNote.textContent = `Check-in saved (${m.score}/5).`;
          savedNote.hidden = false;
          await refreshDashboard();
        }
      });
      emojisRow.appendChild(btn);
    });

    moodBox.append(moodLabel, emojisRow, savedNote);
    wrap.appendChild(moodBox);

    // 4 Prompt Chips
    const chips = document.createElement('div');
    chips.className = 'prompt-chips';
    PROMPT_CHIPS.forEach((text) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'chip-btn';
      b.textContent = text;
      b.addEventListener('click', () => {
        if (!state.accepted || state.isSending) return;
        sendMessage(text);
      });
      chips.appendChild(b);
    });
    wrap.appendChild(chips);

    return wrap;
  }

  function buildSupportCard(helplinesData) {
    const card = document.createElement('div');
    card.className = 'support-card';
    card.setAttribute('role', 'region');
    card.setAttribute('aria-label', 'Crisis and helpline support');

    const head = document.createElement('div');
    head.className = 'support-card-head';
    head.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/></svg>';
    const title = document.createElement('span');
    title.textContent = `Support & Helplines (${helplinesData.label || 'Verified'})`;
    head.appendChild(title);
    card.appendChild(head);

    card.appendChild(createHelplineNodes(helplinesData));

    const actions = document.createElement('div');
    actions.className = 'support-card-actions';

    const breathBtn = document.createElement('button');
    breathBtn.type = 'button';
    breathBtn.className = 'btn btn-outline btn-sm';
    breathBtn.textContent = 'Open calm breathing';
    breathBtn.addEventListener('click', () => {
      if (window.MindCareTools) window.MindCareTools.openBreathing();
    });

    const keepBtn = document.createElement('button');
    keepBtn.type = 'button';
    keepBtn.className = 'btn btn-primary btn-sm';
    keepBtn.textContent = "I'm safe, keep talking";
    keepBtn.addEventListener('click', () => {
      msgInput.focus();
    });

    actions.append(breathBtn, keepBtn);
    card.appendChild(actions);
    return card;
  }

  function renderMessageNode(msg, isLastBot, lastUserText) {
    const row = document.createElement('div');
    row.className = `msg-row ${msg.role}`;

    const avatar = document.createElement('div');
    avatar.className = 'msg-avatar';
    avatar.textContent = msg.role === 'user' ? 'You' : 'MC';

    const col = document.createElement('div');
    col.className = 'msg-col';

    const bubble = document.createElement('div');
    bubble.className = 'msg-bubble' + (msg.isError ? ' error-bubble' : '');

    if (msg.role === 'user') {
      bubble.textContent = msg.content;
    } else {
      const md = document.createElement('div');
      md.className = 'md-body';
      md.innerHTML = window.MindCareMarkdown.renderMarkdown(msg.content);
      bubble.appendChild(md);
    }
    col.appendChild(bubble);

    if (msg.helplines) {
      col.appendChild(buildSupportCard(msg.helplines));
    }

    const meta = document.createElement('div');
    meta.className = 'msg-meta';

    const time = document.createElement('span');
    time.textContent = new Date(msg.ts || Date.now()).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    meta.appendChild(time);

    if (msg.role === 'user' && msg.risk && ['medium', 'high', 'critical'].includes(msg.risk.level)) {
      const badge = document.createElement('span');
      badge.className = `risk-badge ${msg.risk.level}`;
      badge.textContent = riskLabelFor(msg.risk.level);
      meta.appendChild(badge);
    }

    if (msg.role === 'assistant' && !msg.isError) {
      const actions = document.createElement('div');
      actions.className = 'msg-actions';

      const copyBtn = document.createElement('button');
      copyBtn.type = 'button';
      copyBtn.className = 'msg-action-btn';
      copyBtn.textContent = 'Copy';
      copyBtn.addEventListener('click', async () => {
        try {
          await navigator.clipboard.writeText(msg.content);
          copyBtn.textContent = 'Copied';
          setTimeout(() => { copyBtn.textContent = 'Copy'; }, 1500);
        } catch {}
      });
      actions.appendChild(copyBtn);

      if (isLastBot && lastUserText) {
        const regenBtn = document.createElement('button');
        regenBtn.type = 'button';
        regenBtn.className = 'msg-action-btn';
        regenBtn.textContent = 'Regenerate';
        regenBtn.addEventListener('click', () => {
          if (!state.isSending) sendMessage(lastUserText, { regenerate: true });
        });
        actions.appendChild(regenBtn);
      }

      meta.appendChild(actions);
    }

    if (msg.isError && msg.retryText) {
      const retryBtn = document.createElement('button');
      retryBtn.type = 'button';
      retryBtn.className = 'btn btn-outline btn-sm';
      retryBtn.textContent = 'Retry';
      retryBtn.addEventListener('click', () => {
        if (!state.isSending) sendMessage(msg.retryText, { retry: true });
      });
      meta.appendChild(retryBtn);
    }

    col.appendChild(meta);
    row.append(avatar, col);
    return row;
  }

  function renderMessages() {
    chatLog.innerHTML = '';
    const messages = state.activeChat ? state.activeChat.messages || [] : [];
    exportChatBtn.hidden = messages.length === 0;

    if (!messages.length) {
      chatLog.appendChild(renderWelcome());
      return;
    }

    let lastBotIdx = -1;
    let lastUserText = '';
    for (let i = messages.length - 1; i >= 0; i--) {
      if (lastBotIdx === -1 && messages[i].role === 'assistant' && !messages[i].isError) {
        lastBotIdx = i;
      }
      if (!lastUserText && messages[i].role === 'user') {
        lastUserText = messages[i].content;
      }
      if (lastBotIdx !== -1 && lastUserText) break;
    }

    messages.forEach((m, idx) => {
      chatLog.appendChild(renderMessageNode(m, idx === lastBotIdx, lastUserText));
    });
    chatLog.scrollTop = chatLog.scrollHeight;
  }

  async function renderCrisisSupportIfNeeded() {
    if (!state.activeChat || !state.activeChat.messages.length) return;
    const msgs = state.activeChat.messages;
    const last = msgs[msgs.length - 1];
    if (last.role === 'assistant' && (last.risk?.crisis || last.risk?.level === 'high') && !last.helplines) {
      const hRes = await apiFetch(`/api/helplines?region=${encodeURIComponent(state.region)}`);
      if (hRes.ok) {
        last.helplines = hRes;
        renderMessages();
      }
    }
  }

  // ---------- Typing Indicator ----------
  let typingInterval = null;
  function createTypingNode() {
    const row = document.createElement('div');
    row.className = 'msg-row assistant';
    row.id = 'typingRow';

    const avatar = document.createElement('div');
    avatar.className = 'msg-avatar';
    avatar.textContent = 'MC';

    const col = document.createElement('div');
    col.className = 'msg-col';
    const bubble = document.createElement('div');
    bubble.className = 'msg-bubble';
    const wrap = document.createElement('div');
    wrap.className = 'typing-dots';
    wrap.innerHTML = '<div class="dot-pulse"><span></span><span></span><span></span></div>';
    const label = document.createElement('span');
    let idx = 0;
    label.textContent = TYPING_LINES[0];
    wrap.appendChild(label);
    bubble.appendChild(wrap);
    col.appendChild(bubble);
    row.append(avatar, col);

    clearInterval(typingInterval);
    typingInterval = setInterval(() => {
      idx = (idx + 1) % TYPING_LINES.length;
      label.textContent = TYPING_LINES[idx];
    }, 1500);

    return row;
  }

  function removeTypingNode() {
    clearInterval(typingInterval);
    typingInterval = null;
    const el = document.getElementById('typingRow');
    if (el) el.remove();
  }

  // ---------- Sending Messages ----------
  function setSendingState(sending) {
    state.isSending = sending;
    sendBtn.disabled = sending || !state.accepted;
    stopBtn.hidden = !sending;
    if (!sending) {
      state.abortController = null;
    }
  }

  stopBtn.addEventListener('click', () => {
    if (state.abortController) {
      state.abortController.abort();
    }
  });

  async function sendMessage(rawText, opts = {}) {
    if (!state.accepted || state.isSending) return;
    const text = String(rawText || '').trim();
    if (!text) return;

    if (rawText.length > 3000 || text.length > 3000) {
      // Show friendly inline validation without crashing
      if (!state.activeChat) {
        state.activeChat = { id: null, title: 'New chat', crisisFlag: false, messages: [] };
      }
      state.activeChat.messages.push({
        role: 'assistant',
        isError: true,
        content: 'Your message is over the 3000-character limit. Please shorten it slightly before sending.',
        ts: Date.now()
      });
      renderMessages();
      return;
    }

    const reqId = ++state.reqCounter;
    const targetChatId = state.activeChatId;

    if (!state.activeChat) {
      state.activeChat = {
        id: null,
        title: text.slice(0, 40),
        crisisFlag: false,
        messages: []
      };
    }

    if (opts.regenerate) {
      const msgs = state.activeChat.messages;
      if (msgs.length && msgs[msgs.length - 1].role === 'assistant') {
        msgs.pop();
      }
    } else if (!opts.retry) {
      // Clear any previous transient error bubble
      state.activeChat.messages = state.activeChat.messages.filter((m) => !m.isError);
      state.activeChat.messages.push({
        role: 'user',
        content: text,
        mode: state.mode,
        ts: Date.now()
      });
      msgInput.value = '';
      autoResizeInput();
    } else {
      state.activeChat.messages = state.activeChat.messages.filter((m) => !m.isError);
    }

    setSendingState(true);
    renderMessages();
    chatLog.appendChild(createTypingNode());
    chatLog.scrollTop = chatLog.scrollHeight;

    if (window.MindyRobot) window.MindyRobot.setState('thinking');

    const ctrl = new AbortController();
    state.abortController = ctrl;

    const payload = {
      chatId: targetChatId || undefined,
      message: text,
      mode: state.mode,
      light: state.light && !isCrisisChatActive(),
      region: state.region,
      retry: Boolean(opts.retry),
      regenerate: Boolean(opts.regenerate)
    };

    const res = await apiFetch('/api/chat', {
      method: 'POST',
      body: JSON.stringify(payload),
      signal: ctrl.signal
    });

    // Always refresh sidebar if server created/updated a chat
    if (res.chatId) {
      refreshChatList();
    }

    // Ignore stale response if user switched chats or started a new chat
    const stillSameView =
      reqId === state.reqCounter &&
      (targetChatId === null ? state.activeChatId === null : state.activeChatId === targetChatId);

    if (!stillSameView) {
      removeTypingNode();
      setSendingState(false);
      return;
    }

    removeTypingNode();
    setSendingState(false);

    if (!res.ok) {
      if (res.chatId && !state.activeChatId) {
        state.activeChatId = res.chatId;
        state.activeChat.id = res.chatId;
        storageSet('mindcare:lastChat', res.chatId);
      }
      if (res.aborted) {
        if (window.MindyRobot) window.MindyRobot.setState(isCrisisChatActive() ? 'calm' : 'idle');
        renderMessages();
        return;
      }
      state.activeChat.messages.push({
        role: 'assistant',
        isError: true,
        content: res.message || 'Unable to get a response right now.',
        retryText: text,
        helplines: res.showHelplines ? res.helplines : null,
        ts: Date.now()
      });
      if (window.MindyRobot) {
        window.MindyRobot.setState(res.showHelplines ? 'calm' : 'idle');
      }
      renderMessages();
      return;
    }

    if (res.chatId) {
      state.activeChatId = res.chatId;
      state.activeChat.id = res.chatId;
      storageSet('mindcare:lastChat', res.chatId);
    }

    // Update user message with server risk assessment
    for (let i = state.activeChat.messages.length - 1; i >= 0; i--) {
      if (state.activeChat.messages[i].role === 'user') {
        state.activeChat.messages[i].risk = res.risk || null;
        break;
      }
    }

    if (res.crisis) {
      state.activeChat.crisisFlag = true;
    }

    const replyText = typeof res.reply === 'string' && res.reply.trim()
      ? res.reply
      : 'I am here with you. Could you tell me a little more?';

    state.activeChat.messages.push({
      role: 'assistant',
      content: replyText,
      mode: res.mode || state.mode,
      risk: res.risk || null,
      helplines: res.crisis || res.showHelplines ? res.helplines : null,
      ts: Date.now()
    });

    updateLightUI();
    renderMessages();
    await refreshChatList();
    await refreshDashboard();

    if (window.MindyRobot) {
      if (res.crisis || (res.risk && res.risk.level === 'high')) {
        window.MindyRobot.setState('calm');
      } else {
        window.MindyRobot.setState('caring');
        setTimeout(() => {
          if (!state.isSending && !isCrisisChatActive()) {
            window.MindyRobot.setState('idle');
          }
        }, 5000);
      }
    }
  }

  chatForm.addEventListener('submit', (e) => {
    e.preventDefault();
    sendMessage(msgInput.value);
  });

  // ---------- Composer Auto-resize, Counter, Enter & Mic ----------
  let typingIdleTimer = null;
  function autoResizeInput() {
    msgInput.style.height = 'auto';
    msgInput.style.height = `${Math.min(msgInput.scrollHeight, 160)}px`;
    const len = msgInput.value.length;
    charCounter.textContent = `${len}/3000`;
    charCounter.classList.toggle('over', len > 3000);
  }

  msgInput.addEventListener('input', () => {
    autoResizeInput();
    if (window.MindyRobot && !state.isSending && !isCrisisChatActive()) {
      window.MindyRobot.setState(msgInput.value.trim() ? 'listening' : 'idle');
      clearTimeout(typingIdleTimer);
      typingIdleTimer = setTimeout(() => {
        if (!state.isSending && !isCrisisChatActive()) {
          window.MindyRobot.setState('idle');
        }
      }, 1800);
    }
  });

  msgInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage(msgInput.value);
    }
  });

  // Web Speech API (optional, feature-detected)
  const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (SpeechRec && micBtn) {
    micBtn.hidden = false;
    let recognition = null;
    let listening = false;

    micBtn.addEventListener('click', () => {
      if (!state.accepted) return;
      if (listening && recognition) {
        recognition.stop();
        return;
      }
      try {
        recognition = new SpeechRec();
        recognition.lang = 'en-US';
        recognition.interimResults = false;
        recognition.maxAlternatives = 1;
        listening = true;
        micBtn.classList.add('mic-active');

        recognition.onresult = (event) => {
          const transcript = event.results?.[0]?.[0]?.transcript || '';
          if (transcript) {
            msgInput.value = (msgInput.value ? msgInput.value + ' ' : '') + transcript;
            autoResizeInput();
          }
        };
        recognition.onerror = () => {
          listening = false;
          micBtn.classList.remove('mic-active');
        };
        recognition.onend = () => {
          listening = false;
          micBtn.classList.remove('mic-active');
        };
        recognition.start();
      } catch {
        listening = false;
        micBtn.classList.remove('mic-active');
      }
    });
  }

  // ---------- Wellness Dashboard (Stats, Mood SVG Chart, Themes) ----------
  function renderMoodChart(moods) {
    moodChartWrap.innerHTML = '';
    if (!moods || !moods.length) {
      const p = document.createElement('p');
      p.className = 'muted-sm';
      p.textContent = 'Log a mood check-in to see your trend.';
      moodChartWrap.appendChild(p);
      return;
    }

    const w = 280;
    const h = 110;
    const padX = 22;
    const padY = 14;
    const plotW = w - padX * 2;
    const plotH = h - padY * 2;

    const svgNS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(svgNS, 'svg');
    svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', 'Mood trend line chart');

    // Horizontal reference lines for scores 1, 3, 5
    [1, 3, 5].forEach((val) => {
      const y = padY + plotH - ((val - 1) / 4) * plotH;
      const line = document.createElementNS(svgNS, 'line');
      line.setAttribute('x1', String(padX));
      line.setAttribute('x2', String(w - padX));
      line.setAttribute('y1', y.toFixed(1));
      line.setAttribute('y2', y.toFixed(1));
      line.setAttribute('stroke', 'currentColor');
      line.setAttribute('stroke-opacity', '0.14');
      line.setAttribute('stroke-dasharray', '3 3');
      svg.appendChild(line);

      const lbl = document.createElementNS(svgNS, 'text');
      lbl.setAttribute('x', '4');
      lbl.setAttribute('y', (y + 3).toFixed(1));
      lbl.setAttribute('font-size', '9');
      lbl.setAttribute('fill', 'currentColor');
      lbl.setAttribute('opacity', '0.55');
      lbl.textContent = String(val);
      svg.appendChild(lbl);
    });

    const points = moods.map((m, i) => {
      const x = moods.length === 1 ? padX + plotW / 2 : padX + (i / (moods.length - 1)) * plotW;
      const y = padY + plotH - ((Math.max(1, Math.min(5, m.score)) - 1) / 4) * plotH;
      return { x, y, score: m.score };
    });

    if (points.length > 1) {
      const path = document.createElementNS(svgNS, 'path');
      const d = points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
      path.setAttribute('d', d);
      path.setAttribute('fill', 'none');
      path.setAttribute('stroke', '#0D9488');
      path.setAttribute('stroke-width', '2.4');
      path.setAttribute('stroke-linecap', 'round');
      path.setAttribute('stroke-linejoin', 'round');
      svg.appendChild(path);
    }

    points.forEach((p) => {
      const c = document.createElementNS(svgNS, 'circle');
      c.setAttribute('cx', p.x.toFixed(1));
      c.setAttribute('cy', p.y.toFixed(1));
      c.setAttribute('r', '4');
      c.setAttribute('fill', '#0D9488');
      svg.appendChild(c);
    });

    moodChartWrap.appendChild(svg);
  }

  function renderThemes(themes) {
    themesList.innerHTML = '';
    const entries = Object.entries(themes || {}).sort((a, b) => b[1] - a[1]).slice(0, 5);
    if (!entries.length) {
      const p = document.createElement('p');
      p.className = 'muted-sm';
      p.textContent = 'Themes from your chats appear here.';
      themesList.appendChild(p);
      return;
    }
    const max = entries[0][1] || 1;
    entries.forEach(([name, count]) => {
      const row = document.createElement('div');
      row.className = 'theme-bar-row';
      const lbl = document.createElement('div');
      lbl.className = 'theme-bar-label';
      const nSpan = document.createElement('span');
      nSpan.textContent = name.replace(/-/g, ' ');
      const cSpan = document.createElement('strong');
      cSpan.textContent = String(count);
      lbl.append(nSpan, cSpan);

      const track = document.createElement('div');
      track.className = 'theme-bar-track';
      const fill = document.createElement('div');
      fill.className = 'theme-bar-fill';
      fill.style.width = `${Math.round((count / max) * 100)}%`;
      track.appendChild(fill);

      row.append(lbl, track);
      themesList.appendChild(row);
    });
  }

  async function refreshDashboard() {
    const [statsRes, moodsRes] = await Promise.all([
      apiFetch('/api/stats'),
      apiFetch(`/api/mood?days=${state.moodDays}`)
    ]);
    if (statsRes.ok && statsRes.stats) {
      const s = statsRes.stats;
      statCheckins.textContent = String(s.checkins || 0);
      statAvgMood.textContent = s.avgMood !== null && s.avgMood !== undefined ? `${s.avgMood}/5` : '—';
      statChats.textContent = String(s.chats || 0);
      renderThemes(s.themes);
    }
    if (moodsRes.ok) {
      renderMoodChart(moodsRes.moods || []);
    }
  }

  moodRangeBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      state.moodDays = Number(btn.dataset.days) || 7;
      moodRangeBtns.forEach((b) => b.classList.toggle('active', b === btn));
      refreshDashboard();
    });
  });

  // Expose minimal hooks for tools.js
  window.MindCareApp = {
    openDashboard: () => setDashboard(true),
    saveScreening: async (type, score) => {
      await apiFetch('/api/screening', {
        method: 'POST',
        body: JSON.stringify({ type, score })
      });
      await refreshDashboard();
    }
  };

  // ---------- Initial Boot ----------
  async function boot() {
    const health = await apiFetch('/api/health');
    if (health.ok) {
      const isLive = health.mode === 'live';
      statusPill.textContent = isLive ? 'Live' : 'Demo';
      statusPill.classList.toggle('live', isLive);
      statusPill.title = isLive
        ? `Live AI (${health.model})`
        : 'Demo mode: add GEMINI_API_KEY in .env for live AI replies';
    }

    await refreshChatList();
    await refreshDashboard();

    const lastChat = storageGet('mindcare:lastChat');
    if (lastChat && state.chats.some((c) => c.id === lastChat)) {
      await loadChat(lastChat);
    } else {
      renderMessages();
    }
  }

  boot();
})();
