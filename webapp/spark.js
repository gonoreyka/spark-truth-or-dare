/* ============================================================
   SPARK 2026 — 2D CARTOON NEO-POP ARCADE MINI APP ENGINE
   ============================================================ */
(() => {
  'use strict';

  const tg = window.Telegram && window.Telegram.WebApp ? window.Telegram.WebApp : null;
  if (tg) {
    try {
      tg.ready();
      tg.expand();
      if (tg.setHeaderColor) tg.setHeaderColor('#0D0B18');
      if (tg.setBackgroundColor) tg.setBackgroundColor('#0D0B18');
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
    { key: 'light', label: '❄️ Лёгкий', fill: '14%', hint: 'Тёплый старт, смех и лёгкие вопросы' },
    { key: 'medium', label: '⚡ Средний', fill: '52%', hint: 'Флирт, смех и честные вопросы' },
    { key: 'hardcore', label: '🔥 Хардкор', fill: '100%', hint: 'Максимальный градус и смелые вызовы' },
  ];

  const SKINS_UI = [
    { id: 'imp_classic', name: 'Классик', cost: 0 },
    { id: 'skin_glasses', name: '🕶 Очки', cost: 250 },
    { id: 'skin_crown', name: '👑 Корона', cost: 500 },
    { id: 'skin_visor', name: '🥽 Визор', cost: 900 },
  ];

  const CATEGORY_META = {
    classic:         { desc: 'Лёгкий старт и база вечера', hot: false, theme: 'theme-cyan' },
    party:           { desc: 'Драйв и челленджи для компании', hot: true, theme: 'theme-violet' },
    confessions:     { desc: 'Честные истории без масок', hot: false, theme: 'theme-violet' },
    romantic:        { desc: 'Тёплая химия и сближение', hot: false, theme: 'theme-pink' },
    philosophical:   { desc: 'Глубокие темы и взгляды', hot: false, theme: 'theme-cyan' },
    funny:           { desc: 'Абсурд, юмор и мемы', hot: false, theme: 'theme-lime' },
    flags:           { desc: 'Ред-флаги, границы и триггеры', hot: true, theme: 'theme-orange' },
    late_night:      { desc: 'Откровенный вайб после полуночи', hot: false, theme: 'theme-violet' },
    dilemmas:        { desc: 'Сложный выбор без правильного ответа', hot: false, theme: 'theme-cyan' },
    flirt_chemistry: { desc: 'Искра, намёки и притяжение', hot: true, theme: 'theme-pink' },
    voice_tasks:     { desc: 'Кружочки и живые голосовые', hot: false, theme: 'theme-cyan' },
    extreme:         { desc: 'Дерзкие задания для смелых', hot: true, theme: 'theme-orange' },
    hardcore:        { desc: 'Максимальный накал вечера', hot: true, theme: 'theme-lime' },
    intimate_18:     { desc: 'Закрытая колода для двоих', hot: true, theme: 'theme-gold' },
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
    { key: 'voice_tasks', title: 'Голосовые и кружочки', emoji: '🎤', vip: true, locked: true, count: 40 },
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
      'Станцуй 15 секунд под первый трек из твоих рекомендаций.',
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
    { prize: 25, label: '+25', color: '#00E5FF', darkText: true },
    { prize: 50, label: '+50', color: '#1E1A31', darkText: false },
    { prize: 75, label: '+75', color: '#FF2A85', darkText: false },
    { prize: 100, label: '+100', color: '#1E1A31', darkText: false },
    { prize: 150, label: '+150', color: '#8B3DFF', darkText: false },
    { prize: 250, label: '+250', color: '#FACC15', darkText: true },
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
    tab: 'play',
    playSubview: 'home', // 'home' | 'turn' | 'card' | 'spinner'
    mode: lsGet('spark_mode', 'duo'),
    heatIdx: Number(lsGet('spark_heat_idx', 1)),
    onlyCustom: lsGet('spark_only_custom', false),
    categories: FALLBACK_CATEGORIES.slice(),
    selectedCat: 'classic',
    players: lsGet('spark_players', [USER.name !== 'Гость' ? USER.name : 'Игрок 1', 'Игрок 2']),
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
      active_skin: 'imp_classic',
      unlocked_skins: ['imp_classic'],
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
      stage: 'intro', // 'intro' | 'p1' | 'handoff' | 'p2' | 'link_wait' | 'result'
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

  function burstConfetti(count = 28) {
    const layer = $('confetti-layer');
    if (!layer) return;
    const colors = ['#00E5FF', '#FF2A85', '#FACC15', '#8B3DFF', '#22C55E'];
    for (let i = 0; i < count; i++) {
      const dot = document.createElement('span');
      const sz = 6 + Math.random() * 6;
      dot.style.cssText = `
        position:fixed;left:${15 + Math.random() * 70}%;top:32%;
        width:${sz}px;height:${sz * 0.65}px;border-radius:2px;
        background:${colors[i % colors.length]};pointer-events:none;z-index:200;
        transform:translate(0,0) rotate(${Math.random() * 360}deg);
        transition:transform 0.9s cubic-bezier(.15,.85,.35,1), opacity 0.9s ease;
      `;
      layer.appendChild(dot);
      requestAnimationFrame(() => {
        const dx = (Math.random() - 0.5) * 260;
        const dy = 140 + Math.random() * 240;
        dot.style.transform = `translate(${dx}px, ${dy}px) rotate(${360 + Math.random() * 360}deg)`;
        dot.style.opacity = '0';
      });
      setTimeout(() => dot.remove(), 950);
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
    if (tg && tg.openTelegramLink) {
      tg.openTelegramLink(shareUrl);
    } else {
      copyText(`${text} ${url}`);
    }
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
            burstConfetti(36);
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

  /* -------------------- SKIN & HEADER SYNC -------------------- */
  function syncSparkySkins() {
    const skin = STATE.profile.active_skin || 'imp_classic';
    ['hero-sparky-wrap', 'turn-sparky-wrap', 'card-sparky-wrap', 'profile-sparky-wrap'].forEach((id) => {
      const el = $(id);
      if (el) el.dataset.skin = skin;
    });
    const skinObj = SKINS_UI.find((s) => s.id === skin) || SKINS_UI[0];
    const lbl = $('ui-active-skin-name');
    if (lbl) lbl.textContent = skinObj.name;
  }

  function syncTopbar() {
    const p = STATE.profile;
    if ($('ui-score')) $('ui-score').textContent = String(p.score || 0);
    if ($('ui-streak')) $('ui-streak').textContent = String(p.streak || 0);
    if ($('shop-coins-val')) $('shop-coins-val').textContent = String(p.score || 0);
    const pulseOnline = (p.pulse && p.pulse.online_users) || 42;
    if ($('ui-online-pulse')) $('ui-online-pulse').textContent = `Онлайн: ${pulseOnline}`;
    const vipBtn = $('btn-top-vip');
    if (vipBtn) {
      vipBtn.textContent = p.vip ? 'VIP ✓' : 'VIP';
      vipBtn.classList.toggle('active', Boolean(p.vip));
    }
    const dailyBanner = $('btn-daily-banner');
    if (dailyBanner) {
      dailyBanner.classList.toggle('hidden', Boolean(p.bonus_claimed_today) || USER.id === 0);
    }
    if ($('ui-players-badge')) $('ui-players-badge').textContent = `Игроки (${STATE.players.length})`;
    syncSparkySkins();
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
    if (tabName === 'play') {
      renderDecksGrid();
    } else if (tabName === 'arena') {
      renderArenaCurrent();
    } else if (tabName === 'wall') {
      renderWallCurrent();
    } else if (tabName === 'shop') {
      renderShopTab();
    } else if (tabName === 'profile') {
      renderProfileTab();
    }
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
     TAB 1: ИГРА (HEAT SLIDER, DECKS, TURN, CARD, SPINNER)
     ============================================================ */
  function currentHeat() {
    return HEAT_LEVELS[STATE.heatIdx] || HEAT_LEVELS[1];
  }

  function applyHeatUI() {
    const h = currentHeat();
    const slider = $('heat-slider');
    if (slider) slider.value = String(STATE.heatIdx);
    const fill = $('heat-track-fill');
    if (fill) fill.style.width = h.fill;
    const hero = $('hero-heat-card');
    if (hero) hero.dataset.heat = h.key;
    if ($('heat-mode-text')) $('heat-mode-text').textContent = h.label;
    if ($('heat-mode-hint')) $('heat-mode-hint').textContent = h.hint;
    document.querySelectorAll('.heat-step-lbl').forEach((lbl) => {
      lbl.classList.toggle('active', Number(lbl.dataset.heatVal) === STATE.heatIdx);
    });
    lsSet('spark_heat_idx', STATE.heatIdx);
  }

  function getActiveCategoryObj() {
    if (STATE.selectedCat === 'mix') return { key: 'mix', title: 'Микс дня', emoji: '🎲' };
    if (STATE.selectedCat === 'custom') return { key: 'custom', title: 'Свои карты', emoji: '✍️' };
    return STATE.categories.find((c) => c.key === STATE.selectedCat) || STATE.categories[0];
  }

  function renderDecksGrid() {
    const grid = $('deck-grid');
    if (!grid) return;
    const metaEl = $('ui-decks-meta');
    if (metaEl) metaEl.textContent = `${STATE.categories.length} категорий`;

    grid.innerHTML = STATE.categories.map((cat) => {
      const meta = CATEGORY_META[cat.key] || { desc: 'Вопросы и вызовы', hot: false, theme: 'theme-cyan' };
      const themeCls = meta.theme || 'theme-cyan';
      let badgeHtml = `<span class="deck-badge badge-count">${cat.count || 50}+ карт</span>`;
      if (cat.locked) {
        badgeHtml = '<span class="deck-badge badge-vip">VIP LOCK</span>';
      } else if (cat.vip) {
        badgeHtml = '<span class="deck-badge badge-vip">👑 VIP</span>';
      } else if (meta.hot) {
        badgeHtml = '<span class="deck-badge badge-hot">HOT</span>';
      }
      return `
        <button class="deck-card ${themeCls} ${cat.locked ? 'is-locked' : ''}" data-deck="${esc(cat.key)}" type="button">
          <span class="deck-ribbon">${esc(cat.title)}</span>
          <div class="deck-top">
            <span class="deck-icon-box">${esc(cat.emoji)}</span>
          </div>
          <div class="deck-name">${esc(cat.title)}</div>
          <div class="deck-sub">${esc(meta.desc)}</div>
          <div class="deck-bottom">
            <span>${cat.count || 50} карт</span>
            ${badgeHtml}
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
        <button class="btn-primary-glow" id="mdl-vip-day" type="button">На вечер (24ч) · 25 ⭐</button>
        <button class="btn-pink" id="mdl-vip-month" type="button">Месяц VIP (-75%) · 188 ⭐</button>
        <button class="btn-soft" id="mdl-go-shop" type="button">Открыть магазин →</button>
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
      setTab('shop');
    });
  }

  function openPlayersModal() {
    const renderList = () => STATE.players.map((p, i) => `
      <div class="store-row" style="margin-bottom:8px;cursor:default;">
        <span style="font-weight:700;">${i + 1}. ${esc(p)}</span>
        ${STATE.players.length > 2 ? `<button class="btn-mini" data-rm-pl="${i}" type="button">✕</button>` : ''}
      </div>
    `).join('');

    openModal('Игроки за столом', `
      <div id="mdl-players-list">${renderList()}</div>
      <div class="players-add-row" style="margin-top:10px;">
        <input type="text" id="mdl-player-input" class="dark-input" placeholder="Имя игрока..." maxlength="20" />
        <button class="btn-cyan" id="mdl-player-add" type="button">Добавить</button>
      </div>
    `);

    const bindRm = () => {
      document.querySelectorAll('[data-rm-pl]').forEach((b) => {
        b.addEventListener('click', () => {
          STATE.players.splice(Number(b.dataset.rmPl), 1);
          if (STATE.currentPlayerIdx >= STATE.players.length) STATE.currentPlayerIdx = 0;
          lsSet('spark_players', STATE.players);
          syncTopbar();
          openPlayersModal();
        });
      });
    };
    bindRm();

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
    if ($('turn-deck-heat')) $('turn-deck-heat').textContent = `Режим: ${h.label}`;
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

  /* ---- Active Card + Circular SVG Timer ---- */
  const TIMER_CIRC = 2 * Math.PI * 18; // r=18 => ~113.1

  function stopTimer() {
    if (STATE.timerHandle) {
      clearInterval(STATE.timerHandle);
      STATE.timerHandle = null;
    }
    STATE.timerRunning = false;
  }

  function updateTimerUI() {
    const val = $('timer-val');
    const prog = $('timer-progress');
    if (val) val.textContent = String(STATE.timerLeft);
    if (prog) {
      prog.style.strokeDasharray = String(TIMER_CIRC);
      prog.style.strokeDashoffset = String(TIMER_CIRC * (1 - STATE.timerLeft / 60));
    }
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
    stopTimer();
    if (ok) {
      haptic('success');
      burstConfetti(32);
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
      toast(ok ? 'Выполнено!' : 'Пропущено');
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

    // Matte dark background + subtle neon glow
    ctx.fillStyle = '#0E0C17';
    ctx.fillRect(0, 0, 1080, 1920);
    const g1 = ctx.createRadialGradient(200, 300, 40, 200, 300, 620);
    g1.addColorStop(0, 'rgba(0,229,255,0.22)');
    g1.addColorStop(1, 'rgba(14,12,23,0)');
    ctx.fillStyle = g1;
    ctx.fillRect(0, 0, 1080, 1920);
    const g2 = ctx.createRadialGradient(880, 1550, 40, 880, 1550, 620);
    g2.addColorStop(0, 'rgba(255,42,133,0.22)');
    g2.addColorStop(1, 'rgba(14,12,23,0)');
    ctx.fillStyle = g2;
    ctx.fillRect(0, 0, 1080, 1920);

    // Brand header
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '800 56px Unbounded, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('SPARK 18+', 540, 240);

    // Card surface
    ctx.fillStyle = '#161324';
    ctx.strokeStyle = t.kind === 'truth' ? '#00E5FF' : '#FF2A85';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(100, 460, 880, 920, 48);
    ctx.fill();
    ctx.stroke();

    // Badge
    ctx.fillStyle = t.kind === 'truth' ? '#00E5FF' : '#FF2A85';
    ctx.font = '800 42px Unbounded, sans-serif';
    ctx.fillText(t.kind === 'truth' ? 'ПРАВДА' : 'ДЕЙСТВИЕ', 540, 580);

    // Text wrap
    ctx.fillStyle = '#F8FAFC';
    ctx.font = '600 50px Inter, sans-serif';
    const words = String(t.text).split(' ');
    let line = '';
    let y = 740;
    for (const w of words) {
      const test = line ? `${line} ${w}` : w;
      if (ctx.measureText(test).width > 740 && line) {
        ctx.fillText(line, 540, y);
        line = w;
        y += 72;
      } else {
        line = test;
      }
    }
    if (line) ctx.fillText(line, 540, y);

    // Footer
    ctx.fillStyle = '#94A3B8';
    ctx.font = '600 34px Inter, sans-serif';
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
      <div class="glass-segment mini-seg" id="mdl-trap-kind" style="margin-bottom:10px;">
        <button class="seg-btn active" data-tk="dare" type="button">Действие</button>
        <button class="seg-btn" data-tk="truth" type="button">Правда</button>
      </div>
      <textarea id="mdl-trap-text" class="dark-textarea" rows="3" maxlength="260" placeholder="Напиши каверзный вопрос или задание..."></textarea>
      <button class="btn-primary-glow" id="mdl-trap-send" style="margin-top:12px;width:100%;" type="button">Зарядить ловушку · 19 ⭐</button>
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

  /* ---- Party Spinner (Bottle + Wheel) ---- */
  function renderSpinnerView() {
    const isBottle = STATE.spinnerMode === 'bottle';
    $('stage-bottle')?.classList.toggle('active', isBottle);
    $('stage-wheel')?.classList.toggle('active', !isBottle);
    document.querySelectorAll('.spinner-mode-seg .seg-btn').forEach((b) => {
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
    const colors = ['#00E5FF', '#FF2A85', '#8B3DFF', '#1E1A31', '#FACC15', '#22C55E'];
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    for (let i = 0; i < n; i++) {
      const start = (i / n) * Math.PI * 2 - Math.PI / 2;
      const end = ((i + 1) / n) * Math.PI * 2 - Math.PI / 2;
      ctx.beginPath();
      ctx.moveTo(r, r);
      ctx.arc(r, r, r - 4, start, end);
      ctx.closePath();
      ctx.fillStyle = colors[i % colors.length];
      ctx.fill();
      ctx.strokeStyle = '#0E0C17';
      ctx.lineWidth = 3;
      ctx.stroke();

      ctx.save();
      ctx.translate(r, r);
      ctx.rotate((start + end) / 2);
      ctx.textAlign = 'right';
      const lightBg = colors[i % colors.length] === '#00E5FF' || colors[i % colors.length] === '#FACC15' || colors[i % colors.length] === '#22C55E';
      ctx.fillStyle = lightBg ? '#0E0C17' : '#FFFFFF';
      ctx.font = '700 13px Inter, sans-serif';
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
     TAB 2: АРЕНА (ONLINE ROOMS + 5 MINI-GAMES)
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

  /* 1. Tic-Tac-Toe ∞ (3x3 local / 4x4 online) */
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
        ? `🏆 Победил(а): ${winner === 0 ? p1 : p2}! ${r && r.punishment ? 'Наказание: ' + r.punishment : 'Проигравший выполняет Действие!'}`
        : (is4 ? 'Собери 4 в ряд (макс. 5 фигур на поле)' : 'Не больше 3 фигур у каждого — 4-я стирает самую старую');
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
        if (r) {
          sendRoomAction('tictac_tap', { index: idx });
          return;
        }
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
          burstConfetti(32);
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

  /* 2. Mines (3x3 local / 4x4 online) */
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
      let state = 0; // 0 hidden, 1 safe, -1 boom
      if (is4) {
        if ((r.revealed || []).includes(i)) {
          state = (r.mine_indices || []).includes(i) ? -1 : 1;
        }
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

  /* 3. Reflex Duel */
  function startReflexRound() {
    clearTimeout(STATE.reflex.timer);
    STATE.reflex = { phase: 'wait', timer: null, startAt: 0, winner: null };
    if ($('reflex-status')) $('reflex-status').textContent = 'ЖДИТЕ СИГНАЛ...';
    if ($('reflex-msg-1')) $('reflex-msg-1').textContent = 'Не жми раньше времени!';
    if ($('reflex-msg-2')) $('reflex-msg-2').textContent = 'Не жми раньше времени!';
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
      burstConfetti(28);
      if ($('reflex-status')) $('reflex-status').textContent = `🏆 Игрок ${playerNum} быстрее (${ms} мс)!`;
      $(`reflex-pad-${playerNum}`)?.classList.add('win');
    }
  }

  /* 4. Desire Match 18+ */
  function renderDesire() {
    const stage = $('desire-stage');
    if (!stage) return;
    const st = STATE.desire;
    const p1 = STATE.players[0] || 'Партнёр 1';
    const p2 = STATE.players[1] || 'Партнёр 2';
    const cards = st.cards.length ? st.cards : FALLBACK_DESIRE;

    if (st.done[0] && st.done[1]) {
      const matches = cards.map((c, i) => Object.assign({ i }, c)).filter((c) => st.picks[0][c.i] && st.picks[1][c.i]);
      const canSeeAll = STATE.profile.vip || st.unlocked || matches.length <= 2;
      const shown = canSeeAll ? matches : matches.slice(0, 2);
      stage.innerHTML = `
        <div class="desire-card-item">
          <div class="card-kicker" style="margin-bottom:6px;">ВЗАИМНЫХ СОВПАДЕНИЙ: ${matches.length}</div>
          ${shown.length ? shown.map((m) => `
            <div style="text-align:left;padding:10px 0;border-bottom:1px solid rgba(255,255,255,0.08);">
              <strong>💘 ${esc(m.title)}</strong>
              <p class="card-desc" style="margin-top:3px;">${esc(m.text)}</p>
            </div>
          `).join('') : '<p class="card-desc">Совпадений пока нет — попробуйте ещё раз!</p>'}
          ${!canSeeAll ? `<button class="btn-primary-glow" id="btn-desire-unlock" style="margin-top:12px;width:100%;" type="button">Открыть ещё ${matches.length - 2} · 29 ⭐</button>` : ''}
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
        <div class="card-kicker">${esc(st.turn === 0 ? p1 : p2)} · ${st.idx + 1} / ${cards.length}</div>
        <h4 style="margin:8px 0 6px;font-size:16px;">${esc(cur.title)}</h4>
        <p class="card-desc" style="margin-bottom:14px;">${esc(cur.text)}</p>
        <div class="desire-btns">
          <button class="btn-soft" id="btn-desire-no" type="button">✕ Пропустить</button>
          <button class="btn-pink" id="btn-desire-yes" type="button">💘 Хочу</button>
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
          burstConfetti(32);
        }
      }
      renderDesire();
    };
    $('btn-desire-no')?.addEventListener('click', () => choose(false));
    $('btn-desire-yes')?.addEventListener('click', () => choose(true));
  }

  /* 5. Fact / Bluff Quiz */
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
    if (ok) {
      st.score++;
      haptic('success');
    } else {
      haptic('warning');
    }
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
     TAB 3: СТЕНА (CONFESSIONS + CUSTOM + COMPATIBILITY)
     ============================================================ */
  function renderWallCurrent() {
    document.querySelectorAll('.wall-sub-seg .seg-btn').forEach((b) => {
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
      host.innerHTML = '<div class="surface-card"><p class="card-desc">Пока нет признаний — напиши первым!</p></div>';
      return;
    }
    host.innerHTML = items.map((c) => `
      <div class="confession-item">
        <p class="confession-text">«${esc(c.text)}»</p>
        <div class="confession-meta">
          <span>Анонимно · #${c.id}</span>
        </div>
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
      host.innerHTML = '<div class="surface-card"><p class="card-desc">У тебя пока нет своих карт — добавь первую выше.</p></div>';
      return;
    }
    host.innerHTML = STATE.customList.map((item) => `
      <div class="confession-item" style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px;">
        <div>
          <span class="deck-badge ${item.kind === 'truth' ? 'badge-count' : 'badge-hot'}" style="display:inline-block;margin-bottom:6px;">
            ${item.kind === 'truth' ? 'Правда' : 'Действие'}
          </span>
          <p class="confession-text" style="margin:0;">${esc(item.text)}</p>
        </div>
        <button class="btn-mini" data-del-custom="${item.id}" type="button">✕</button>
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
          <div style="font-family:Unbounded,sans-serif;font-size:44px;font-weight:900;color:#00E5FF;">${c.result.score_pct}%</div>
          <div style="font-weight:800;font-size:16px;margin:6px 0;">${esc(c.result.verdict)}</div>
          <p class="card-desc">${esc(c.result.name1)} × ${esc(c.result.name2)} · Совпадений: ${c.result.matches}/5</p>
          <div class="twist-callout" style="margin:14px 0;text-align:left;">
            <span class="twist-tag">💬 ТЕМА НА СБЛИЖЕНИЕ</span>
            <span>${esc(c.result.bond)}</span>
          </div>
          <button class="btn-cyan" id="btn-compat-restart" style="width:100%;" type="button">Пройти снова</button>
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
          <button class="btn-pink" id="btn-compat-share" type="button">Отправить в Telegram</button>
          <button class="btn-soft" id="btn-compat-copy" type="button">Скопировать ссылку</button>
        </div>
      `;
      $('btn-compat-share')?.addEventListener('click', () => shareLink(c.linkUrl, '💘 Проверим нашу совместимость в Spark?'));
      $('btn-compat-copy')?.addEventListener('click', () => copyText(c.linkUrl));
      return;
    }

    if (c.stage === 'handoff') {
      host.innerHTML = `
        <p class="card-desc" style="margin-bottom:12px;">Передай телефон: теперь отвечает <strong>${esc(c.name2)}</strong>.</p>
        <button class="btn-cyan" id="btn-compat-p2" style="width:100%;" type="button">Начать →</button>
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
        <div class="card-kicker" style="margin-bottom:8px;">${esc(who)} · ${c.step + 1} / ${qs.length}</div>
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
                burstConfetti(36);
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
        <input id="compat-n1" class="dark-input" value="${esc(c.name1)}" placeholder="Имя 1" />
        <input id="compat-n2" class="dark-input" value="${esc(c.name2)}" placeholder="Имя 2" />
      </div>
      <div style="display:grid;gap:8px;">
        <button class="btn-pink" id="btn-compat-local" type="button">Пройти вдвоём на экране</button>
        <button class="btn-cyan" id="btn-compat-link" type="button">Создать ссылку для партнёра</button>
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
     TAB 4: МАГАЗИН (SKINS + FORTUNE WHEEL + VIP + SCOINS)
     ============================================================ */
  function renderShopTab() {
    syncTopbar();
    const vipStatus = $('shop-vip-status');
    if (vipStatus) {
      vipStatus.textContent = STATE.profile.vip
        ? (STATE.profile.vip_until ? `До ${STATE.profile.vip_until}` : 'Активен')
        : 'Не активен';
    }
    renderSkinsGrid();
    drawFortuneWheel();
  }

  function renderSkinsGrid() {
    const grid = $('skins-grid');
    if (!grid) return;
    const activeSkin = STATE.profile.active_skin || 'imp_classic';
    const unlocked = Array.isArray(STATE.profile.unlocked_skins) ? STATE.profile.unlocked_skins : ['imp_classic'];

    grid.innerHTML = SKINS_UI.map((s) => {
      const owned = s.cost === 0 || STATE.profile.vip || unlocked.includes(s.id);
      const isEq = activeSkin === s.id;
      const btnText = isEq ? 'Надет ✓' : (owned ? 'Надеть' : `${s.cost} 🪙`);
      return `
        <div class="skin-card ${isEq ? 'equipped' : ''}">
          <div class="sparky-stage sparky-shop-mini" data-skin="${esc(s.id)}">
            <img src="/spark-mascot.png" alt="Спарки" class="sparky-img" />
            <span class="sparky-acc acc-glasses" aria-hidden="true"></span>
            <span class="sparky-acc acc-crown" aria-hidden="true"></span>
            <span class="sparky-acc acc-visor" aria-hidden="true"></span>
          </div>
          <div class="skin-name">${esc(s.name)}</div>
          <button class="skin-action-btn ${isEq ? 'is-equipped' : ''}" data-skin-act="${owned ? 'equip' : 'buy'}:${esc(s.id)}" type="button">
            ${btnText}
          </button>
        </div>
      `;
    }).join('');

    grid.querySelectorAll('[data-skin-act]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const [act, sid] = btn.dataset.skinAct.split(':');
        haptic('light');
        if (!USER.id) {
          STATE.profile.active_skin = sid;
          syncSparkySkins();
          renderSkinsGrid();
          toast('Скин применён (демо)');
          return;
        }
        try {
          const itemKey = act === 'equip' ? `equip_skin:${sid}` : `skin:${sid}`;
          const res = await apiPost('/api/shop', { user_id: USER.id, name: USER.name, item_key: itemKey });
          if (!res.ok) {
            toast(res.reason || res.error || 'Недостаточно SCoins');
            return;
          }
          if (res.profile) STATE.profile = Object.assign({}, STATE.profile, res.profile);
          syncTopbar();
          renderSkinsGrid();
          haptic('success');
          toast(act === 'equip' ? 'Скин надет!' : 'Скин куплен и надет!');
        } catch (_) {
          toast('Доступно внутри Telegram');
        }
      });
    });
  }

  function drawFortuneWheel() {
    const canvas = $('fortune-wheel-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const r = canvas.width / 2;
    const n = FORTUNE_WEDGES.length;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    for (let i = 0; i < n; i++) {
      const start = (i / n) * Math.PI * 2 - Math.PI / 2;
      const end = ((i + 1) / n) * Math.PI * 2 - Math.PI / 2;
      ctx.beginPath();
      ctx.moveTo(r, r);
      ctx.arc(r, r, r - 4, start, end);
      ctx.closePath();
      ctx.fillStyle = FORTUNE_WEDGES[i].color;
      ctx.fill();
      ctx.strokeStyle = '#0E0C17';
      ctx.lineWidth = 3;
      ctx.stroke();

      ctx.save();
      ctx.translate(r, r);
      ctx.rotate((start + end) / 2);
      ctx.textAlign = 'right';
      ctx.fillStyle = FORTUNE_WEDGES[i].darkText ? '#0E0C17' : '#FFFFFF';
      ctx.font = '800 14px Unbounded, sans-serif';
      ctx.fillText(FORTUNE_WEDGES[i].label, r - 18, 5);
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
        burstConfetti(36);
        toast(`🎡 Выигрыш: +${res.prize} SCoins!`);
      }, 3300);
    } catch (_) {
      STATE.fortuneSpinning = false;
      toast('Колесо Фортуны доступно внутри Telegram');
    }
  }

  /* ============================================================
     TAB 5: ПРОФИЛЬ (PROFILE + ACHIEVEMENTS + LEAGUE)
     ============================================================ */
  function renderProfileTab() {
    document.querySelectorAll('.profile-sub-seg .seg-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.profPane === STATE.profPane);
    });
    $('prof-me')?.classList.toggle('active', STATE.profPane === 'me');
    $('prof-league')?.classList.toggle('active', STATE.profPane === 'league');

    const p = STATE.profile;
    if ($('prof-name')) $('prof-name').textContent = USER.name;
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
    syncSparkySkins();
  }

  function renderAllDynamic() {
    syncTopbar();
    applyHeatUI();
    renderDecksGrid();
    if (STATE.tab === 'arena') renderArenaCurrent();
    if (STATE.tab === 'wall') renderWallCurrent();
    if (STATE.tab === 'shop') renderShopTab();
    if (STATE.tab === 'profile') renderProfileTab();
  }

  /* -------------------- EVENT BINDINGS -------------------- */
  function bindEvents() {
    // Topbar
    $('btn-home-brand')?.addEventListener('click', () => { setTab('play'); setPlaySubview('home'); });
    $('btn-open-coins')?.addEventListener('click', () => setTab('shop'));
    $('btn-open-streak')?.addEventListener('click', () => setTab('profile'));
    $('btn-top-vip')?.addEventListener('click', () => setTab('shop'));

    // Bottom Dock
    document.querySelectorAll('.dock-item').forEach((btn) => {
      btn.addEventListener('click', () => setTab(btn.dataset.tab));
    });

    // Mode Switcher
    document.querySelectorAll('.mode-switcher .seg-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        STATE.mode = btn.dataset.playMode;
        lsSet('spark_mode', STATE.mode);
        haptic('light');
        document.querySelectorAll('.mode-switcher .seg-btn').forEach((x) => x.classList.toggle('active', x === btn));
        if (STATE.mode === 'online') setTab('arena');
      });
    });

    // Heat Slider & Labels
    $('heat-slider')?.addEventListener('input', (e) => {
      STATE.heatIdx = Number(e.target.value);
      haptic('light');
      applyHeatUI();
    });
    document.querySelectorAll('.heat-step-lbl').forEach((lbl) => {
      lbl.addEventListener('click', () => {
        STATE.heatIdx = Number(lbl.dataset.heatVal);
        haptic('light');
        applyHeatUI();
      });
    });

    // Quick Bar & Daily Bonus
    $('btn-quick-mix')?.addEventListener('click', () => {
      STATE.selectedCat = 'mix';
      setPlaySubview('turn');
    });
    $('btn-open-spinner')?.addEventListener('click', () => setPlaySubview('spinner'));
    $('btn-open-players-inline')?.addEventListener('click', openPlayersModal);
    $('btn-daily-banner')?.addEventListener('click', async () => {
      try {
        const res = await apiPost('/api/bonus', { user_id: USER.id, name: USER.name });
        if (res.profile) STATE.profile = Object.assign({}, STATE.profile, res.profile);
        syncTopbar();
        if (res.ok) {
          haptic('success');
          burstConfetti(32);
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
    document.querySelectorAll('.vote-btn[data-vote]').forEach((b) => {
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

    // Card Swipe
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

    // Spinner View
    $('btn-spinner-back')?.addEventListener('click', () => setPlaySubview('home'));
    document.querySelectorAll('.spinner-mode-seg .seg-btn').forEach((b) => {
      b.addEventListener('click', () => {
        STATE.spinnerMode = b.dataset.spinMode;
        haptic('light');
        renderSpinnerView();
      });
    });
    $('btn-spin-party')?.addEventListener('click', spinParty);

    // Arena Room & Games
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

    $('btn-ttt-reset')?.addEventListener('click', () => {
      if (STATE.room) sendRoomAction('reset');
      else resetLocalTicTac();
    });
    $('btn-mines-reset')?.addEventListener('click', () => {
      if (STATE.room) sendRoomAction('reset');
      else resetLocalMines();
    });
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
    document.querySelectorAll('.wall-sub-seg .seg-btn').forEach((b) => {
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

    // Shop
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
          burstConfetti(28);
          toast('Покупка успешна!');
        } catch (_) {
          toast('Магазин доступен внутри Telegram');
        }
      });
    });

    // Profile
    document.querySelectorAll('.profile-sub-seg .seg-btn').forEach((b) => {
      b.addEventListener('click', async () => {
        STATE.profPane = b.dataset.profPane;
        haptic('light');
        if (STATE.profPane === 'league') await loadStats();
        renderProfileTab();
      });
    });
    $('btn-ref-share')?.addEventListener('click', () => {
      shareLink(STATE.profile.ref_link || `https://t.me/${BOT_USERNAME}`, '🔥 Залетай в Spark: Правда или Действие 18+! Тебе +50 SCoins бонус:');
    });
    $('btn-ref-copy')?.addEventListener('click', () => {
      copyText(STATE.profile.ref_link || `https://t.me/${BOT_USERNAME}`);
    });

    // Modal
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
      if (code) {
        setTab('arena');
        await joinRoomByCode(code);
      }
    } else if (sp.startsWith('compat_')) {
      const code = sp.slice(7).trim();
      if (code) {
        STATE.wallPane = 'compat';
        await loadCompatQuestions(code);
        setTab('wall');
      }
    }
  }

  async function boot() {
    // Sync mode pill state
    document.querySelectorAll('.mode-switcher .seg-btn').forEach((b) => {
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
