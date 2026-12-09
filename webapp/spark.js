(() => {
  const tg = window.Telegram?.WebApp;
  if (tg) {
    tg.ready();
    tg.expand();
    try { tg.disableVerticalSwipes?.(); } catch {}
  }

  const user = tg?.initDataUnsafe?.user || { id: 0, first_name: 'Гость', username: '' };
  const UID = user.id || 0;
  const UNAME = user.first_name || 'Игрок';
  const INIT_DATA = tg?.initData || '';

  const state = {
    theme: localStorage.getItem('spark_theme') || 'dark',
    lang: localStorage.getItem('spark_lang') || 'ru',
    profile: null,
    activeDeck: 'classic',
    playMode: 'couple',
    arenaMode: 'online',
    arenaGame: 'tod',
    offlineGame: 'mines',
    minesCount: 1,
    roomCode: null,
    roomPoll: null,
    matchPoll: null,
    localRoom: null,
    selectedPlan: 'year',
    selectedPrice: 1499,
    currentTask: null,
    taskTimer: null,
    muted: localStorage.getItem('spark_muted') === '1',
    wheelDeg: 0,
    wheelSpinning: false,
    pendingTrapText: '',
    activeQuizPack: 'quiz_movies',
    shopCat: 'decks',
    party: { players: ['Игрок 1', 'Игрок 2', 'Игрок 3'], idx: 0, stats: {} },
  };

  // --- Liquid Glass Interactive Sheen Tracker ---
  document.addEventListener('pointermove', (e) => {
    const el = e.target.closest('.liquid-glass');
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const x = Math.round(((e.clientX - rect.left) / (rect.width || 1)) * 100);
    const y = Math.round(((e.clientY - rect.top) / (rect.height || 1)) * 100);
    el.style.setProperty('--px', `${x}%`);
    el.style.setProperty('--py', `${y}%`);
  }, { passive: true });

  // --- Theme Engine (Dark Blue-Red / Light Sky-Coral) ---
  function applyTheme(t) {
    state.theme = t === 'light' ? 'light' : 'dark';
    document.documentElement.dataset.theme = state.theme;
    localStorage.setItem('spark_theme', state.theme);
    document.getElementById('themeIconSun').classList.toggle('hidden', state.theme !== 'dark');
    document.getElementById('themeIconMoon').classList.toggle('hidden', state.theme === 'dark');
    const bgHex = state.theme === 'light' ? '#F6F9FF' : '#05070E';
    document.documentElement.style.setProperty('--tg-theme-bg-color', bgHex);
    try {
      tg?.setHeaderColor?.(bgHex);
      tg?.setBackgroundColor?.(bgHex);
    } catch {}
  }
  applyTheme(state.theme);

  document.getElementById('btnTheme').addEventListener('click', () => {
    SoundFX.tap();
    applyTheme(state.theme === 'dark' ? 'light' : 'dark');
  });

  // --- Language Toggle (RU / EN) ---
  function updateLangLabel() {
    document.getElementById('langLabel').textContent = state.lang.toUpperCase();
  }
  updateLangLabel();
  document.getElementById('btnLang').addEventListener('click', async () => {
    SoundFX.tap();
    state.lang = state.lang === 'ru' ? 'en' : 'ru';
    localStorage.setItem('spark_lang', state.lang);
    updateLangLabel();
    api('/api/lang', { method: 'POST', body: JSON.stringify({ user_id: UID, name: UNAME, lang: state.lang }) }).catch(() => {});
    warmDeckBuffer();
    drawTask(state.currentTask?.kind || 'truth');
  });

  // --- SoundFX + Telegram Haptics ---
  const SoundFX = {
    ctx: null,
    getCtx() {
      if (!this.ctx && (window.AudioContext || window.webkitAudioContext)) {
        this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      }
      return this.ctx;
    },
    play(f1, f2, dur, vol = 0.045) {
      if (state.muted) return;
      try {
        const ctx = this.getCtx();
        if (!ctx) return;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f1, ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(f2, ctx.currentTime + dur);
        gain.gain.setValueAtTime(vol, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + dur);
      } catch {}
    },
    tap() { this.play(420, 180, 0.04, 0.04); tg?.HapticFeedback?.impactOccurred('light'); },
    select() { this.play(520, 320, 0.03, 0.03); tg?.HapticFeedback?.selectionChanged?.(); },
    safeStep(step = 0) { const f = 440 + step * 55; this.play(f, f * 1.25, 0.1, 0.05); tg?.HapticFeedback?.impactOccurred('medium'); },
    win() { this.play(587, 880, 0.16, 0.055); tg?.HapticFeedback?.notificationOccurred('success'); },
    explosion() { this.play(150, 42, 0.28, 0.09); tg?.HapticFeedback?.notificationOccurred('error'); },
  };

  function showToast(msg) {
    const el = document.getElementById('toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(el._t);
    el._t = setTimeout(() => el.classList.remove('show'), 2400);
  }

  async function api(path, opts = {}) {
    const headers = { 'Content-Type': 'application/json', ...(opts.headers || {}) };
    if (INIT_DATA) headers['X-Telegram-Init-Data'] = INIT_DATA;
    const res = await fetch(path, { ...opts, headers });
    return res.json();
  }

  function trackEvent(event, meta = {}) {
    api('/api/analytics', { method: 'POST', body: JSON.stringify({ user_id: UID, event, meta }) }).catch(() => {});
  }

  // --- Decks & Catalogs ---
  const DECK_SVGS = {
    spark: `<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>`,
    crown: `<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M2 18h20l-2-11-5 4-3-6-3 6-5-4-2 11z"/></svg>`,
    flame: `<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"/></svg>`,
    heart: `<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>`,
    chat: `<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>`,
    moon: `<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>`,
    eye: `<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>`,
    pen: `<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>`,
    star: `<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>`,
  };
  const DECKS = [
    { id: 'classic', label: 'Классика', iconKey: 'star', desc: 'Лёгкие вопросы и задания для старта', heat: 1 },
    { id: 'all_combo', label: 'Вся коллекция', iconKey: 'crown', desc: 'Комбо абсолютно всех заданий и колод (1700+ карт)', heat: 4, vip: true },
    { id: 'razvrat_21', label: 'Разврат 21+', iconKey: 'flame', desc: 'Максимально откровенная эротика для взрослых', heat: 4, vip: true },
    { id: 'romantic', label: 'Романтика', iconKey: 'heart', desc: 'Флирт, сближение и искренние признания', heat: 2 },
    { id: 'party', label: 'Вечеринка', iconKey: 'spark', desc: 'Драйв и челленджи для компании', heat: 2 },
    { id: 'funny', label: 'Ржака', iconKey: 'star', desc: 'Абсурдные и смешные ситуации', heat: 1 },
    { id: 'confessions', label: 'Откровения', iconKey: 'chat', desc: 'Честные разговоры без масок', heat: 2 },
    { id: 'philosophical', label: 'Философия', iconKey: 'moon', desc: 'Глубокие дилеммы и выбор', heat: 1 },
    { id: 'cringe_secrets', label: 'Кринж и Тайны', iconKey: 'eye', desc: 'Неловкие истории из прошлого', heat: 3, sc: 450 },
    { id: 'prank_phone', label: 'Пранк и Телефон', iconKey: 'chat', desc: 'Смелые звонки и сообщения друзьям', heat: 3, sc: 700 },
    { id: 'night_vibe', label: 'Ночной Вайб', iconKey: 'moon', desc: 'Атмосфера полуночи для двоих', heat: 3, sc: 1000 },
    { id: 'blitz_madness', label: 'Блиц-Безумие', iconKey: 'spark', desc: '15 секунд на ответ без права паузы', heat: 4, sc: 1500 },
    { id: 'intimate_18', label: 'Интим 18+', iconKey: 'heart', desc: 'Смелые желания и горячие темы', heat: 4, vip: true },
    { id: 'hardcore', label: 'Хардкор 18+', iconKey: 'flame', desc: 'Никаких тормозов — только накал', heat: 4, vip: true },
    { id: 'extreme', label: 'Экстрим 18+', iconKey: 'flame', desc: 'Максимально дерзкие испытания', heat: 4, vip: true },
    { id: 'voice_tasks', label: 'Кружочки 18+', iconKey: 'eye', desc: 'Голосовые и видео-провокации', heat: 4, vip: true },
    { id: 'custom', label: 'Свои карты', iconKey: 'pen', desc: 'Твои личные задания и вопросы', heat: 2 },
  ];

  function applyProfile(p) {
    if (!p) return;
    state.profile = p;
    if (p.lang && !localStorage.getItem('spark_lang')) {
      state.lang = p.lang;
      updateLangLabel();
    }
    document.getElementById('avatarInitial').textContent = (UNAME[0] || 'S').toUpperCase();
    document.getElementById('userName').textContent = UNAME;
    document.getElementById('userSub').textContent = p.vip
      ? `${p.vip_until || 'VIP 18+'} · Серия ${p.streak || 0}`
      : `Серия ${p.streak || 0} · ${p.active_title || p.title || 'Искра'}`;
    const vipBanner = document.getElementById('vipStatusBanner');
    if (vipBanner) {
      vipBanner.classList.toggle('hidden', !p.vip);
      if (p.vip) vipBanner.textContent = p.vip_until || 'VIP 18+ Активен 👑';
    }
    const pulseEl = document.getElementById('onlinePulseLabel');
    if (pulseEl && p.pulse) {
      pulseEl.textContent = `Онлайн: ${p.pulse.online_users ?? 1} · Очередь 1v1: ${p.pulse.waiting_1v1 ?? 0}`;
    }
    document.getElementById('scBalance').textContent = `${(p.score || 0).toLocaleString('ru-RU')} SC`;
    document.getElementById('coupleStreakVal').textContent = p.couple_streak || 0;
    document.getElementById('refStatsLabel').textContent = `Приглашено: ${p.ref_count || 0}`;
    renderDecks();
    renderStreakStrip(p.streak || 0);
    renderShopShelf();
  }

  async function loadProfile() {
    try {
      const p = await api(`/api/profile?user_id=${UID}&name=${encodeURIComponent(UNAME)}&username=${encodeURIComponent(user.username || '')}`);
      applyProfile(p);
    } catch {
      renderDecks();
      renderStreakStrip(0);
      renderShopShelf();
    }
  }

  // --- Navigation & Polling ---
  function stopRoomPolling() {
    if (state.roomPoll) { clearInterval(state.roomPoll); state.roomPoll = null; }
  }
  function stopMatchPolling() {
    if (state.matchPoll) { clearInterval(state.matchPoll); state.matchPoll = null; }
  }
  function startRoomPolling() {
    stopRoomPolling();
    if (!state.roomCode) return;
    state.roomPoll = setInterval(async () => {
      if (!document.getElementById('tab-arena').classList.contains('active') || !state.roomCode) return;
      try {
        const res = await api(`/api/room/state?code=${state.roomCode}&user_id=${UID}`);
        if (res.ok && res.room) {
          state.localRoom = res.room;
          renderArenaGame(true);
        }
      } catch {}
    }, 1500);
  }

  const dockItems = Array.from(document.querySelectorAll('.dock-item'));
  function moveDockLens(idx, animate = true) {
    const lens = document.getElementById('dockGlassLens');
    if (!lens || idx < 0) return;
    lens.style.transform = `translateX(${idx * 100}%)`;
    if (animate) {
      lens.classList.remove('morphing');
      void lens.offsetWidth;
      lens.classList.add('morphing');
      clearTimeout(lens._mt);
      lens._mt = setTimeout(() => lens.classList.remove('morphing'), 260);
    }
  }
  moveDockLens(0, false);

  dockItems.forEach((btn, idx) => {
    btn.addEventListener('click', () => {
      SoundFX.select();
      const tab = btn.dataset.tab;
      dockItems.forEach((b) => b.classList.toggle('active', b === btn));
      moveDockLens(idx, true);
      document.querySelectorAll('.tab-panel').forEach((p) => p.classList.toggle('active', p.id === `tab-${tab}`));
      if (tab === 'club') loadSocial();
      if (tab === 'arena') {
        renderArenaGame();
        if (state.roomCode) startRoomPolling();
      } else {
        stopRoomPolling();
      }
      if (tab === 'vip') trackEvent('paywall_viewed', { from: 'tab' });
    });
  });

  document.getElementById('btnBalance').addEventListener('click', () => {
    SoundFX.tap();
    document.querySelector('.dock-item[data-tab="vip"]').click();
  });

  function openProfileModal() {
    SoundFX.tap();
    const p = state.profile || {};
    document.getElementById('profAvatar').textContent = UNAME.slice(0, 1).toUpperCase();
    document.getElementById('profName').textContent = UNAME;
    document.getElementById('profTitle').textContent = p.active_title || p.title || '⚡ Искра';
    const vipPill = document.getElementById('profVipPill');
    vipPill.textContent = p.vip ? (p.vip_until || 'VIP 18+ Активен 👑') : 'Базовый';
    const profVipBtn = document.getElementById('btnProfVip');
    if (profVipBtn) profVipBtn.textContent = p.vip ? `${p.vip_until || 'VIP 18+ Активен'} ✓` : 'Открыть Spark VIP 18+';
    document.getElementById('profSC').textContent = (p.score ?? 0).toLocaleString('ru-RU');
    document.getElementById('profStreak').textContent = p.streak ?? 0;
    document.getElementById('profDuels').textContent = p.duels_won ?? 0;
    document.getElementById('profXP').textContent = p.weekly_xp ?? 0;
    document.getElementById('profileSheet').classList.remove('hidden');
  }
  const profBadge = document.getElementById('profileBadge');
  if (profBadge) {
    profBadge.addEventListener('click', openProfileModal);
    profBadge.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') openProfileModal(); });
  }
  document.getElementById('btnCloseProfile')?.addEventListener('click', () => document.getElementById('profileSheet').classList.add('hidden'));
  document.getElementById('profileSheet')?.addEventListener('click', (e) => {
    if (e.target.id === 'profileSheet') e.target.classList.add('hidden');
  });
  document.getElementById('btnProfVip')?.addEventListener('click', () => {
    document.getElementById('profileSheet').classList.add('hidden');
    document.querySelector('.dock-item[data-tab="vip"]').click();
  });
  document.getElementById('btnProfShare')?.addEventListener('click', () => {
    document.getElementById('profileSheet').classList.add('hidden');
    document.getElementById('btnShareRef').click();
  });
  document.getElementById('btnProfResetHidden')?.addEventListener('click', async () => {
    SoundFX.tap();
    try {
      const r = await api('/api/task/feedback/reset', { method: 'POST', body: JSON.stringify({ user_id: UID }) });
      showToast(r.cleared ? `Возвращено карт: ${r.cleared}` : 'Скрытых карт пока нет');
    } catch {
      showToast('Не удалось обновить');
    }
  });

  const updateSoundIcon = () => {
    document.getElementById('soundIconOn').classList.toggle('hidden', state.muted);
    document.getElementById('soundIconOff').classList.toggle('hidden', !state.muted);
  };
  updateSoundIcon();
  document.getElementById('btnSound').addEventListener('click', () => {
    state.muted = !state.muted;
    localStorage.setItem('spark_muted', state.muted ? '1' : '0');
    updateSoundIcon();
    if (!state.muted) SoundFX.tap();
  });

  // --- Party Mode (Company Players & Round Scores synced via /api/party) ---
  function renderPartyBar() {
    const bar = document.getElementById('partyBar');
    bar.classList.toggle('hidden', state.playMode !== 'party');
    if (state.playMode !== 'party') return;
    const players = state.party.players;
    const cur = players[state.party.idx % players.length] || 'Игрок 1';
    document.getElementById('partyTurnLabel').textContent = `Сейчас отвечает: ${cur}`;
    document.getElementById('partyPlayersCloud').innerHTML = [
      ...players.map((p, idx) => `<button class="pill-chip ${idx === (state.party.idx % players.length) ? 'active' : ''}" data-pidx="${idx}" type="button">${p} · ${state.party.stats[p] || 0}</button>`),
      `<button class="pill-chip accent" id="btnEditParty" type="button">+ Игроки</button>`,
    ].join('');
    document.querySelectorAll('#partyPlayersCloud [data-pidx]').forEach((b) => b.onclick = () => {
      SoundFX.select();
      state.party.idx = +b.dataset.pidx;
      renderPartyBar();
    });
    document.getElementById('btnEditParty').onclick = () => {
      renderPartyEditCloud();
      document.getElementById('partySheet').classList.remove('hidden');
    };
    const tabOpen = document.getElementById('tab-play')?.classList.contains('has-active-card');
    if (typeof setPlayCardVisible === 'function') setPlayCardVisible(tabOpen);
  }

  function renderPartyEditCloud() {
    document.getElementById('partyEditCloud').innerHTML = state.party.players.map((p, idx) =>
      `<button class="pill-chip" data-del="${idx}" type="button">${p} ×</button>`
    ).join('');
    document.querySelectorAll('#partyEditCloud [data-del]').forEach((b) => b.onclick = () => {
      if (state.party.players.length <= 2) return showToast('Минимум 2 игрока');
      state.party.players.splice(+b.dataset.del, 1);
      savePartyState();
      renderPartyEditCloud();
      renderPartyBar();
    });
  }

  function savePartyState() {
    api('/api/party', {
      method: 'POST',
      body: JSON.stringify({ user_id: UID, players: state.party.players, stats: state.party.stats }),
    }).catch(() => {});
  }

  api(`/api/party?user_id=${UID}`).then((res) => {
    if (res.ok && res.party?.players?.length >= 2) {
      state.party.players = res.party.players;
      state.party.stats = res.party.stats || {};
      renderPartyBar();
    }
  }).catch(() => {});

  document.getElementById('btnCloseParty').onclick = () => document.getElementById('partySheet').classList.add('hidden');
  document.getElementById('btnAddPartyMember').onclick = () => {
    const name = document.getElementById('partyNameInput').value.trim();
    if (!name) return;
    if (state.party.players.length >= 12) return showToast('Максимум 12 игроков');
    state.party.players.push(name);
    document.getElementById('partyNameInput').value = '';
    savePartyState();
    renderPartyEditCloud();
    renderPartyBar();
  };

  // --- Deck Selection Bottom Sheet ---
  function renderDecks() {
    const strip = document.getElementById('deckStrip');
    const vip = state.profile?.vip;
    const unlocked = state.profile?.unlocked_decks || [];
    const activeObj = DECKS.find((x) => x.id === state.activeDeck) || DECKS[0];
    document.getElementById('activeDeckLabel').textContent = activeObj.label;

    strip.innerHTML = DECKS.map((d) => {
      const locked = (d.vip && !vip) || (d.sc && !vip && !unlocked.includes(d.id));
      const tag = d.vip ? `<span class="gold-pill">VIP</span>` : (d.sc ? `<span class="subtle-pill">${d.sc} SC</span>` : '');
      const dots = [1, 2, 3, 4].map((n) => `<span class="heat-dot ${n <= (d.heat || 1) ? 'on' : ''}"></span>`).join('');
      return `<button class="deck-mode-card ${state.activeDeck === d.id ? 'active' : ''}" data-deck="${d.id}" type="button">
        <span class="deck-mode-icon ${d.vip ? 'vip' : ''}" aria-hidden="true">${DECK_SVGS[d.iconKey] || DECK_SVGS.spark}</span>
        <span class="deck-mode-body">
          <span class="deck-mode-title">${d.label} ${tag}${locked ? ' 🔒' : ''}</span>
          <span class="deck-mode-desc">${d.desc || ''}</span>
          <span class="heat-dots">${dots}</span>
        </span>
      </button>`;
    }).join('');

    strip.querySelectorAll('[data-deck]').forEach((c) => {
      c.addEventListener('click', () => {
        SoundFX.select();
        const deckId = c.dataset.deck;
        const deckObj = DECKS.find((x) => x.id === deckId);
        const isVip = state.profile?.vip;
        const unlockedList = state.profile?.unlocked_decks || [];

        if (deckObj?.vip && !isVip) {
          document.getElementById('decksSheet').classList.add('hidden');
          document.getElementById('fomoDeckTitle').textContent = deckObj.label;
          document.getElementById('vipFomoSheet').classList.remove('hidden');
          trackEvent('paywall_viewed', { deck: deckId });
          return;
        }
        if (deckObj?.sc && !isVip && !unlockedList.includes(deckId)) {
          document.getElementById('decksSheet').classList.add('hidden');
          showToast(`Откройте «${deckObj.label}» в VIP → Магазин`);
          document.querySelector('.dock-item[data-tab="vip"]').click();
          return;
        }
        state.activeDeck = deckId;
        document.getElementById('decksSheet').classList.add('hidden');
        renderDecks();
        warmDeckBuffer();
        if (document.getElementById('tab-play')?.classList.contains('has-active-card')) {
          drawTask(state.currentTask?.kind || 'truth');
        }
      });
    });
  }

  document.getElementById('btnOpenDecks').addEventListener('click', () => {
    SoundFX.tap();
    document.getElementById('decksSheet').classList.remove('hidden');
  });
  document.getElementById('decksSheet').addEventListener('click', (e) => {
    if (e.target.id === 'decksSheet') e.target.classList.add('hidden');
  });
  document.getElementById('btnCloseFomo').onclick = () => document.getElementById('vipFomoSheet').classList.add('hidden');
  document.getElementById('btnFomoGoVip').onclick = () => {
    document.getElementById('vipFomoSheet').classList.add('hidden');
    document.querySelector('.dock-item[data-tab="vip"]').click();
  };

  // Custom Card Sheet
  let customKind = 'truth';
  document.getElementById('btnAddCustom').onclick = () => {
    SoundFX.tap();
    document.getElementById('decksSheet').classList.add('hidden');
    document.getElementById('customTaskSheet').classList.remove('hidden');
  };
  document.getElementById('btnCloseCustom').onclick = () => document.getElementById('customTaskSheet').classList.add('hidden');
  document.querySelectorAll('#customKindSwitch .seg-btn').forEach((b) => {
    b.onclick = () => {
      SoundFX.select();
      customKind = b.dataset.kind;
      document.querySelectorAll('#customKindSwitch .seg-btn').forEach((x) => x.classList.toggle('active', x === b));
    };
  });
  document.getElementById('btnSubmitCustom').onclick = async () => {
    const text = document.getElementById('customTaskInput').value.trim();
    if (text.length < 5) return showToast('Минимум 5 символов');
    const res = await api('/api/custom', {
      method: 'POST',
      body: JSON.stringify({ user_id: UID, name: UNAME, kind: customKind, scope: 'local', text }),
    });
    if (res.ok) {
      SoundFX.win();
      document.getElementById('customTaskInput').value = '';
      document.getElementById('customTaskSheet').classList.add('hidden');
      state.activeDeck = 'custom';
      renderDecks();
      drawTask(customKind);
      showToast('Карта добавлена!');
    } else showToast(res.error || 'Откройте приложение в Telegram');
  };

  // Offline Mode Switcher (Вдвоём | Компания | Мини-игры)
  document.querySelectorAll('#playModeSwitch .seg-btn').forEach((b) => {
    b.addEventListener('click', () => {
      SoundFX.select();
      document.querySelectorAll('#playModeSwitch .seg-btn').forEach((x) => x.classList.toggle('active', x === b));
      state.playMode = b.dataset.mode;
      const isGames = state.playMode === 'games';
      document.getElementById('playCardsRoot')?.classList.toggle('hidden', isGames);
      document.getElementById('offlineGamesWrap')?.classList.toggle('hidden', !isGames);
      document.getElementById('btnOpenDecks')?.classList.toggle('hidden', isGames);
      renderPartyBar();
      if (isGames) renderOfflineGame();
      else setPlayCardVisible(false);
    });
  });

  document.querySelectorAll('#offlineGameTabs .pill-chip').forEach((b) => {
    b.addEventListener('click', () => {
      SoundFX.select();
      document.querySelectorAll('#offlineGameTabs .pill-chip').forEach((x) => x.classList.toggle('active', x === b));
      state.offlineGame = b.dataset.ogame;
      renderOfflineGame();
    });
  });

  // --- Open-Canvas Live Stage + Swipe Physics ---
  function startTaskTimer(seconds) {
    clearInterval(state.taskTimer);
    const fill = document.getElementById('taskTimerFill');
    if (!seconds) { fill.style.width = '100%'; return; }
    let left = seconds;
    fill.style.width = '100%';
    state.taskTimer = setInterval(() => {
      left--;
      fill.style.width = `${Math.max(0, (left / seconds) * 100)}%`;
      if (left <= 0) {
        clearInterval(state.taskTimer);
        SoundFX.explosion();
        showToast('Время вышло!');
      }
    }, 1000);
  }

  function setPlayCardVisible(visible) {
    const tab = document.getElementById('tab-play');
    if (tab) tab.classList.toggle('has-active-card', !!visible);
    const stage = document.getElementById('liveStage');
    if (stage) {
      stage.style.transition = '';
      stage.style.transform = '';
      stage.style.opacity = '1';
    }
    const turnName = document.getElementById('turnPlayerName');
    const turnSub = document.getElementById('turnSubLabel');
    if (turnName) {
      const players = state.party?.players || [];
      if (state.playMode === 'party' && players.length) {
        const cur = players[state.party.idx % players.length];
        turnName.textContent = cur || (state.lang === 'en' ? 'Your turn' : 'Твой ход');
      } else {
        turnName.textContent = state.lang === 'en' ? 'Your turn' : 'Твой ход';
      }
    }
    if (turnSub) {
      turnSub.textContent = state.lang === 'en' ? 'Choose truth or dare' : 'Выбери правду или действие';
    }
  }

  // --- Zero-Latency TTS Preload & Card Buffer ---
  const ttsBlobCache = new Map();
  let activeTtsAudio = null;
  let taskBuffer = { key: '', truth: null, dare: null };

  function stopVoiceReading() {
    if (activeTtsAudio) {
      try { activeTtsAudio.pause(); activeTtsAudio.currentTime = 0; } catch {}
      activeTtsAudio = null;
    }
    try { window.speechSynthesis?.cancel?.(); } catch {}
    document.getElementById('btnSpeakTask')?.classList.remove('speaking');
  }

  function warmTts(text) {
    if (!text) return;
    const k = `${state.lang}:${text}`;
    if (ttsBlobCache.has(k)) return;
    if (ttsBlobCache.size > 30) {
      const first = ttsBlobCache.keys().next().value;
      const old = ttsBlobCache.get(first);
      if (typeof old === 'string') try { URL.revokeObjectURL(old); } catch {}
      ttsBlobCache.delete(first);
    }
    const p = fetch(`/api/tts?lang=${state.lang}&text=${encodeURIComponent(text)}`)
      .then((r) => (r.ok ? r.blob() : null))
      .then((blob) => {
        if (!blob) return null;
        const url = URL.createObjectURL(blob);
        ttsBlobCache.set(k, url);
        return url;
      })
      .catch(() => null);
    ttsBlobCache.set(k, p);
  }

  async function warmDeckBuffer() {
    const k = `${state.activeDeck}:${state.lang}`;
    taskBuffer.key = k;
    for (const kind of ['truth', 'dare']) {
      api(`/api/task?cat=${state.activeDeck}&kind=${kind}&user_id=${UID}&lang=${state.lang}`)
        .then((res) => {
          if (taskBuffer.key === k && !res.locked && res.text) {
            taskBuffer[kind] = res;
          }
        })
        .catch(() => {});
    }
  }

  function renderTaskOnStage(taskObj) {
    stopVoiceReading();
    setPlayCardVisible(true);
    state.currentTask = taskObj;
    const likeBtn = document.getElementById('btnTaskLike');
    const dislikeBtn = document.getElementById('btnTaskDislike');
    if (likeBtn) likeBtn.classList.remove('liked');
    if (dislikeBtn) dislikeBtn.classList.remove('disliked');
    const badge = document.getElementById('taskBadge');
    badge.textContent = taskObj.kind === 'dare' ? (state.lang === 'en' ? 'DARE' : 'ДЕЙСТВИЕ') : (state.lang === 'en' ? 'TRUTH' : 'ПРАВДА');
    badge.classList.toggle('dare', taskObj.kind === 'dare');
    const wrap = document.getElementById('stagePromptWrap');
    wrap.style.opacity = '0';
    wrap.style.transform = 'translateY(10px) scale(0.98)';
    setTimeout(() => {
      document.getElementById('taskText').textContent = taskObj.text;
      document.getElementById('taskTwist').textContent = taskObj.twist || '';
      wrap.style.transform = '';
      wrap.style.opacity = '1';
    }, 65);
    document.getElementById('stampDone').style.opacity = '0';
    document.getElementById('stampSkip').style.opacity = '0';
    startTaskTimer(state.activeDeck === 'blitz_madness' ? 15 : 0);
    if (taskObj.text && !taskObj.locked) warmTts(taskObj.text);
  }

  async function drawTask(kind) {
    SoundFX.tap();
    if (state.pendingTrapText) {
      const txt = state.pendingTrapText;
      state.pendingTrapText = '';
      renderTaskOnStage({ id: null, kind: 'dare', text: txt, twist: 'Тайная карта-подстава активирована!' });
      return;
    }
    const resolvedKind = kind === 'random' ? (Math.random() < 0.5 ? 'truth' : 'dare') : kind;
    const k = `${state.activeDeck}:${state.lang}`;
    if (taskBuffer.key === k && taskBuffer[resolvedKind]) {
      const cached = taskBuffer[resolvedKind];
      taskBuffer[resolvedKind] = null;
      renderTaskOnStage(cached);
      api(`/api/task?cat=${state.activeDeck}&kind=${resolvedKind}&user_id=${UID}&lang=${state.lang}`)
        .then((nextRes) => {
          if (taskBuffer.key === k && !nextRes.locked && nextRes.text) {
            taskBuffer[resolvedKind] = nextRes;
          }
        }).catch(() => {});
      return;
    }
    try {
      const res = await api(`/api/task?cat=${state.activeDeck}&kind=${resolvedKind}&user_id=${UID}&lang=${state.lang}`);
      if (res.locked) {
        document.getElementById('fomoDeckTitle').textContent = res.category_title || 'Колода VIP';
        document.getElementById('vipFomoSheet').classList.remove('hidden');
        return;
      }
      renderTaskOnStage(res);
      warmDeckBuffer();
    } catch {
      renderTaskOnStage({
        id: null,
        kind: resolvedKind,
        text: resolvedKind === 'dare' ? 'Сделай неожиданный комплимент игроку напротив!' : 'Какой самый спонтанный поступок в этом году ты совершил(а)?',
        twist: '',
      });
    }
  }

  document.getElementById('btnTruth').addEventListener('click', () => drawTask('truth'));
  document.getElementById('btnDare').addEventListener('click', () => drawTask('dare'));
  document.getElementById('btnRandom').addEventListener('click', () => drawTask('random'));
  const btnBackToTurn = document.getElementById('btnBackToTurn');
  if (btnBackToTurn) btnBackToTurn.addEventListener('click', () => { stopVoiceReading(); setPlayCardVisible(false); });
  const btnTaskLike = document.getElementById('btnTaskLike');
  if (btnTaskLike) {
    btnTaskLike.addEventListener('click', async () => {
      if (!state.currentTask?.text) return;
      SoundFX.tap();
      btnTaskLike.classList.toggle('liked');
      document.getElementById('btnTaskDislike')?.classList.remove('disliked');
      try {
        await api('/api/task/feedback', {
          method: 'POST',
          body: JSON.stringify({ user_id: UID, text: state.currentTask.text, vote: 1 }),
        });
      } catch {}
      showToast(state.lang === 'en' ? 'Liked!' : 'Понравилось!');
    });
  }
  const btnTaskDislike = document.getElementById('btnTaskDislike');
  if (btnTaskDislike) {
    btnTaskDislike.addEventListener('click', async () => {
      if (!state.currentTask?.text) return;
      SoundFX.tap();
      btnTaskDislike.classList.add('disliked');
      try {
        await api('/api/task/feedback', {
          method: 'POST',
          body: JSON.stringify({ user_id: UID, text: state.currentTask.text, vote: -1 }),
        });
      } catch {}
      showToast(state.lang === 'en' ? 'Card hidden forever' : 'Карточка скрыта навсегда');
      drawTask(state.currentTask.kind || 'random');
    });
  }

  // Kinetic Horizontal Swipe directly on #liveStage (iOS native touch feel)
  (() => {
    const stage = document.getElementById('liveStage');
    const stampDone = document.getElementById('stampDone');
    const stampSkip = document.getElementById('stampSkip');
    let startX = 0, curX = 0, dragging = false, snapped = false;

    stage.addEventListener('pointerdown', (e) => {
      if (e.target.closest('button')) return;
      dragging = true;
      snapped = false;
      startX = e.clientX;
      curX = 0;
      stage.style.transition = 'none';
      try { stage.setPointerCapture?.(e.pointerId); } catch {}
    });

    stage.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      curX = e.clientX - startX;
      stage.style.transform = `translateX(${curX}px) rotate(${curX * 0.04}deg)`;
      stampDone.style.opacity = curX > 20 ? Math.min(1, curX / 80) : 0;
      stampSkip.style.opacity = curX < -20 ? Math.min(1, -curX / 80) : 0;
      const crossed = Math.abs(curX) > 65;
      if (crossed && !snapped) {
        snapped = true;
        tg?.HapticFeedback?.selectionChanged?.();
      } else if (!crossed) snapped = false;
    });

    const releaseSwipe = (cancelled) => {
      if (!dragging) return;
      dragging = false;
      stage.style.transition = 'transform 200ms var(--ease-spring), opacity 180ms ease';
      if (!cancelled && curX > 65) {
        stage.style.transform = 'translateX(120%) rotate(15deg)';
        stage.style.opacity = '0';
        setTimeout(() => {
          stage.style.transition = '';
          stage.style.transform = '';
          stage.style.opacity = '1';
          finishTask(true);
        }, 180);
      } else if (!cancelled && curX < -65) {
        stage.style.transform = 'translateX(-120%) rotate(-15deg)';
        stage.style.opacity = '0';
        setTimeout(() => {
          stage.style.transition = '';
          stage.style.transform = '';
          stage.style.opacity = '1';
          finishTask(false);
        }, 180);
      } else {
        stage.style.transform = '';
        stampDone.style.opacity = '0';
        stampSkip.style.opacity = '0';
      }
    };

    stage.addEventListener('pointerup', (e) => {
      try { stage.releasePointerCapture?.(e.pointerId); } catch {}
      releaseSwipe(false);
    });
    stage.addEventListener('pointercancel', (e) => {
      try { stage.releasePointerCapture?.(e.pointerId); } catch {}
      releaseSwipe(true);
    });
  })();

  async function finishTask(ok) {
    clearInterval(state.taskTimer);
    stopVoiceReading();
    setPlayCardVisible(false);
    if (ok) {
      SoundFX.win();
      trackEvent('aha_completed', { deck: state.activeDeck });
      if (state.playMode === 'party' && state.party.players.length) {
        const p = state.party.players[state.party.idx % state.party.players.length];
        state.party.stats[p] = (state.party.stats[p] || 0) + 1;
        state.party.idx = (state.party.idx + 1) % state.party.players.length;
        savePartyState();
        renderPartyBar();
      }
    } else {
      SoundFX.explosion();
      if (state.playMode === 'party' && state.party.players.length) {
        state.party.idx = (state.party.idx + 1) % state.party.players.length;
        renderPartyBar();
      }
    }

    setPlayCardVisible(false);

    if (state.currentTask?.id) {
      try {
        const res = await api('/api/complete', {
          method: 'POST',
          body: JSON.stringify({ user_id: UID, name: UNAME, ok, task_id: state.currentTask.id }),
        });
        if (res.profile) applyProfile(res.profile);
        if (!ok) showToast('Пропуск');
        else if (res.reason === 'too_fast') showToast('Выполнено (без SC: < 12 сек)');
        else if (res.reason === 'daily_cap') showToast('Выполнено (дневной лимит SC)');
        else if (res.delta > 0) showToast(`+${res.delta} SC`);
        else showToast('Выполнено');
      } catch {
        showToast(ok ? 'Выполнено' : 'Пропуск');
      }
    } else {
      showToast(ok ? 'Выполнено' : 'Пропуск');
    }
  }

  document.getElementById('btnTaskDone').addEventListener('click', () => finishTask(true));

  // Viral Inline Share + TTS + Story + Shield/Mirror/Trap
  document.getElementById('btnInlineChallenge').addEventListener('click', () => {
    SoundFX.tap();
    const txt = document.getElementById('taskText').textContent;
    if (tg?.switchInlineQuery) {
      tg.switchInlineQuery(txt.slice(0, 60), ['users', 'groups', 'chats']);
    } else {
      const botUser = state.profile?.bot_username || 'pravda_deistvie_game_bot';
      const url = `https://t.me/share/url?url=${encodeURIComponent(`https://t.me/${botUser}?startapp=ref_${UID}`)}&text=${encodeURIComponent(`Вызов в Spark: «${txt}» ⚡`)}`;
      window.open(url, '_blank');
    }
  });

  document.getElementById('btnSpeakTask').addEventListener('click', async () => {
    SoundFX.tap();
    const btn = document.getElementById('btnSpeakTask');
    if (btn?.classList.contains('speaking')) {
      stopVoiceReading();
      return;
    }
    const txt = (document.getElementById('taskText').textContent || '').trim();
    if (!txt) return;
    stopVoiceReading();
    btn?.classList.add('speaking');

    const k = `${state.lang}:${txt}`;
    const cached = ttsBlobCache.get(k);
    let url = typeof cached === 'string' ? cached : null;
    if (!url) {
      warmTts(txt);
      const entry = ttsBlobCache.get(k);
      if (entry && typeof entry.then === 'function') {
        url = await Promise.race([entry, new Promise((r) => setTimeout(() => r(null), 2600))]);
      }
    }

    if (url) {
      try {
        activeTtsAudio = new Audio(url);
        activeTtsAudio.onended = () => btn?.classList.remove('speaking');
        activeTtsAudio.onerror = () => btn?.classList.remove('speaking');
        await activeTtsAudio.play();
        return;
      } catch {}
    }

    if (window.speechSynthesis && typeof SpeechSynthesisUtterance !== 'undefined') {
      try {
        const u = new SpeechSynthesisUtterance(txt);
        u.lang = state.lang === 'en' ? 'en-US' : 'ru-RU';
        u.rate = 1.06;
        u.onend = () => btn?.classList.remove('speaking');
        u.onerror = () => btn?.classList.remove('speaking');
        window.speechSynthesis.speak(u);
        return;
      } catch {}
    }
    btn?.classList.remove('speaking');
    showToast('Озвучка недоступна');
  });

  document.getElementById('btnBailout').addEventListener('click', async () => {
    SoundFX.tap();
    if ((state.profile?.inventory?.shields || 0) > 0) {
      const res = await api('/api/shop', { method: 'POST', body: JSON.stringify({ user_id: UID, name: UNAME, item_key: 'use_shield' }) });
      if (res.ok) {
        applyProfile(res.profile);
        SoundFX.win();
        showToast('Щит спас от наказания!');
        drawTask('random');
        return;
      }
    }
    openStarInvoice('bailout_15');
  });

  document.getElementById('btnMirror').addEventListener('click', () => openStarInvoice('reverse_25'));
  document.getElementById('btnTrap').addEventListener('click', () => {
    SoundFX.tap();
    document.getElementById('trapSheet').classList.remove('hidden');
  });
  document.getElementById('btnCloseTrap').onclick = () => document.getElementById('trapSheet').classList.add('hidden');
  document.getElementById('btnBuyTrapConfirm').onclick = () => {
    const txt = document.getElementById('trapTextInput').value.trim();
    if (txt.length < 4) return showToast('Введите текст подставы');
    state.pendingTrapText = txt;
    document.getElementById('trapSheet').classList.add('hidden');
    openStarInvoice('trap_19');
  };

  // 1080x1920 Canvas Story Poster Generator
  async function shareCardToStory(title, taskText, badgeText) {
    SoundFX.tap();
    const canvas = document.createElement('canvas');
    canvas.width = 1080;
    canvas.height = 1920;
    const ctx = canvas.getContext('2d');
    const bgGrad = ctx.createLinearGradient(0, 0, 1080, 1920);
    bgGrad.addColorStop(0, '#060B18');
    bgGrad.addColorStop(1, '#1A0812');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, 1080, 1920);

    const g1 = ctx.createRadialGradient(200, 340, 20, 200, 340, 620);
    g1.addColorStop(0, 'rgba(56,189,248,0.30)');
    g1.addColorStop(1, 'transparent');
    ctx.fillStyle = g1;
    ctx.fillRect(0, 0, 1080, 1920);

    const g2 = ctx.createRadialGradient(880, 1520, 20, 880, 1520, 620);
    g2.addColorStop(0, 'rgba(255,77,109,0.28)');
    g2.addColorStop(1, 'transparent');
    ctx.fillStyle = g2;
    ctx.fillRect(0, 0, 1080, 1920);

    ctx.fillStyle = '#38BDF8';
    ctx.font = 'bold 34px Onest, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(badgeText, 540, 640);

    ctx.fillStyle = '#F8FAFC';
    ctx.font = 'bold 54px Onest, -apple-system, sans-serif';
    const words = taskText.split(' ');
    let line = '', y = 820;
    for (const w of words) {
      const test = line + w + ' ';
      if (ctx.measureText(test).width > 840) {
        ctx.fillText(line, 540, y);
        line = w + ' ';
        y += 74;
      } else line = test;
    }
    ctx.fillText(line, 540, y);

    ctx.fillStyle = '#A3B1C6';
    ctx.font = '32px Onest, -apple-system, sans-serif';
    ctx.fillText(`Играй в Telegram → @${state.profile?.bot_username || 'pravda_deistvie_game_bot'}`, 540, 1360);

    canvas.toBlob(async (blob) => {
      if (!blob) return;
      const file = new File([blob], 'spark-story.png', { type: 'image/png' });
      trackEvent('share_clicked', { title });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title });
      } else {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = 'spark-story.png';
        a.click();
        showToast('Карточка сохранена для Stories');
      }
    }, 'image/png');
  }

  document.getElementById('btnShareStory').addEventListener('click', () => {
    shareCardToStory('Spark', document.getElementById('taskText').textContent, `SPARK · ${document.getElementById('taskBadge').textContent}`);
  });

  // --- Payments (Telegram Stars) ---
  async function openStarInvoice(plan, extra = {}) {
    SoundFX.tap();
    trackEvent('paywall_viewed', { plan });
    const res = await api('/api/invoice', { method: 'POST', body: JSON.stringify({ plan, ...extra }) });
    if (!res.ok || !res.url) {
      showToast(res.error || 'Откройте оплату в чате с ботом');
      return;
    }
    if (tg?.openInvoice) {
      tg.openInvoice(res.url, (status) => {
        if (status === 'paid') {
          SoundFX.win();
          trackEvent('payment_succeeded', { plan });
          showToast('Оплата прошла успешно!');
          if (plan === 'bailout_15' || plan === 'reverse_25') drawTask('random');
          loadProfile();
        }
      });
    } else window.open(res.url, '_blank');
  }

  // --- Online Room Controls & Matchmaking + Offline Local Games ---
  function updateOnlineHeader() {
    const lbl = document.getElementById('roomCodeLabel');
    const inv = document.getElementById('btnInviteRoom');
    if (lbl) lbl.textContent = state.roomCode ? `Комната ${state.roomCode}` : 'Нет комнаты';
    if (inv) inv.classList.toggle('hidden', !state.roomCode);
  }
  updateOnlineHeader();

  document.querySelectorAll('#arenaGameTabs .pill-chip').forEach((b) => {
    b.addEventListener('click', async () => {
      SoundFX.select();
      document.querySelectorAll('#arenaGameTabs .pill-chip').forEach((x) => x.classList.toggle('active', x === b));
      state.arenaGame = b.dataset.game;
      if (state.roomCode) {
        try {
          const r = await api('/api/room/action', { method: 'POST', body: JSON.stringify({ code: state.roomCode, user_id: UID, action: 'switch_game', game: state.arenaGame }) });
          if (r.ok && r.room) state.localRoom = r.room;
        } catch {}
      }
      renderArenaGame();
    });
  });

  async function createOnlineRoom(withBot = false) {
    SoundFX.tap();
    const stakeRaw = document.getElementById('arenaStakeSelect').value;
    const stake_sc = stakeRaw === '100' || stakeRaw === '500' ? +stakeRaw : 0;
    const res = await api('/api/room/create', {
      method: 'POST',
      body: JSON.stringify({
        user_id: UID,
        name: UNAME,
        game: state.arenaGame,
        deck: document.getElementById('arenaDeckSelect').value,
        stake_sc,
        mines_count: state.minesCount,
      }),
    });
    if (!res.ok) return showToast(res.error || 'Не удалось создать комнату');
    state.roomCode = res.code;
    state.localRoom = res.room;
    if (withBot) {
      const r2 = await api('/api/room/action', { method: 'POST', body: JSON.stringify({ code: res.code, user_id: UID, action: 'add_bot' }) });
      if (r2.ok && r2.room) state.localRoom = r2.room;
    }
    updateOnlineHeader();
    startRoomPolling();
    loadProfile();
    renderArenaGame();
    showToast(withBot ? `Матч с ботом (${res.code})` : `Комната ${res.code} создана`);
  }

  document.getElementById('btnCreateRoom')?.addEventListener('click', () => createOnlineRoom(false));
  document.getElementById('btnQuickOnlineBot')?.addEventListener('click', () => createOnlineRoom(true));

  document.getElementById('btnInviteRoom')?.addEventListener('click', () => {
    if (!state.roomCode) return showToast('Сначала создайте комнату');
    const botUser = state.profile?.bot_username || 'pravda_deistvie_game_bot';
    const link = `https://t.me/${botUser}?startapp=room_${state.roomCode}`;
    const shareUrl = `https://t.me/share/url?url=${encodeURIComponent(link)}&text=${encodeURIComponent('Заходи в онлайн-комнату Spark!')}`;
    if (tg?.openTelegramLink) tg.openTelegramLink(shareUrl); else window.open(shareUrl, '_blank');
  });

  document.getElementById('btnJoinRoom')?.addEventListener('click', async () => {
    const code = document.getElementById('joinCodeInput').value.trim().toUpperCase();
    if (!code) return;
    const res = await api('/api/room/join', { method: 'POST', body: JSON.stringify({ code, user_id: UID, name: UNAME }) });
    if (res.ok) {
      state.roomCode = code;
      state.localRoom = res.room;
      state.arenaGame = res.room.game || state.arenaGame;
      document.querySelectorAll('#arenaGameTabs .pill-chip').forEach((x) => x.classList.toggle('active', x.dataset.game === state.arenaGame));
      updateOnlineHeader();
      startRoomPolling();
      loadProfile();
      renderArenaGame();
      showToast(`Вошли в комнату ${code}`);
    } else showToast(res.error || 'Ошибка входа');
  });

  function connectMatchedRoom(res) {
    SoundFX.win();
    document.getElementById('matchStatusLabel').textContent = `Соперник: ${res.partner_name || 'Игрок'} — в игре!`;
    document.getElementById('btnMatchJoin').classList.add('hidden');
    document.getElementById('btnMatchLeave').classList.remove('hidden');
    if (res.room_code && res.room) {
      state.roomCode = res.room_code;
      state.localRoom = res.room;
      state.arenaGame = res.room.game || 'tod';
      document.querySelectorAll('#arenaGameTabs .pill-chip').forEach((x) => x.classList.toggle('active', x.dataset.game === state.arenaGame));
      updateOnlineHeader();
      startRoomPolling();
      renderArenaGame();
    }
  }

  document.getElementById('btnMatchJoin').onclick = async () => {
    SoundFX.tap();
    const res = await api('/api/match/join', { method: 'POST', body: JSON.stringify({ user_id: UID, name: UNAME }) });
    if (!res.ok) return showToast(res.error || 'Откройте в Telegram');
    if (res.matched) {
      connectMatchedRoom(res);
    } else {
      document.getElementById('matchStatusLabel').textContent = 'Ищем соперника в очереди...';
      document.getElementById('btnMatchJoin').classList.add('hidden');
      document.getElementById('btnMatchLeave').classList.remove('hidden');
      stopMatchPolling();
      state.matchPoll = setInterval(async () => {
        try {
          const st = await api(`/api/match/status?user_id=${UID}&name=${encodeURIComponent(UNAME)}`);
          if (st.matched) {
            stopMatchPolling();
            connectMatchedRoom(st);
          }
        } catch {}
      }, 2200);
    }
  };
  document.getElementById('btnMatchLeave').onclick = async () => {
    stopMatchPolling();
    await api('/api/match/leave', { method: 'POST', body: JSON.stringify({ user_id: UID }) });
    document.getElementById('matchStatusLabel').textContent = 'Случайный соперник 1 на 1';
    document.getElementById('btnMatchJoin').classList.remove('hidden');
    document.getElementById('btnMatchLeave').classList.add('hidden');
  };

  function renderPunishmentBanner(dareText, loserName = 'Проигравший') {
    const stake = document.getElementById('arenaStakeSelect').value;
    const giftBtn = stake === 'gift15'
      ? `<button class="btn-primary-pill" id="btnPayDuelTrophy" type="button" style="margin-top:8px">Оплатить трофей победителю — 15 ⭐</button>`
      : '';
    return `
      <div class="hairline-sep"></div>
      <div class="center-text" style="padding:8px 4px">
        <div class="row-title">${loserName} выполняет задание:</div>
        <p class="caption" style="margin:6px 0 12px;color:var(--text-primary);font-weight:600">${dareText}</p>
        <button class="pill-chip accent" id="btnOpenArenaDare" type="button">Перенести на главный экран</button>
        ${giftBtn}
      </div>`;
  }

  let localMines = null;
  function resetLocalMines() {
    const all = [0, 1, 2, 3, 4, 5, 6, 7, 8];
    for (let i = all.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [all[i], all[j]] = [all[j], all[i]];
    }
    localMines = { mines: all.slice(0, state.minesCount), revealed: [], turn: 0, pot: 0, loser: null, dare: '' };
  }
  resetLocalMines();

  let localTT = { board: Array(9).fill(''), movesX: [], movesO: [], turn: 'X', over: false };
  function resetLocalTT() { localTT = { board: Array(9).fill(''), movesX: [], movesO: [], turn: 'X', over: false }; }

  function renderBoardStage(stage, game, isOnline, fromPoll = false) {
    const svgSpark = `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="12 2 15.5 8.5 22 12 15.5 15.5 12 22 8.5 15.5 2 12 8.5 8.5 12 2"/></svg>`;
    const svgBoom = `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="5"/><path d="M12 2v3M12 19v3M4.93 4.93l2.12 2.12M16.95 16.95l2.12 2.12M2 12h3M19 12h3M4.93 19.07l2.12-2.12M16.95 7.05l2.12-2.12"/></svg>`;

    if (isOnline && game === 'tod') {
      const r = state.localRoom;
      const p1 = r.players?.[0]?.name || 'Игрок 1';
      const p2 = r.players?.[1]?.name || 'Ожидаем 2-го игрока...';
      const curName = r.turn === 0 ? p1 : p2;
      const waitBanner = r.players?.length === 1
        ? `<div class="row-between"><span class="caption">Поделись кодом или начни с ботом</span><button class="pill-chip accent" id="btnAddArenaBot" type="button">Добавить бота</button></div>`
        : '';
      if (r.card) {
        stage.innerHTML = `
          ${waitBanner}
          <div class="mines-hud"><span class="turn-pill ${r.turn === 0 ? 'p1' : 'p2'}">${r.card.kind === 'dare' ? 'ДЕЙСТВИЕ' : 'ПРАВДА'} · ${curName}</span></div>
          <div style="padding:20px 6px;text-align:center"><p class="stage-prompt">${r.card.text}</p>${r.card.twist ? `<p class="stage-twist">${r.card.twist}</p>` : ''}</div>
          <button class="cta-done" id="btnOnlineTodDone" type="button">Выполнено · ход дальше</button>`;
        document.getElementById('btnOnlineTodDone').onclick = async () => {
          SoundFX.win();
          const res = await api('/api/room/action', { method: 'POST', body: JSON.stringify({ code: state.roomCode, user_id: UID, action: 'tod_done', ok: true }) });
          if (res.ok && res.room) { state.localRoom = res.room; renderArenaGame(); }
          else showToast(res.error || 'Подождите хода соперника');
        };
      } else {
        stage.innerHTML = `
          ${waitBanner}
          <div class="mines-hud"><span class="turn-pill ${r.turn === 0 ? 'p1' : 'p2'}">Ходит: ${curName}</span><span class="caption">${p1} vs ${p2}</span></div>
          <div class="orbit-primary" style="margin-top:8px">
            <button class="pill-action truth" id="onTruth" type="button">Правда</button>
            <button class="pill-action dare" id="onDare" type="button">Действие</button>
          </div>`;
        const drawOn = async (kind) => {
          SoundFX.tap();
          const deck = document.getElementById('arenaDeckSelect').value;
          const res = await api('/api/room/action', { method: 'POST', body: JSON.stringify({ code: state.roomCode, user_id: UID, action: 'tod_draw', kind, deck }) });
          if (res.ok && res.room) { state.localRoom = res.room; renderArenaGame(); }
          else showToast(res.error || 'Сейчас ход соперника');
        };
        document.getElementById('onTruth').onclick = () => drawOn('truth');
        document.getElementById('onDare').onclick = () => drawOn('dare');
      }
      document.getElementById('btnAddArenaBot')?.addEventListener('click', async () => {
        SoundFX.tap();
        const res = await api('/api/room/action', { method: 'POST', body: JSON.stringify({ code: state.roomCode, user_id: UID, action: 'add_bot' }) });
        if (res.ok && res.room) { state.localRoom = res.room; renderArenaGame(); }
      });
      return;
    }

    if (game === 'mines') {
      const r = isOnline ? state.localRoom : null;
      const revealed = isOnline ? (r.revealed || []) : localMines.revealed;
      const turn = isOnline ? r.turn : localMines.turn;
      const pot = isOnline ? (r.escrow_pot || r.pot_sc || 0) : localMines.pot;
      const over = isOnline ? r.winner !== null : localMines.loser !== null;
      const mines = isOnline ? (r.mine_indices || []) : localMines.mines;
      const p1Name = isOnline ? (r.players?.[0]?.name || 'Игрок 1') : 'Игрок 1';
      const p2Name = isOnline ? (r.players?.[1]?.name || 'Ожидание...') : 'Игрок 2';
      const totalMines = isOnline ? (r.mine_indices?.length || state.minesCount) : localMines.mines.length;
      const safeLeft = Math.max(0, 9 - totalMines - revealed.length);
      const waitBotBanner = isOnline && r.players?.length === 1
        ? `<div class="row-between"><span class="caption">Ждём 2-го игрока...</span><button class="pill-chip accent" id="btnAddArenaBot" type="button">Добавить бота</button></div>`
        : '';

      stage.innerHTML = `
        ${waitBotBanner}
        <div class="mines-hud">
          <span class="turn-pill ${turn === 0 ? 'p1' : 'p2'}">Ход: ${turn === 0 ? p1Name : p2Name}</span>
          <span class="pot-pill tabular">Чистых: ${safeLeft} · +${pot} SC</span>
        </div>
        <div class="mines-diff-row">
          ${[1, 2, 3].map((n) => `<button class="diff-btn ${state.minesCount === n ? 'active' : ''}" data-m="${n}" type="button">${n} ${n === 1 ? 'мина' : 'мины'}</button>`).join('')}
        </div>
        <div class="grid-3x3 ${over && !fromPoll ? 'shake' : ''}">
          ${Array.from({ length: 9 }, (_, i) => {
            const isRev = revealed.includes(i);
            const isMine = mines.includes(i) && (isRev || over);
            const cls = isMine ? 'boom' : (isRev ? 'safe' : '');
            const inner = isMine ? svgBoom : (isRev ? `${svgSpark}<span class="orb-burst">+15</span>` : '');
            return `<button class="mine-orb ${cls}" data-i="${i}" ${isRev || over ? 'disabled' : ''} type="button" aria-label="Ячейка ${i + 1}">${inner}</button>`;
          }).join('')}
        </div>
        ${over ? renderPunishmentBanner(isOnline ? r.punishment : localMines.dare, (isOnline ? r.loser : localMines.loser) === 0 ? p1Name : p2Name) : ''}
        <button class="btn-ghost-pill" id="resetMines" type="button">Новый раунд</button>`;

      stage.querySelectorAll('.diff-btn').forEach((b) => b.onclick = async () => {
        SoundFX.select();
        state.minesCount = +b.dataset.m;
        if (isOnline) {
          const res = await api('/api/room/action', { method: 'POST', body: JSON.stringify({ code: state.roomCode, user_id: UID, action: 'reset', mines_count: state.minesCount }) });
          if (res.ok) state.localRoom = res.room;
        } else resetLocalMines();
        renderBoardStage(stage, game, isOnline);
      });

      stage.querySelectorAll('.mine-orb').forEach((b) => b.onclick = async () => {
        const i = +b.dataset.i;
        if (isOnline) {
          const res = await api('/api/room/action', { method: 'POST', body: JSON.stringify({ code: state.roomCode, user_id: UID, action: 'mines_tap', index: i }) });
          if (!res.ok) return showToast(res.error || 'Подождите хода');
          state.localRoom = res.room;
          if (res.room.winner !== null) { SoundFX.explosion(); loadProfile(); } else SoundFX.safeStep(res.room.revealed.length);
          renderBoardStage(stage, game, isOnline);
          return;
        }
        if (localMines.loser !== null || localMines.revealed.includes(i)) return;
        localMines.revealed.push(i);
        if (localMines.mines.includes(i)) {
          localMines.loser = localMines.turn;
          SoundFX.explosion();
          try {
            const dk = document.getElementById('arenaDeckSelect').value;
            const res = await api(`/api/task?cat=${dk}&kind=dare&user_id=${UID}`);
            localMines.dare = res.text || 'Выполни желание соперника!';
          } catch { localMines.dare = 'Расскажи самый смелый секрет или выполни желание!'; }
        } else {
          localMines.pot += 15;
          SoundFX.safeStep(localMines.revealed.length);
          localMines.turn = 1 - localMines.turn;
        }
        renderBoardStage(stage, game, isOnline);
      });

      document.getElementById('resetMines').onclick = async () => {
        SoundFX.tap();
        if (isOnline) {
          const res = await api('/api/room/action', { method: 'POST', body: JSON.stringify({ code: state.roomCode, user_id: UID, action: 'reset', mines_count: state.minesCount }) });
          if (res.ok) state.localRoom = res.room;
        } else resetLocalMines();
        renderBoardStage(stage, game, isOnline);
      };
      document.getElementById('btnAddArenaBot')?.addEventListener('click', async () => {
        SoundFX.tap();
        const res = await api('/api/room/action', { method: 'POST', body: JSON.stringify({ code: state.roomCode, user_id: UID, action: 'add_bot' }) });
        if (res.ok && res.room) { state.localRoom = res.room; renderBoardStage(stage, game, isOnline); }
      });
      const openDare = document.getElementById('btnOpenArenaDare');
      if (openDare) openDare.onclick = () => {
        document.querySelector('.dock-item[data-tab="play"]').click();
        renderTaskOnStage({ id: null, kind: 'dare', text: isOnline ? r.punishment : localMines.dare, twist: 'Наказание дуэли' });
      };
      const giftBtn = document.getElementById('btnPayDuelTrophy');
      if (giftBtn) giftBtn.onclick = () => openStarInvoice('duel_gift_15');

    } else if (game === 'tictac') {
      const r = isOnline ? state.localRoom : null;
      const board = isOnline ? r.board : localTT.board;
      const movesX = isOnline ? r.movesX : localTT.movesX;
      const movesO = isOnline ? r.movesO : localTT.movesO;
      const turn = isOnline ? (r.turn === 0 ? 'X' : 'O') : localTT.turn;
      const over = isOnline ? r.winner !== null : localTT.over;
      const fading = !over && turn === 'X' && movesX.length === 3 ? movesX[0] : (!over && turn === 'O' && movesO.length === 3 ? movesO[0] : -1);

      const ttP1 = isOnline ? (r.players?.[0]?.name || 'X') : 'Игрок X';
      const ttP2 = isOnline ? (r.players?.[1]?.name || 'O') : 'Игрок O';
      const ttBot = isOnline && r.players?.length === 1
        ? `<div class="row-between"><span class="caption">Ждём 2-го игрока...</span><button class="pill-chip accent" id="btnAddArenaBotTT" type="button">Добавить бота</button></div>`
        : '';

      stage.innerHTML = `
        ${ttBot}
        <div class="mines-hud">
          <span class="turn-pill ${turn === 'X' ? 'p1' : 'p2'}">Ход: ${turn === 'X' ? ttP1 : ttP2} (${turn})</span>
          <span class="caption">4-й ход стирает 1-й</span>
        </div>
        <div class="grid-3x3">
          ${board.map((v, i) => `<button class="cell-orb ${v.toLowerCase()} ${i === fading ? 'fading' : ''}" data-i="${i}" type="button">${v}</button>`).join('')}
        </div>
        ${over ? renderPunishmentBanner(isOnline ? r.punishment : 'Победа! Проигравший тянет Действие', `Проигравший (${turn === 'X' ? 'O' : 'X'})`) : ''}
        <button class="btn-ghost-pill" id="resetTT" type="button">Сбросить</button>`;

      stage.querySelectorAll('.cell-orb').forEach((c) => c.onclick = async () => {
        const i = +c.dataset.i;
        if (isOnline) {
          const res = await api('/api/room/action', { method: 'POST', body: JSON.stringify({ code: state.roomCode, user_id: UID, action: 'tictac_tap', index: i }) });
          if (!res.ok) return showToast(res.error || 'Подождите хода');
          state.localRoom = res.room; SoundFX.tap(); renderBoardStage(stage, game, isOnline); return;
        }
        if (localTT.over || localTT.board[i]) return;
        SoundFX.tap();
        const q = localTT.turn === 'X' ? localTT.movesX : localTT.movesO;
        if (q.length >= 3) localTT.board[q.shift()] = '';
        q.push(i); localTT.board[i] = localTT.turn;
        const wins = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
        if (wins.some(([a, b, d]) => localTT.board[a] && localTT.board[a] === localTT.board[b] && localTT.board[a] === localTT.board[d])) {
          localTT.over = true; SoundFX.win();
        } else localTT.turn = localTT.turn === 'X' ? 'O' : 'X';
        renderBoardStage(stage, game, isOnline);
      });

      document.getElementById('resetTT').onclick = async () => {
        SoundFX.tap();
        if (isOnline) {
          const res = await api('/api/room/action', { method: 'POST', body: JSON.stringify({ code: state.roomCode, user_id: UID, action: 'reset' }) });
          if (res.ok) state.localRoom = res.room;
        } else resetLocalTT();
        renderBoardStage(stage, game, isOnline);
      };
      document.getElementById('btnAddArenaBotTT')?.addEventListener('click', async () => {
        SoundFX.tap();
        const res = await api('/api/room/action', { method: 'POST', body: JSON.stringify({ code: state.roomCode, user_id: UID, action: 'add_bot' }) });
        if (res.ok && res.room) { state.localRoom = res.room; renderBoardStage(stage, game, isOnline); }
      });
      const openDare = document.getElementById('btnOpenArenaDare');
      if (openDare) openDare.onclick = () => {
        document.querySelector('.dock-item[data-tab="play"]').click();
        if (isOnline && r.punishment) renderTaskOnStage({ id: null, kind: 'dare', text: r.punishment, twist: 'Наказание дуэли' });
        else drawTask('dare');
      };

    } else if (game === 'reflex') {
      if (!state.reflexScores) state.reflexScores = { p1: 0, p2: 0, best: null };
      let stateR = 'idle', t0 = 0, timer = null;
      const sc = state.reflexScores;
      stage.innerHTML = `
        <div class="mines-hud">
          <span class="turn-pill p1">И1: ${sc.p1}</span>
          <span class="caption tabular">${sc.best ? `Рекорд: ${sc.best} мс` : 'Реакция'}</span>
          <span class="turn-pill p2">И2: ${sc.p2}</span>
        </div>
        <div class="reflex-split">
          <button class="reflex-orb p1" id="refP1" type="button">Игрок 1</button>
          <button class="pill-chip accent" id="btnStartReflex" type="button" style="align-self:center">Старт дуэли</button>
          <button class="reflex-orb" id="refP2" type="button">Игрок 2</button>
        </div>`;
      const p1 = document.getElementById('refP1'), p2 = document.getElementById('refP2'), startBtn = document.getElementById('btnStartReflex');
      const handleTap = (who) => {
        if (stateR === 'wait') {
          clearTimeout(timer); stateR = 'idle'; SoundFX.explosion();
          p1.className = 'reflex-orb p1'; p2.className = 'reflex-orb';
          p1.textContent = 'Игрок 1'; p2.textContent = 'Игрок 2';
          startBtn.textContent = `Фальстарт Игрок ${who}! Повторить`;
          showToast(`Фальстарт Игрок ${who}! Тянет Действие`);
        } else if (stateR === 'go') {
          const ms = Math.round(performance.now() - t0); stateR = 'idle'; SoundFX.win();
          if (who === 1) sc.p1 += 1; else sc.p2 += 1;
          if (!sc.best || ms < sc.best) sc.best = ms;
          renderBoardStage(stage, game, false);
        }
      };
      p1.onclick = () => handleTap(1);
      p2.onclick = () => handleTap(2);
      startBtn.onclick = () => {
        if (stateR === 'wait') return;
        SoundFX.tap(); stateR = 'wait';
        p1.className = 'reflex-orb p1'; p2.className = 'reflex-orb';
        p1.textContent = 'Жди вспышку...'; p2.textContent = 'Жди вспышку...';
        startBtn.textContent = 'Приготовьтесь...';
        timer = setTimeout(() => {
          stateR = 'go'; t0 = performance.now();
          p1.className = 'reflex-orb p1 flash'; p2.className = 'reflex-orb flash';
          p1.textContent = 'ЖМИ!'; p2.textContent = 'ЖМИ!'; SoundFX.tap();
        }, 1400 + Math.random() * 2400);
      };

    } else if (game === 'desire') {
      api(`/api/desire/cards?user_id=${UID}`).then((res) => {
        const cards = res.cards || [];
        let idx = 0, p1 = new Set(), p2 = new Set(), player = 1, handoff = false;
        const draw = () => {
          if (handoff) {
            stage.innerHTML = `<div class="center-text" style="padding:28px 6px">
              <h3 class="screen-title">Передай телефон Партнёру 2</h3>
              <p class="caption">Ответы скрыты до финала.</p>
              <button class="btn-primary-pill" id="btnNextP2" style="margin-top:14px" type="button">Я Партнёр 2 — начать</button>
            </div>`;
            document.getElementById('btnNextP2').onclick = () => { handoff = false; SoundFX.tap(); draw(); };
            return;
          }
          if (idx >= cards.length && player === 1) { player = 2; idx = 0; handoff = true; draw(); return; }
          if (idx >= cards.length && player === 2) {
            const matches = cards.filter((c) => p1.has(c.id) && p2.has(c.id));
            stage.innerHTML = `<h3 class="screen-title center-text">Совпадения (${matches.length})</h3>
              <div class="editorial-stream">${matches.length ? matches.map((m) => `<div class="open-row">${m.text}</div>`).join('') : '<div class="caption center-text">Пока совпадений нет</div>'}</div>
              ${!state.profile?.vip ? `<button class="btn-primary-pill" id="btnUnlockDesire" style="margin-top:14px" type="button">Открыть пакет 18+ — 29 ⭐</button>` : ''}`;
            const ub = document.getElementById('btnUnlockDesire');
            if (ub) ub.onclick = () => openStarInvoice('desire_29');
            return;
          }
          const c = cards[idx];
          stage.innerHTML = `<p class="caption center-text">Игрок ${player} · ${idx + 1}/${cards.length}</p>
            <div style="padding:24px 6px;text-align:center"><p class="stage-prompt" style="font-size:21px">${c.text}</p></div>
            <div class="orbit-primary">
              <button class="pill-action truth" id="dYes" type="button">Да</button>
              <button class="pill-action dare" id="dNo" type="button">Нет</button>
            </div>`;
          document.getElementById('dYes').onclick = () => { (player === 1 ? p1 : p2).add(c.id); idx++; SoundFX.tap(); draw(); };
          document.getElementById('dNo').onclick = () => { idx++; SoundFX.tap(); draw(); };
        };
        draw();
      });

    } else if (game === 'quiz') {
      const packs = [
        { id: 'quiz_movies', label: 'Кино' },
        { id: 'quiz_games', label: 'Игры · 350 SC' },
        { id: 'quiz_psych', label: 'Психология · 500 SC' },
        { id: 'quiz_music', label: 'Музыка · 400 SC' },
        { id: 'quiz_spicy', label: '18+ Факты' },
      ];
      api(`/api/quiz/pack?pack=${state.activeQuizPack}&user_id=${UID}`).then((res) => {
        const packBar = `<div class="game-pills">${packs.map((p) => `<button class="pill-chip ${state.activeQuizPack === p.id ? 'active' : ''}" data-qp="${p.id}" type="button">${p.label}</button>`).join('')}</div>`;
        if (res.locked) {
          stage.innerHTML = `${packBar}<div class="center-text" style="padding:24px 8px">
            <h3 class="screen-title">${res.title}</h3>
            <p class="caption">Открывается за ${res.cost_sc} SC или через VIP.</p>
            <button class="btn-primary-pill" id="btnBuyQuizPack" style="margin-top:14px" type="button">Открыть за ${res.cost_sc} SC</button>
          </div>`;
          stage.querySelectorAll('[data-qp]').forEach((b) => b.onclick = () => { state.activeQuizPack = b.dataset.qp; renderOfflineGame(); });
          document.getElementById('btnBuyQuizPack').onclick = () => window._buySC(`quiz:${state.activeQuizPack}`);
          return;
        }
        const items = res.items || [];
        let idx = 0;
        const draw = () => {
          const item = items[idx % items.length];
          if (!item) return;
          stage.innerHTML = `${packBar}
            <p class="caption center-text">${res.title} · ${(idx % items.length) + 1}/${items.length}</p>
            <div style="padding:16px 4px;text-align:center"><p class="stage-prompt" style="font-size:20px">${item.q}</p></div>
            <div class="onboard-pills">${item.options.map((o, oi) => `<button class="btn-ghost-pill q-opt" data-oi="${oi}" type="button">${o}</button>`).join('')}</div>`;
          stage.querySelectorAll('[data-qp]').forEach((b) => b.onclick = () => { state.activeQuizPack = b.dataset.qp; renderOfflineGame(); });
          stage.querySelectorAll('.q-opt').forEach((b) => b.onclick = () => {
            if (+b.dataset.oi === item.answer) {
              SoundFX.win(); showToast('Верно! ' + (item.fact || ''));
              idx++; draw();
            } else {
              SoundFX.explosion(); showToast('Ошибка! Наказание на экране');
              idx++;
              document.querySelector('.dock-item[data-tab="play"]').click();
              document.querySelector('#playModeSwitch .seg-btn[data-mode="couple"]')?.click();
              drawTask('dare');
            }
          });
        };
        draw();
      });
    }
  }

  function renderOfflineGame() {
    const stage = document.getElementById('offlineArenaStage');
    if (stage) renderBoardStage(stage, state.offlineGame || 'mines', false);
  }

  function renderArenaGame(fromPoll = false) {
    const stage = document.getElementById('arenaStage');
    if (!stage) return;
    if (!state.roomCode || !state.localRoom) {
      stage.innerHTML = `<div class="center-text" style="padding:26px 8px">
        <p class="caption">Нажми «Найти игрока» для подбора 1v1, «Комната с другом» или «Быстрый матч с ботом» выше.</p>
      </div>`;
      return;
    }
    renderBoardStage(stage, state.arenaGame || 'tod', true, fromPoll);
  }

  // --- Club Tab (Wheel + Confessions + Compat + League) ---
  document.querySelectorAll('#clubSubSwitch .seg-btn').forEach((b) => {
    b.addEventListener('click', () => {
      SoundFX.select();
      document.querySelectorAll('#clubSubSwitch .seg-btn').forEach((x) => x.classList.toggle('active', x === b));
      document.querySelectorAll('#tab-club .sub-view').forEach((v) => v.classList.toggle('active', v.id === `club-${b.dataset.sub}`));
      if (b.dataset.sub === 'compat') renderCompatQuiz();
      if (b.dataset.sub === 'confessions' || b.dataset.sub === 'league') loadSocial();
    });
  });

  document.getElementById('btnNewConfession').onclick = () => { SoundFX.tap(); document.getElementById('confessionSheet').classList.remove('hidden'); };
  document.getElementById('btnCloseConf').onclick = () => document.getElementById('confessionSheet').classList.add('hidden');
  document.getElementById('btnSubmitConfession').onclick = async () => {
    const text = document.getElementById('confessionInput').value.trim();
    if (text.length < 10) return showToast('Минимум 10 символов');
    const res = await api('/api/confessions', { method: 'POST', body: JSON.stringify({ user_id: UID, name: UNAME, text }) });
    if (res.ok) {
      SoundFX.win();
      document.getElementById('confessionInput').value = '';
      document.getElementById('confessionSheet').classList.add('hidden');
      showToast('Опубликовано! +5 SC');
      loadSocial();
    } else showToast(res.error || 'Откройте в Telegram');
  };

  async function loadSocial() {
    try {
      const [conf, league] = await Promise.all([api(`/api/confessions?user_id=${UID}`), api('/api/league')]);
      const cList = document.getElementById('confessionsList');
      cList.innerHTML = (conf.items || []).slice(0, 15).map((c) => `
        <div>
          <div class="row-title" style="font-size:15px">${c.text}</div>
          <div class="rx-row">
            <div class="rx-group">
              <button class="rx-pill" data-cid="${c.id}" data-rx="fire" type="button">🔥 ${c.fire || 0}</button>
              <button class="rx-pill" data-cid="${c.id}" data-rx="heart" type="button">❤️ ${c.heart || 0}</button>
              <button class="rx-pill" data-cid="${c.id}" data-rx="shock" type="button">😳 ${c.shock || 0}</button>
            </div>
            <button class="caption" data-report="${c.id}" type="button">Жалоба</button>
          </div>
        </div>`).join('') || '<div class="caption">Пока нет признаний</div>';

      cList.querySelectorAll('[data-rx]').forEach((b) => b.onclick = async () => {
        SoundFX.tap();
        const res = await api('/api/confessions/react', { method: 'POST', body: JSON.stringify({ user_id: UID, id: +b.dataset.cid, reaction: b.dataset.rx }) });
        if (res.ok) loadSocial();
      });
      cList.querySelectorAll('[data-report]').forEach((b) => b.onclick = async () => {
        await api('/api/confessions/report', { method: 'POST', body: JSON.stringify({ user_id: UID, id: +b.dataset.report }) });
        showToast('Жалоба отправлена');
      });

      document.getElementById('leagueList').innerHTML = (league.league || []).map((u) => `
        <div class="open-row">
          <div><strong>#${u.rank} ${u.name}</strong> <span class="caption">${u.title}</span></div>
          <span class="tabular caption">${u.weekly_xp} XP · ${u.division}</span>
        </div>`).join('') || '<div class="caption">Лига формируется</div>';
    } catch {}
  }

  let compatQuestions = [];
  async function renderCompatQuiz() {
    const area = document.getElementById('compatArea');
    if (!compatQuestions.length) {
      try { compatQuestions = (await api('/api/compat')).questions || []; } catch { compatQuestions = []; }
    }
    let step = 0, name1 = UNAME, name2 = 'Партнёр', ans1 = [], ans2 = [], pTurn = 1;
    const draw = () => {
      if (step === 0) {
        area.innerHTML = `
          <div class="onboard-pills">
            <input id="cName1" class="pill-input" value="${name1}" placeholder="Твоё имя" />
            <input id="cName2" class="pill-input" value="" placeholder="Имя партнёра" />
            <button class="btn-primary-pill" id="btnCompatGo" type="button">Начать тест (5 вопросов)</button>
          </div>`;
        document.getElementById('btnCompatGo').onclick = () => {
          name1 = document.getElementById('cName1').value.trim() || 'Игрок 1';
          name2 = document.getElementById('cName2').value.trim() || 'Партнёр';
          step = 1; SoundFX.tap(); draw();
        };
        return;
      }
      const qIdx = step - 1;
      if (qIdx >= compatQuestions.length) {
        if (pTurn === 1) {
          pTurn = 2; step = 1;
          area.innerHTML = `<div class="center-text" style="padding:20px 8px">
            <h3 class="screen-title">Передай телефон: ${name2}</h3>
            <p class="caption">Ответь на те же 5 вопросов честно.</p>
            <button class="btn-primary-pill" id="btnCompatP2" style="margin-top:14px" type="button">Продолжить</button>
          </div>`;
          document.getElementById('btnCompatP2').onclick = () => { SoundFX.tap(); draw(); };
          return;
        }
        api('/api/compat', {
          method: 'POST',
          body: JSON.stringify({ user_id: UID, mode: 'local', name1, name2, answers1: ans1, answers2: ans2 }),
        }).then((res) => {
          const pct = res.score_pct ?? 84;
          area.innerHTML = `
            <div class="compat-box">
              <svg class="compat-ring" viewBox="0 0 120 120"><circle cx="60" cy="60" r="52" class="ring-bg"/><circle cx="60" cy="60" r="52" class="ring-fg" id="compatCircle"/></svg>
              <div class="compat-pct tabular">${pct}%</div>
            </div>
            <h3 class="screen-title center-text">${name1} + ${name2}</h3>
            <p class="caption center-text">${res.verdict || 'Отличная химия!'}</p>
            <button class="btn-ghost-pill liquid-glass" id="btnShareCompat" style="margin-top:14px" type="button">Поделиться результатом</button>`;
          setTimeout(() => { document.getElementById('compatCircle').style.strokeDashoffset = 327 - (327 * pct) / 100; }, 50);
          document.getElementById('btnShareCompat').onclick = () => shareCardToStory('Совместимость Spark', `${name1} + ${name2} = ${pct}% совместимости! ${res.verdict || ''}`, 'SPARK · СОВМЕСТИМОСТЬ');
        });
        return;
      }
      const q = compatQuestions[qIdx];
      area.innerHTML = `<p class="caption center-text">${pTurn === 1 ? name1 : name2} · ${step}/${compatQuestions.length}</p>
        <div style="padding:18px 4px;text-align:center"><p class="stage-prompt" style="font-size:20px">${q.q}</p></div>
        <div class="onboard-pills">${(q.options || ['Да', 'Нет']).map((o, oi) => `<button class="btn-ghost-pill liquid-glass c-opt" data-oi="${oi}" type="button">${o}</button>`).join('')}</div>`;
      area.querySelectorAll('.c-opt').forEach((b) => b.onclick = () => {
        (pTurn === 1 ? ans1 : ans2).push(+b.dataset.oi);
        step++; SoundFX.tap(); draw();
      });
    };
    draw();
  }

  document.getElementById('btnFreezeStreak').addEventListener('click', () => openStarInvoice('streak_freeze_12'));

  // Wheel & Streak Orbs
  const WHEEL_WEDGES = [25, 50, 75, 100, 150, 250];
  (function buildWheelSvg() {
    const g = document.getElementById('wheelSegments');
    if (!g) return;
    const grads = [
      ['#2563EB', '#0EA5E9'],
      ['#151722', '#262A3E'],
      ['#E11D48', '#F97316'],
      ['#047857', '#10B981'],
      ['#0284C7', '#38BDF8'],
      ['#B45309', '#F59E0B'],
    ];
    let defs = '<defs>';
    grads.forEach(([c1, c2], idx) => {
      defs += `<linearGradient id="wg${idx}" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="${c1}"/><stop offset="100%" stop-color="${c2}"/></linearGradient>`;
    });
    defs += '</defs>';
    let html = defs;
    for (let i = 0; i < 6; i++) {
      const a0 = (i * 60 - 90) * Math.PI / 180;
      const a1 = ((i + 1) * 60 - 90) * Math.PI / 180;
      const x1 = 100 + 92 * Math.cos(a0), y1 = 100 + 92 * Math.sin(a0);
      const x2 = 100 + 92 * Math.cos(a1), y2 = 100 + 92 * Math.sin(a1);
      const amid = ((i * 60 + 30) - 90) * Math.PI / 180;
      const tx = 100 + 62 * Math.cos(amid), ty = 100 + 62 * Math.sin(amid);
      const rot = i * 60 + 30;
      html += `<path d="M100,100 L${x1},${y1} A92,92 0 0,1 ${x2},${y2} Z" fill="url(#wg${i})" stroke="rgba(255,255,255,0.28)" stroke-width="1.2"/>`;
      html += `<text x="${tx}" y="${ty}" fill="#FFFFFF" font-size="13" font-weight="800" text-anchor="middle" dominant-baseline="middle" transform="rotate(${rot} ${tx} ${ty})">+${WHEEL_WEDGES[i]}</text>`;
    }
    html += `<circle cx="100" cy="100" r="95" fill="none" stroke="rgba(255,255,255,0.20)" stroke-width="1.5"/>`;
    for (let d = 0; d < 12; d++) {
      const ang = (d * 30 - 90) * Math.PI / 180;
      const dx = 100 + 95 * Math.cos(ang), dy = 100 + 95 * Math.sin(ang);
      html += `<circle cx="${dx}" cy="${dy}" r="2.2" fill="${d % 2 === 0 ? '#FBBF24' : '#FFFFFF'}" opacity="0.9"/>`;
    }
    g.innerHTML = html;
  })();

  function renderStreakStrip(streak) {
    const el = document.getElementById('streakStrip');
    if (!el) return;
    el.innerHTML = Array.from({ length: 7 }, (_, i) => `<div class="streak-orb ${i < (streak % 7 || (streak > 0 ? 7 : 0)) ? 'done' : ''}">${i + 1}</div>`).join('');
  }

  document.getElementById('btnSpinWheel').addEventListener('click', async () => {
    if (state.wheelSpinning) return;
    SoundFX.tap(); state.wheelSpinning = true;
    try {
      const res = await api('/api/wheel', { method: 'POST', body: JSON.stringify({ user_id: UID, name: UNAME, extra_paid: false }) });
      if (!res.ok) { state.wheelSpinning = false; return showToast(res.error || 'Колесо уже крутили сегодня'); }
      const targetAngle = 360 - (res.wedge_index * 60 + 30);
      state.wheelDeg = state.wheelDeg - (state.wheelDeg % 360) + 1440 + targetAngle;
      document.getElementById('wheelSvg').style.transform = `rotate(${state.wheelDeg}deg)`;
      setTimeout(() => {
        state.wheelSpinning = false; SoundFX.win();
        if (res.profile) applyProfile(res.profile);
        showToast(`Выигрыш: +${res.prize} SC!`);
      }, 4250);
    } catch { state.wheelSpinning = false; showToast('Ошибка вращения'); }
  });

  document.getElementById('btnDailyBonus').addEventListener('click', async () => {
    SoundFX.tap();
    const res = await api('/api/bonus', { method: 'POST', body: JSON.stringify({ user_id: UID, name: UNAME }) });
    if (res.ok) { SoundFX.win(); showToast(`+${res.reward} SC начислено!`); loadProfile(); }
    else showToast(res.error || 'Бонус уже забран сегодня');
  });
  document.getElementById('btnExtraSpin').addEventListener('click', () => openStarInvoice('spin_9'));
  document.getElementById('btnShareRef').addEventListener('click', () => {
    const link = state.profile?.ref_link || `https://t.me/${state.profile?.bot_username || 'pravda_deistvie_game_bot'}`;
    const url = `https://t.me/share/url?url=${encodeURIComponent(link)}&text=${encodeURIComponent('Заходи в Spark — Правда или Действие и Искры-Мины!')}`;
    if (tg?.openTelegramLink) tg.openTelegramLink(url); else window.open(url, '_blank');
  });

  // --- VIP & Borderless Segmented Shop ---
  document.querySelectorAll('#vipPlansList .radio-row').forEach((r) => {
    r.addEventListener('click', () => {
      SoundFX.select();
      document.querySelectorAll('#vipPlansList .radio-row').forEach((x) => x.classList.toggle('selected', x === r));
      state.selectedPlan = r.dataset.plan;
      state.selectedPrice = r.dataset.price;
      document.getElementById('btnBuyVip').textContent = `Открыть VIP — ${Number(state.selectedPrice).toLocaleString('ru-RU')} ⭐`;
    });
  });

  document.getElementById('btnBuyVip').addEventListener('click', () => openStarInvoice(state.selectedPlan));
  document.getElementById('btnTrialVip').addEventListener('click', () => window._buySC('vip_day'));

  document.querySelectorAll('#shopCatSwitch .seg-btn').forEach((b) => {
    b.onclick = () => {
      SoundFX.select();
      document.querySelectorAll('#shopCatSwitch .seg-btn').forEach((x) => x.classList.toggle('active', x === b));
      state.shopCat = b.dataset.scat;
      renderShopShelf();
    };
  });

  function renderShopShelf() {
    const list = document.getElementById('shopShelfList');
    if (!list) return;
    const unlockedDecks = state.profile?.unlocked_decks || [];
    const unlockedQuizzes = state.profile?.unlocked_quizzes || ['quiz_movies'];
    const uTitles = state.profile?.unlocked_titles || ['spark'];
    const shields = state.profile?.inventory?.shields || 0;

    if (state.shopCat === 'decks') {
      list.innerHTML = DECKS.filter((d) => d.sc).map((d) => {
        const owned = unlockedDecks.includes(d.id);
        return `<div class="open-row"><div><div class="row-title">${d.label}</div><div class="caption">Эксклюзивная колода</div></div><button class="pill-chip liquid-glass ${owned ? '' : 'accent'}" onclick="window._buySC('deck:${d.id}')">${owned ? 'Открыто ✓' : d.sc + ' SC'}</button></div>`;
      }).join('');
    } else if (state.shopCat === 'titles') {
      const titles = [
        { id: 'spark', name: '⚡ Искра', cost: 0 },
        { id: 'night_predator', name: '🕶 Ночной хищник', cost: 500 },
        { id: 'party_soul', name: '🥂 Душа компании', cost: 800 },
        { id: 'no_brakes', name: '😈 Без тормозов', cost: 1200 },
        { id: 'spark_lord', name: '⚡ Повелитель искр', cost: 2000 },
        { id: 'obsidian_vip', name: '🖤 Обсидиановый VIP', cost: 3500 },
        { id: 'spark_legend', name: '🌟 Легенда Spark', cost: 5000 },
      ];
      list.innerHTML = titles.map((t) => {
        const owned = uTitles.includes(t.id) || t.cost === 0;
        const equipped = state.profile?.active_title === t.name;
        return `<div class="open-row"><div><div class="row-title">${t.name}</div></div><button class="pill-chip liquid-glass ${owned ? '' : 'accent'}" onclick="window._buySC('${owned ? 'equip_title:' : 'title:'}${t.id}')">${equipped ? 'Надет ✓' : (owned ? 'Надеть' : t.cost + ' SC')}</button></div>`;
      }).join('');
    } else if (state.shopCat === 'powerups') {
      list.innerHTML = [
        `<div class="open-row"><div><div class="row-title">Щит от наказания (есть: ${shields})</div><div class="caption">За SCoins</div></div><button class="pill-chip accent liquid-glass" onclick="window._buySC('bailout_sc')">600 SC</button></div>`,
        `<div class="open-row"><div><div class="row-title">Щит от наказания (Stars)</div><div class="caption">Мгновенно</div></div><button class="pill-chip liquid-glass" onclick="window._buyStar('bailout_15')">15 ⭐</button></div>`,
        `<div class="open-row"><div><div class="row-title">Зеркало сопернику</div><div class="caption">Перевод задания</div></div><button class="pill-chip liquid-glass" onclick="window._buyStar('reverse_25')">25 ⭐</button></div>`,
        `<div class="open-row"><div><div class="row-title">Сброс штрафов</div><div class="caption">Очистить статистику</div></div><button class="pill-chip accent liquid-glass" onclick="window._buySC('unpenalty')">300 SC</button></div>`,
      ].join('');
    } else if (state.shopCat === 'quizzes') {
      const qPacks = [
        { id: 'quiz_games', name: 'Игры и Киберспорт', cost: 350 },
        { id: 'quiz_music', name: 'Музыка и Тренды', cost: 400 },
        { id: 'quiz_psych', name: 'Каверзные и Психология', cost: 500 },
        { id: 'quiz_spicy', name: 'Пикантные факты 18+', cost: 800 },
      ];
      list.innerHTML = qPacks.map((q) => {
        const owned = unlockedQuizzes.includes(q.id);
        return `<div class="open-row"><div><div class="row-title">${q.name}</div><div class="caption">Пакет для Арены</div></div><button class="pill-chip liquid-glass ${owned ? '' : 'accent'}" onclick="window._buySC('quiz:${q.id}')">${owned ? 'Открыто ✓' : q.cost + ' SC'}</button></div>`;
      }).join('');
    }
  }

  window._buyStar = (plan) => openStarInvoice(plan);
  window._buySC = async (itemKey) => {
    SoundFX.tap();
    const res = await api('/api/shop', { method: 'POST', body: JSON.stringify({ user_id: UID, name: UNAME, item_key: itemKey }) });
    if (res.ok) {
      SoundFX.win();
      if (res.profile) applyProfile(res.profile);
      showToast('Готово!');
    } else showToast(res.error || res.reason || 'Недостаточно SCoins');
  };

  // --- 3-Second Onboarding ---
  if (!localStorage.getItem('spark_onboarded')) {
    document.getElementById('onboardingSheet').classList.remove('hidden');
    document.querySelectorAll('.onboard-btn').forEach((b) => {
      b.addEventListener('click', () => {
        SoundFX.win();
        localStorage.setItem('spark_onboarded', '1');
        document.getElementById('onboardingSheet').classList.add('hidden');
        const mode = b.dataset.ob;
        showToast('Добро пожаловать! +100 SC');
        if (mode === 'online') {
          document.querySelector('.dock-item[data-tab="arena"]').click();
        } else {
          state.playMode = mode;
          document.querySelectorAll('#playModeSwitch .seg-btn').forEach((x) => x.classList.toggle('active', x.dataset.mode === mode));
          state.activeDeck = mode === 'party' ? 'party' : 'romantic';
          renderPartyBar();
          renderDecks();
          setPlayCardVisible(false);
        }
      });
    });
  }

  // Deep-link ?startapp=room_...
  const startParam = tg?.initDataUnsafe?.start_param || new URLSearchParams(location.search).get('startapp') || '';
  if (startParam.startsWith('room_')) {
    const code = startParam.replace('room_', '').toUpperCase();
    document.querySelector('.dock-item[data-tab="arena"]').click();
    document.getElementById('joinCodeInput').value = code;
    document.getElementById('btnJoinRoom').click();
  }

  trackEvent('app_open');
  loadProfile();
  setPlayCardVisible(false);
  warmDeckBuffer();
})();
