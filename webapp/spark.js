/* ============================================================
   SPARK 18+ — AURA MINIMALISM ENGINE (5 LIVE THEMES)
   ============================================================ */
(() => {
  'use strict';

  const THEMES = {
    plasma: { name: 'Аура Плазма', bg: '#09090D', card: '#13131A', ink: '#F6F6FA', accent: '#FF4D8D', wheel: ['#8B5CF6', '#FF4D8D', '#FF9A44', '#22D3EE', '#A78BFA', '#FB7185'] },
    sorbet: { name: 'Свежий Сорбет', bg: '#F6F6F9', card: '#FFFFFF', ink: '#16161E', accent: '#FF5E7E', wheel: ['#FF9A62', '#FF5E7E', '#F472B6', '#FBBF24', '#34D399', '#A78BFA'] },
    lava:   { name: 'Матовая Лава', bg: '#111016', card: '#1B1924', ink: '#F8F4F2', accent: '#FF6B35', wheel: ['#FF6B35', '#FF3D77', '#FFB74D', '#D946EF', '#FB7185', '#F97316'] },
    aurora: { name: 'Северное Сияние', bg: '#070C14', card: '#0F1724', ink: '#F0F7FA', accent: '#18E0A8', wheel: ['#18E0A8', '#38BDF8', '#A78BFA', '#34D399', '#22D3EE', '#818CF8'] },
    sunset: { name: 'Тёплый Закат', bg: '#FCF8F3', card: '#FFFFFF', ink: '#221916', accent: '#EA6478', wheel: ['#FDCB82', '#F58569', '#EA6478', '#F472B6', '#FBBF77', '#FB7185'] },
  };

  const tg = window.Telegram && window.Telegram.WebApp ? window.Telegram.WebApp : null;
  if (tg) {
    try {
      tg.ready();
      tg.expand();
    } catch (_) {}
  }

  const tgUser = (tg && tg.initDataUnsafe && tg.initDataUnsafe.user) || null;
  const BOT_USERNAME = 'pravda_deistvie_game_bot';

  const USER = {
    id: tgUser ? Number(tgUser.id) : 0,
    name: tgUser
      ? [tgUser.first_name, tgUser.last_name].filter(Boolean).join(' ').trim() || 'Игрок'
      : 'Гость',
    username: tgUser && tgUser.username ? tgUser.username : '',
  };

  /* -------------------- CATALOGS -------------------- */
  const HEAT_LEVELS = [
    { key: 'light', label: '❄️ Лёгкий', hint: 'Тёплый старт, смех и лёгкие вопросы' },
    { key: 'medium', label: '⚡ Средний', hint: 'Флирт, смех и честные вопросы для вашей компании' },
    { key: 'hardcore', label: '🔥 Хардкор', hint: 'Максимальный градус и смелые вызовы 18+' },
  ];

  const CATEGORY_META = {
    classic:         { desc: 'Лёгкий старт и база вечера', hot: false, tone: 'tone-mint' },
    party:           { desc: 'Драйв и челленджи для компании', hot: true, tone: 'tone-yellow' },
    confessions:     { desc: 'Честные истории без масок', hot: false, tone: 'tone-lavender' },
    romantic:        { desc: 'Тёплая химия и сближение', hot: false, tone: 'tone-coral' },
    philosophical:   { desc: 'Глубокие темы и взгляды', hot: false, tone: 'tone-cyan' },
    funny:           { desc: 'Абсурд, юмор и мемы', hot: false, tone: 'tone-yellow' },
    flags:           { desc: 'Ред-флаги и личные границы', hot: true, tone: 'tone-coral' },
    late_night:      { desc: 'Откровенный вайб после полуночи', hot: false, tone: 'tone-lavender' },
    dilemmas:        { desc: 'Сложный выбор без ответа', hot: false, tone: 'tone-cyan' },
    flirt_chemistry: { desc: 'Искра, намёки и притяжение', hot: true, tone: 'tone-coral' },
    voice_tasks:     { desc: 'Кружочки и живые голосовые', hot: false, tone: 'tone-mint' },
    extreme:         { desc: 'Дерзкие задания для смелых', hot: true, tone: 'tone-yellow' },
    hardcore:        { desc: 'Максимальный накал вечера', hot: true, tone: 'tone-coral' },
    intimate_18:     { desc: 'Закрытая колода для двоих', hot: true, tone: 'tone-lavender' },
  };

  const FALLBACK_CATEGORIES = [
    { key: 'classic', title: 'Классика', emoji: '🎲', vip: false, locked: false, count: 60 },
    { key: 'party', title: 'Вечеринка', emoji: '🎉', vip: false, locked: false, count: 60 },
    { key: 'confessions', title: 'Откровения', emoji: '🤫', vip: false, locked: false, count: 50 },
    { key: 'romantic', title: 'Романтика', emoji: '💘', vip: false, locked: false, count: 50 },
    { key: 'philosophical', title: 'Философия', emoji: '🧠', vip: false, locked: false, count: 40 },
    { key: 'funny', title: 'Смешное', emoji: '😂', vip: false, locked: false, count: 50 },
    { key: 'flags', title: 'Ред и Грин флаги', emoji: '🚩', vip: false, locked: false, count: 50 },
    { key: 'late_night', title: 'Ночной разговор', emoji: '🌙', vip: false, locked: false, count: 50 },
    { key: 'dilemmas', title: 'Дилеммы', emoji: '⚖️', vip: false, locked: false, count: 45 },
    { key: 'flirt_chemistry', title: 'Флирт и химия', emoji: '✨', vip: false, locked: false, count: 50 },
    { key: 'voice_tasks', title: 'Голосовые', emoji: '🎤', vip: true, locked: true, count: 40 },
    { key: 'extreme', title: 'Экстрим', emoji: '🔥', vip: true, locked: true, count: 50 },
    { key: 'hardcore', title: 'Хардкор', emoji: '💀', vip: true, locked: true, count: 50 },
    { key: 'intimate_18', title: 'Интим 18+', emoji: '🔞', vip: true, locked: true, count: 60 },
  ];

  const DEMO_TASKS = {
    truth: [
      'Какое самое спонтанное решение в жизни оказалось лучшим?',
      'О чём ты чаще всего думаешь перед сном, но никому не говоришь?',
      'Какой ред-флаг в людях ты замечаешь буквально за первые 3 минуты?',
      'Какая песня мгновенно переносит тебя в любимое воспоминание?',
    ],
    dare: [
      'Сделай комплимент каждому игроку за 20 секунд, не повторяя слов!',
      'Покажи последнюю сохранённую картинку в галерее и объясни её за 10 секунд.',
      'Произнеси тост в стиле драматичного трейлера к фильму.',
      'Шепни на ухо игроку справа три своих самых смелых желания.',
    ],
  };

  const FALLBACK_DESIRE = [
    { title: 'Спонтанный ночной драйв', text: 'Собраться за 15 минут и поехать смотреть ночной город под любимый плейлист' },
    { title: 'Ужин при свечах без телефонов', text: 'Отключить уведомления на 2 часа и устроить вечер только вдвоём' },
    { title: 'Дегустация с закрытыми глазами', text: 'Угадывать любимые вкусы и напитки, пока партнёр подаёт их по очереди' },
    { title: 'Медленный танец под звёздами', text: 'Включить атмосферный трек и потанцевать в полумраке' },
    { title: 'Сюжет «Первая встреча»', text: 'Разыграть знакомство в кофейне так, будто видите друг друга впервые' },
    { title: 'Конверт секретных желаний', text: 'Написать по 3 идеи для идеального свидания и вытянуть одно на выходные' },
  ];

  const FALLBACK_QUIZ = [
    { q: 'Колибри — единственная птица, способная летать задом наперёд.', a: true, exp: 'Факт! Их крылья вращаются по восьмёрке.' },
    { q: 'У осьминога всего одно сердце, но девять мозгов.', a: false, exp: 'Блеф! У осьминога три сердца и девять мозгов.' },
    { q: 'Мёд в герметичной банке практически не портится тысячи лет.', a: true, exp: 'Факт! Археологи находили съедобный мёд в древних гробницах.' },
    { q: 'Венера вращается вокруг своей оси быстрее, чем вокруг Солнца.', a: false, exp: 'Блеф! Сутки на Венере длиннее её года.' },
    { q: 'Бананы с точки зрения ботаники считаются ягодами.', a: true, exp: 'Факт! А вот клубника ботанически — не ягода.' },
    { q: 'Эйфелева башня летом становится выше примерно на 15 см.', a: true, exp: 'Факт! Металл расширяется от тепла.' },
  ];

  const FORTUNE_WEDGES = [
    { prize: 25, label: '+25', color: '#7DD3FC' },
    { prize: 50, label: '+50', color: '#A7F3D0' },
    { prize: 75, label: '+75', color: '#FDA4AF' },
    { prize: 100, label: '+100', color: '#C4B5FD' },
    { prize: 150, label: '+150', color: '#F4F1EA' },
    { prize: 250, label: '+250', color: '#FDE047' },
  ];

  /* -------------------- STORAGE & STATE -------------------- */
  const lsGet = (k, fallback) => {
    try {
      const v = localStorage.getItem(k);
      return v ? JSON.parse(v) : fallback;
    } catch (_) {
      return fallback;
    }
  };
  const lsSet = (k, v) => {
    try { localStorage.setItem(k, JSON.stringify(v)); } catch (_) {}
  };

  const STATE = {
    theme: lsGet('spark_theme', 'plasma'),
    tab: 'play',
    playSubview: 'home',
    mode: lsGet('spark_mode', 'duo'),
    heatIdx: Number(lsGet('spark_heat_idx', 1)),
    onlyCustom: lsGet('spark_only_custom', false),
    categories: FALLBACK_CATEGORIES.slice(),
    selectedCat: 'classic',
    players: lsGet('spark_players', [USER.name !== 'Гость' ? USER.name : 'Игрок 1', 'Игрок 2']),
    sessionScores: lsGet('spark_session_scores', {}),
    roundCount: 0,
    currentPlayerIdx: 0,
    currentTask: null,
    votes: { fire: 0, laugh: 0, shock: 0 },
    timerLeft: 60,
    timerRunning: false,
    timerHandle: null,
    spinnerMode: 'bottle',
    spinnerAngle: 0,
    fortuneAngle: 0,
    fortuneSpinning: false,
    audioPlayer: null,
    profile: {
      score: 0,
      vip: false,
      vip_until: null,
      title: 'Новичок',
      active_title: 'Новичок',
      weekly_xp: 0,
      completed: 0,
      penalties: 0,
      streak: 0,
      freezes: 0,
      custom_count: 0,
      bonus_claimed_today: false,
      ref_count: 0,
      ref_link: `https://t.me/${BOT_USERNAME}`,
      pulse: { online_users: 42, total_users: 1200 },
    },
    leaderboard: [],
    wallPane: 'confessions',
    confessionFilter: 'all',
    confessions: [],
    customKind: 'truth',
    customList: [],
    compat: {
      questions: [],
      stage: 'intro',
      mode: 'local',
      code: '',
      step: 0,
      name1: USER.name,
      name2: 'Партнёр',
      answers1: [],
      answers2: [],
      linkUrl: '',
      result: null,
    },
    arenaGame: 'tictac',
    room: null,
    roomPoll: null,
    ttt: { board: Array(9).fill(''), xQ: [], oQ: [], turn: 0, winner: null },
    mines: { board: Array(9).fill(0), bombs: [], turn: 0, winner: null, loser: null },
    reflex: { phase: 'idle', timer: null, startAt: 0, winner: null },
    desire: { cards: FALLBACK_DESIRE.slice(), turn: 0, idx: 0, picks: [{}, {}], done: [false, false], unlocked: false },
    quiz: { items: FALLBACK_QUIZ.slice(), idx: 0, score: 0, total: 0, answered: false },
    profPane: 'me',
  };

  /* -------------------- DOM & HELPERS -------------------- */
  const $ = (id) => document.getElementById(id);

  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function haptic(kind = 'light') {
    try {
      if (!tg || !tg.HapticFeedback) return;
      if (kind === 'success' || kind === 'error' || kind === 'warning') {
        tg.HapticFeedback.notificationOccurred(kind);
      } else {
        tg.HapticFeedback.impactOccurred(kind);
      }
    } catch (_) {}
  }

  let toastTimer = null;
  function toast(msg, ms = 2400) {
    const el = $('toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), ms);
  }

  function applyTheme(themeId, silent = false) {
    const id = THEMES[themeId] ? themeId : 'plasma';
    const t = THEMES[id];
    STATE.theme = id;
    document.documentElement.setAttribute('data-theme', id);
    lsSet('spark_theme', id);
    const meta = $('meta-theme-color');
    if (meta) meta.setAttribute('content', t.bg);
    if (tg) {
      try {
        if (tg.setHeaderColor) tg.setHeaderColor(t.bg);
        if (tg.setBackgroundColor) tg.setBackgroundColor(t.bg);
      } catch (_) {}
    }
    if ($('ui-theme-name')) $('ui-theme-name').textContent = t.name;
    document.querySelectorAll('[data-theme-pick]').forEach((el) => {
      el.classList.toggle('active', el.dataset.themePick === id);
    });
    if (STATE.playSubview === 'spinner') drawPlayersWheel();
    if (STATE.tab === 'profile' && STATE.profPane === 'shop') drawFortuneWheel();
    if (!silent) haptic('light');
  }

  function burstConfetti(count = 26) {
    const layer = $('confetti-layer');
    if (!layer) return;
    const colors = (THEMES[STATE.theme] || THEMES.plasma).wheel;
    for (let i = 0; i < count; i++) {
      const dot = document.createElement('span');
      const sz = 6 + Math.random() * 6;
      dot.style.cssText = `
        position:fixed;left:${15 + Math.random() * 70}%;top:32%;
        width:${sz}px;height:${sz}px;border-radius:99px;
        background:${colors[i % colors.length]};pointer-events:none;z-index:200;
        transform:translate(0,0) rotate(${Math.random() * 360}deg);
        transition:transform 0.85s cubic-bezier(.15,.85,.35,1), opacity 0.85s ease;
      `;
      layer.appendChild(dot);
      requestAnimationFrame(() => {
        const dx = (Math.random() - 0.5) * 260;
        const dy = 140 + Math.random() * 240;
        dot.style.transform = `translate(${dx}px, ${dy}px) rotate(${360 + Math.random() * 360}deg)`;
        dot.style.opacity = '0';
      });
      setTimeout(() => dot.remove(), 900);
    }
  }

  function authHeaders(extra = {}) {
    const h = Object.assign({ Accept: 'application/json' }, extra);
    if (tg && tg.initData) h['X-Telegram-Init-Data'] = tg.initData;
    return h;
  }

  async function apiGet(path) {
    const res = await fetch(path, { headers: authHeaders() });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    return res.json();
  }

  async function apiPost(path, body) {
    const res = await fetch(path, {
      method: 'POST',
      headers: authHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(body || {}),
    });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    return res.json();
  }

  function openModal(title, html) {
    const back = $('modal-backdrop');
    if (!back) return;
    $('modal-title').textContent = title;
    $('modal-body').innerHTML = html;
    back.classList.remove('hidden');
  }

  function closeModal() {
    $('modal-backdrop')?.classList.add('hidden');
  }

  function shareLink(url, text) {
    const shareUrl = `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text)}`;
    if (tg && tg.openTelegramLink) tg.openTelegramLink(shareUrl);
    else copyText(`${text} ${url}`);
  }

  async function copyText(str) {
    try {
      await navigator.clipboard.writeText(str);
      toast('Скопировано в буфер');
    } catch (_) {
      toast(str);
    }
  }

  async function payWithStars(plan, onPaid) {
    haptic('medium');
    try {
      const data = await apiPost('/api/invoice', { plan, user_id: USER.id });
      if (!data.ok || !data.url) {
        toast(data.error || 'Оплата Stars доступна внутри Telegram');
        return;
      }
      if (tg && tg.openInvoice) {
        tg.openInvoice(data.url, async (status) => {
          if (status === 'paid') {
            haptic('success');
            burstConfetti(32);
            await refreshProfile();
            await loadCategories();
            renderAllDynamic();
            if (onPaid) onPaid();
            toast('⭐ Оплата прошла успешно!');
          } else if (status === 'failed') {
            toast('Оплата не прошла');
          }
        });
      } else {
        toast('Откройте Mini App в Telegram для оплаты Stars');
      }
    } catch (_) {
      toast('Оплата Stars доступна внутри Telegram');
    }
  }

  /* -------------------- HEADER & SESSION SCOREBOARD -------------------- */
  function syncTopbar() {
    const p = STATE.profile;
    if ($('ui-score')) $('ui-score').textContent = String(p.score || 0);
    if ($('ui-streak')) $('ui-streak').textContent = String(p.streak || 0);
    if ($('shop-coins-val')) $('shop-coins-val').textContent = String(p.score || 0);
    if ($('ui-hero-players') && p.pulse && p.pulse.total_users) {
      const n = Number(p.pulse.total_users);
      const fmt = n.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
      $('ui-hero-players').textContent = `${fmt} игроков`;
    }
    const vipBtn = $('btn-top-vip');
    if (vipBtn) {
      vipBtn.textContent = p.vip ? 'VIP ✓' : 'VIP';
      vipBtn.classList.toggle('active', Boolean(p.vip));
    }
    const dailyBanner = $('btn-daily-banner');
    if (dailyBanner) {
      dailyBanner.classList.toggle('hidden', Boolean(p.bonus_claimed_today) || USER.id === 0);
    }
    if ($('ui-players-badge')) $('ui-players-badge').textContent = String(STATE.players.length);
    renderSessionScoreboard();
  }

  function renderSessionScoreboard() {
    const board = $('session-board');
    const list = $('session-scores-list');
    if (!board || !list) return;
    const total = Object.values(STATE.sessionScores).reduce((a, b) => a + Number(b || 0), 0);
    if (total === 0) {
      board.classList.add('hidden');
      return;
    }
    board.classList.remove('hidden');
    const maxScore = Math.max(...STATE.players.map((p) => Number(STATE.sessionScores[p] || 0)));
    list.innerHTML = STATE.players.map((p) => {
      const sc = Number(STATE.sessionScores[p] || 0);
      const isLeader = sc > 0 && sc === maxScore;
      return `<span class="session-chip ${isLeader ? 'leader' : ''}">${isLeader ? '👑 ' : ''}${esc(p)}: ${sc}</span>`;
    }).join('');
  }

  /* -------------------- DATA FETCHERS -------------------- */
  async function refreshProfile() {
    try {
      const q = new URLSearchParams({ user_id: String(USER.id), name: USER.name, username: USER.username });
      const data = await apiGet(`/api/profile?${q.toString()}`);
      STATE.profile = Object.assign({}, STATE.profile, data);
    } catch (_) {}
    syncTopbar();
  }

  async function loadCategories() {
    try {
      const data = await apiGet(`/api/categories?user_id=${USER.id}`);
      if (data && Array.isArray(data.categories) && data.categories.length) {
        STATE.categories = data.categories;
      }
      if (typeof data.custom_count === 'number') STATE.profile.custom_count = data.custom_count;
    } catch (_) {}
  }

  async function loadStats() {
    try {
      const data = await apiGet(`/api/stats?user_id=${USER.id}`);
      if (data.pulse) STATE.profile.pulse = data.pulse;
      if (Array.isArray(data.leaderboard)) STATE.leaderboard = data.leaderboard;
      syncTopbar();
    } catch (_) {}
  }

  async function loadConfessions() {
    try {
      const data = await apiGet(`/api/confessions?user_id=${USER.id}`);
      STATE.confessions = Array.isArray(data.items) ? data.items : [];
    } catch (_) {}
  }

  async function loadCustomList() {
    if (!USER.id) return;
    try {
      const data = await apiGet(`/api/custom?user_id=${USER.id}`);
      STATE.customList = Array.isArray(data.items) ? data.items : [];
    } catch (_) {}
  }

  async function loadCompatQuestions(code = '') {
    try {
      const url = code ? `/api/compat?code=${encodeURIComponent(code)}` : '/api/compat';
      const data = await apiGet(url);
      if (Array.isArray(data.questions) && data.questions.length) {
        STATE.compat.questions = data.questions;
      }
      if (code && data.session) {
        STATE.compat.code = code;
        STATE.compat.mode = 'join';
        STATE.compat.name1 = data.session.creator_name || 'Партнёр';
        STATE.compat.stage = 'p2';
        STATE.compat.step = 0;
        STATE.compat.answers2 = [];
      }
    } catch (_) {}
  }

  async function loadDesireAndQuiz() {
    try {
      const d = await apiGet(`/api/desire/cards?user_id=${USER.id}`);
      if (d && Array.isArray(d.cards) && d.cards.length) STATE.desire.cards = d.cards;
    } catch (_) {}
    try {
      const q = await apiGet(`/api/quiz/pack?pack=quiz_movies&user_id=${USER.id}`);
      if (q && Array.isArray(q.items) && q.items.length) STATE.quiz.items = q.items;
    } catch (_) {}
  }

  /* -------------------- NAVIGATION -------------------- */
  function setTab(tabName) {
    STATE.tab = tabName;
    haptic('light');
    document.querySelectorAll('.tab-view').forEach((el) => {
      el.classList.toggle('active', el.id === `tab-${tabName}`);
    });
    document.querySelectorAll('.dock-item').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.tab === tabName);
    });
    if (tabName === 'play') renderDecksGrid();
    else if (tabName === 'arena') renderArenaCurrent();
    else if (tabName === 'wall') renderWallCurrent();
    else if (tabName === 'profile') renderProfileTab();
  }

  function setPlaySubview(sub) {
    STATE.playSubview = sub;
    if (sub !== 'card') stopTimer();
    ['home', 'turn', 'card', 'spinner'].forEach((id) => {
      const el = $(`view-${id}`);
      if (el) el.classList.toggle('active', id === sub);
    });
    if (sub === 'turn') renderTurnView();
    if (sub === 'spinner') renderSpinnerView();
  }

  /* ============================================================
     TAB 1: ИГРА
     ============================================================ */
  function currentHeat() {
    return HEAT_LEVELS[STATE.heatIdx] || HEAT_LEVELS[1];
  }

  function applyHeatUI() {
    const h = currentHeat();
    const hero = $('hero-heat-card');
    if (hero) hero.dataset.heat = h.key;
    if ($('heat-mode-hint')) $('heat-mode-hint').textContent = h.hint;
    document.querySelectorAll('.heat-pill').forEach((btn) => {
      btn.classList.toggle('active', Number(btn.dataset.heatVal) === STATE.heatIdx);
    });
    lsSet('spark_heat_idx', STATE.heatIdx);
  }

  function getActiveCategoryObj() {
    if (STATE.selectedCat === 'mix') return { key: 'mix', title: 'Горячий микс', emoji: '🎲' };
    if (STATE.selectedCat === 'custom') return { key: 'custom', title: 'Свои карты', emoji: '✍️' };
    return STATE.categories.find((c) => c.key === STATE.selectedCat) || STATE.categories[0];
  }

  function deckSvg(key) {
    const s = 'width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" class="svg-ic"';
    const map = {
      classic: `<svg ${s}><rect x="4" y="4" width="16" height="16" rx="4"/><circle cx="9" cy="9" r="1.1" fill="currentColor"/><circle cx="15" cy="9" r="1.1" fill="currentColor"/><circle cx="12" cy="12" r="1.1" fill="currentColor"/><circle cx="9" cy="15" r="1.1" fill="currentColor"/><circle cx="15" cy="15" r="1.1" fill="currentColor"/></svg>`,
      party: `<svg ${s}><path d="M5 19l4-10 6 6-10 4z"/><path d="M14 5l1 2M19 10l-2 1M17 6l2-2"/></svg>`,
      confessions: `<svg ${s}><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1.1-4.8A8 8 0 1 1 21 12z"/><circle cx="9.5" cy="12" r="1" fill="currentColor"/><circle cx="14.5" cy="12" r="1" fill="currentColor"/></svg>`,
      romantic: `<svg ${s}><path d="M12 20s-7-4.5-8.5-9A4.8 4.8 0 0 1 12 6.8 4.8 4.8 0 0 1 20.5 11C19 15.5 12 20 12 20z"/></svg>`,
      philosophical: `<svg ${s}><path d="M2 12s3.8-6 10-6 10 6 10 6-3.8 6-10 6-10-6-10-6z"/><circle cx="12" cy="12" r="3"/></svg>`,
      funny: `<svg ${s}><circle cx="12" cy="12" r="9"/><path d="M8.5 14c1 1.8 2.2 2.5 3.5 2.5s2.5-.7 3.5-2.5"/><circle cx="9" cy="10" r="1" fill="currentColor"/><circle cx="15" cy="10" r="1" fill="currentColor"/></svg>`,
      flags: `<svg ${s}><path d="M5 21V4"/><path d="M5 4h12l-2.5 4L17 12H5z"/></svg>`,
      late_night: `<svg ${s}><path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z"/></svg>`,
      dilemmas: `<svg ${s}><path d="M12 4v16M6 8h12M6 8l-2.5 6h5L6 8zM18 8l-2.5 6h5L18 8z"/></svg>`,
      flirt_chemistry: `<svg ${s}><path d="M13 2L4 14h7l-1 8 9-12h-7l1-8z"/></svg>`,
      voice_tasks: `<svg ${s}><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>`,
      extreme: `<svg ${s}><path d="M12 3c2 3 5 5.2 5 9a5 5 0 1 1-10 0c0-2 1-3.8 2-5 0 2 1.5 2.5 1.5 2.5S10 6 12 3z"/></svg>`,
      hardcore: `<svg ${s}><polygon points="12,3 21,19 3,19"/><line x1="12" y1="9" x2="12" y2="13.5"/><circle cx="12" cy="16.2" r=".8" fill="currentColor"/></svg>`,
      intimate_18: `<svg ${s}><rect x="5" y="10" width="14" height="11" rx="3"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/><circle cx="12" cy="15.5" r="1.3" fill="currentColor"/></svg>`,
    };
    return map[key] || `<svg ${s}><polygon points="12,3 14.8,9 21,9.8 16.5,14.2 17.6,20.5 12,17.4 6.4,20.5 7.5,14.2 3,9.8 9.2,9"/></svg>`;
  }

  function renderDecksGrid() {
    const grid = $('deck-grid');
    if (!grid) return;
    if ($('ui-decks-meta')) $('ui-decks-meta').textContent = `${STATE.categories.length} КАТЕГОРИЙ`;

    grid.innerHTML = STATE.categories.map((cat) => {
      const meta = CATEGORY_META[cat.key] || { desc: 'Вопросы и вызовы', hot: false, tone: 'tone-mint' };
      let badgeHtml = '';
      if (cat.locked) {
        badgeHtml = '<span class="nb-stamp stamp-black">VIP</span>';
      } else if (cat.vip) {
        badgeHtml = '<span class="nb-stamp stamp-yellow">VIP</span>';
      } else if (meta.hot) {
        badgeHtml = '<span class="nb-stamp stamp-yellow">HOT</span>';
      }
      return `
        <button class="deck-card ${meta.tone} ${cat.locked ? 'is-locked' : ''}" data-deck="${esc(cat.key)}" type="button">
          <div class="deck-top">
            <span class="deck-icon-box">${deckSvg(cat.key)}</span>
            ${badgeHtml}
          </div>
          <div class="deck-name">${esc(cat.title)}</div>
          <div class="deck-bottom">
            <span>${cat.count || 50} карт</span>
            <span>→</span>
          </div>
        </button>
      `;
    }).join('');

    grid.querySelectorAll('[data-deck]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const key = btn.dataset.deck;
        const cat = STATE.categories.find((c) => c.key === key);
        haptic('light');
        if (cat && cat.locked) {
          openLockedDeckModal(cat);
          return;
        }
        STATE.selectedCat = STATE.onlyCustom ? 'custom' : key;
        setPlaySubview('turn');
      });
    });
  }

  function openLockedDeckModal(cat) {
    openModal(`${cat.emoji} ${cat.title} · VIP 18+`, `
      <p class="card-desc" style="margin-bottom:14px;">
        Закрытая колода (${cat.count || 50} карт) открывается с VIP-доступом за Telegram Stars или в Магазине за SCoins.
      </p>
      <div style="display:grid;gap:9px;">
        <button class="nb-btn btn-yellow btn-lg" id="mdl-vip-day" type="button">На вечер (24ч) · 25 ⭐</button>
        <button class="nb-btn btn-coral btn-lg" id="mdl-vip-month" type="button">Месяц VIP (-75%) · 188 ⭐</button>
        <button class="nb-btn btn-white" id="mdl-go-shop" type="button">Открыть магазин →</button>
      </div>
    `);
    $('mdl-vip-day')?.addEventListener('click', () => payWithStars('day', () => {
      closeModal();
      STATE.selectedCat = cat.key;
      setPlaySubview('turn');
    }));
    $('mdl-vip-month')?.addEventListener('click', () => payWithStars('month', () => {
      closeModal();
      STATE.selectedCat = cat.key;
      setPlaySubview('turn');
    }));
    $('mdl-go-shop')?.addEventListener('click', () => {
      closeModal();
      STATE.profPane = 'shop';
      setTab('profile');
    });
  }

  function openPlayersModal() {
    const renderList = () => STATE.players.map((p, i) => `
      <div class="nb-card" style="display:flex;justify-content:space-between;align-items:center;padding:10px 12px;margin-bottom:8px;">
        <span style="font-weight:800;">${i + 1}. ${esc(p)}</span>
        ${STATE.players.length > 2 ? `<button class="nb-icon-btn" data-rm-pl="${i}" type="button">✕</button>` : ''}
      </div>
    `).join('');

    openModal('Игроки за столом', `
      <div id="mdl-players-list">${renderList()}</div>
      <div class="players-add-row" style="margin-top:10px;">
        <input type="text" id="mdl-player-input" class="nb-input" placeholder="Имя игрока..." maxlength="20" />
        <button class="nb-btn btn-yellow" id="mdl-player-add" type="button">Добавить</button>
      </div>
    `);

    document.querySelectorAll('[data-rm-pl]').forEach((b) => {
      b.addEventListener('click', () => {
        STATE.players.splice(Number(b.dataset.rmPl), 1);
        if (STATE.currentPlayerIdx >= STATE.players.length) STATE.currentPlayerIdx = 0;
        lsSet('spark_players', STATE.players);
        syncTopbar();
        openPlayersModal();
      });
    });

    $('mdl-player-add')?.addEventListener('click', () => {
      const val = ($('mdl-player-input')?.value || '').trim();
      if (!val) return;
      if (STATE.players.length >= 12) { toast('Максимум 12 игроков'); return; }
      STATE.players.push(val);
      lsSet('spark_players', STATE.players);
      syncTopbar();
      openPlayersModal();
    });
  }

  function renderTurnView() {
    const cat = getActiveCategoryObj();
    const h = currentHeat();
    if ($('turn-deck-heat')) $('turn-deck-heat').textContent = h.label;
    if ($('turn-deck-title')) $('turn-deck-title').textContent = `${cat.emoji} ${cat.title}`;
    if ($('turn-current-player')) $('turn-current-player').textContent = STATE.players[STATE.currentPlayerIdx] || 'Игрок 1';

    const list = $('turn-players-list');
    if (list) {
      list.innerHTML = STATE.players.map((p, idx) => `
        <button class="player-chip ${idx === STATE.currentPlayerIdx ? 'active' : ''}" data-sel-pl="${idx}" type="button">
          <span>${esc(p)}</span>
          ${STATE.players.length > 2 ? `<span data-del-pl="${idx}" style="opacity:0.65;margin-left:4px;">×</span>` : ''}
        </button>
      `).join('');

      list.querySelectorAll('[data-sel-pl]').forEach((btn) => {
        btn.addEventListener('click', (e) => {
          const del = e.target.closest('[data-del-pl]');
          if (del) {
            e.stopPropagation();
            const i = Number(del.dataset.delPl);
            STATE.players.splice(i, 1);
            if (STATE.currentPlayerIdx >= STATE.players.length) STATE.currentPlayerIdx = 0;
            lsSet('spark_players', STATE.players);
            syncTopbar();
            renderTurnView();
            return;
          }
          STATE.currentPlayerIdx = Number(btn.dataset.selPl);
          haptic('light');
          renderTurnView();
        });
      });
    }
  }

  /* ---- Active Card + Timer ---- */
  function stopTimer() {
    if (STATE.timerHandle) {
      clearInterval(STATE.timerHandle);
      STATE.timerHandle = null;
    }
    STATE.timerRunning = false;
  }

  function updateTimerUI() {
    const val = $('timer-val');
    if (!val) return;
    const m = String(Math.floor(STATE.timerLeft / 60)).padStart(2, '0');
    const s = String(STATE.timerLeft % 60).padStart(2, '0');
    val.textContent = `${m}:${s}`;
  }

  function startTimer() {
    stopTimer();
    STATE.timerLeft = 60;
    STATE.timerRunning = true;
    updateTimerUI();
    STATE.timerHandle = setInterval(() => {
      if (!STATE.timerRunning) return;
      STATE.timerLeft = Math.max(0, STATE.timerLeft - 1);
      updateTimerUI();
      if (STATE.timerLeft === 0) {
        stopTimer();
        haptic('warning');
        toast('⏰ Время вышло!');
      }
    }, 1000);
  }

  async function drawCard(kind) {
    haptic('medium');
    const catKey = STATE.onlyCustom ? 'custom' : STATE.selectedCat;
    const heatKey = currentHeat().key;
    const modeParam = STATE.mode === 'online' ? 'both' : STATE.mode;
    const roomCode = STATE.room ? STATE.room.code : '';
    try {
      const q = new URLSearchParams({
        cat: catKey,
        kind,
        heat: heatKey,
        mode: modeParam,
        user_id: String(USER.id),
      });
      if (roomCode) q.set('room', roomCode);
      const task = await apiGet(`/api/task?${q.toString()}`);
      if (task.locked) {
        const c = STATE.categories.find((x) => x.key === task.category) || { key: task.category, title: task.category_title, emoji: task.emoji || '🔒', count: 50 };
        openLockedDeckModal(c);
        return;
      }
      STATE.currentTask = task;
    } catch (_) {
      const k = kind === 'random' ? (Math.random() < 0.5 ? 'truth' : 'dare') : kind;
      const pool = DEMO_TASKS[k] || DEMO_TASKS.truth;
      const cObj = getActiveCategoryObj();
      STATE.currentTask = {
        id: 'demo_' + Date.now(),
        category: catKey,
        category_title: cObj.title,
        emoji: cObj.emoji,
        kind: k,
        heat: heatKey,
        text: pool[Math.floor(Math.random() * pool.length)],
        twist: 'Задайте уточняющий вопрос и обсудите ответ 30 секунд!',
        is_trap: false,
      };
    }
    STATE.roundCount = (STATE.roundCount % 30) + 1;
    STATE.votes = { fire: 0, laugh: 0, shock: 0 };
    renderCardView();
    setPlaySubview('card');
    startTimer();
  }

  function renderCardView() {
    const t = STATE.currentTask;
    if (!t) return;
    const player = STATE.players[STATE.currentPlayerIdx] || 'Игрок 1';
    const h = currentHeat();
    if ($('card-player-meta')) $('card-player-meta').textContent = `${player} · ${h.label}`;
    if ($('card-deck-meta')) $('card-deck-meta').textContent = `${t.emoji || '🎲'} ${t.category_title || ''}`;

    const pct = Math.min(100, Math.round((STATE.roundCount / 30) * 100));
    if ($('round-progress-fill')) $('round-progress-fill').style.width = `${Math.max(8, pct)}%`;
    if ($('round-counter')) $('round-counter').textContent = `${STATE.roundCount} / 30`;

    const card = $('active-task-card');
    if (card) card.dataset.kind = t.is_trap ? 'trap' : t.kind;

    const badge = $('card-kind-badge');
    if (badge) {
      badge.textContent = t.is_trap ? '💣 ЛОВУШКА' : (t.kind === 'truth' ? 'ПРАВДА' : 'ДЕЙСТВИЕ');
    }
    if ($('card-task-text')) $('card-task-text').textContent = t.text;
    const twistBox = $('card-twist-box');
    if (twistBox) twistBox.classList.add('hidden');
    if ($('card-twist-text')) $('card-twist-text').textContent = t.twist || '';

    ['fire', 'laugh', 'shock'].forEach((k) => {
      if ($(`vote-${k}`)) $(`vote-${k}`).textContent = String(STATE.votes[k]);
    });
  }

  async function completeCard(ok) {
    const t = STATE.currentTask;
    const player = STATE.players[STATE.currentPlayerIdx] || 'Игрок 1';
    stopTimer();
    if (ok) {
      STATE.sessionScores[player] = Number(STATE.sessionScores[player] || 0) + 1;
      lsSet('spark_session_scores', STATE.sessionScores);
      renderSessionScoreboard();
      haptic('success');
      burstConfetti(28);
    } else {
      haptic('warning');
    }

    if (USER.id && t && t.id && !String(t.id).startsWith('demo_')) {
      try {
        const res = await apiPost('/api/complete', {
          user_id: USER.id,
          name: USER.name,
          ok,
          task_id: t.id,
        });
        if (res.profile) {
          STATE.profile = Object.assign({}, STATE.profile, res.profile);
          syncTopbar();
        }
        if (res.delta > 0) toast(`+${res.delta} SCoins!`);
        else toast(ok ? 'Выполнено!' : 'Пропущено');
      } catch (_) {
        toast(ok ? 'Выполнено!' : 'Пропущено');
      }
    } else {
      toast(ok ? `${player}: +1 очко в партии!` : 'Пропущено');
    }
    STATE.currentPlayerIdx = (STATE.currentPlayerIdx + 1) % STATE.players.length;
    setPlaySubview('turn');
  }

  function speakCardText() {
    const t = STATE.currentTask;
    if (!t || !t.text) return;
    haptic('light');
    try {
      if (STATE.audioPlayer) {
        STATE.audioPlayer.pause();
        STATE.audioPlayer = null;
      }
      const audio = new Audio(`/api/tts?text=${encodeURIComponent(t.text)}&lang=ru`);
      STATE.audioPlayer = audio;
      audio.play().catch(() => {
        if ('speechSynthesis' in window) {
          window.speechSynthesis.cancel();
          const u = new SpeechSynthesisUtterance(t.text);
          u.lang = 'ru-RU';
          window.speechSynthesis.speak(u);
        } else {
          toast('Озвучка недоступна на этом устройстве');
        }
      });
    } catch (_) {
      toast('Озвучка недоступна');
    }
  }

  function exportStoryPoster() {
    const t = STATE.currentTask;
    if (!t) return;
    const canvas = document.createElement('canvas');
    canvas.width = 1080;
    canvas.height = 1920;
    const ctx = canvas.getContext('2d');

    // Cream paper background
    ctx.fillStyle = '#FFFDF7';
    ctx.fillRect(0, 0, 1080, 1920);

    // Subtle grid
    ctx.strokeStyle = 'rgba(26,26,36,0.06)';
    ctx.lineWidth = 2;
    for (let x = 0; x < 1080; x += 72) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 1920); ctx.stroke();
    }
    for (let y = 0; y < 1920; y += 72) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(1080, y); ctx.stroke();
    }

    // Header
    ctx.fillStyle = '#1A1A24';
    ctx.font = '900 56px Unbounded, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('SPARK 18+', 540, 240);

    // Tactile lip shadow
    ctx.fillStyle = '#1A1A24';
    ctx.beginPath();
    ctx.roundRect(104, 480, 860, 920, 44);
    ctx.fill();

    // Card fill
    ctx.fillStyle = t.kind === 'truth' ? '#C2F8EB' : '#FFF0A6';
    ctx.strokeStyle = '#1A1A24';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.roundRect(104, 464, 860, 920, 44);
    ctx.fill();
    ctx.stroke();

    // Badge
    ctx.fillStyle = '#1A1A24';
    ctx.beginPath();
    ctx.roundRect(360, 540, 360, 74, 37);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '800 32px Unbounded, sans-serif';
    ctx.fillText(t.kind === 'truth' ? 'ПРАВДА' : 'ДЕЙСТВИЕ', 540, 588);

    // Text wrap
    ctx.fillStyle = '#111111';
    ctx.font = '800 48px Inter, sans-serif';
    const words = String(t.text).split(' ');
    let line = '';
    let y = 760;
    for (const w of words) {
      const test = line ? `${line} ${w}` : w;
      if (ctx.measureText(test).width > 720 && line) {
        ctx.fillText(line, 540, y);
        line = w;
        y += 70;
      } else {
        line = test;
      }
    }
    if (line) ctx.fillText(line, 540, y);

    // Footer
    ctx.fillStyle = '#111111';
    ctx.font = '700 34px Inter, sans-serif';
    ctx.fillText(`@${BOT_USERNAME}`, 540, 1620);

    try {
      const a = document.createElement('a');
      a.href = canvas.toDataURL('image/png');
      a.download = `spark-story-${Date.now()}.png`;
      a.click();
      toast('📸 Постер сохранён!');
    } catch (_) {
      toast('Не удалось сохранить постер');
    }
  }

  function openTrapModal() {
    openModal('💣 Секретная ловушка · 19 ⭐', `
      <p class="card-desc" style="margin-bottom:12px;">
        Твоя карта выпадет следующей в текущей колоде или комнате с пометкой «Ловушка».
      </p>
      <div class="nb-seg mini-seg" id="mdl-trap-kind" style="margin-bottom:10px;">
        <button class="nb-seg-btn active" data-tk="dare" type="button">Действие</button>
        <button class="nb-seg-btn" data-tk="truth" type="button">Правда</button>
      </div>
      <textarea id="mdl-trap-text" class="nb-textarea" rows="3" maxlength="260" placeholder="Напиши каверзный вопрос или задание..."></textarea>
      <button class="nb-btn btn-coral btn-lg" id="mdl-trap-send" style="margin-top:12px;" type="button">Зарядить ловушку · 19 ⭐</button>
    `);
    let tk = 'dare';
    document.querySelectorAll('#mdl-trap-kind [data-tk]').forEach((b) => {
      b.addEventListener('click', () => {
        tk = b.dataset.tk;
        document.querySelectorAll('#mdl-trap-kind [data-tk]').forEach((x) => x.classList.toggle('active', x === b));
      });
    });
    $('mdl-trap-send')?.addEventListener('click', () => {
      const text = ($('mdl-trap-text')?.value || '').trim();
      if (text.length < 4) { toast('Напиши хотя бы 4 символа'); return; }
      const roomCode = STATE.room ? STATE.room.code : '';
      payWithStars('trap_19', async () => {
        try {
          await apiPost('/api/trap', { user_id: USER.id, room: roomCode, kind: tk, text });
          closeModal();
          toast('💣 Ловушка заряжена!');
        } catch (_) {
          toast('Ошибка отправки');
        }
      });
    });
  }

  /* ---- Party Spinner ---- */
  function renderSpinnerView() {
    const isBottle = STATE.spinnerMode === 'bottle';
    $('stage-bottle')?.classList.toggle('active', isBottle);
    $('stage-wheel')?.classList.toggle('active', !isBottle);
    document.querySelectorAll('.spinner-mode-seg .nb-seg-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.spinMode === STATE.spinnerMode);
    });

    const ring = $('bottle-ring');
    if (ring) {
      ring.innerHTML = STATE.players.map((p, i) => {
        const ang = (i / STATE.players.length) * Math.PI * 2 - Math.PI / 2;
        const left = 50 + Math.cos(ang) * 41;
        const top = 50 + Math.sin(ang) * 41;
        return `<span class="bottle-seat" data-seat="${i}" style="left:${left}%;top:${top}%;">${esc(p)}</span>`;
      }).join('');
    }
    drawPlayersWheel();
  }

  function drawPlayersWheel() {
    const canvas = $('players-wheel-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const r = canvas.width / 2;
    const n = STATE.players.length;
    const themeObj = THEMES[STATE.theme] || THEMES.plasma;
    const colors = themeObj.wheel;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    for (let i = 0; i < n; i++) {
      const start = (i / n) * Math.PI * 2 - Math.PI / 2;
      const end = ((i + 1) / n) * Math.PI * 2 - Math.PI / 2;
      ctx.beginPath();
      ctx.moveTo(r, r);
      ctx.arc(r, r, r - 2, start, end);
      ctx.closePath();
      ctx.fillStyle = colors[i % colors.length];
      ctx.fill();
      ctx.strokeStyle = themeObj.card;
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.save();
      ctx.translate(r, r);
      ctx.rotate((start + end) / 2);
      ctx.textAlign = 'right';
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '800 13px Manrope, sans-serif';
      ctx.fillText(STATE.players[i].slice(0, 12), r - 18, 5);
      ctx.restore();
    }
  }

  function spinParty() {
    const n = STATE.players.length;
    const winnerIdx = Math.floor(Math.random() * n);
    const slice = 360 / n;
    haptic('medium');

    if (STATE.spinnerMode === 'bottle') {
      STATE.spinnerAngle += 360 * 5 + winnerIdx * slice;
      const ptr = $('bottle-pointer');
      if (ptr) ptr.style.transform = `translate(-50%,-50%) rotate(${STATE.spinnerAngle}deg)`;
    } else {
      STATE.spinnerAngle += 360 * 5 + (360 - (winnerIdx * slice + slice / 2));
      const cvs = $('players-wheel-canvas');
      if (cvs) cvs.style.transform = `rotate(${STATE.spinnerAngle}deg)`;
    }

    setTimeout(() => {
      STATE.currentPlayerIdx = winnerIdx;
      haptic('success');
      if ($('spinner-result')) $('spinner-result').textContent = `🎯 Выпал(а): ${STATE.players[winnerIdx]}`;
      document.querySelectorAll('.bottle-seat').forEach((s) => {
        s.classList.toggle('active', Number(s.dataset.seat) === winnerIdx);
      });
    }, 3100);
  }

  /* ============================================================
     TAB 2: АРЕНА
     ============================================================ */
  function startRoomPolling() {
    stopRoomPolling();
    if (!STATE.room) return;
    STATE.roomPoll = setInterval(async () => {
      if (!STATE.room) { stopRoomPolling(); return; }
      try {
        const res = await apiGet(`/api/room/state?code=${encodeURIComponent(STATE.room.code)}`);
        if (res.ok && res.room) {
          STATE.room = res.room;
          if (STATE.tab === 'arena') renderArenaCurrent();
        }
      } catch (_) {}
    }, 2400);
  }

  function stopRoomPolling() {
    if (STATE.roomPoll) {
      clearInterval(STATE.roomPoll);
      STATE.roomPoll = null;
    }
  }

  async function sendRoomAction(action, extra = {}) {
    if (!STATE.room) return;
    try {
      const res = await apiPost('/api/room/action', Object.assign({
        code: STATE.room.code,
        user_id: USER.id,
        action,
      }, extra));
      if (!res.ok && res.error) toast(res.error);
      if (res.room) {
        STATE.room = res.room;
        renderArenaCurrent();
      }
    } catch (_) {
      toast('Ошибка синхронизации комнаты');
    }
  }

  function renderRoomHeader() {
    const r = STATE.room;
    $('room-actions-idle')?.classList.toggle('hidden', Boolean(r));
    $('room-actions-active')?.classList.toggle('hidden', !r);
    if ($('room-mode-badge')) $('room-mode-badge').textContent = r ? 'Онлайн 4×4' : 'Локально';
    if (r) {
      if ($('ui-room-code')) $('ui-room-code').textContent = r.code;
      const names = (r.players || []).map((p) => p.name).join(' vs ');
      if ($('ui-room-players')) $('ui-room-players').textContent = `${(r.players || []).length}/2`;
      if ($('room-status-text')) $('room-status-text').textContent = names || 'Ожидание соперника...';
    } else if ($('room-status-text')) {
      $('room-status-text').textContent = 'Играй на одном экране или создай комнату по коду';
    }
  }

  function renderArenaCurrent() {
    renderRoomHeader();
    document.querySelectorAll('.arena-pill').forEach((p) => {
      p.classList.toggle('active', p.dataset.arenaGame === STATE.arenaGame);
    });
    ['tictac', 'mines', 'reflex', 'desire', 'quiz'].forEach((g) => {
      $(`pane-${g}`)?.classList.toggle('active', g === STATE.arenaGame);
    });
    if (STATE.arenaGame === 'tictac') renderTicTac();
    else if (STATE.arenaGame === 'mines') renderMines();
    else if (STATE.arenaGame === 'desire') renderDesire();
    else if (STATE.arenaGame === 'quiz') renderQuiz();
  }

  function renderTicTac() {
    const boardEl = $('ttt-board');
    if (!boardEl) return;
    const r = STATE.room;
    const is4 = Boolean(r);
    boardEl.classList.toggle('grid-4', is4);
    const board = is4 ? r.board : STATE.ttt.board;
    const turn = is4 ? r.turn : STATE.ttt.turn;
    const winner = is4 ? r.winner : STATE.ttt.winner;
    const p1 = is4 ? (r.players[0]?.name || 'Игрок 1') : (STATE.players[0] || 'Игрок 1');
    const p2 = is4 ? (r.players[1]?.name || 'Игрок 2') : (STATE.players[1] || 'Игрок 2');

    if ($('ttt-chip-x')) {
      $('ttt-chip-x').textContent = `✕ ${p1}`;
      $('ttt-chip-x').classList.toggle('active', turn === 0 && winner == null);
    }
    if ($('ttt-chip-o')) {
      $('ttt-chip-o').textContent = `○ ${p2}`;
      $('ttt-chip-o').classList.toggle('active', turn === 1 && winner == null);
    }
    if ($('ttt-sub')) {
      $('ttt-sub').textContent = winner != null
        ? `🏆 Победил(а): ${winner === 0 ? p1 : p2}! Проигравший выполняет Действие!`
        : (is4 ? 'Собери 4 в ряд (макс. 5 фигур)' : 'Не больше 3 фигур у каждого — 4-я стирает старую');
    }

    const xQ = is4 ? (r.movesX || []) : STATE.ttt.xQ;
    const oQ = is4 ? (r.movesO || []) : STATE.ttt.oQ;
    const limit = is4 ? 5 : 3;
    const fadeIdx = winner == null
      ? (turn === 0 && xQ.length >= limit ? xQ[0] : (turn === 1 && oQ.length >= limit ? oQ[0] : -1))
      : -1;

    boardEl.innerHTML = board.map((v, i) => `
      <button class="board-cell ${v === 'X' ? 'cell-x' : v === 'O' ? 'cell-o' : ''} ${i === fadeIdx ? 'cell-fade' : ''}" data-ttt="${i}" type="button">
        ${v === 'X' ? '✕' : v === 'O' ? '○' : ''}
      </button>
    `).join('');

    boardEl.querySelectorAll('[data-ttt]').forEach((cell) => {
      cell.addEventListener('click', () => {
        const idx = Number(cell.dataset.ttt);
        if (winner != null || board[idx] !== '') return;
        haptic('light');
        if (r) { sendRoomAction('tictac_tap', { index: idx }); return; }
        const st = STATE.ttt;
        const mark = st.turn === 0 ? 'X' : 'O';
        const q = st.turn === 0 ? st.xQ : st.oQ;
        if (q.length >= 3) st.board[q.shift()] = '';
        st.board[idx] = mark;
        q.push(idx);
        const wins = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
        if (wins.some(([a,b,c]) => st.board[a] === mark && st.board[b] === mark && st.board[c] === mark)) {
          st.winner = st.turn;
          haptic('success');
          burstConfetti(28);
        } else {
          st.turn = 1 - st.turn;
        }
        renderTicTac();
      });
    });
  }

  function resetLocalTicTac() {
    STATE.ttt = { board: Array(9).fill(''), xQ: [], oQ: [], turn: 0, winner: null };
    renderTicTac();
  }

  function resetLocalMines() {
    const bombs = [];
    while (bombs.length < 3) {
      const n = Math.floor(Math.random() * 9);
      if (!bombs.includes(n)) bombs.push(n);
    }
    STATE.mines = { board: Array(9).fill(0), bombs, turn: 0, winner: null, loser: null };
    renderMines();
  }

  function renderMines() {
    const boardEl = $('mines-board');
    if (!boardEl) return;
    if (!STATE.room && !STATE.mines.bombs.length) resetLocalMines();
    const r = STATE.room;
    const is4 = Boolean(r);
    boardEl.classList.toggle('grid-4', is4);
    const size = is4 ? 16 : 9;
    const turn = is4 ? r.turn : STATE.mines.turn;
    const winner = is4 ? r.winner : STATE.mines.winner;
    const p1 = is4 ? (r.players[0]?.name || 'Игрок 1') : (STATE.players[0] || 'Игрок 1');
    const p2 = is4 ? (r.players[1]?.name || 'Игрок 2') : (STATE.players[1] || 'Игрок 2');

    if ($('mines-chip-1')) $('mines-chip-1').textContent = winner != null ? `🏆 ${winner === 0 ? p1 : p2}` : `Ход: ${turn === 0 ? p1 : p2}`;
    if ($('mines-chip-2')) $('mines-chip-2').textContent = `Мины: ${is4 ? (r.mines_count || 3) : 3}`;

    const cells = [];
    for (let i = 0; i < size; i++) {
      let state = 0;
      if (is4) {
        if ((r.revealed || []).includes(i)) state = (r.mine_indices || []).includes(i) ? -1 : 1;
      } else {
        state = STATE.mines.board[i];
      }
      cells.push(`
        <button class="board-cell ${state === 1 ? 'cell-safe' : state === -1 ? 'cell-boom' : ''}" data-mine="${i}" type="button">
          ${state === 1 ? '✓' : state === -1 ? '💥' : '?'}
        </button>
      `);
    }
    boardEl.innerHTML = cells.join('');

    boardEl.querySelectorAll('[data-mine]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.mine);
        if (winner != null) return;
        if (r) {
          if ((r.revealed || []).includes(idx)) return;
          haptic('light');
          sendRoomAction('mines_tap', { index: idx });
          return;
        }
        const st = STATE.mines;
        if (st.board[idx] !== 0) return;
        if (st.bombs.includes(idx)) {
          st.board[idx] = -1;
          st.loser = st.turn;
          st.winner = 1 - st.turn;
          haptic('error');
          toast(`💥 ${st.loser === 0 ? p1 : p2} подорвался и выполняет Действие!`);
        } else {
          st.board[idx] = 1;
          st.turn = 1 - st.turn;
          haptic('light');
        }
        renderMines();
      });
    });
  }

  function startReflexRound() {
    clearTimeout(STATE.reflex.timer);
    STATE.reflex = { phase: 'wait', timer: null, startAt: 0, winner: null };
    if ($('reflex-status')) $('reflex-status').textContent = 'ЖДИТЕ СИГНАЛ...';
    if ($('reflex-msg-1')) $('reflex-msg-1').textContent = 'Не жми раньше!';
    if ($('reflex-msg-2')) $('reflex-msg-2').textContent = 'Не жми раньше!';
    $('reflex-pad-1')?.classList.remove('go', 'win');
    $('reflex-pad-2')?.classList.remove('go', 'win');

    STATE.reflex.timer = setTimeout(() => {
      STATE.reflex.phase = 'go';
      STATE.reflex.startAt = performance.now();
      haptic('medium');
      if ($('reflex-status')) $('reflex-status').textContent = '⚡ ЖМИ!';
      if ($('reflex-msg-1')) $('reflex-msg-1').textContent = 'ТАПАЙ!';
      if ($('reflex-msg-2')) $('reflex-msg-2').textContent = 'ТАПАЙ!';
      $('reflex-pad-1')?.classList.add('go');
      $('reflex-pad-2')?.classList.add('go');
    }, 1500 + Math.random() * 2500);
  }

  function tapReflexPad(playerNum) {
    const st = STATE.reflex;
    if (st.phase === 'idle' || st.winner != null) return;
    if (st.phase === 'wait') {
      clearTimeout(st.timer);
      st.phase = 'done';
      st.winner = playerNum === 1 ? 2 : 1;
      haptic('error');
      if ($('reflex-status')) $('reflex-status').textContent = `Фальстарт Игрока ${playerNum}! Победил Игрок ${st.winner}`;
      $(`reflex-pad-${st.winner}`)?.classList.add('win');
      return;
    }
    if (st.phase === 'go') {
      const ms = Math.round(performance.now() - st.startAt);
      st.phase = 'done';
      st.winner = playerNum;
      haptic('success');
      burstConfetti(26);
      if ($('reflex-status')) $('reflex-status').textContent = `🏆 Игрок ${playerNum} быстрее (${ms} мс)!`;
      $(`reflex-pad-${playerNum}`)?.classList.add('win');
    }
  }

  function renderDesire() {
    const stage = $('desire-stage');
    if (!stage) return;
    const st = STATE.desire;
    const p1 = STATE.players[0] || 'Партнёр 1';
    const p2 = STATE.players[1] || 'Партнёр 2';
    const cards = st.cards.length ? st.cards : FALLBACK_DESIRE;

    if (st.done[0] && st.done[1]) {
      const matches = cards.map((c, i) => Object.assign({ i }, c)).filter((c) => st.picks[0][c.i] && st.picks[1][c.i]);
      const pct = Math.round((matches.length / cards.length) * 100);
      const canSeeAll = STATE.profile.vip || st.unlocked || matches.length <= 2;
      const shown = canSeeAll ? matches : matches.slice(0, 2);
      stage.innerHTML = `
        <div class="desire-card-item">
          <div class="venn-wrap">
            <div class="venn-circle venn-left">${esc(p1.slice(0, 8))}</div>
            <div class="venn-circle venn-right">${esc(p2.slice(0, 8))}</div>
            <div class="venn-center">${pct}% ⚡</div>
          </div>
          <div class="card-kicker" style="margin-bottom:8px;">СОВПАДЕНИЙ: ${matches.length}</div>
          ${shown.length ? shown.map((m) => `
            <div style="text-align:left;padding:10px 0;border-top:2px dashed rgba(17,17,17,0.15);">
              <strong>💘 ${esc(m.title)}</strong>
              <p class="card-desc" style="margin-top:3px;">${esc(m.text)}</p>
            </div>
          `).join('') : '<p class="card-desc">Совпадений пока нет — попробуйте ещё раз!</p>'}
          ${!canSeeAll ? `<button class="nb-btn btn-coral btn-lg" id="btn-desire-unlock" style="margin-top:12px;" type="button">Открыть ещё ${matches.length - 2} · 29 ⭐</button>` : ''}
        </div>
      `;
      $('btn-desire-unlock')?.addEventListener('click', () => payWithStars('desire_29', () => {
        st.unlocked = true;
        renderDesire();
      }));
      return;
    }

    const cur = cards[st.idx % cards.length];
    stage.innerHTML = `
      <div class="desire-card-item">
        <div class="nb-stamp stamp-lavender">${esc(st.turn === 0 ? p1 : p2)} · ${st.idx + 1} / ${cards.length}</div>
        <h4 style="margin:10px 0 6px;font-size:16px;font-family:Unbounded,sans-serif;">${esc(cur.title)}</h4>
        <p class="card-desc" style="margin-bottom:14px;">${esc(cur.text)}</p>
        <div class="desire-btns">
          <button class="nb-btn btn-white" id="btn-desire-no" type="button">✕ Пропустить</button>
          <button class="nb-btn btn-coral" id="btn-desire-yes" type="button">💘 Хочу</button>
        </div>
      </div>
    `;
    const choose = (yes) => {
      haptic('light');
      st.picks[st.turn][st.idx] = yes;
      if (st.idx < cards.length - 1) {
        st.idx++;
      } else {
        st.done[st.turn] = true;
        if (st.turn === 0) {
          st.turn = 1;
          st.idx = 0;
          toast(`Передайте телефон: выбирает ${p2}`);
        } else {
          haptic('success');
          burstConfetti(28);
        }
      }
      renderDesire();
    };
    $('btn-desire-no')?.addEventListener('click', () => choose(false));
    $('btn-desire-yes')?.addEventListener('click', () => choose(true));
  }

  function renderQuiz() {
    const st = STATE.quiz;
    const items = st.items.length ? st.items : FALLBACK_QUIZ;
    const item = items[st.idx % items.length];
    if ($('quiz-score-badge')) $('quiz-score-badge').textContent = `${st.score} / ${st.total}`;
    if ($('quiz-statement')) $('quiz-statement').textContent = item.q;
    const fb = $('quiz-feedback');
    if (fb && !st.answered) fb.classList.add('hidden');
  }

  function answerQuiz(val) {
    const st = STATE.quiz;
    const items = st.items.length ? st.items : FALLBACK_QUIZ;
    const item = items[st.idx % items.length];
    const ok = Boolean(item.a) === val;
    st.total++;
    if (ok) { st.score++; haptic('success'); } else { haptic('warning'); }
    st.answered = true;
    const fb = $('quiz-feedback');
    if (fb) {
      fb.textContent = `${ok ? '✓ Верно!' : '✕ Мимо — выполняй Действие!'} ${item.exp || ''}`;
      fb.classList.remove('hidden');
    }
    if ($('quiz-score-badge')) $('quiz-score-badge').textContent = `${st.score} / ${st.total}`;
    setTimeout(() => {
      st.idx = (st.idx + 1) % items.length;
      st.answered = false;
      renderQuiz();
    }, 1700);
  }

  /* ============================================================
     TAB 3: СТЕНА
     ============================================================ */
  function renderWallCurrent() {
    document.querySelectorAll('.wall-sub-seg .nb-seg-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.wallPane === STATE.wallPane);
    });
    ['confessions', 'custom', 'compat'].forEach((p) => {
      $(`wall-${p}`)?.classList.toggle('active', p === STATE.wallPane);
    });
    if (STATE.wallPane === 'confessions') renderConfessionsList();
    else if (STATE.wallPane === 'custom') renderCustomList();
    else if (STATE.wallPane === 'compat') renderCompat();
  }

  function renderConfessionsList() {
    const host = $('confessions-list');
    if (!host) return;
    let items = STATE.confessions.slice();
    if (STATE.confessionFilter === 'top') {
      items.sort((a, b) => ((b.fire || 0) + (b.heart || 0) + (b.shock || 0)) - ((a.fire || 0) + (a.heart || 0) + (a.shock || 0)));
    }
    if (!items.length) {
      host.innerHTML = '<div class="nb-card"><p class="card-desc">Пока нет признаний — напиши первым!</p></div>';
      return;
    }
    host.innerHTML = items.map((c) => `
      <div class="confession-item">
        <p class="confession-text">«${esc(c.text)}»</p>
        <div class="confession-meta">Анонимно · #${c.id}</div>
        <div class="confession-actions">
          <div class="react-group">
            <button class="react-btn ${c.my_reaction === 'fire' ? 'active' : ''}" data-crx="${c.id}:fire" type="button">🔥 ${c.fire || 0}</button>
            <button class="react-btn ${c.my_reaction === 'heart' ? 'active' : ''}" data-crx="${c.id}:heart" type="button">❤️ ${c.heart || 0}</button>
            <button class="react-btn ${c.my_reaction === 'shock' ? 'active' : ''}" data-crx="${c.id}:shock" type="button">😱 ${c.shock || 0}</button>
          </div>
          <button class="react-btn" data-crep="${c.id}" type="button" title="Пожаловаться">🚨</button>
        </div>
      </div>
    `).join('');

    host.querySelectorAll('[data-crx]').forEach((b) => {
      b.addEventListener('click', async () => {
        const [idS, reaction] = b.dataset.crx.split(':');
        haptic('light');
        try {
          const res = await apiPost('/api/confessions/react', { user_id: USER.id, id: Number(idS), reaction });
          if (res.ok && res.item) {
            const idx = STATE.confessions.findIndex((x) => x.id === Number(idS));
            if (idx >= 0) STATE.confessions[idx] = res.item;
            renderConfessionsList();
          }
        } catch (_) {}
      });
    });

    host.querySelectorAll('[data-crep]').forEach((b) => {
      b.addEventListener('click', async () => {
        try {
          await apiPost('/api/confessions/report', { user_id: USER.id, id: Number(b.dataset.crep) });
          toast('Жалоба отправлена модераторам');
        } catch (_) {}
      });
    });
  }

  function renderCustomList() {
    const toggle = $('toggle-only-custom');
    if (toggle) toggle.checked = Boolean(STATE.onlyCustom);
    const host = $('custom-list');
    if (!host) return;
    if (!STATE.customList.length) {
      host.innerHTML = '<div class="nb-card"><p class="card-desc">У тебя пока нет своих карт — добавь первую выше.</p></div>';
      return;
    }
    host.innerHTML = STATE.customList.map((item) => `
      <div class="confession-item" style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px;">
        <div>
          <span class="nb-stamp ${item.kind === 'truth' ? 'stamp-mint' : 'stamp-yellow'}" style="margin-bottom:6px;">
            ${item.kind === 'truth' ? 'Правда' : 'Действие'}
          </span>
          <p class="confession-text" style="margin:0;">${esc(item.text)}</p>
        </div>
        <button class="nb-icon-btn" data-del-custom="${item.id}" type="button">✕</button>
      </div>
    `).join('');

    host.querySelectorAll('[data-del-custom]').forEach((b) => {
      b.addEventListener('click', async () => {
        try {
          await apiPost('/api/custom/delete', { user_id: USER.id, id: Number(b.dataset.delCustom) });
          await loadCustomList();
          renderCustomList();
          toast('Карта удалена');
        } catch (_) {}
      });
    });
  }

  function renderCompat() {
    const host = $('compat-body');
    if (!host) return;
    const c = STATE.compat;
    const qs = c.questions.length ? c.questions : [
      { q: 'Идеальный вечер вдвоём — это…', a: '🍕 Уют дома и кино', b: '🌃 Ночной город и бар' },
      { q: 'Когда возникает спор:', a: '⚡ Обсудить сразу', b: '🌙 Выдохнуть и поговорить спокойно' },
      { q: 'Ритм общения днём:', a: '💬 На связи весь день', b: '🔥 100% внимания вечером' },
      { q: 'Спонтанные идеи:', a: '✈️ Сорваться за 40 минут', b: '🗺 Красивый маршрут и комфорт' },
      { q: 'Что включает искру:', a: '🧠 Юмор и подколы', b: '❤️ Забота и взгляд' },
    ];

    if (c.stage === 'result' && c.result) {
      host.innerHTML = `
        <div style="text-align:center;">
          <div style="font-family:Unbounded,sans-serif;font-size:44px;font-weight:900;">${c.result.score_pct}%</div>
          <div style="font-weight:800;font-size:16px;margin:6px 0;">${esc(c.result.verdict)}</div>
          <p class="card-desc">${esc(c.result.name1)} × ${esc(c.result.name2)} · Совпадений: ${c.result.matches}/5</p>
          <div class="twist-callout" style="margin:14px 0;text-align:left;">
            <span class="nb-stamp stamp-yellow">💬 ТЕМА НА СБЛИЖЕНИЕ</span>
            <span>${esc(c.result.bond)}</span>
          </div>
          <button class="nb-btn btn-cyan btn-lg" id="btn-compat-restart" type="button">Пройти снова</button>
        </div>
      `;
      $('btn-compat-restart')?.addEventListener('click', () => {
        c.stage = 'intro'; c.step = 0; c.answers1 = []; c.answers2 = []; c.result = null;
        renderCompat();
      });
      return;
    }

    if (c.stage === 'link_wait') {
      host.innerHTML = `
        <p class="card-desc" style="margin-bottom:12px;">Отправь ссылку партнёру — когда он ответит, оба получите результат и +15 SCoins.</p>
        <div style="display:grid;gap:8px;">
          <button class="nb-btn btn-coral" id="btn-compat-share" type="button">Отправить в Telegram</button>
          <button class="nb-btn btn-white" id="btn-compat-copy" type="button">Скопировать ссылку</button>
        </div>
      `;
      $('btn-compat-share')?.addEventListener('click', () => shareLink(c.linkUrl, '💘 Проверим нашу совместимость в Spark?'));
      $('btn-compat-copy')?.addEventListener('click', () => copyText(c.linkUrl));
      return;
    }

    if (c.stage === 'handoff') {
      host.innerHTML = `
        <p class="card-desc" style="margin-bottom:12px;">Передай телефон: теперь отвечает <strong>${esc(c.name2)}</strong>.</p>
        <button class="nb-btn btn-yellow btn-lg" id="btn-compat-p2" type="button">Начать →</button>
      `;
      $('btn-compat-p2')?.addEventListener('click', () => {
        c.stage = 'p2'; c.step = 0; c.answers2 = [];
        renderCompat();
      });
      return;
    }

    if (c.stage === 'p1' || c.stage === 'p2') {
      const q = qs[c.step];
      const who = c.stage === 'p1' ? c.name1 : c.name2;
      host.innerHTML = `
        <div class="nb-stamp stamp-lavender" style="margin-bottom:8px;">${esc(who)} · ${c.step + 1} / ${qs.length}</div>
        <div class="compat-q-text">${esc(q.q)}</div>
        <div class="compat-opts">
          <button class="compat-opt-btn" data-cans="0" type="button">${esc(q.a)}</button>
          <button class="compat-opt-btn" data-cans="1" type="button">${esc(q.b)}</button>
        </div>
      `;
      host.querySelectorAll('[data-cans]').forEach((b) => {
        b.addEventListener('click', async () => {
          const val = Number(b.dataset.cans);
          haptic('light');
          if (c.stage === 'p1') {
            c.answers1.push(val);
            if (c.step < qs.length - 1) { c.step++; renderCompat(); return; }
            if (c.mode === 'link') {
              try {
                const res = await apiPost('/api/compat', { mode: 'create_link', user_id: USER.id, name1: c.name1, answers1: c.answers1 });
                c.linkUrl = res.link || `https://t.me/${BOT_USERNAME}`;
                c.stage = 'link_wait';
              } catch (_) { toast('Ошибка создания ссылки'); }
            } else {
              c.stage = 'handoff';
            }
            renderCompat();
          } else {
            c.answers2.push(val);
            if (c.step < qs.length - 1) { c.step++; renderCompat(); return; }
            try {
              const payload = c.mode === 'join'
                ? { mode: 'complete_link', code: c.code, user_id: USER.id, name2: USER.name, answers2: c.answers2 }
                : { mode: 'local', user_id: USER.id, name1: c.name1, name2: c.name2, answers1: c.answers1, answers2: c.answers2 };
              const res = await apiPost('/api/compat', payload);
              if (res.ok) {
                c.result = res;
                c.stage = 'result';
                haptic('success');
                burstConfetti(30);
              }
            } catch (_) { toast('Ошибка расчёта'); }
            renderCompat();
          }
        });
      });
      return;
    }

    host.innerHTML = `
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:10px;">
        <input id="compat-n1" class="nb-input" value="${esc(c.name1)}" placeholder="Имя 1" />
        <input id="compat-n2" class="nb-input" value="${esc(c.name2)}" placeholder="Имя 2" />
      </div>
      <div style="display:grid;gap:8px;">
        <button class="nb-btn btn-coral" id="btn-compat-local" type="button">Пройти вдвоём на экране</button>
        <button class="nb-btn btn-cyan" id="btn-compat-link" type="button">Создать ссылку для партнёра</button>
      </div>
    `;
    $('btn-compat-local')?.addEventListener('click', () => {
      c.name1 = ($('compat-n1')?.value || 'Игрок 1').trim();
      c.name2 = ($('compat-n2')?.value || 'Игрок 2').trim();
      c.mode = 'local'; c.stage = 'p1'; c.step = 0; c.answers1 = []; c.answers2 = [];
      renderCompat();
    });
    $('btn-compat-link')?.addEventListener('click', () => {
      c.name1 = ($('compat-n1')?.value || USER.name).trim();
      c.mode = 'link'; c.stage = 'p1'; c.step = 0; c.answers1 = [];
      renderCompat();
    });
  }

  /* ============================================================
     TAB 4: ПРОФИЛЬ, МАГАЗИН & ЛИГА
     ============================================================ */
  function drawFortuneWheel() {
    const canvas = $('fortune-wheel-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const r = canvas.width / 2;
    const n = FORTUNE_WEDGES.length;
    const themeObj = THEMES[STATE.theme] || THEMES.plasma;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    for (let i = 0; i < n; i++) {
      const start = (i / n) * Math.PI * 2 - Math.PI / 2;
      const end = ((i + 1) / n) * Math.PI * 2 - Math.PI / 2;
      ctx.beginPath();
      ctx.moveTo(r, r);
      ctx.arc(r, r, r - 2, start, end);
      ctx.closePath();
      ctx.fillStyle = themeObj.wheel[i % themeObj.wheel.length];
      ctx.fill();
      ctx.strokeStyle = themeObj.card;
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.save();
      ctx.translate(r, r);
      ctx.rotate((start + end) / 2);
      ctx.textAlign = 'right';
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '800 13px Unbounded, sans-serif';
      ctx.fillText(FORTUNE_WEDGES[i].label, r - 16, 5);
      ctx.restore();
    }
  }

  async function spinFortune(extraPaid = false) {
    if (STATE.fortuneSpinning) return;
    STATE.fortuneSpinning = true;
    haptic('medium');
    try {
      const res = await apiPost('/api/wheel', { user_id: USER.id, name: USER.name, extra_paid: extraPaid });
      if (!res.ok) {
        STATE.fortuneSpinning = false;
        toast(res.error || 'Бесплатный спин уже использован сегодня');
        return;
      }
      const idx = Number(res.wedge_index || 0);
      const slice = 360 / FORTUNE_WEDGES.length;
      const target = 360 * 5 + (360 - (idx * slice + slice / 2));
      STATE.fortuneAngle += target;
      const cvs = $('fortune-wheel-canvas');
      if (cvs) cvs.style.transform = `rotate(${STATE.fortuneAngle}deg)`;
      setTimeout(() => {
        STATE.fortuneSpinning = false;
        if (res.profile) STATE.profile = Object.assign({}, STATE.profile, res.profile);
        syncTopbar();
        haptic('success');
        burstConfetti(32);
        toast(`🎡 Выигрыш: +${res.prize} SCoins!`);
      }, 3300);
    } catch (_) {
      STATE.fortuneSpinning = false;
      toast('Колесо Фортуны доступно внутри Telegram');
    }
  }

  function renderProfileTab() {
    document.querySelectorAll('.profile-sub-seg .nb-seg-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.profPane === STATE.profPane);
    });
    ['me', 'shop', 'league'].forEach((pane) => {
      $(`prof-${pane}`)?.classList.toggle('active', STATE.profPane === pane);
    });

    const p = STATE.profile;
    if ($('prof-name')) $('prof-name').textContent = USER.name;
    if ($('prof-avatar-initial')) $('prof-avatar-initial').textContent = (USER.name[0] || 'И').toUpperCase();
    if ($('prof-title-badge')) $('prof-title-badge').textContent = p.title || p.active_title || 'Новичок';
    $('prof-vip-badge')?.classList.toggle('hidden', !p.vip);

    const xp = Number(p.weekly_xp || 0) + Number(p.completed || 0) * 10;
    const lvl = Math.max(1, Math.floor(xp / 100) + 1);
    const inLvl = xp % 100;
    if ($('prof-level-label')) $('prof-level-label').textContent = `Уровень ${lvl}`;
    if ($('prof-xp-label')) $('prof-xp-label').textContent = `${inLvl} / 100 XP`;
    if ($('prof-xp-fill')) $('prof-xp-fill').style.width = `${Math.max(8, inLvl)}%`;

    if ($('prof-stat-completed')) $('prof-stat-completed').textContent = String(p.completed || 0);
    if ($('prof-stat-streak')) $('prof-stat-streak').textContent = String(p.streak || 0);
    const myRankIdx = STATE.leaderboard.findIndex((r) => r.is_me);
    if ($('prof-stat-rank')) $('prof-stat-rank').textContent = myRankIdx >= 0 ? `#${myRankIdx + 1}` : '—';
    if ($('prof-ref-count')) $('prof-ref-count').textContent = String(p.ref_count || 0);

    const achs = [
      { ic: '⚡', title: 'Первая искра', sub: 'Выполни 1 карту', done: (p.completed || 0) >= 1 },
      { ic: '🔥', title: 'В ударе', sub: 'Серия 3 дня подряд', done: (p.streak || 0) >= 3 },
      { ic: '🎯', title: 'Смелый игрок', sub: 'Выполни 10 карт', done: (p.completed || 0) >= 10 },
      { ic: '✍️', title: 'Автор вечера', sub: 'Создай свою карту', done: (p.custom_count || 0) >= 1 },
      { ic: '🤝', title: 'Душа компании', sub: 'Пригласи 1 друга', done: (p.ref_count || 0) >= 1 },
      { ic: '👑', title: 'VIP-персона', sub: 'Активируй VIP 18+', done: Boolean(p.vip) },
    ];
    const doneCnt = achs.filter((a) => a.done).length;
    if ($('prof-ach-count')) $('prof-ach-count').textContent = `${doneCnt} / ${achs.length}`;
    const achGrid = $('achievements-grid');
    if (achGrid) {
      achGrid.innerHTML = achs.map((a) => `
        <div class="ach-card ${a.done ? 'unlocked' : ''}">
          <div class="ach-ic">${a.ic}</div>
          <div class="ach-title">${esc(a.title)}</div>
          <div class="ach-sub">${esc(a.sub)}</div>
        </div>
      `).join('');
    }

    if ($('shop-vip-status')) {
      $('shop-vip-status').textContent = p.vip ? (p.vip_until ? `До ${p.vip_until}` : 'Активен') : 'Не активен';
    }
    if (STATE.profPane === 'shop') drawFortuneWheel();

    const leagueHost = $('league-list');
    if (leagueHost) {
      const medals = ['🥇', '🥈', '🥉'];
      leagueHost.innerHTML = STATE.leaderboard.length
        ? STATE.leaderboard.map((r, i) => `
            <div class="league-row ${r.is_me ? 'is-me' : ''}">
              <div class="league-left">
                <span class="league-rank">${medals[i] || (i + 1)}</span>
                <div>
                  <div class="league-name">${esc(r.name)}${r.is_me ? ' (вы)' : ''}</div>
                  <div class="league-sub">${esc(r.title)} · ${r.completed} карт</div>
                </div>
              </div>
              <span class="league-score">${r.score} 🪙</span>
            </div>
          `).join('')
        : '<p class="card-desc">Рейтинг загружается...</p>';
    }
  }

  function renderAllDynamic() {
    syncTopbar();
    applyHeatUI();
    renderDecksGrid();
    if (STATE.tab === 'arena') renderArenaCurrent();
    if (STATE.tab === 'wall') renderWallCurrent();
    if (STATE.tab === 'profile') renderProfileTab();
  }

  /* -------------------- EVENT BINDINGS -------------------- */
  function bindEvents() {
    document.querySelectorAll('[data-theme-pick]').forEach((btn) => {
      btn.addEventListener('click', () => applyTheme(btn.dataset.themePick));
    });

    $('btn-home-brand')?.addEventListener('click', () => { setTab('play'); setPlaySubview('home'); });
    $('btn-open-coins')?.addEventListener('click', () => { STATE.profPane = 'shop'; setTab('profile'); });
    $('btn-open-streak')?.addEventListener('click', () => { STATE.profPane = 'me'; setTab('profile'); });
    $('btn-top-vip')?.addEventListener('click', () => {
      STATE.profPane = 'shop';
      setTab('profile');
      setTimeout(() => $('shop-vip-anchor')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 120);
    });

    document.querySelectorAll('.dock-item').forEach((btn) => {
      btn.addEventListener('click', () => setTab(btn.dataset.tab));
    });

    document.querySelectorAll('.mode-switcher .nb-seg-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        STATE.mode = btn.dataset.playMode;
        lsSet('spark_mode', STATE.mode);
        haptic('light');
        document.querySelectorAll('.mode-switcher .nb-seg-btn').forEach((x) => x.classList.toggle('active', x === btn));
        if (STATE.mode === 'online') setTab('arena');
      });
    });

    document.querySelectorAll('.heat-pill').forEach((btn) => {
      btn.addEventListener('click', () => {
        STATE.heatIdx = Number(btn.dataset.heatVal);
        haptic('light');
        applyHeatUI();
      });
    });

    $('btn-quick-mix')?.addEventListener('click', () => {
      STATE.selectedCat = 'mix';
      setPlaySubview('turn');
    });
    $('btn-open-spinner')?.addEventListener('click', () => setPlaySubview('spinner'));
    $('btn-open-players-inline')?.addEventListener('click', openPlayersModal);
    $('btn-reset-session-scores')?.addEventListener('click', () => {
      STATE.sessionScores = {};
      lsSet('spark_session_scores', {});
      renderSessionScoreboard();
      toast('Счёт партии сброшен');
    });

    $('btn-daily-banner')?.addEventListener('click', async () => {
      try {
        const res = await apiPost('/api/bonus', { user_id: USER.id, name: USER.name });
        if (res.profile) STATE.profile = Object.assign({}, STATE.profile, res.profile);
        syncTopbar();
        if (res.ok) {
          haptic('success');
          burstConfetti(28);
          toast(`🎁 +${res.reward} SCoins! Серия: ${res.streak}`);
        } else {
          toast('Бонус сегодня уже получен');
        }
      } catch (_) {
        toast('Бонус доступен внутри Telegram');
      }
    });

    // Turn View
    $('btn-turn-back')?.addEventListener('click', () => setPlaySubview('home'));
    $('btn-turn-spinner')?.addEventListener('click', () => setPlaySubview('spinner'));
    $('btn-add-player')?.addEventListener('click', () => {
      const inp = $('input-new-player');
      const val = (inp && inp.value || '').trim();
      if (!val) return;
      if (STATE.players.length >= 12) { toast('Максимум 12 игроков'); return; }
      STATE.players.push(val);
      inp.value = '';
      lsSet('spark_players', STATE.players);
      syncTopbar();
      renderTurnView();
    });
    $('btn-pick-truth')?.addEventListener('click', () => drawCard('truth'));
    $('btn-pick-dare')?.addEventListener('click', () => drawCard('dare'));
    $('btn-pick-random')?.addEventListener('click', () => drawCard('random'));
    $('btn-open-trap-modal')?.addEventListener('click', openTrapModal);

    // Card View
    $('btn-card-back')?.addEventListener('click', () => setPlaySubview('turn'));
    $('btn-card-tts')?.addEventListener('click', speakCardText);
    $('btn-card-poster')?.addEventListener('click', exportStoryPoster);
    $('btn-card-timer')?.addEventListener('click', () => {
      if (STATE.timerLeft === 0) startTimer();
      else {
        STATE.timerRunning = !STATE.timerRunning;
        toast(STATE.timerRunning ? '⏱ Таймер запущен' : '⏸ Таймер на паузе');
      }
    });
    document.querySelectorAll('.nb-vote-btn[data-vote]').forEach((b) => {
      b.addEventListener('click', () => {
        const k = b.dataset.vote;
        STATE.votes[k] = (STATE.votes[k] || 0) + 1;
        if ($(`vote-${k}`)) $(`vote-${k}`).textContent = String(STATE.votes[k]);
        haptic('light');
      });
    });
    $('btn-card-done')?.addEventListener('click', () => completeCard(true));
    $('btn-card-pass')?.addEventListener('click', () => completeCard(false));
    $('btn-card-bailout')?.addEventListener('click', () => payWithStars('bailout_15', () => {
      toast('🛡 Откуп активирован — без штрафа!');
      STATE.currentPlayerIdx = (STATE.currentPlayerIdx + 1) % STATE.players.length;
      setPlaySubview('turn');
    }));
    $('btn-card-mirror')?.addEventListener('click', () => payWithStars('reverse_25', () => {
      STATE.currentPlayerIdx = (STATE.currentPlayerIdx - 1 + STATE.players.length) % STATE.players.length;
      toast(`🪞 Зеркало! Выполняет ${STATE.players[STATE.currentPlayerIdx]}`);
      renderCardView();
    }));
    $('btn-card-twist')?.addEventListener('click', () => {
      const box = $('card-twist-box');
      if (box) box.classList.toggle('hidden');
      haptic('light');
    });
    $('btn-card-redraw')?.addEventListener('click', () => {
      if (STATE.currentTask) drawCard(STATE.currentTask.kind);
    });

    const cardEl = $('active-task-card');
    if (cardEl) {
      let sx = 0;
      let dx = 0;
      cardEl.addEventListener('touchstart', (e) => { sx = e.touches[0].clientX; dx = 0; }, { passive: true });
      cardEl.addEventListener('touchmove', (e) => {
        dx = e.touches[0].clientX - sx;
        if (Math.abs(dx) > 12) cardEl.style.transform = `translateX(${dx * 0.4}px) rotate(${dx * 0.025}deg)`;
      }, { passive: true });
      cardEl.addEventListener('touchend', () => {
        cardEl.style.transform = '';
        if (dx > 95) completeCard(true);
        else if (dx < -95) completeCard(false);
      });
    }

    // Spinner
    $('btn-spinner-back')?.addEventListener('click', () => setPlaySubview('home'));
    document.querySelectorAll('.spinner-mode-seg .nb-seg-btn').forEach((b) => {
      b.addEventListener('click', () => {
        STATE.spinnerMode = b.dataset.spinMode;
        haptic('light');
        renderSpinnerView();
      });
    });
    $('btn-spin-party')?.addEventListener('click', spinParty);

    // Arena
    $('btn-room-create')?.addEventListener('click', async () => {
      try {
        const g = STATE.arenaGame === 'mines' ? 'mines' : 'tictac';
        const res = await apiPost('/api/room/create', {
          user_id: USER.id || Math.floor(Math.random() * 900000 + 100000),
          name: USER.name,
          game: g,
          deck: STATE.selectedCat,
        });
        if (res.ok && res.room) {
          STATE.room = res.room;
          startRoomPolling();
          renderArenaCurrent();
          toast(`Комната ${res.room.code} создана`);
        } else {
          toast(res.error || 'Не удалось создать комнату');
        }
      } catch (_) {
        toast('Ошибка создания комнаты');
      }
    });
    $('btn-room-join')?.addEventListener('click', async () => {
      const code = ($('input-room-code')?.value || '').trim().toUpperCase();
      if (code.length < 4) { toast('Введите код комнаты'); return; }
      await joinRoomByCode(code);
    });
    $('btn-room-share')?.addEventListener('click', () => {
      if (!STATE.room) return;
      shareLink(`https://t.me/${BOT_USERNAME}?startapp=room_${STATE.room.code}`, `⚔️ Залетай на Арену Spark! Код: ${STATE.room.code}`);
    });
    $('btn-room-bot')?.addEventListener('click', () => sendRoomAction('add_bot'));
    $('btn-room-reset')?.addEventListener('click', () => sendRoomAction('reset'));
    $('btn-room-leave')?.addEventListener('click', () => {
      stopRoomPolling();
      STATE.room = null;
      renderArenaCurrent();
    });

    document.querySelectorAll('.arena-pill').forEach((p) => {
      p.addEventListener('click', () => {
        STATE.arenaGame = p.dataset.arenaGame;
        haptic('light');
        if (STATE.room && (STATE.arenaGame === 'tictac' || STATE.arenaGame === 'mines')) {
          sendRoomAction('switch_game', { game: STATE.arenaGame });
        } else {
          renderArenaCurrent();
        }
      });
    });

    $('btn-ttt-reset')?.addEventListener('click', () => { if (STATE.room) sendRoomAction('reset'); else resetLocalTicTac(); });
    $('btn-mines-reset')?.addEventListener('click', () => { if (STATE.room) sendRoomAction('reset'); else resetLocalMines(); });
    $('btn-reflex-start')?.addEventListener('click', startReflexRound);
    $('reflex-pad-1')?.addEventListener('click', () => tapReflexPad(1));
    $('reflex-pad-2')?.addEventListener('click', () => tapReflexPad(2));
    $('btn-desire-reset')?.addEventListener('click', () => {
      STATE.desire.turn = 0; STATE.desire.idx = 0;
      STATE.desire.picks = [{}, {}]; STATE.desire.done = [false, false];
      renderDesire();
    });
    $('btn-quiz-fact')?.addEventListener('click', () => answerQuiz(true));
    $('btn-quiz-bluff')?.addEventListener('click', () => answerQuiz(false));
    document.querySelectorAll('.taunt-btn[data-taunt]').forEach((b) => {
      b.addEventListener('click', () => {
        haptic('light');
        toast(`Отправлена реакция ${b.dataset.taunt}`);
      });
    });

    // Wall
    document.querySelectorAll('.wall-sub-seg .nb-seg-btn').forEach((b) => {
      b.addEventListener('click', async () => {
        STATE.wallPane = b.dataset.wallPane;
        haptic('light');
        if (STATE.wallPane === 'confessions') await loadConfessions();
        if (STATE.wallPane === 'custom') await loadCustomList();
        if (STATE.wallPane === 'compat' && !STATE.compat.questions.length) await loadCompatQuestions();
        renderWallCurrent();
      });
    });
    document.querySelectorAll('.filter-pill[data-cfilter]').forEach((b) => {
      b.addEventListener('click', () => {
        STATE.confessionFilter = b.dataset.cfilter;
        document.querySelectorAll('.filter-pill').forEach((x) => x.classList.toggle('active', x === b));
        renderConfessionsList();
      });
    });
    $('btn-post-confession')?.addEventListener('click', async () => {
      const inp = $('input-confession');
      const text = (inp?.value || '').trim();
      if (text.length < 10) { toast('Напиши минимум 10 символов'); return; }
      try {
        const res = await apiPost('/api/confessions', { user_id: USER.id, name: USER.name, text });
        if (!res.ok) { toast(res.error || 'Ошибка публикации'); return; }
        inp.value = '';
        STATE.confessions = res.items || STATE.confessions;
        if (typeof res.score === 'number') { STATE.profile.score = res.score; syncTopbar(); }
        haptic('success');
        toast('Опубликовано! +5 SCoins');
        renderConfessionsList();
      } catch (_) {
        toast('Доступно внутри Telegram');
      }
    });
    $('toggle-only-custom')?.addEventListener('change', (e) => {
      STATE.onlyCustom = Boolean(e.target.checked);
      lsSet('spark_only_custom', STATE.onlyCustom);
      toast(STATE.onlyCustom ? 'Включён режим «Только свои карты»' : 'Обычные колоды включены');
    });
    document.querySelectorAll('[data-custom-kind]').forEach((b) => {
      b.addEventListener('click', () => {
        STATE.customKind = b.dataset.customKind;
        document.querySelectorAll('[data-custom-kind]').forEach((x) => x.classList.toggle('active', x === b));
      });
    });
    $('btn-save-custom')?.addEventListener('click', async () => {
      const inp = $('input-custom-text');
      const text = (inp?.value || '').trim();
      if (text.length < 5) { toast('Напиши минимум 5 символов'); return; }
      const scope = $('toggle-custom-public')?.checked ? 'public' : 'local';
      try {
        const res = await apiPost('/api/custom', {
          user_id: USER.id, name: USER.name, kind: STATE.customKind, scope, text,
        });
        if (!res.ok) { toast(res.error || 'Не удалось сохранить'); return; }
        inp.value = '';
        await loadCustomList();
        renderCustomList();
        haptic('success');
        toast(scope === 'public' ? 'Отправлено на модерацию!' : 'Карта сохранена!');
      } catch (_) {
        toast('Доступно внутри Telegram');
      }
    });
    $('btn-wall-trap')?.addEventListener('click', openTrapModal);

    // Profile & Shop
    document.querySelectorAll('.profile-sub-seg .nb-seg-btn').forEach((b) => {
      b.addEventListener('click', async () => {
        STATE.profPane = b.dataset.profPane;
        haptic('light');
        if (STATE.profPane === 'league') await loadStats();
        renderProfileTab();
      });
    });
    $('btn-spin-fortune')?.addEventListener('click', () => spinFortune(false));
    $('btn-spin-fortune-extra')?.addEventListener('click', () => payWithStars('spin_9', () => spinFortune(true)));
    document.querySelectorAll('[data-plan]').forEach((b) => {
      b.addEventListener('click', () => payWithStars(b.dataset.plan));
    });
    document.querySelectorAll('[data-shop-item]').forEach((b) => {
      b.addEventListener('click', async () => {
        const itemKey = b.dataset.shopItem;
        haptic('light');
        try {
          const res = await apiPost('/api/shop', { user_id: USER.id, name: USER.name, item_key: itemKey });
          if (!res.ok) { toast(res.error || res.reason || 'Недостаточно SCoins'); return; }
          if (res.profile) STATE.profile = Object.assign({}, STATE.profile, res.profile);
          await loadCategories();
          renderAllDynamic();
          haptic('success');
          burstConfetti(26);
          toast('Покупка успешна!');
        } catch (_) {
          toast('Магазин доступен внутри Telegram');
        }
      });
    });
    $('btn-ref-share')?.addEventListener('click', () => {
      shareLink(STATE.profile.ref_link || `https://t.me/${BOT_USERNAME}`, '🔥 Залетай в Spark: Правда или Действие 18+! Тебе +50 SCoins бонус:');
    });
    $('btn-ref-copy')?.addEventListener('click', () => {
      copyText(STATE.profile.ref_link || `https://t.me/${BOT_USERNAME}`);
    });

    $('btn-modal-close')?.addEventListener('click', closeModal);
    $('modal-backdrop')?.addEventListener('click', (e) => {
      if (e.target.id === 'modal-backdrop') closeModal();
    });
  }

  async function joinRoomByCode(code) {
    try {
      const res = await apiPost('/api/room/join', {
        code,
        user_id: USER.id || Math.floor(Math.random() * 900000 + 100000),
        name: USER.name,
      });
      if (res.ok && res.room) {
        STATE.room = res.room;
        if (res.room.game === 'mines' || res.room.game === 'tictac') STATE.arenaGame = res.room.game;
        startRoomPolling();
        renderArenaCurrent();
        toast(`Вы в комнате ${code}`);
      } else {
        toast(res.error || 'Комната не найдена');
      }
    } catch (_) {
      toast('Ошибка подключения');
    }
  }

  async function handleStartParam() {
    const sp = (tg && tg.initDataUnsafe && tg.initDataUnsafe.start_param)
      || new URLSearchParams(window.location.search).get('startapp')
      || '';
    if (!sp) return;
    if (sp.startsWith('room_')) {
      const code = sp.slice(5).trim().toUpperCase();
      if (code) { setTab('arena'); await joinRoomByCode(code); }
    } else if (sp.startsWith('compat_')) {
      const code = sp.slice(7).trim();
      if (code) { STATE.wallPane = 'compat'; await loadCompatQuestions(code); setTab('wall'); }
    } else if (sp === 'tab_arena') {
      setTab('arena');
    } else if (sp === 'tab_wall') {
      setTab('wall');
    } else if (sp === 'tab_compat') {
      STATE.wallPane = 'compat';
      await loadCompatQuestions();
      setTab('wall');
    } else if (sp === 'tab_profile') {
      STATE.profPane = 'me';
      setTab('profile');
    } else if (sp === 'tab_shop' || sp === 'tab_vip') {
      STATE.profPane = 'shop';
      setTab('profile');
      if (sp === 'tab_vip') {
        setTimeout(() => $('shop-vip-anchor')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 180);
      }
    }
  }

  async function boot() {
    applyTheme(STATE.theme, true);
    document.querySelectorAll('.mode-switcher .nb-seg-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.playMode === STATE.mode);
    });
    bindEvents();
    applyHeatUI();
    renderDecksGrid();
    syncTopbar();

    await Promise.all([
      refreshProfile(),
      loadCategories(),
      loadStats(),
      loadConfessions(),
      loadCustomList(),
      loadDesireAndQuiz(),
    ]);

    renderAllDynamic();
    await handleStartParam();
  }

  boot();
})();
