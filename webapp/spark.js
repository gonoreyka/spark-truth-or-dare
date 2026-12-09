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

  const SKINS = [
    { id: 'imp_classic', name: 'Чертёнок Огонь', desc: 'Классический пиксельный талисман', cost: 0 },
    { id: 'cyber_arcade', name: 'Кибер-Аркада', desc: 'Электрик-визор и неон-звёзды', cost: 500 },
    { id: 'ice_pixel', name: 'Ледяной Пиксель', desc: 'Морозный чертёнок и снежные искры', cost: 800 },
    { id: 'gold_king', name: 'Золотой Король', desc: 'Королевское золото и салют', cost: 1200 },
    { id: 'lava_hardcore', name: 'Лава-Хардкор', desc: 'Вулканический стиль 18+', cost: 1500 },
    { id: 'pixel_rave', name: 'Пиксель-Рейв', desc: 'Кислотные очки и взрыв конфетти', cost: 2000 },
  ];

  const WINS_4X4 = [
    [0, 1, 2, 3], [4, 5, 6, 7], [8, 9, 10, 11], [12, 13, 14, 15],
    [0, 4, 8, 12], [1, 5, 9, 13], [2, 6, 10, 14], [3, 7, 11, 15],
    [0, 5, 10, 15], [3, 6, 9, 12],
  ];

  const state = {
    theme: localStorage.getItem('spark_theme') || 'dark',
    lang: localStorage.getItem('spark_lang') || 'ru',
    skin: localStorage.getItem('spark_skin') || 'imp_classic',
    profile: null,
    activeDeck: 'classic',
    playMode: 'couple',
    arenaGame: 'tod',
    offlineGame: 'mines',
    minesCount: 3,
    roomCode: null,
    roomPoll: null,
    matchPoll: null,
    localRoom: null,
    activeDockIdx: 0,
    selectedPlan: 'year',
    selectedPrice: 1499,
    currentTask: null,
    taskTimer: null,
    muted: localStorage.getItem('spark_muted') === '1',
    wheelDeg: 0,
    wheelSpinning: false,
    pendingTrapText: '',
    activeQuizPack: 'quiz_movies',
    shopCat: 'skins',
    combo: 0,
    party: { players: ['Игрок 1', 'Игрок 2', 'Игрок 3'], idx: 0, stats: {} },
  };

  // --- 2D Pixel Imp Mascot ("Чертёнок") Sprite Builder ---
  function renderPixelImpSvg(skinId = 'imp_classic', isVip = false, size = 76) {
    const palettes = {
      imp_classic: { body: '#ef4444', shade: '#b91c1c', wing: '#991b1b', horn: '#facc15', eye: '#fef08a', flame: '#fb923c', visor: '' },
      cyber_arcade: { body: '#2563eb', shade: '#1e40af', wing: '#1d4ed8', horn: '#38bdf8', eye: '#a5f3fc', flame: '#22d3ee', visor: '#0ea5e9' },
      ice_pixel: { body: '#38bdf8', shade: '#0284c7', wing: '#0369a1', horn: '#e0f2fe', eye: '#ffffff', flame: '#bae6fd', visor: '' },
      gold_king: { body: '#f59e0b', shade: '#b45309', wing: '#92400e', horn: '#fef08a', eye: '#ffffff', flame: '#fde047', visor: '' },
      lava_hardcore: { body: '#dc2626', shade: '#7f1d1d', wing: '#450a0a', horn: '#fb923c', eye: '#fde047', flame: '#f97316', visor: '' },
      pixel_rave: { body: '#16a34a', shade: '#14532d', wing: '#166534', horn: '#84cc16', eye: '#fef08a', flame: '#fb7185', visor: '#ec4899' },
    };
    const p = palettes[skinId] || palettes.imp_classic;
    const crown = isVip
      ? `<rect x="6" y="0" width="2" height="2" fill="#facc15"/><rect x="9" y="0" width="2" height="2" fill="#fde047"/><rect x="12" y="0" width="2" height="2" fill="#facc15"/><rect x="6" y="2" width="8" height="2" fill="#f59e0b"/>`
      : '';
    const eyes = p.visor
      ? `<rect x="6" y="7" width="8" height="2" fill="${p.visor}"/><rect x="7" y="7" width="2" height="1" fill="${p.eye}"/><rect x="11" y="7" width="2" height="1" fill="${p.eye}"/>`
      : `<rect x="7" y="7" width="2" height="2" fill="#0f172a"/><rect x="11" y="7" width="2" height="2" fill="#0f172a"/><rect x="7" y="7" width="1" height="1" fill="${p.eye}"/><rect x="11" y="7" width="1" height="1" fill="${p.eye}"/>`;

    return `<svg width="${size}" height="${size}" viewBox="0 0 20 20" shape-rendering="crispEdges" aria-hidden="true">
      ${crown}
      <rect x="4" y="2" width="2" height="3" fill="${p.horn}"/>
      <rect x="14" y="2" width="2" height="3" fill="${p.horn}"/>
      <rect x="3" y="8" width="2" height="4" fill="${p.wing}"/>
      <rect x="15" y="8" width="2" height="4" fill="${p.wing}"/>
      <rect x="5" y="4" width="10" height="7" fill="${p.body}"/>
      <rect x="6" y="3" width="8" height="2" fill="${p.body}"/>
      <rect x="5" y="9" width="10" height="2" fill="${p.shade}"/>
      ${eyes}
      <rect x="8" y="10" width="4" height="1" fill="#ffffff"/>
      <rect x="9" y="10" width="2" height="1" fill="#0f172a"/>
      <rect x="6" y="11" width="8" height="5" fill="${p.shade}"/>
      <rect x="7" y="12" width="6" height="3" fill="${p.flame}"/>
      <rect x="7" y="16" width="2" height="2" fill="${p.body}"/>
      <rect x="11" y="16" width="2" height="2" fill="${p.body}"/>
      <rect x="15" y="14" width="2" height="2" fill="${p.horn}"/>
      <rect x="17" y="12" width="2" height="2" fill="${p.flame}"/>
    </svg>`;
  }

  function applySkin(skinId) {
    state.skin = skinId || 'imp_classic';
    document.body.dataset.skin = state.skin;
    localStorage.setItem('spark_skin', state.skin);
    const vip = !!state.profile?.vip;
    const heroSlot = document.getElementById('heroImpMascot');
    const profSlot = document.getElementById('profImpMascot');
    const dareSlot = document.getElementById('dareSpriteSlot');
    const topAvatar = document.getElementById('avatarInitial');
    if (heroSlot) heroSlot.innerHTML = renderPixelImpSvg(state.skin, vip, 84);
    if (profSlot) profSlot.innerHTML = renderPixelImpSvg(state.skin, vip, 94);
    if (dareSlot) dareSlot.innerHTML = renderPixelImpSvg('lava_hardcore', false, 64);
    if (topAvatar) topAvatar.innerHTML = renderPixelImpSvg(state.skin, vip, 28);
  }

  // --- Fullscreen Canvas 2D Pixel Particle Engine ---
  const PixelFX = (() => {
    const canvas = document.getElementById('pixelFxCanvas');
    const ctx = canvas?.getContext('2d');
    let W = 390, H = 844;
    const stars = [];
    const parts = [];
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    function resize() {
      if (!canvas) return;
      W = window.innerWidth || 390;
      H = window.innerHeight || 844;
      canvas.width = W;
      canvas.height = H;
      if (!stars.length) {
        for (let i = 0; i < 34; i++) {
          stars.push({
            x: Math.random() * W,
            y: Math.random() * H,
            s: Math.random() < 0.7 ? 2 : 3,
            p: Math.random() * 6.28,
            sp: 0.015 + Math.random() * 0.02,
          });
        }
      }
    }
    resize();
    window.addEventListener('resize', resize);

    function skinColors() {
      const map = {
        imp_classic: ['#38bdf8', '#ef4444', '#facc15', '#4ade80'],
        cyber_arcade: ['#22d3ee', '#3b82f6', '#fde047', '#f43f5e'],
        ice_pixel: ['#bae6fd', '#38bdf8', '#ffffff', '#818cf8'],
        gold_king: ['#fde047', '#f59e0b', '#ffffff', '#fb923c'],
        lava_hardcore: ['#ef4444', '#f97316', '#fde047', '#fb7185'],
        pixel_rave: ['#84cc16', '#38bdf8', '#fb7185', '#fde047'],
      };
      return map[state.skin] || map.imp_classic;
    }

    function spawn(x, y, count, colors, speed = 5) {
      if (reduced || !ctx) return;
      for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = (0.4 + Math.random()) * speed;
        parts.push({
          x: x ?? W / 2,
          y: y ?? H * 0.45,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 2.2,
          g: 0.14,
          s: Math.random() < 0.5 ? 5 : 7,
          life: 45 + Math.random() * 25,
          c: colors[i % colors.length],
        });
      }
    }

    function loop() {
      if (!ctx) return;
      ctx.clearRect(0, 0, W, H);
      const isLight = state.theme === 'light';
      const cols = skinColors();
      for (let i = 0; i < stars.length; i++) {
        const st = stars[i];
        st.p += st.sp;
        const a = 0.18 + 0.32 * Math.sin(st.p);
        ctx.fillStyle = isLight ? `rgba(37,99,235,${a * 0.6})` : `rgba(248,250,252,${a})`;
        ctx.fillRect(Math.round(st.x), Math.round(st.y), st.s, st.s);
      }
      for (let i = parts.length - 1; i >= 0; i--) {
        const q = parts[i];
        q.x += q.vx;
        q.y += q.vy;
        q.vy += q.g;
        q.life -= 1;
        if (q.life <= 0) {
          parts.splice(i, 1);
          continue;
        }
        ctx.globalAlpha = Math.min(1, q.life / 20);
        ctx.fillStyle = q.c;
        ctx.fillRect(Math.round(q.x), Math.round(q.y), q.s, q.s);
      }
      ctx.globalAlpha = 1;
      requestAnimationFrame(loop);
    }
    if (!reduced) requestAnimationFrame(loop);

    return {
      confetti(x, y, n = 28) { spawn(x, y, n, skinColors(), 5.5); },
      explode(x, y) { spawn(x, y, 36, ['#ef4444', '#f97316', '#fde047', '#ffffff'], 6.5); },
      rave() {
        spawn(W * 0.25, H * 0.35, 32, ['#84cc16', '#38bdf8', '#fb7185', '#fde047'], 7);
        spawn(W * 0.75, H * 0.45, 32, ['#fde047', '#22d3ee', '#ef4444', '#4ade80'], 7);
      },
    };
  })();

  // --- Atmospheric Vibe & Theme ---
  function setVibe(vibe) {
    document.body.dataset.vibe = vibe || 'couple';
  }

  function applyTheme(t) {
    state.theme = t === 'light' ? 'light' : 'dark';
    document.documentElement.dataset.theme = state.theme;
    localStorage.setItem('spark_theme', state.theme);
    const lbl = document.getElementById('themeLabel');
    if (lbl) lbl.textContent = state.theme === 'light' ? 'Светлая 2D Пиксель' : 'Ночная 2D Пиксель';
    const bgHex = state.theme === 'light' ? '#EEF4FF' : '#070A18';
    document.documentElement.style.setProperty('--tg-theme-bg-color', bgHex);
    try {
      tg?.setHeaderColor?.(bgHex);
      tg?.setBackgroundColor?.(bgHex);
    } catch {}
  }
  applyTheme(state.theme);

  document.getElementById('btnTheme')?.addEventListener('click', () => {
    SoundFX.tap();
    applyTheme(state.theme === 'dark' ? 'light' : 'dark');
  });

  // --- Language Toggle (RU / EN) ---
  function updateLangLabel() {
    const lbl = document.getElementById('langLabel');
    if (lbl) lbl.textContent = state.lang.toUpperCase();
  }
  updateLangLabel();
  document.getElementById('btnLang')?.addEventListener('click', async () => {
    SoundFX.tap();
    state.lang = state.lang === 'ru' ? 'en' : 'ru';
    localStorage.setItem('spark_lang', state.lang);
    updateLangLabel();
    api('/api/lang', { method: 'POST', body: JSON.stringify({ user_id: UID, name: UNAME, lang: state.lang }) }).catch(() => {});
    warmDeckBuffer();
    if (document.getElementById('tab-play')?.classList.contains('has-active-card')) {
      drawTask(state.currentTask?.kind || 'truth');
    }
    showToast(state.lang === 'en' ? 'Language: English' : 'Язык: Русский');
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
    play(f1, f2, dur, vol = 0.04) {
      if (state.muted) return;
      try {
        const ctx = this.getCtx();
        if (!ctx) return;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'square';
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
    tap() { this.play(480, 220, 0.04, 0.035); tg?.HapticFeedback?.impactOccurred('light'); },
    select() { this.play(560, 340, 0.03, 0.03); tg?.HapticFeedback?.selectionChanged?.(); },
    safeStep(step = 0) { const f = 440 + step * 45; this.play(f, f * 1.25, 0.09, 0.045); tg?.HapticFeedback?.impactOccurred('medium'); },
    win() { this.play(587, 987, 0.16, 0.05); tg?.HapticFeedback?.notificationOccurred('success'); },
    explosion() { this.play(160, 44, 0.28, 0.08); tg?.HapticFeedback?.notificationOccurred('error'); },
  };

  function showToast(msg) {
    const el = document.getElementById('toast');
    if (!el) return;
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

  // --- Decks Catalog ---
  const DECK_SVGS = {
    spark: `<svg width="20" height="20" viewBox="0 0 16 16" shape-rendering="crispEdges" fill="currentColor"><rect x="8" y="1" width="4" height="2"/><rect x="6" y="3" width="4" height="2"/><rect x="4" y="5" width="8" height="2"/><rect x="7" y="7" width="4" height="2"/><rect x="5" y="9" width="4" height="2"/><rect x="4" y="11" width="2" height="3"/></svg>`,
    crown: `<svg width="20" height="20" viewBox="0 0 16 16" shape-rendering="crispEdges" fill="currentColor"><rect x="2" y="4" width="2" height="8"/><rect x="7" y="3" width="2" height="9"/><rect x="12" y="4" width="2" height="8"/><rect x="2" y="10" width="12" height="3"/></svg>`,
    flame: `<svg width="20" height="20" viewBox="0 0 16 16" shape-rendering="crispEdges" fill="currentColor"><rect x="7" y="2" width="2" height="2"/><rect x="5" y="4" width="6" height="3"/><rect x="4" y="7" width="8" height="5"/><rect x="6" y="12" width="4" height="2"/></svg>`,
    heart: `<svg width="20" height="20" viewBox="0 0 16 16" shape-rendering="crispEdges" fill="currentColor"><rect x="3" y="4" width="4" height="2"/><rect x="9" y="4" width="4" height="2"/><rect x="2" y="6" width="12" height="3"/><rect x="4" y="9" width="8" height="2"/><rect x="6" y="11" width="4" height="2"/></svg>`,
    chat: `<svg width="20" height="20" viewBox="0 0 16 16" shape-rendering="crispEdges" fill="currentColor"><rect x="2" y="3" width="12" height="8"/><rect x="4" y="11" width="2" height="2"/></svg>`,
    moon: `<svg width="20" height="20" viewBox="0 0 16 16" shape-rendering="crispEdges" fill="currentColor"><rect x="6" y="2" width="5" height="2"/><rect x="4" y="4" width="4" height="8"/><rect x="6" y="12" width="5" height="2"/></svg>`,
    eye: `<svg width="20" height="20" viewBox="0 0 16 16" shape-rendering="crispEdges" fill="currentColor"><rect x="3" y="6" width="10" height="4"/><rect x="6" y="4" width="4" height="8"/></svg>`,
    pen: `<svg width="20" height="20" viewBox="0 0 16 16" shape-rendering="crispEdges" fill="currentColor"><rect x="9" y="2" width="4" height="4"/><rect x="6" y="5" width="4" height="4"/><rect x="3" y="8" width="4" height="5"/></svg>`,
    star: `<svg width="20" height="20" viewBox="0 0 16 16" shape-rendering="crispEdges" fill="currentColor"><rect x="7" y="2" width="2" height="12"/><rect x="2" y="6" width="12" height="2"/><rect x="4" y="4" width="8" height="6"/></svg>`,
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

  // --- Profile Apply & Sync ---
  function applyProfile(p) {
    if (!p) return;
    state.profile = p;
    if (p.lang && !localStorage.getItem('spark_lang')) {
      state.lang = p.lang;
      updateLangLabel();
    }
    const cleanTitle = (p.active_title || p.title || 'Новичок').replace(/^🐣\s*/, '');
    document.getElementById('avatarRing')?.classList.toggle('vip', !!p.vip);
    document.getElementById('userName').textContent = UNAME;
    document.getElementById('userSub').textContent = p.vip
      ? `${p.vip_until || 'VIP 18+'} · Серия ${p.streak || 0}`
      : `Серия ${p.streak || 0} · ${cleanTitle}`;

    // Populate Profile Tab
    document.getElementById('profName').textContent = UNAME;
    document.getElementById('profTitle').textContent = cleanTitle;
    document.getElementById('profVipPill').textContent = p.vip ? (p.vip_until || 'VIP 18+') : 'Базовый';
    document.getElementById('profSC').textContent = (p.score ?? 0).toLocaleString('ru-RU');
    document.getElementById('profStreak').textContent = p.streak ?? 0;
    document.getElementById('profDuels').textContent = p.duels_won ?? 0;
    document.getElementById('profXP').textContent = p.weekly_xp ?? 0;

    const vipBanner = document.getElementById('vipStatusBanner');
    if (vipBanner) {
      vipBanner.classList.toggle('hidden', !p.vip);
      if (p.vip) vipBanner.textContent = p.vip_until || 'VIP 18+ Активен';
    }
    const pulseEl = document.getElementById('onlinePulseLabel');
    if (pulseEl && p.pulse) {
      pulseEl.textContent = `Онлайн: ${p.pulse.online_users ?? 1} · Очередь 1v1: ${p.pulse.waiting_1v1 ?? 0}`;
    }
    document.getElementById('scBalance').textContent = `${(p.score || 0).toLocaleString('ru-RU')} SC`;
    document.getElementById('coupleStreakVal').textContent = p.couple_streak || 0;
    document.getElementById('refStatsLabel').textContent = `Приглашено: ${p.ref_count || 0}`;

    applySkin(p.active_skin || state.skin);
    renderDecks();
    renderStreakStrip(p.streak || 0);
    renderShopShelf();
  }

  async function loadProfile() {
    applySkin(state.skin);
    try {
      const p = await api(`/api/profile?user_id=${UID}&name=${encodeURIComponent(UNAME)}&username=${encodeURIComponent(user.username || '')}`);
      applyProfile(p);
    } catch {
      renderDecks();
      renderStreakStrip(0);
      renderShopShelf();
    }
  }

  // --- Navigation, Pixel-Exact Liquid Dock & Profile Sub-Tabs ---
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
      if (!document.getElementById('tab-arena')?.classList.contains('active') || !state.roomCode) return;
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
    const btn = dockItems[idx];
    if (!lens || !btn || idx < 0) return;
    state.activeDockIdx = idx;
    const w = btn.offsetWidth;
    const x = btn.offsetLeft;
    if (!w) return;
    if (!animate) lens.style.transition = 'none';
    lens.style.width = `${w}px`;
    lens.style.transform = `translate3d(${x}px, 0, 0)`;
    if (!animate) {
      void lens.offsetWidth;
      lens.style.transition = '';
      return;
    }
    lens.classList.remove('morphing');
    void lens.offsetWidth;
    lens.classList.add('morphing');
    clearTimeout(lens._mt);
    lens._mt = setTimeout(() => lens.classList.remove('morphing'), 260);
  }
  requestAnimationFrame(() => moveDockLens(0, false));
  document.fonts?.ready?.then(() => moveDockLens(state.activeDockIdx, false)).catch(() => {});
  window.addEventListener('resize', () => moveDockLens(state.activeDockIdx, false));

  dockItems.forEach((btn, idx) => {
    btn.addEventListener('click', () => {
      SoundFX.select();
      const tab = btn.dataset.tab;
      dockItems.forEach((b) => b.classList.toggle('active', b === btn));
      moveDockLens(idx, true);
      document.querySelectorAll('.tab-panel').forEach((p) => p.classList.toggle('active', p.id === `tab-${tab}`));
      if (tab === 'club') { setVibe('club'); loadSocial(); }
      if (tab === 'arena') {
        setVibe('online');
        updateOnlineHeader();
        renderArenaGame();
        if (state.roomCode) startRoomPolling();
      } else {
        stopRoomPolling();
      }
      if (tab === 'profile') {
        setVibe('vip');
        trackEvent('profile_viewed');
      }
      if (tab === 'play') {
        const hasCard = document.getElementById('tab-play')?.classList.contains('has-active-card');
        setVibe(hasCard ? (state.currentTask?.kind || 'couple') : 'couple');
      }
    });
  });

  function openProfileSection(sub = 'vip') {
    document.querySelector('.dock-item[data-tab="profile"]')?.click();
    const targetBtn = document.querySelector(`#profileSubSwitch .seg-btn[data-psub="${sub}"]`);
    targetBtn?.click();
  }

  document.querySelectorAll('#profileSubSwitch .seg-btn').forEach((b) => {
    b.addEventListener('click', () => {
      SoundFX.select();
      document.querySelectorAll('#profileSubSwitch .seg-btn').forEach((x) => x.classList.toggle('active', x === b));
      document.querySelectorAll('#tab-profile .sub-view').forEach((v) => v.classList.toggle('active', v.id === `prof-${b.dataset.psub}`));
      if (b.dataset.psub === 'vip') trackEvent('paywall_viewed', { from: 'profile' });
    });
  });

  document.getElementById('profileBadge')?.addEventListener('click', () => {
    SoundFX.tap();
    openProfileSection('vip');
  });
  document.getElementById('btnBalance')?.addEventListener('click', () => {
    SoundFX.tap();
    openProfileSection('shop');
  });

  document.getElementById('btnProfShare')?.addEventListener('click', () => {
    document.getElementById('btnShareRef')?.click();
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

  // --- Hidden Easter Egg #1: 5 Rapid Taps on Pixel Imp = Party Rave! ---
  let impTapCount = 0, impTapReset = null;
  function handleImpEasterTap(e) {
    SoundFX.select();
    const el = e.currentTarget;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    PixelFX.confetti(rect.left + rect.width / 2, rect.top + rect.height / 2, 14);
    impTapCount++;
    clearTimeout(impTapReset);
    impTapReset = setTimeout(() => { impTapCount = 0; }, 1100);
    if (impTapCount >= 5) {
      impTapCount = 0;
      SoundFX.win();
      PixelFX.rave();
      el.classList.add('rave');
      setTimeout(() => el.classList.remove('rave'), 2200);
      showToast('Секрет открыт: ПИКСЕЛЬ-РЕЙВ!');
    }
  }
  document.getElementById('heroImpMascot')?.addEventListener('click', handleImpEasterTap);
  document.getElementById('profImpMascot')?.addEventListener('click', handleImpEasterTap);

  // --- Sound Toggle Sync (Topbar + Settings) ---
  const updateSoundIcon = () => {
    document.getElementById('soundIconOn')?.classList.toggle('hidden', state.muted);
    document.getElementById('soundIconOff')?.classList.toggle('hidden', !state.muted);
    const sBtn = document.getElementById('btnSoundSettings');
    if (sBtn) sBtn.textContent = state.muted ? 'Выкл' : 'Вкл';
  };
  updateSoundIcon();
  function toggleSound() {
    state.muted = !state.muted;
    localStorage.setItem('spark_muted', state.muted ? '1' : '0');
    updateSoundIcon();
    if (!state.muted) SoundFX.tap();
  }
  document.getElementById('btnSound')?.addEventListener('click', toggleSound);
  document.getElementById('btnSoundSettings')?.addEventListener('click', toggleSound);

  // --- Party Mode (Company Players) ---
  function renderPartyBar() {
    const bar = document.getElementById('partyBar');
    bar.classList.toggle('hidden', state.playMode !== 'party');
    if (state.playMode !== 'party') return;
    const players = state.party.players;
    document.getElementById('partyPlayersCloud').innerHTML = [
      ...players.map((p, idx) => `<button class="pill-chip ${idx === (state.party.idx % players.length) ? 'active' : ''}" data-pidx="${idx}" type="button">${p} · ${state.party.stats[p] || 0}</button>`),
      `<button class="pill-chip accent" id="btnEditParty" type="button">+ Игроки</button>`,
    ].join('');
    document.querySelectorAll('#partyPlayersCloud [data-pidx]').forEach((b) => {
      b.onclick = () => {
        SoundFX.select();
        state.party.idx = +b.dataset.pidx;
        renderPartyBar();
      };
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
    document.querySelectorAll('#partyEditCloud [data-del]').forEach((b) => {
      b.onclick = () => {
        if (state.party.players.length <= 2) return showToast('Минимум 2 игрока');
        state.party.players.splice(+b.dataset.del, 1);
        savePartyState();
        renderPartyEditCloud();
        renderPartyBar();
      };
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

  // --- Deck Selection Sheet ---
  function renderDecks() {
    const strip = document.getElementById('deckStrip');
    const vip = state.profile?.vip;
    const unlocked = state.profile?.unlocked_decks || [];
    const activeObj = DECKS.find((x) => x.id === state.activeDeck) || DECKS[0];
    document.getElementById('activeDeckLabel').textContent = activeObj.label;

    strip.innerHTML = DECKS.map((d) => {
      const locked = (d.vip && !vip) || (d.sc && !vip && !unlocked.includes(d.id));
      const tag = d.vip ? `<span class="gold-pill">VIP</span>` : (d.sc ? `<span class="subtle-pill">${d.sc.toLocaleString('ru-RU')} SC</span>` : '');
      const dots = [1, 2, 3, 4].map((n) => `<span class="heat-dot ${n <= (d.heat || 1) ? 'on' : ''}"></span>`).join('');
      return `<button class="deck-mode-card ${state.activeDeck === d.id ? 'active' : ''}" data-deck="${d.id}" type="button">
        <span class="deck-mode-icon ${d.vip ? 'vip' : ''}" aria-hidden="true">${DECK_SVGS[d.iconKey] || DECK_SVGS.spark}</span>
        <span class="deck-mode-body">
          <span class="deck-mode-title">${d.label} ${tag}${locked ? '<span class="subtle-pill">Закрыто</span>' : ''}</span>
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
          showToast(`Откройте «${deckObj.label}» в Профиль → Магазин`);
          state.shopCat = 'decks';
          document.querySelectorAll('#shopCatSwitch .pill-chip').forEach((x) => x.classList.toggle('active', x.dataset.scat === 'decks'));
          renderShopShelf();
          openProfileSection('shop');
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
  document.getElementById('btnCloseDecks')?.addEventListener('click', () => document.getElementById('decksSheet').classList.add('hidden'));
  document.getElementById('btnCloseFomo').onclick = () => document.getElementById('vipFomoSheet').classList.add('hidden');
  document.getElementById('btnFomoGoVip').onclick = () => {
    document.getElementById('vipFomoSheet').classList.add('hidden');
    openProfileSection('vip');
  };

  // Global backdrop close on all sheets
  document.querySelectorAll('.sheet-backdrop').forEach((bd) => {
    bd.addEventListener('click', (e) => {
      if (e.target === bd) bd.classList.add('hidden');
    });
  });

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

  // --- Frameless 1-Focus Live Stage + Swipe Physics ---
  function startTaskTimer(seconds) {
    clearInterval(state.taskTimer);
    const fill = document.getElementById('taskTimerFill');
    if (!fill) return;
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
      stage.classList.remove('swiping-right', 'swiping-left');
    }
    const turnName = document.getElementById('turnPlayerName');
    const turnSub = document.getElementById('turnSubLabel');
    const players = state.party?.players || [];
    const curPartyPlayer = (state.playMode === 'party' && players.length)
      ? (players[state.party.idx % players.length] || 'Игрок 1')
      : null;

    if (turnName) {
      turnName.textContent = curPartyPlayer || (state.lang === 'en' ? 'Your turn' : 'Твой ход');
    }
    if (turnSub) {
      turnSub.textContent = state.lang === 'en' ? 'Choose truth or dare' : 'Выбери правду или действие';
    }
    if (!visible) setVibe('couple');
  }

  // --- Pre-Warmed Instant TTS + Card Buffer ---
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
            warmTts(res.text);
          }
        })
        .catch(() => {});
    }
  }

  function renderTaskOnStage(taskObj) {
    stopVoiceReading();
    setPlayCardVisible(true);
    state.currentTask = taskObj;
    setVibe(taskObj.kind === 'dare' ? 'dare' : 'truth');

    const likeBtn = document.getElementById('btnTaskLike');
    const dislikeBtn = document.getElementById('btnTaskDislike');
    if (likeBtn) likeBtn.classList.remove('liked');
    if (dislikeBtn) dislikeBtn.classList.remove('disliked');

    const badge = document.getElementById('taskBadge');
    badge.textContent = taskObj.kind === 'dare' ? (state.lang === 'en' ? 'DARE' : 'ДЕЙСТВИЕ') : (state.lang === 'en' ? 'TRUTH' : 'ПРАВДА');
    badge.classList.toggle('dare', taskObj.kind === 'dare');

    const activeDeckObj = DECKS.find((x) => x.id === state.activeDeck) || DECKS[0];
    const players = state.party?.players || [];
    const curPlayer = (state.playMode === 'party' && players.length) ? players[state.party.idx % players.length] : null;
    const ctxEl = document.getElementById('cardContextBadge');
    if (ctxEl) ctxEl.textContent = curPlayer ? `${activeDeckObj.label} · ${curPlayer}` : activeDeckObj.label;

    const comboEl = document.getElementById('comboPop');
    if (comboEl) {
      comboEl.classList.toggle('hidden', state.combo < 2);
      if (state.combo >= 2) comboEl.textContent = `COMBO x${state.combo}`;
    }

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
            warmTts(nextRes.text);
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
  document.getElementById('btnBackToTurn')?.addEventListener('click', () => { stopVoiceReading(); setPlayCardVisible(false); });
  document.getElementById('btnSwapCard')?.addEventListener('click', () => drawTask(state.currentTask?.kind || 'random'));

  // --- Hidden Easter Egg #2: Long-Press Random = Pixel Roulette! ---
  (() => {
    const rndBtn = document.getElementById('btnRandom');
    if (!rndBtn) return;
    let holdT = null, spunRoulette = false;
    function runRoulette() {
      spunRoulette = true;
      const bT = document.getElementById('btnTruth');
      const bD = document.getElementById('btnDare');
      let step = 0;
      const iv = setInterval(() => {
        step++;
        SoundFX.select();
        bT?.classList.toggle('roulette-lit', step % 2 === 0);
        bD?.classList.toggle('roulette-lit', step % 2 === 1);
        if (step >= 7) {
          clearInterval(iv);
          bT?.classList.remove('roulette-lit');
          bD?.classList.remove('roulette-lit');
          const r = rndBtn.getBoundingClientRect();
          PixelFX.confetti(r.left + r.width / 2, r.top, 22);
          drawTask(Math.random() < 0.5 ? 'truth' : 'dare');
        }
      }, 110);
    }
    rndBtn.addEventListener('pointerdown', () => {
      spunRoulette = false;
      holdT = setTimeout(runRoulette, 420);
    });
    rndBtn.addEventListener('pointerup', () => {
      clearTimeout(holdT);
      if (!spunRoulette) drawTask('random');
    });
    rndBtn.addEventListener('pointercancel', () => clearTimeout(holdT));
  })();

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

  // Kinetic Horizontal Swipe on #liveStage
  (() => {
    const stage = document.getElementById('liveStage');
    const stampDone = document.getElementById('stampDone');
    const stampSkip = document.getElementById('stampSkip');
    if (!stage) return;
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
      stage.classList.toggle('swiping-right', curX > 32);
      stage.classList.toggle('swiping-left', curX < -32);
      if (stampDone) stampDone.style.opacity = curX > 20 ? Math.min(1, curX / 80) : 0;
      if (stampSkip) stampSkip.style.opacity = curX < -20 ? Math.min(1, -curX / 80) : 0;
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
          stage.classList.remove('swiping-right', 'swiping-left');
          finishTask(true);
        }, 180);
      } else if (!cancelled && curX < -65) {
        stage.style.transform = 'translateX(-120%) rotate(-15deg)';
        stage.style.opacity = '0';
        setTimeout(() => {
          stage.style.transition = '';
          stage.style.transform = '';
          stage.style.opacity = '1';
          stage.classList.remove('swiping-right', 'swiping-left');
          finishTask(false);
        }, 180);
      } else {
        stage.style.transform = '';
        stage.classList.remove('swiping-right', 'swiping-left');
        if (stampDone) stampDone.style.opacity = '0';
        if (stampSkip) stampSkip.style.opacity = '0';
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
      state.combo = Math.min(20, state.combo + 1);
      SoundFX.win();
      PixelFX.confetti(window.innerWidth / 2, window.innerHeight * 0.45, Math.min(44, 20 + state.combo * 4));
      trackEvent('aha_completed', { deck: state.activeDeck, combo: state.combo });
      if (state.playMode === 'party' && state.party.players.length) {
        const p = state.party.players[state.party.idx % state.party.players.length];
        state.party.stats[p] = (state.party.stats[p] || 0) + 1;
        state.party.idx = (state.party.idx + 1) % state.party.players.length;
        savePartyState();
        renderPartyBar();
      }
    } else {
      state.combo = 0;
      SoundFX.explosion();
      if (state.playMode === 'party' && state.party.players.length) {
        state.party.idx = (state.party.idx + 1) % state.party.players.length;
        renderPartyBar();
      }
    }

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
        else if (res.delta > 0) showToast(`+${res.delta} SC${state.combo >= 3 ? ` · COMBO x${state.combo}!` : ''}`);
        else showToast('Выполнено!');
      } catch {
        showToast(ok ? 'Выполнено!' : 'Пропуск');
      }
    } else {
      showToast(ok ? 'Выполнено!' : 'Пропуск');
    }
  }

  document.getElementById('btnTaskDone').addEventListener('click', () => finishTask(true));

  // Inline Share + Fast Pre-Warmed TTS + Story + Shield/Mirror/Trap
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
        url = await Promise.race([entry, new Promise((r) => setTimeout(() => r(null), 1500))]);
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
        const voices = window.speechSynthesis.getVoices?.() || [];
        const targetLang = state.lang === 'en' ? 'en' : 'ru';
        const preferred = voices.find((v) => v.lang?.toLowerCase().startsWith(targetLang) && /milena|katya|yuri|dariya|svetlana|google/i.test(v.name));
        if (preferred) u.voice = preferred;
        u.lang = state.lang === 'en' ? 'en-US' : 'ru-RU';
        u.rate = 1.07;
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

  // Story Poster Generator
  async function shareCardToStory(title, taskText, badgeText) {
    SoundFX.tap();
    const canvas = document.createElement('canvas');
    canvas.width = 1080;
    canvas.height = 1920;
    const ctx = canvas.getContext('2d');
    const bgGrad = ctx.createLinearGradient(0, 0, 1080, 1920);
    bgGrad.addColorStop(0, '#070A18');
    bgGrad.addColorStop(1, '#1A0812');
    ctx.fillStyle = bgGrad;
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

  // --- Payments ---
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
          PixelFX.rave();
          trackEvent('payment_succeeded', { plan });
          showToast('Оплата прошла успешно!');
          if (plan === 'bailout_15' || plan === 'reverse_25') drawTask('random');
          loadProfile();
        }
      });
    } else window.open(res.url, '_blank');
  }

  // --- Online Pixel Arena & 4x4 Games + Smart Bot ---
  function isBotRoomActive() {
    return !!state.localRoom?.players?.some((p) => p.id === -1);
  }

  function updateOnlineHeader() {
    const lbl = document.getElementById('roomCodeLabel');
    const lobby = document.getElementById('onlineLobbyWrap');
    const bar = document.getElementById('activeRoomBar');
    const hasRoom = !!(state.roomCode && state.localRoom);
    if (lbl) lbl.textContent = hasRoom ? `Комната ${state.roomCode}` : 'Свободно';
    if (lobby) lobby.classList.toggle('hidden', hasRoom);
    if (bar) bar.classList.toggle('hidden', !hasRoom);

    const todBtn = document.querySelector('#arenaGameTabs [data-game="tod"]');
    if (todBtn) todBtn.classList.toggle('disabled-tab', isBotRoomActive());
  }
  updateOnlineHeader();

  document.getElementById('btnLeaveRoom')?.addEventListener('click', () => {
    SoundFX.tap();
    stopRoomPolling();
    state.roomCode = null;
    state.localRoom = null;
    updateOnlineHeader();
    renderArenaGame();
  });

  document.querySelectorAll('#arenaGameTabs .pill-chip').forEach((b) => {
    b.addEventListener('click', async () => {
      if (b.dataset.game === 'tod' && isBotRoomActive()) {
        SoundFX.explosion();
        showToast('Правда/Действие — только с реальным игроком! С ботом играй в Мины 4×4 или Крестики 4×4');
        return;
      }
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
    if (withBot && state.arenaGame === 'tod') {
      state.arenaGame = 'tictac';
      document.querySelectorAll('#arenaGameTabs .pill-chip').forEach((x) => x.classList.toggle('active', x.dataset.game === state.arenaGame));
    }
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
    if (!res.ok) return showToast(res.error || 'Откройте мини-апп внутри Telegram');
    state.roomCode = res.code;
    state.localRoom = res.room;
    if (withBot) {
      const r2 = await api('/api/room/action', { method: 'POST', body: JSON.stringify({ code: res.code, user_id: UID, action: 'add_bot' }) });
      if (r2.ok && r2.room) {
        state.localRoom = r2.room;
        state.arenaGame = r2.room.game || state.arenaGame;
        document.querySelectorAll('#arenaGameTabs .pill-chip').forEach((x) => x.classList.toggle('active', x.dataset.game === state.arenaGame));
      }
    }
    updateOnlineHeader();
    startRoomPolling();
    loadProfile();
    renderArenaGame();
    showToast(withBot ? `Матч с ботом 4×4 (${res.code})` : `Комната ${res.code} создана`);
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
    if (!code) return showToast('Введите код комнаты');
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
    document.getElementById('matchQueueRow')?.classList.remove('hidden');
    document.getElementById('matchStatusLabel').textContent = `Соперник: ${res.partner_name || 'Игрок'}`;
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
    if (!res.ok) return showToast(res.error || 'Откройте приложение внутри Telegram');
    if (res.matched) {
      connectMatchedRoom(res);
    } else {
      document.getElementById('matchQueueRow')?.classList.remove('hidden');
      document.getElementById('matchStatusLabel').textContent = 'Ищем соперника в очереди...';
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
    await api('/api/match/leave', { method: 'POST', body: JSON.stringify({ user_id: UID }) }).catch(() => {});
    document.getElementById('matchQueueRow')?.classList.add('hidden');
  };

  function renderPunishmentBanner(dareText, loserName = 'Проигравший') {
    const stake = document.getElementById('arenaStakeSelect').value;
    const giftBtn = stake === 'gift15'
      ? `<button class="btn-vip-gold" id="btnPayDuelTrophy" type="button" style="margin-top:8px">Оплатить трофей — 15 ⭐</button>`
      : '';
    return `
      <div class="hairline-sep"></div>
      <div class="center-text" style="padding:8px 4px">
        <div class="row-title" style="justify-content:center">${loserName} выполняет задание:</div>
        <p class="caption" style="margin:6px 0 12px;color:var(--text-primary);font-weight:700">${dareText}</p>
        <button class="pill-chip accent" id="btnOpenArenaDare" type="button">На главный экран</button>
        ${giftBtn}
      </div>`;
  }

  let localMines = null;
  function resetLocalMines() {
    const all = Array.from({ length: 16 }, (_, i) => i);
    for (let i = all.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [all[i], all[j]] = [all[j], all[i]];
    }
    localMines = { mines: all.slice(0, state.minesCount), revealed: [], turn: 0, pot: 0, loser: null, dare: '' };
  }
  resetLocalMines();

  let localTT = { board: Array(16).fill(''), movesX: [], movesO: [], turn: 'X', over: false };
  function resetLocalTT() { localTT = { board: Array(16).fill(''), movesX: [], movesO: [], turn: 'X', over: false }; }

  function renderBoardStage(stage, game, isOnline, fromPoll = false) {
    const svgSpark = `<svg width="20" height="20" viewBox="0 0 16 16" shape-rendering="crispEdges" fill="currentColor"><rect x="7" y="2" width="2" height="12"/><rect x="2" y="7" width="12" height="2"/><rect x="5" y="5" width="6" height="6" fill="#fde047"/></svg>`;
    const svgBoom = `<svg width="22" height="22" viewBox="0 0 16 16" shape-rendering="crispEdges"><rect x="9" y="1" width="3" height="2" fill="#fde047"/><rect x="7" y="3" width="2" height="2" fill="#fb923c"/><rect x="4" y="5" width="8" height="8" fill="#1e293b"/><rect x="5" y="6" width="6" height="6" fill="#ef4444"/><rect x="6" y="7" width="2" height="2" fill="#ffffff"/></svg>`;

    if (isOnline && game === 'tod') {
      const r = state.localRoom;
      const p1 = r.players?.[0]?.name || 'Игрок 1';
      const p2 = r.players?.[1]?.name || 'Ожидаем 2-го игрока...';
      const curName = r.turn === 0 ? p1 : p2;
      if (r.card) {
        stage.innerHTML = `
          <div class="mines-hud"><span class="turn-pill ${r.turn === 0 ? 'p1' : 'p2'}">${r.card.kind === 'dare' ? 'ДЕЙСТВИЕ' : 'ПРАВДА'} · ${curName}</span></div>
          <div style="padding:18px 6px;text-align:center"><p class="stage-prompt">${r.card.text}</p>${r.card.twist ? `<p class="stage-twist">${r.card.twist}</p>` : ''}</div>
          <button class="cta-done px-font" id="btnOnlineTodDone" type="button">Выполнено · ход дальше</button>`;
        document.getElementById('btnOnlineTodDone').onclick = async () => {
          SoundFX.win();
          PixelFX.confetti(window.innerWidth / 2, window.innerHeight * 0.55, 22);
          const res = await api('/api/room/action', { method: 'POST', body: JSON.stringify({ code: state.roomCode, user_id: UID, action: 'tod_done', ok: true }) });
          if (res.ok && res.room) { state.localRoom = res.room; renderArenaGame(); }
          else showToast(res.error || 'Подождите хода соперника');
        };
      } else {
        stage.innerHTML = `
          <div class="mines-hud"><span class="turn-pill ${r.turn === 0 ? 'p1' : 'p2'}">Ходит: ${curName}</span><span class="caption">${p1} vs ${p2}</span></div>
          <div class="orbit-primary" style="margin-top:8px">
            <button class="pill-action truth px-font" id="onTruth" type="button">Правда</button>
            <button class="pill-action dare px-font" id="onDare" type="button">Действие</button>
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
      const safeLeft = Math.max(0, 16 - totalMines - revealed.length);

      stage.innerHTML = `
        <div class="mines-hud">
          <span class="turn-pill ${turn === 0 ? 'p1' : 'p2'}">Ход: ${turn === 0 ? p1Name : p2Name}</span>
          <span class="pot-pill tabular">Чистых: ${safeLeft} · +${pot} SC</span>
        </div>
        <div class="mines-diff-row">
          ${[2, 4, 6].map((n) => `<button class="diff-btn ${state.minesCount === n ? 'active' : ''}" data-m="${n}" type="button">${n} мины</button>`).join('')}
        </div>
        <div class="grid-4x4 ${over && !fromPoll ? 'shake' : ''}">
          ${Array.from({ length: 16 }, (_, i) => {
            const isRev = revealed.includes(i);
            const isMine = mines.includes(i) && (isRev || over);
            const cls = isMine ? 'boom' : (isRev ? 'safe' : '');
            const inner = isMine ? svgBoom : (isRev ? `${svgSpark}<span class="orb-burst">+15</span>` : '');
            return `<button class="mine-orb ${cls}" data-i="${i}" ${isRev || over ? 'disabled' : ''} type="button" aria-label="Ячейка ${i + 1}">${inner}</button>`;
          }).join('')}
        </div>
        ${over ? renderPunishmentBanner(isOnline ? r.punishment : localMines.dare, (isOnline ? r.loser : localMines.loser) === 0 ? p1Name : p2Name) : ''}
        <button class="btn-ghost-pill" id="resetMines" type="button">Новый раунд 4×4</button>`;

      stage.querySelectorAll('.diff-btn').forEach((b) => {
        b.onclick = async () => {
          SoundFX.select();
          state.minesCount = +b.dataset.m;
          if (isOnline) {
            const res = await api('/api/room/action', { method: 'POST', body: JSON.stringify({ code: state.roomCode, user_id: UID, action: 'reset', mines_count: state.minesCount }) });
            if (res.ok) state.localRoom = res.room;
          } else resetLocalMines();
          renderBoardStage(stage, game, isOnline);
        };
      });

      stage.querySelectorAll('.mine-orb').forEach((b) => {
        b.onclick = async () => {
          const i = +b.dataset.i;
          const br = b.getBoundingClientRect();
          if (isOnline) {
            const res = await api('/api/room/action', { method: 'POST', body: JSON.stringify({ code: state.roomCode, user_id: UID, action: 'mines_tap', index: i }) });
            if (!res.ok) return showToast(res.error || 'Подождите хода');
            state.localRoom = res.room;
            if (res.room.winner !== null) {
              SoundFX.explosion();
              PixelFX.explode(br.left + br.width / 2, br.top + br.height / 2);
              loadProfile();
            } else {
              SoundFX.safeStep(res.room.revealed.length);
              PixelFX.confetti(br.left + br.width / 2, br.top + br.height / 2, 10);
            }
            renderBoardStage(stage, game, isOnline);
            return;
          }
          if (localMines.loser !== null || localMines.revealed.includes(i)) return;
          localMines.revealed.push(i);
          if (localMines.mines.includes(i)) {
            localMines.loser = localMines.turn;
            SoundFX.explosion();
            PixelFX.explode(br.left + br.width / 2, br.top + br.height / 2);
            try {
              const dk = document.getElementById('arenaDeckSelect').value;
              const res = await api(`/api/task?cat=${dk}&kind=dare&user_id=${UID}`);
              localMines.dare = res.text || 'Выполни желание соперника!';
            } catch { localMines.dare = 'Расскажи самый смелый секрет или выполни желание!'; }
          } else {
            localMines.pot += 15;
            SoundFX.safeStep(localMines.revealed.length);
            PixelFX.confetti(br.left + br.width / 2, br.top + br.height / 2, 10);
            if (localMines.revealed.length >= 16 - localMines.mines.length) {
              localMines.loser = 1 - localMines.turn;
              SoundFX.win();
              localMines.dare = 'Поле полностью разминировано! Проигравший тянет Действие.';
            } else {
              localMines.turn = 1 - localMines.turn;
            }
          }
          renderBoardStage(stage, game, isOnline);
        };
      });

      document.getElementById('resetMines').onclick = async () => {
        SoundFX.tap();
        if (isOnline) {
          const res = await api('/api/room/action', { method: 'POST', body: JSON.stringify({ code: state.roomCode, user_id: UID, action: 'reset', mines_count: state.minesCount }) });
          if (res.ok) state.localRoom = res.room;
        } else resetLocalMines();
        renderBoardStage(stage, game, isOnline);
      };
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
      const fading = !over && turn === 'X' && movesX.length >= 5 ? movesX[0] : (!over && turn === 'O' && movesO.length >= 5 ? movesO[0] : -1);

      const ttP1 = isOnline ? (r.players?.[0]?.name || 'X') : 'Игрок X';
      const ttP2 = isOnline ? (r.players?.[1]?.name || 'O') : 'Игрок O';

      stage.innerHTML = `
        <div class="mines-hud">
          <span class="turn-pill ${turn === 'X' ? 'p1' : 'p2'}">Ход: ${turn === 'X' ? ttP1 : ttP2} (${turn})</span>
          <span class="caption">4 в ряд · 6-й ход стирает 1-й</span>
        </div>
        <div class="grid-4x4">
          ${board.map((v, i) => `<button class="cell-orb ${v.toLowerCase()} ${i === fading ? 'fading' : ''}" data-i="${i}" type="button">${v}</button>`).join('')}
        </div>
        ${over ? renderPunishmentBanner(isOnline ? r.punishment : 'Победа! Проигравший тянет Действие', `Проигравший (${turn === 'X' ? 'O' : 'X'})`) : ''}
        <button class="btn-ghost-pill" id="resetTT" type="button">Сбросить 4×4</button>`;

      stage.querySelectorAll('.cell-orb').forEach((c) => {
        c.onclick = async () => {
          const i = +c.dataset.i;
          if (isOnline) {
            const res = await api('/api/room/action', { method: 'POST', body: JSON.stringify({ code: state.roomCode, user_id: UID, action: 'tictac_tap', index: i }) });
            if (!res.ok) return showToast(res.error || 'Подождите хода');
            state.localRoom = res.room;
            SoundFX.tap();
            if (res.room.winner !== null) PixelFX.confetti(window.innerWidth / 2, window.innerHeight * 0.45, 32);
            renderBoardStage(stage, game, isOnline);
            return;
          }
          if (localTT.over || localTT.board[i]) return;
          SoundFX.tap();
          const q = localTT.turn === 'X' ? localTT.movesX : localTT.movesO;
          if (q.length >= 5) localTT.board[q.shift()] = '';
          q.push(i);
          localTT.board[i] = localTT.turn;
          if (WINS_4X4.some(([a, b, d, e]) => localTT.board[a] && localTT.board[a] === localTT.board[b] && localTT.board[a] === localTT.board[d] && localTT.board[a] === localTT.board[e])) {
            localTT.over = true;
            SoundFX.win();
            PixelFX.confetti(window.innerWidth / 2, window.innerHeight * 0.45, 32);
          } else {
            localTT.turn = localTT.turn === 'X' ? 'O' : 'X';
          }
          renderBoardStage(stage, game, isOnline);
        };
      });

      document.getElementById('resetTT').onclick = async () => {
        SoundFX.tap();
        if (isOnline) {
          const res = await api('/api/room/action', { method: 'POST', body: JSON.stringify({ code: state.roomCode, user_id: UID, action: 'reset' }) });
          if (res.ok) state.localRoom = res.room;
        } else resetLocalTT();
        renderBoardStage(stage, game, isOnline);
      };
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
          <span class="caption tabular">${sc.best ? `Рекорд: ${sc.best} мс` : 'Дуэль на реакцию'}</span>
          <span class="turn-pill p2">И2: ${sc.p2}</span>
        </div>
        <div class="reflex-split">
          <button class="reflex-orb" id="refP1" type="button">Игрок 1</button>
          <button class="pill-chip accent" id="btnStartReflex" type="button" style="align-self:center">Старт дуэли</button>
          <button class="reflex-orb" id="refP2" type="button">Игрок 2</button>
        </div>`;
      const p1 = document.getElementById('refP1'), p2 = document.getElementById('refP2'), startBtn = document.getElementById('btnStartReflex');
      const handleTap = (who) => {
        if (stateR === 'wait') {
          clearTimeout(timer); stateR = 'idle'; SoundFX.explosion();
          p1.className = 'reflex-orb'; p2.className = 'reflex-orb';
          p1.textContent = 'Игрок 1'; p2.textContent = 'Игрок 2';
          startBtn.textContent = `Фальстарт И${who}! Повторить`;
          showToast(`Фальстарт Игрок ${who}! Тянет Действие`);
        } else if (stateR === 'go') {
          const ms = Math.round(performance.now() - t0); stateR = 'idle'; SoundFX.win();
          PixelFX.confetti(window.innerWidth / 2, window.innerHeight * 0.5, 24);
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
        p1.className = 'reflex-orb'; p2.className = 'reflex-orb';
        p1.textContent = 'Жди вспышку...'; p2.textContent = 'Жди вспышку...';
        startBtn.textContent = 'Приготовьтесь...';
        timer = setTimeout(() => {
          stateR = 'go'; t0 = performance.now();
          p1.className = 'reflex-orb flash'; p2.className = 'reflex-orb flash';
          p1.textContent = 'ЖМИ!'; p2.textContent = 'ЖМИ!'; SoundFX.tap();
        }, 1400 + Math.random() * 2400);
      };

    } else if (game === 'desire') {
      api(`/api/desire/cards?user_id=${UID}`).then((res) => {
        const cards = res.cards || [];
        let idx = 0, p1 = new Set(), p2 = new Set(), player = 1, handoff = false;
        const draw = () => {
          if (handoff) {
            stage.innerHTML = `<div class="center-text" style="padding:20px 6px">
              <h3 class="screen-title px-font">Передай телефон Партнёру 2</h3>
              <p class="caption">Ответы скрыты до финала.</p>
              <button class="btn-primary-pill" id="btnNextP2" style="margin-top:14px" type="button">Я Партнёр 2 — начать</button>
            </div>`;
            document.getElementById('btnNextP2').onclick = () => { handoff = false; SoundFX.tap(); draw(); };
            return;
          }
          if (idx >= cards.length && player === 1) { player = 2; idx = 0; handoff = true; draw(); return; }
          if (idx >= cards.length && player === 2) {
            const matches = cards.filter((c) => p1.has(c.id) && p2.has(c.id));
            stage.innerHTML = `<h3 class="screen-title px-font center-text">Совпадения (${matches.length})</h3>
              <div class="editorial-stream">${matches.length ? matches.map((m) => `<div class="open-row">${m.text}</div>`).join('') : '<div class="caption center-text">Пока совпадений нет</div>'}</div>
              ${!state.profile?.vip ? `<button class="btn-vip-gold" id="btnUnlockDesire" style="margin-top:14px" type="button">Открыть пакет 18+ — 29 ⭐</button>` : ''}`;
            const ub = document.getElementById('btnUnlockDesire');
            if (ub) ub.onclick = () => openStarInvoice('desire_29');
            return;
          }
          const c = cards[idx];
          stage.innerHTML = `<p class="caption center-text">Игрок ${player} · ${idx + 1}/${cards.length}</p>
            <div style="padding:20px 6px;text-align:center"><p class="stage-prompt" style="font-size:21px">${c.text}</p></div>
            <div class="orbit-primary">
              <button class="pill-action truth px-font" id="dYes" type="button">Да</button>
              <button class="pill-action dare px-font" id="dNo" type="button">Нет</button>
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
          stage.innerHTML = `${packBar}<div class="center-text" style="padding:20px 8px">
            <h3 class="screen-title px-font">${res.title}</h3>
            <p class="caption">Открывается за ${res.cost_sc} SC или через VIP.</p>
            <button class="btn-primary-pill" id="btnBuyQuizPack" style="margin-top:14px" type="button">Открыть за ${res.cost_sc} SC</button>
          </div>`;
          stage.querySelectorAll('[data-qp]').forEach((b) => { b.onclick = () => { state.activeQuizPack = b.dataset.qp; renderOfflineGame(); }; });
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
            <div style="padding:14px 4px;text-align:center"><p class="stage-prompt" style="font-size:20px">${item.q}</p></div>
            <div class="onboard-pills">${item.options.map((o, oi) => `<button class="btn-ghost-pill q-opt" data-oi="${oi}" type="button">${o}</button>`).join('')}</div>`;
          stage.querySelectorAll('[data-qp]').forEach((b) => { b.onclick = () => { state.activeQuizPack = b.dataset.qp; renderOfflineGame(); }; });
          stage.querySelectorAll('.q-opt').forEach((b) => {
            b.onclick = () => {
              if (+b.dataset.oi === item.answer) {
                SoundFX.win(); PixelFX.confetti(window.innerWidth / 2, window.innerHeight * 0.45, 18);
                showToast('Верно! ' + (item.fact || ''));
                idx++; draw();
              } else {
                SoundFX.explosion(); showToast('Ошибка! Наказание на экране');
                idx++;
                document.querySelector('.dock-item[data-tab="play"]').click();
                document.querySelector('#playModeSwitch .seg-btn[data-mode="couple"]')?.click();
                drawTask('dare');
              }
            };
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
      stage.innerHTML = `<div class="frameless-section">
        <div class="idle-step"><span class="idle-num">1</span><span>Правда или Действие — только с реальным игроком 1v1 или по коду</span></div>
        <div class="idle-step"><span class="idle-num">2</span><span>Мины 4×4 и Крестики 4×4 — доступны и против умного бота</span></div>
        <div class="idle-step"><span class="idle-num">3</span><span>Проигравший выполняет задание из выбранной колоды</span></div>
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
        <div style="border-bottom:1px solid var(--hairline);padding-bottom:10px">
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

      cList.querySelectorAll('[data-rx]').forEach((b) => {
        b.onclick = async () => {
          SoundFX.tap();
          const res = await api('/api/confessions/react', { method: 'POST', body: JSON.stringify({ user_id: UID, id: +b.dataset.cid, reaction: b.dataset.rx }) });
          if (res.ok) loadSocial();
        };
      });
      cList.querySelectorAll('[data-report]').forEach((b) => {
        b.onclick = async () => {
          await api('/api/confessions/report', { method: 'POST', body: JSON.stringify({ user_id: UID, id: +b.dataset.report }) });
          showToast('Жалоба отправлена');
        };
      });

      document.getElementById('leagueList').innerHTML = (league.league || []).map((u) => `
        <div class="open-row">
          <div><strong>#${u.rank} ${u.name}</strong> <span class="caption">${(u.title || '').replace(/^🐣\s*/, '')}</span></div>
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
          area.innerHTML = `<div class="center-text" style="padding:18px 8px">
            <h3 class="screen-title px-font">Передай телефон: ${name2}</h3>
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
              <div class="compat-pct tabular px-font">${pct}%</div>
            </div>
            <h3 class="screen-title px-font center-text">${name1} + ${name2}</h3>
            <p class="caption center-text">${res.verdict || 'Отличная химия!'}</p>
            <button class="btn-ghost-pill" id="btnShareCompat" style="margin-top:14px" type="button">Поделиться результатом</button>`;
          setTimeout(() => { document.getElementById('compatCircle').style.strokeDashoffset = 327 - (327 * pct) / 100; }, 50);
          document.getElementById('btnShareCompat').onclick = () => shareCardToStory('Совместимость Spark', `${name1} + ${name2} = ${pct}% совместимости! ${res.verdict || ''}`, 'SPARK · СОВМЕСТИМОСТЬ');
        });
        return;
      }
      const q = compatQuestions[qIdx];
      area.innerHTML = `<p class="caption center-text">${pTurn === 1 ? name1 : name2} · ${step}/${compatQuestions.length}</p>
        <div style="padding:16px 4px;text-align:center"><p class="stage-prompt" style="font-size:20px">${q.q}</p></div>
        <div class="onboard-pills">${(q.options || ['Да', 'Нет']).map((o, oi) => `<button class="btn-ghost-pill c-opt" data-oi="${oi}" type="button">${o}</button>`).join('')}</div>`;
      area.querySelectorAll('.c-opt').forEach((b) => {
        b.onclick = () => {
          (pTurn === 1 ? ans1 : ans2).push(+b.dataset.oi);
          step++; SoundFX.tap(); draw();
        };
      });
    };
    draw();
  }

  document.getElementById('btnFreezeStreak').addEventListener('click', () => openStarInvoice('streak_freeze_12'));

  // Upright Wheel of Fortune + Streak Progress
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
      const textRot = (rot > 90 && rot < 270) ? rot + 180 : rot;
      html += `<path d="M100,100 L${x1},${y1} A92,92 0 0,1 ${x2},${y2} Z" fill="url(#wg${i})" stroke="rgba(255,255,255,0.28)" stroke-width="1.2"/>`;
      html += `<text x="${tx}" y="${ty}" fill="#FFFFFF" font-size="13" font-weight="800" text-anchor="middle" dominant-baseline="middle" transform="rotate(${textRot} ${tx} ${ty})">+${WHEEL_WEDGES[i]}</text>`;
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
    const meta = document.getElementById('streakMetaLabel');
    if (!el) return;
    const doneDays = streak > 0 ? ((streak - 1) % 7) + 1 : 0;
    const todayIdx = doneDays < 7 ? doneDays : 6;
    if (meta) meta.textContent = `День ${Math.max(1, doneDays + (streak > 0 ? 0 : 1))} из 7`;
    el.innerHTML = Array.from({ length: 7 }, (_, i) => {
      const cls = i < doneDays ? 'done' : (i === todayIdx ? 'today' : '');
      return `<div class="streak-orb ${cls}">${i + 1}</div>`;
    }).join('');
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
        PixelFX.confetti(window.innerWidth / 2, window.innerHeight * 0.36, 36);
        if (res.profile) applyProfile(res.profile);
        showToast(`Выигрыш: +${res.prize} SC!`);
      }, 4250);
    } catch { state.wheelSpinning = false; showToast('Ошибка вращения'); }
  });

  document.getElementById('btnDailyBonus').addEventListener('click', async () => {
    SoundFX.tap();
    const res = await api('/api/bonus', { method: 'POST', body: JSON.stringify({ user_id: UID, name: UNAME }) });
    if (res.ok) {
      SoundFX.win();
      PixelFX.confetti(window.innerWidth / 2, window.innerHeight * 0.55, 24);
      showToast(`+${res.reward} SC начислено!`);
      loadProfile();
    } else showToast(res.error || 'Бонус уже забран сегодня');
  });
  document.getElementById('btnExtraSpin').addEventListener('click', () => openStarInvoice('spin_9'));
  document.getElementById('btnShareRef').addEventListener('click', () => {
    const link = state.profile?.ref_link || `https://t.me/${state.profile?.bot_username || 'pravda_deistvie_game_bot'}`;
    const url = `https://t.me/share/url?url=${encodeURIComponent(link)}&text=${encodeURIComponent('Заходи в Spark — Правда или Действие и Мины 4×4!')}`;
    if (tg?.openTelegramLink) tg.openTelegramLink(url); else window.open(url, '_blank');
  });

  // --- VIP & Shop (Skins, Decks, Titles, Powerups, Quizzes) ---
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

  document.querySelectorAll('#shopCatSwitch .pill-chip').forEach((b) => {
    b.onclick = () => {
      SoundFX.select();
      document.querySelectorAll('#shopCatSwitch .pill-chip').forEach((x) => x.classList.toggle('active', x === b));
      state.shopCat = b.dataset.scat;
      renderShopShelf();
    };
  });

  function renderShopShelf() {
    const list = document.getElementById('shopShelfList');
    if (!list) return;
    const isVip = !!state.profile?.vip;
    const unlockedDecks = state.profile?.unlocked_decks || [];
    const unlockedQuizzes = state.profile?.unlocked_quizzes || ['quiz_movies'];
    const uTitles = state.profile?.unlocked_titles || ['spark'];
    const uSkins = state.profile?.unlocked_skins || ['imp_classic'];
    const shields = state.profile?.inventory?.shields || 0;

    if (state.shopCat === 'skins') {
      list.innerHTML = SKINS.map((s) => {
        const owned = s.cost === 0 || isVip || uSkins.includes(s.id);
        const equipped = state.skin === s.id;
        const btnText = equipped ? 'Надет ✓' : (owned ? 'Надеть' : `${s.cost.toLocaleString('ru-RU')} SC`);
        return `<div class="open-row">
          <div class="skin-preview-row">
            ${renderPixelImpSvg(s.id, isVip, 42)}
            <div>
              <div class="row-title">${s.name}</div>
              <div class="caption">${s.desc}${isVip && s.cost > 0 ? ' · VIP Free' : ''}</div>
            </div>
          </div>
          <button class="pill-chip ${equipped ? 'active' : 'accent'}" onclick="window._buySkin('${s.id}', ${owned})">${btnText}</button>
        </div>`;
      }).join('');
    } else if (state.shopCat === 'decks') {
      list.innerHTML = DECKS.filter((d) => d.sc).map((d) => {
        const owned = unlockedDecks.includes(d.id) || isVip;
        return `<div class="open-row"><div><div class="row-title">${d.label}</div><div class="caption">Эксклюзивная колода</div></div><button class="pill-chip ${owned ? '' : 'accent'}" onclick="window._buySC('deck:${d.id}')">${owned ? 'Открыто ✓' : `${d.sc.toLocaleString('ru-RU')} SC`}</button></div>`;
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
        return `<div class="open-row"><div><div class="row-title">${t.name}</div></div><button class="pill-chip ${owned ? '' : 'accent'}" onclick="window._buySC('${owned ? 'equip_title:' : 'title:'}${t.id}')">${equipped ? 'Надет ✓' : (owned ? 'Надеть' : `${t.cost.toLocaleString('ru-RU')} SC`)}</button></div>`;
      }).join('');
    } else if (state.shopCat === 'powerups') {
      list.innerHTML = [
        `<div class="open-row"><div><div class="row-title">Щит от наказания (есть: ${shields})</div><div class="caption">За SCoins</div></div><button class="pill-chip accent" onclick="window._buySC('bailout_sc')">600 SC</button></div>`,
        `<div class="open-row"><div><div class="row-title">Щит от наказания (Stars)</div><div class="caption">Мгновенно</div></div><button class="pill-chip" onclick="window._buyStar('bailout_15')">15 ⭐</button></div>`,
        `<div class="open-row"><div><div class="row-title">Зеркало сопернику</div><div class="caption">Перевод задания</div></div><button class="pill-chip" onclick="window._buyStar('reverse_25')">25 ⭐</button></div>`,
        `<div class="open-row"><div><div class="row-title">Сброс штрафов</div><div class="caption">Очистить статистику</div></div><button class="pill-chip accent" onclick="window._buySC('unpenalty')">300 SC</button></div>`,
      ].join('');
    } else if (state.shopCat === 'quizzes') {
      const qPacks = [
        { id: 'quiz_games', name: 'Игры и Киберспорт', cost: 350 },
        { id: 'quiz_music', name: 'Музыка и Тренды', cost: 400 },
        { id: 'quiz_psych', name: 'Каверзные и Психология', cost: 500 },
        { id: 'quiz_spicy', name: 'Пикантные факты 18+', cost: 800 },
      ];
      list.innerHTML = qPacks.map((q) => {
        const owned = unlockedQuizzes.includes(q.id) || isVip;
        return `<div class="open-row"><div><div class="row-title">${q.name}</div><div class="caption">Пакет для Арены</div></div><button class="pill-chip ${owned ? '' : 'accent'}" onclick="window._buySC('quiz:${q.id}')">${owned ? 'Открыто ✓' : `${q.cost.toLocaleString('ru-RU')} SC`}</button></div>`;
      }).join('');
    }
  }

  window._buyStar = (plan) => openStarInvoice(plan);
  window._buySkin = async (skinId, owned) => {
    SoundFX.tap();
    if (UID <= 0) {
      applySkin(skinId);
      renderShopShelf();
      PixelFX.confetti(window.innerWidth / 2, window.innerHeight * 0.45, 22);
      showToast(owned ? 'Скин активирован!' : 'Предпросмотр скина (покупка в Telegram)');
      return;
    }
    const itemKey = `${owned ? 'equip_skin:' : 'skin:'}${skinId}`;
    const res = await api('/api/shop', { method: 'POST', body: JSON.stringify({ user_id: UID, name: UNAME, item_key: itemKey }) });
    if (res.ok) {
      SoundFX.win();
      PixelFX.confetti(window.innerWidth / 2, window.innerHeight * 0.45, 26);
      if (res.profile) applyProfile(res.profile);
      else { applySkin(skinId); renderShopShelf(); }
      showToast('Скин применён!');
    } else showToast(res.error || res.reason || 'Недостаточно SCoins');
  };
  window._buySC = async (itemKey) => {
    SoundFX.tap();
    const res = await api('/api/shop', { method: 'POST', body: JSON.stringify({ user_id: UID, name: UNAME, item_key: itemKey }) });
    if (res.ok) {
      SoundFX.win();
      if (res.profile) applyProfile(res.profile);
      showToast('Готово!');
    } else showToast(res.error || res.reason || 'Недостаточно SCoins');
  };

  // --- Dismissible 3-Second Onboarding ---
  document.getElementById('btnCloseOnboard')?.addEventListener('click', () => {
    SoundFX.tap();
    localStorage.setItem('spark_onboarded', '1');
    document.getElementById('onboardingSheet').classList.add('hidden');
  });

  if (!localStorage.getItem('spark_onboarded')) {
    document.getElementById('onboardingSheet').classList.remove('hidden');
    document.querySelectorAll('.onboard-btn').forEach((b) => {
      b.addEventListener('click', () => {
        SoundFX.win();
        localStorage.setItem('spark_onboarded', '1');
        document.getElementById('onboardingSheet').classList.add('hidden');
        const mode = b.dataset.ob;
        PixelFX.confetti(window.innerWidth / 2, window.innerHeight * 0.5, 26);
        showToast('Погнали!');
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
