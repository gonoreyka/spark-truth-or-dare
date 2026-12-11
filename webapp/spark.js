/* ============================================================
   SPARK: TRUTH OR DARE — 2D STREETWEAR-COMIC MINI APP ENGINE
   ============================================================ */
(() => {
  'use strict';

  const tg = window.Telegram && window.Telegram.WebApp ? window.Telegram.WebApp : null;
  if (tg) {
    try {
      tg.ready();
      tg.expand();
      if (tg.setHeaderColor) tg.setHeaderColor('#100E19');
      if (tg.setBackgroundColor) tg.setBackgroundColor('#100E19');
    } catch (_) {}
  }

  const tgUser = (tg && tg.initDataUnsafe && tg.initDataUnsafe.user) || null;
  const BOT_USERNAME = 'pravda_deistvie_game_bot';

  const USER = {
    id: tgUser ? Number(tgUser.id) : 0,
    name: tgUser ? [tgUser.first_name, tgUser.last_name].filter(Boolean).join(' ').trim() || 'Игрок' : 'Гость',
    username: tgUser && tgUser.username ? tgUser.username : '',
  };

  /* -------------------- STATIC CATALOGS -------------------- */
  const CATEGORY_META = {
    classic:         { theme: 'theme-cyan',    desc: 'База для лёгкого старта и смеха',         group: 'both' },
    party:           { theme: 'theme-yellow',  desc: 'Раскачать компанию с первой минуты',      group: 'group' },
    confessions:     { theme: 'theme-violet',  desc: 'Честные истории, о которых молчат',       group: 'both' },
    romantic:        { theme: 'theme-rose',    desc: 'Тёплые вопросы и химия для двоих',        group: 'duo' },
    philosophical:   { theme: 'theme-indigo',  desc: 'Глубокие темы и неожиданные взгляды',     group: 'both' },
    funny:           { theme: 'theme-lime',    desc: 'Абсурд, мемы и неловкие ситуации',        group: 'group' },
    flags:           { theme: 'theme-orange',  desc: 'Ред-флаги, грин-флаги и триггеры',        group: 'both' },
    late_night:      { theme: 'theme-indigo',  desc: 'Откровенный вайб после полуночи',         group: 'duo' },
    dilemmas:        { theme: 'theme-mint',    desc: 'Сложный выбор без правильного ответа',    group: 'both' },
    flirt_chemistry: { theme: 'theme-pink',    desc: 'Искра, намёки и притяжение',              group: 'duo' },
    voice_tasks:     { theme: 'theme-cyan',    desc: 'Кружочки, голосовые и живые реакции',     group: 'both' },
    extreme:         { theme: 'theme-orange',  desc: 'Дерзкие челленджи для самых смелых',      group: 'group' },
    hardcore:        { theme: 'theme-pink',    desc: 'Максимальный градус и накал страстей',    group: 'both' },
    intimate_18:     { theme: 'theme-crimson', desc: 'Закрытая колода 18+ только для двоих',    group: 'duo' },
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
      'Что в тебе самом(ой) удивило бы людей, которые знают тебя поверхностно?',
    ],
    dare: [
      'Сделай комплимент каждому игроку за 20 секунд, не повторяя слов!',
      'Покажи последнюю сохранённую картинку в галерее и объясни её за 10 секунд.',
      'Произнеси тост в стиле драматичного трейлера к блокбастеру.',
      'Станцуй 15 секунд под первый трек из твоих рекомендаций.',
      'Отправь голосовое другу с фразой «План Б сработал» без объяснений.',
    ],
  };

  const DESIRE_CARDS = [
    { title: 'Спонтанный ночной драйв', text: 'Собраться за 15 минут и поехать смотреть ночной город под любимый плейлист' },
    { title: 'Ужин при свечах без телефонов', text: 'Отключить уведомления на 2 часа и устроить вечер только вдвоём' },
    { title: 'Дегустация с закрытыми глазами', text: 'Угадывать любимые вкусы и напитки, пока партнёр подаёт их по очереди' },
    { title: 'Медленный танец под звёздами', text: 'Включить атмосферный трек и потанцевать в полумраке или на балконе' },
    { title: 'Сюжет «Первая встреча»', text: 'Разыграть знакомство в кофейне так, будто вы видите друг друга впервые' },
    { title: 'Конверт секретных желаний', text: 'Написать по 3 идеи для идеального свидания и вытянуть одно на выходные' },
    { title: 'Расслабляющий массаж плеч', text: '15 минут полного релакса под спокойную музыку и тёплый свет' },
    { title: 'Один плейлист в наушниках', text: 'Поделиться друг с другом по 3 трека, которые отражают ваше настроение' },
    { title: 'Свидание-сюрприз', text: 'Один партнёр полностью организует вечер, а второй не знает маршрут до финала' },
    { title: 'Откровенный час вопросов', text: 'Задать друг другу по 5 вопросов, которые давно хотелось спросить' },
  ];

  const QUIZ_QUESTIONS = [
    { q: 'Колибри — единственная птица, способная летать задом наперёд.', ans: true, exp: 'Факт! Их крылья вращаются по восьмёрке.' },
    { q: 'У осьминога всего одно сердце, но девять мозгов.', ans: false, exp: 'Блеф! У осьминога ТРИ сердца и девять мозгов.' },
    { q: 'Мёд в герметичной банке практически не портится тысячи лет.', ans: true, exp: 'Факт! Археологи находили съедобный мёд в древних гробницах.' },
    { q: 'Венера вращается вокруг своей оси быстрее, чем вокруг Солнца.', ans: false, exp: 'Блеф! Сутки на Венере длиннее её года.' },
    { q: 'Бананы с точки зрения ботаники считаются ягодами.', ans: true, exp: 'Факт! А вот клубника ботанически — не ягода.' },
    { q: 'Эйфелева башня летом становится выше примерно на 15 см.', ans: true, exp: 'Факт! Металл расширяется от летнего тепла.' },
  ];

  const SHOP_ITEMS = [
    { key: 'vip_day',       title: '👑 VIP на 1 день',      desc: 'Все 18+ колоды без рекламы',     cost: 2500 },
    { key: 'freeze',        title: '🧊 Заморозка стрика',   desc: 'Сохраняет серию при пропуске',    cost: 250 },
    { key: 'unpenalty',     title: '⚡ Снять 1 штраф',      desc: 'Обнуляет один пас в профиле',     cost: 150 },
    { key: 'title_spark',   title: '🔥 Титул «Огонёк»',     desc: 'Значок в чате и рейтинге',        cost: 1500 },
    { key: 'title_volt',    title: '⚡ Титул «Искра»',      desc: 'Редкий титул игрока',             cost: 3000 },
    { key: 'title_legend',  title: '👑 Титул «Легенда»',    desc: 'Элитный статус в лиге',           cost: 4500 },
    { key: 'title_diamond', title: '💎 Титул «Алмаз»',      desc: 'Премиальный бейдж профиля',       cost: 7500 },
    { key: 'title_tempt',   title: '😈 Титул «Соблазн»',    desc: 'Максимальный титул Spark',        cost: 12000 },
  ];

  const WHEEL_PRIZES = [
    { label: '+15 🪙', color: '#00E5FF', coins: 15 },
    { label: '+25 🪙', color: '#FFE600', coins: 25 },
    { label: '+50 🪙', color: '#FF2A85', coins: 50 },
    { label: '+10 🪙', color: '#C6FF2E', coins: 10 },
    { label: '+100 🪙', color: '#8B3DFF', coins: 100 },
    { label: '+20 🪙', color: '#FF4D1A', coins: 20 },
  ];

  /* -------------------- STATE -------------------- */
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
    mode: lsGet('spark_mode', 'duo'),
    playScreen: 'decks', // 'decks' | 'turn' | 'card'
    categories: FALLBACK_CATEGORIES.slice(),
    selectedCat: 'classic',
    onlyCustom: lsGet('spark_only_custom', false),
    players: lsGet('spark_players', [USER.name !== 'Гость' ? USER.name : 'Игрок 1', 'Игрок 2']),
    currentPlayerIdx: 0,
    currentTask: null,
    showTwist: false,
    timerLeft: 60,
    timerRunning: false,
    timerHandle: null,
    muted: lsGet('spark_muted', false),
    profile: {
      score: 0, vip: false, vip_until: null, title: '🐣 Новичок',
      completed: 0, penalties: 0, streak: 0, freezes: 0,
      custom_count: 0, bonus_claimed_today: false, ref_count: 0,
      ref_link: `https://t.me/${BOT_USERNAME}`,
      pulse: { total_users: 1200, online_users: 42, active_today: 180, waiting_1v1: 0, active_pairs: 0, active_lobbies: 0 },
    },
    stats: { leaderboard: [] },
    customTab: 'my', // 'my' | 'wall' | 'compat' | 'top'
    customList: [],
    confessions: [],
    compat: {
      questions: [],
      code: '',
      step: 0,
      stage: 'intro', // 'intro' | 'p1' | 'handoff' | 'p2' | 'link_wait' | 'result'
      mode: 'local', // 'local' | 'link' | 'join'
      name1: USER.name,
      name2: 'Партнёр',
      answers1: [],
      answers2: [],
      linkUrl: '',
      result: null,
    },
    arena: {
      game: 'tictac', // 'tictac' | 'mines' | 'reflex' | 'desire' | 'quiz'
      room: null,
      pollHandle: null,
      // Local Pass-and-Play states:
      localTic: { board: Array(9).fill(''), xHist: [], oHist: [], turn: 0, winner: null, punishment: '' },
      localMines: { board: Array(9).fill(0), bomb: Math.floor(Math.random() * 9), turn: 0, winner: null, loser: null, punishment: '' },
      localReflex: { phase: 'idle', timer: null, startAt: 0, turn: 0, times: [null, null], winner: null, punishment: '' },
      localDesire: { turn: 0, idx: 0, picks: [{}, {}], done: [false, false], unlocked: false },
      localQuiz: { idx: 0, turn: 0, scores: [0, 0], lastFeedback: '', finished: false, punishment: '' },
    },
    wheelAngle: 0,
    wheelSpinning: false,
    spinnerMode: 'wheel', // 'wheel' | 'bottle'
    spinnerAngle: 0,
    audioPlayer: null,
  };

  /* -------------------- SOUND & HAPTICS -------------------- */
  let audioCtx = null;
  const SoundFX = {
    play(type) {
      if (STATE.muted) return;
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        if (!audioCtx) audioCtx = new AC();
        if (audioCtx.state === 'suspended') audioCtx.resume();
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        const now = audioCtx.currentTime;
        if (type === 'tap') {
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(520, now);
          osc.frequency.exponentialRampToValueAtTime(220, now + 0.06);
          gain.gain.setValueAtTime(0.11, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
          osc.start(now); osc.stop(now + 0.07);
        } else if (type === 'win') {
          osc.type = 'sine';
          osc.frequency.setValueAtTime(523, now);
          osc.frequency.setValueAtTime(659, now + 0.08);
          osc.frequency.setValueAtTime(784, now + 0.16);
          gain.gain.setValueAtTime(0.14, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
          osc.start(now); osc.stop(now + 0.35);
        } else if (type === 'boom') {
          osc.type = 'sawtooth';
          osc.frequency.setValueAtTime(160, now);
          osc.frequency.exponentialRampToValueAtTime(42, now + 0.28);
          gain.gain.setValueAtTime(0.18, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
          osc.start(now); osc.stop(now + 0.31);
        } else if (type === 'deal') {
          osc.type = 'square';
          osc.frequency.setValueAtTime(340, now);
          osc.frequency.exponentialRampToValueAtTime(680, now + 0.09);
          gain.gain.setValueAtTime(0.08, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
          osc.start(now); osc.stop(now + 0.11);
        }
      } catch (_) {}
    },
  };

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

  /* -------------------- UTILS -------------------- */
  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function toast(msg, ms = 2400) {
    const host = document.getElementById('toastHost');
    if (!host) return;
    const el = document.createElement('div');
    el.className = 'toast-item';
    el.textContent = msg;
    host.appendChild(el);
    setTimeout(() => el.remove(), ms);
  }

  function burstConfetti(count = 46) {
    const canvas = document.getElementById('fxCanvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    const colors = ['#00E5FF', '#FF2A85', '#FFE600', '#C6FF2E', '#8B3DFF', '#FF4D1A'];
    const parts = Array.from({ length: count }, () => ({
      x: canvas.width * (0.2 + Math.random() * 0.6),
      y: canvas.height * 0.35,
      vx: (Math.random() - 0.5) * 12,
      vy: -6 - Math.random() * 10,
      size: 6 + Math.random() * 7,
      rot: Math.random() * Math.PI * 2,
      vrot: (Math.random() - 0.5) * 0.3,
      color: colors[Math.floor(Math.random() * colors.length)],
      life: 65 + Math.random() * 25,
    }));
    let frame = 0;
    const tick = () => {
      frame++;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      let alive = false;
      for (const p of parts) {
        if (p.life <= 0) continue;
        alive = true;
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.42;
        p.rot += p.vrot;
        p.life--;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        ctx.strokeStyle = '#07060D';
        ctx.lineWidth = 1.5;
        ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.65);
        ctx.strokeRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.65);
        ctx.restore();
      }
      if (alive && frame < 110) requestAnimationFrame(tick);
      else ctx.clearRect(0, 0, canvas.width, canvas.height);
    };
    requestAnimationFrame(tick);
  }

  async function apiGet(path) {
    const res = await fetch(path, { headers: { Accept: 'application/json' } });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    return res.json();
  }

  async function apiPost(path, body) {
    const res = await fetch(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(body || {}),
    });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    return res.json();
  }

  function openSheet(html) {
    const back = document.getElementById('sheetBackdrop');
    const body = document.getElementById('sheetBody');
    if (!back || !body) return;
    body.innerHTML = html;
    back.classList.remove('hidden');
  }

  function closeSheet() {
    const back = document.getElementById('sheetBackdrop');
    if (back) back.classList.add('hidden');
  }

  async function payWithStars(plan, onPaid) {
    SoundFX.play('tap');
    haptic('medium');
    try {
      const data = await apiPost('/api/invoice', { plan, user_id: USER.id });
      if (!data.ok || !data.url) {
        toast(data.error || 'Откройте оплату Stars внутри Telegram');
        return;
      }
      if (tg && tg.openInvoice) {
        tg.openInvoice(data.url, async (status) => {
          if (status === 'paid') {
            SoundFX.play('win');
            haptic('success');
            burstConfetti(60);
            await refreshProfile();
            await loadCategories();
            if (onPaid) onPaid();
            toast('⭐ Оплата прошла успешно!');
          } else if (status === 'failed') {
            toast('Оплата не прошла. Попробуйте ещё раз.');
          }
        });
      } else {
        window.open(data.url, '_blank');
      }
    } catch (_) {
      toast('Оплата Stars доступна внутри Telegram');
    }
  }

  function shareTelegramLink(url, text) {
    const shareUrl = `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text)}`;
    if (tg && tg.openTelegramLink) tg.openTelegramLink(shareUrl);
    else window.open(shareUrl, '_blank');
  }

  async function copyText(str) {
    try {
      await navigator.clipboard.writeText(str);
      toast('Скопировано в буфер!');
    } catch (_) {
      toast(str);
    }
  }

  /* -------------------- DATA LOADING -------------------- */
  function updateTopBar() {
    const onlineEl = document.getElementById('onlineCount');
    const coinsEl = document.getElementById('coinsVal');
    const streakEl = document.getElementById('streakVal');
    const muteEl = document.getElementById('btnMute');
    if (onlineEl) {
      const on = (STATE.profile.pulse && STATE.profile.pulse.online_users) || 42;
      onlineEl.textContent = `Онлайн: ${on}`;
    }
    if (coinsEl) coinsEl.textContent = String(STATE.profile.score || 0);
    if (streakEl) streakEl.textContent = String(STATE.profile.streak || 0);
    if (muteEl) muteEl.textContent = STATE.muted ? '🔇' : '🔊';
  }

  async function refreshProfile() {
    try {
      const q = new URLSearchParams({ user_id: String(USER.id), name: USER.name, username: USER.username });
      const data = await apiGet(`/api/profile?${q.toString()}`);
      STATE.profile = Object.assign({}, STATE.profile, data);
      updateTopBar();
    } catch (_) {
      updateTopBar();
    }
  }

  async function loadCategories() {
    try {
      const data = await apiGet(`/api/categories?user_id=${USER.id}`);
      if (data && Array.isArray(data.categories) && data.categories.length) {
        STATE.categories = data.categories;
      }
      if (typeof data.custom_count === 'number') {
        STATE.profile.custom_count = data.custom_count;
      }
    } catch (_) {}
  }

  async function loadStats() {
    try {
      const data = await apiGet(`/api/stats?user_id=${USER.id}`);
      if (data.pulse) STATE.profile.pulse = data.pulse;
      if (Array.isArray(data.leaderboard)) STATE.stats.leaderboard = data.leaderboard;
      updateTopBar();
    } catch (_) {}
  }

  async function loadCustomList() {
    if (!USER.id) return;
    try {
      const data = await apiGet(`/api/custom?user_id=${USER.id}`);
      STATE.customList = Array.isArray(data.items) ? data.items : [];
    } catch (_) {}
  }

  async function loadConfessions() {
    try {
      const data = await apiGet(`/api/confessions?user_id=${USER.id}`);
      STATE.confessions = Array.isArray(data.items) ? data.items : [];
    } catch (_) {}
  }

  async function loadCompatQuestions(code = '') {
    try {
      const url = code ? `/api/compat?code=${encodeURIComponent(code)}` : '/api/compat';
      const data = await apiGet(url);
      if (Array.isArray(data.questions)) STATE.compat.questions = data.questions;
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

  /* -------------------- NAVIGATION -------------------- */
  function setTab(tabName) {
    STATE.tab = tabName;
    SoundFX.play('tap');
    haptic('light');
    document.querySelectorAll('.tab-view').forEach((v) => {
      v.classList.toggle('active', v.dataset.tab === tabName);
    });
    document.querySelectorAll('.dock-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.nav === tabName);
    });
    renderCurrentTab();
  }

  function renderCurrentTab() {
    if (STATE.tab === 'play') renderPlayTab();
    else if (STATE.tab === 'arena') renderArenaTab();
    else if (STATE.tab === 'custom') renderCustomTab();
    else if (STATE.tab === 'vip') renderVipTab();
  }

  /* ============================================================
     TAB 1: ИГРА (DECKS -> TURN CHOICE -> TASK CARD)
     ============================================================ */
  function stopTaskTimer() {
    if (STATE.timerHandle) {
      clearInterval(STATE.timerHandle);
      STATE.timerHandle = null;
    }
    STATE.timerRunning = false;
  }

  function startTaskTimer() {
    stopTaskTimer();
    STATE.timerLeft = 60;
    STATE.timerRunning = true;
    STATE.timerHandle = setInterval(() => {
      if (!STATE.timerRunning) return;
      STATE.timerLeft = Math.max(0, STATE.timerLeft - 1);
      const fill = document.getElementById('taskTimerFill');
      const lbl = document.getElementById('taskTimerLbl');
      if (fill) fill.style.width = `${(STATE.timerLeft / 60) * 100}%`;
      if (lbl) lbl.textContent = `⏱ ${STATE.timerLeft}с`;
      if (STATE.timerLeft === 0) {
        stopTaskTimer();
        SoundFX.play('boom');
        haptic('warning');
        toast('⏰ Время вышло!');
      }
    }, 1000);
  }

  function getActiveCategoryObj() {
    if (STATE.selectedCat === 'mix') return { key: 'mix', title: 'Микс колод', emoji: '🎲' };
    if (STATE.selectedCat === 'custom') return { key: 'custom', title: 'Свои задания', emoji: '✍️' };
    return STATE.categories.find((c) => c.key === STATE.selectedCat) || STATE.categories[0];
  }

  function renderPlayTab() {
    const root = document.getElementById('view-play');
    if (!root) return;
    if (STATE.playScreen === 'turn') {
      renderTurnScreen(root);
    } else if (STATE.playScreen === 'card') {
      renderCardScreen(root);
    } else {
      renderDecksScreen(root);
    }
  }

  function renderDecksScreen(root) {
    stopTaskTimer();
    const filtered = STATE.categories.slice();
    const deckCardsHtml = filtered.map((cat) => {
      const meta = CATEGORY_META[cat.key] || { theme: 'theme-cyan', desc: 'Яркие вопросы и задания' };
      const lockBadge = cat.locked
        ? `<span class="mini-tag tag-lock">🔒 VIP 18+</span>`
        : (cat.vip ? `<span class="mini-tag tag-vip">👑 VIP</span>` : '');
      return `
        <button class="deck-card ${meta.theme}" type="button" data-open-deck="${esc(cat.key)}">
          <div class="deck-ico-box">${esc(cat.emoji)}</div>
          <div class="deck-info">
            <div class="deck-title-row">
              <span class="deck-name">${esc(cat.title)}</span>
              ${lockBadge}
            </div>
            <div class="deck-desc">${esc(meta.desc)}</div>
            <div class="deck-meta-row">
              <span class="mini-tag">🃏 ${cat.count || 50} карт</span>
            </div>
          </div>
          <div class="deck-arrow">${cat.locked ? '🔒' : '→'}</div>
        </button>
      `;
    }).join('');

    root.innerHTML = `
      <div class="section-head">
        <div>
          <h1 class="comic-h1">ВЫБЕРИ КОЛОДУ</h1>
          <p class="muted-note">14 колод • Правда или Действие 18+</p>
        </div>
        <button class="btn-2d btn-yellow btn-sm" style="width:auto;" id="btnOpenSpinner" type="button">🎡 Рулетка</button>
      </div>

      <div class="seg-bar">
        <button class="seg-btn ${STATE.mode === 'duo' ? 'active' : ''}" data-mode="duo" type="button">💘 Для пар</button>
        <button class="seg-btn ${STATE.mode === 'group' ? 'active' : ''}" data-mode="group" type="button">🎉 Компания</button>
        <button class="seg-btn ${STATE.mode === 'online' ? 'active' : ''}" data-mode="online" type="button">🌐 Онлайн</button>
      </div>

      <div class="quick-strip">
        <button class="quick-chip chip-lime" id="qMix" type="button">🎲 Микс всех</button>
        <button class="quick-chip chip-pink" id="qCustom" type="button">✍️ Свои (${STATE.profile.custom_count || 0})</button>
        <button class="quick-chip chip-cyan" id="qWall" type="button">🎭 Признания</button>
        <button class="quick-chip chip-yellow" id="qCompat" type="button">💘 Совместимость</button>
      </div>

      ${STATE.onlyCustom ? `
        <div class="panel-2d" style="border-color:#C6FF2E;">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
            <div>
              <b>✍️ Включён режим «Только свои карты»</b>
              <p class="muted-note">Выпадают только задания из вашей коллекции</p>
            </div>
            <button class="btn-2d btn-lime btn-sm" style="width:auto;" id="btnDisableOnlyCustom" type="button">Выкл</button>
          </div>
        </div>
      ` : ''}

      <div class="deck-list">${deckCardsHtml}</div>
    `;

    root.querySelectorAll('[data-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        STATE.mode = btn.dataset.mode;
        lsSet('spark_mode', STATE.mode);
        SoundFX.play('tap');
        haptic('light');
        if (STATE.mode === 'online') {
          setTab('arena');
          return;
        }
        renderDecksScreen(root);
      });
    });

    root.querySelector('#btnOpenSpinner')?.addEventListener('click', openPartySpinnerSheet);
    root.querySelector('#qMix')?.addEventListener('click', () => enterDeck('mix'));
    root.querySelector('#qCustom')?.addEventListener('click', () => {
      if ((STATE.profile.custom_count || 0) > 0) enterDeck('custom');
      else { STATE.customTab = 'my'; setTab('custom'); }
    });
    root.querySelector('#qWall')?.addEventListener('click', () => { STATE.customTab = 'wall'; setTab('custom'); });
    root.querySelector('#qCompat')?.addEventListener('click', () => { STATE.customTab = 'compat'; setTab('custom'); });
    root.querySelector('#btnDisableOnlyCustom')?.addEventListener('click', () => {
      STATE.onlyCustom = false;
      lsSet('spark_only_custom', false);
      renderDecksScreen(root);
    });

    root.querySelectorAll('[data-open-deck]').forEach((card) => {
      card.addEventListener('click', () => {
        const key = card.dataset.openDeck;
        const cat = STATE.categories.find((c) => c.key === key);
        if (cat && cat.locked) {
          openLockedDeckSheet(cat);
          return;
        }
        enterDeck(key);
      });
    });
  }

  function openLockedDeckSheet(cat) {
    SoundFX.play('tap');
    haptic('medium');
    openSheet(`
      <div style="text-align:center;">
        <div style="font-size:48px;margin-bottom:6px;">${esc(cat.emoji)}</div>
        <h2 class="comic-h1" style="margin-bottom:8px;">${esc(cat.title)} — VIP 18+</h2>
        <p class="muted-note" style="margin-bottom:16px;">
          Закрытая колода (${cat.count || 50} карт) доступна с VIP-подпиской за Telegram Stars или за 2500 SCoins в магазине.
        </p>
        <div style="display:grid;gap:9px;">
          <button class="btn-2d btn-yellow" id="shUnlockDay" type="button">🔥 Открыть на 1 день — 25 ⭐</button>
          <button class="btn-2d btn-pink" id="shUnlockMonth" type="button">👑 Открыть на 1 мес — 188 ⭐ (-75%)</button>
          <button class="btn-2d btn-dark btn-sm" id="shGoVip" type="button">Все тарифы и SCoins →</button>
        </div>
      </div>
    `);
    document.getElementById('shUnlockDay')?.addEventListener('click', () => payWithStars('day', () => { closeSheet(); enterDeck(cat.key); }));
    document.getElementById('shUnlockMonth')?.addEventListener('click', () => payWithStars('month', () => { closeSheet(); enterDeck(cat.key); }));
    document.getElementById('shGoVip')?.addEventListener('click', () => { closeSheet(); setTab('vip'); });
  }

  function enterDeck(key) {
    STATE.selectedCat = STATE.onlyCustom ? 'custom' : key;
    STATE.playScreen = 'turn';
    SoundFX.play('tap');
    haptic('light');
    renderPlayTab();
  }

  function renderTurnScreen(root) {
    stopTaskTimer();
    const cat = getActiveCategoryObj();
    const player = STATE.players[STATE.currentPlayerIdx] || 'Игрок 1';

    const rosterHtml = STATE.players.map((p, idx) => `
      <button class="player-pill ${idx === STATE.currentPlayerIdx ? 'active' : ''}" data-pick-player="${idx}" type="button">
        <span>${idx === STATE.currentPlayerIdx ? '⚡' : '👤'}</span>
        <span>${esc(p)}</span>
      </button>
    `).join('');

    root.innerHTML = `
      <div class="section-head">
        <button class="btn-2d btn-dark btn-sm" style="width:auto;" id="btnBackDecks" type="button">← Колоды</button>
        <span class="mini-tag tag-vip">${esc(cat.emoji)} ${esc(cat.title)}</span>
        <button class="btn-2d btn-yellow btn-sm" style="width:auto;" id="btnTurnSpin" type="button">🎡</button>
      </div>

      <div class="roster-bar">
        ${rosterHtml}
        <button class="player-pill add-pill" id="btnEditRoster" type="button">+ Игроки</button>
      </div>

      <div class="turn-hero">
        <div class="turn-mascot">
          <img src="/spark-mascot.png" alt="Spark" onerror="this.style.display='none';this.parentElement.innerHTML='<span style=font-size:40px>⚡</span>';" />
        </div>
        <div class="turn-banner">
          <div class="turn-kicker">ТВОЙ ХОД</div>
          <h2 class="turn-player-name">${esc(player)}</h2>
          <p class="muted-note" style="margin-top:4px;">Выбирай смело — без права на скуку!</p>
        </div>
      </div>

      <div class="choice-stack">
        <button class="choice-giant choice-truth" id="btnPickTruth" type="button">
          <div>
            <div class="choice-giant-title">ПРАВДА</div>
            <div class="choice-giant-sub">Честный ответ на провокационный вопрос</div>
          </div>
          <div class="choice-giant-arrow">🎯</div>
        </button>

        <button class="choice-giant choice-dare" id="btnPickDare" type="button">
          <div>
            <div class="choice-giant-title">ДЕЙСТВИЕ</div>
            <div class="choice-giant-sub">Выполни вызов прямо сейчас на глазах у всех</div>
          </div>
          <div class="choice-giant-arrow">🔥</div>
        </button>

        <button class="btn-2d btn-yellow" id="btnPickRandom" type="button">🎲 СЛУЧАЙНЫЙ ВЫБОР</button>
      </div>
    `;

    root.querySelector('#btnBackDecks')?.addEventListener('click', () => {
      STATE.playScreen = 'decks';
      renderPlayTab();
    });
    root.querySelector('#btnTurnSpin')?.addEventListener('click', openPartySpinnerSheet);
    root.querySelector('#btnEditRoster')?.addEventListener('click', openRosterSheet);
    root.querySelectorAll('[data-pick-player]').forEach((b) => {
      b.addEventListener('click', () => {
        STATE.currentPlayerIdx = Number(b.dataset.pickPlayer);
        SoundFX.play('tap');
        renderTurnScreen(root);
      });
    });
    root.querySelector('#btnPickTruth')?.addEventListener('click', () => fetchAndShowTask('truth'));
    root.querySelector('#btnPickDare')?.addEventListener('click', () => fetchAndShowTask('dare'));
    root.querySelector('#btnPickRandom')?.addEventListener('click', () => fetchAndShowTask('random'));
  }

  function openRosterSheet() {
    const renderItems = () => STATE.players.map((p, i) => `
      <div class="item-card" style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:10px 12px;">
        <b>${i + 1}. ${esc(p)}</b>
        ${STATE.players.length > 2 ? `<button class="btn-2d btn-dark btn-sm" style="width:auto;" data-del-p="${i}" type="button">✕</button>` : ''}
      </div>
    `).join('');

    openSheet(`
      <h2 class="comic-h2">👥 ИГРОКИ ЗА СТОЛОМ</h2>
      <div id="rosterListHost">${renderItems()}</div>
      <div style="display:flex;gap:8px;margin-top:10px;">
        <input class="input-2d" id="newPlayerInput" placeholder="Имя нового игрока…" maxlength="20" />
        <button class="btn-2d btn-lime btn-sm" style="width:auto;" id="btnAddPlayerConfirm" type="button">+</button>
      </div>
    `);

    const bindDel = () => {
      document.querySelectorAll('[data-del-p]').forEach((b) => {
        b.addEventListener('click', () => {
          const idx = Number(b.dataset.delP);
          STATE.players.splice(idx, 1);
          if (STATE.currentPlayerIdx >= STATE.players.length) STATE.currentPlayerIdx = 0;
          lsSet('spark_players', STATE.players);
          openRosterSheet();
          renderPlayTab();
        });
      });
    };
    bindDel();

    document.getElementById('btnAddPlayerConfirm')?.addEventListener('click', () => {
      const inp = document.getElementById('newPlayerInput');
      const val = (inp && inp.value || '').trim();
      if (!val) return;
      if (STATE.players.length >= 12) { toast('Максимум 12 игроков'); return; }
      STATE.players.push(val);
      lsSet('spark_players', STATE.players);
      SoundFX.play('tap');
      openRosterSheet();
      renderPlayTab();
    });
  }

  async function fetchAndShowTask(kind) {
    SoundFX.play('deal');
    haptic('medium');
    const catKey = STATE.onlyCustom ? 'custom' : STATE.selectedCat;
    const roomCode = STATE.arena.room ? STATE.arena.room.code : '';
    try {
      const q = new URLSearchParams({
        cat: catKey,
        kind,
        user_id: String(USER.id),
      });
      if (roomCode) q.set('room', roomCode);
      const task = await apiGet(`/api/task?${q.toString()}`);
      if (task.locked) {
        const catObj = STATE.categories.find((c) => c.key === task.category) || { key: task.category, title: task.category_title, emoji: task.emoji || '🔒', count: 50 };
        openLockedDeckSheet(catObj);
        return;
      }
      STATE.currentTask = task;
    } catch (_) {
      const k = kind === 'random' ? (Math.random() < 0.5 ? 'truth' : 'dare') : kind;
      const pool = DEMO_TASKS[k] || DEMO_TASKS.truth;
      STATE.currentTask = {
        id: 'demo_' + Date.now(),
        category: catKey,
        category_title: getActiveCategoryObj().title,
        emoji: getActiveCategoryObj().emoji,
        kind: k,
        text: pool[Math.floor(Math.random() * pool.length)],
        twist: 'Задайте уточняющий вопрос и обсудите ответ 30 секунд!',
        is_trap: false,
      };
    }
    STATE.showTwist = false;
    STATE.playScreen = 'card';
    renderPlayTab();
    startTaskTimer();
  }

  function renderCardScreen(root) {
    const t = STATE.currentTask;
    if (!t) { STATE.playScreen = 'turn'; renderTurnScreen(root); return; }
    const player = STATE.players[STATE.currentPlayerIdx] || 'Игрок 1';
    const isTruth = t.kind === 'truth';
    const badgeClass = t.is_trap ? 'kind-trap' : (isTruth ? 'kind-truth' : 'kind-dare');
    const badgeLabel = t.is_trap ? '🕵️ ЛОВУШКА!' : (isTruth ? '🎯 ПРАВДА' : '🔥 ДЕЙСТВИЕ');

    root.innerHTML = `
      <div class="section-head">
        <button class="btn-2d btn-dark btn-sm" style="width:auto;" id="btnCardBack" type="button">← Ход</button>
        <span class="mini-tag tag-vip">👤 ${esc(player)}</span>
        <span class="mini-tag" id="taskTimerLbl">⏱ ${STATE.timerLeft}с</span>
      </div>

      <div class="card-stack-wrap">
        <div class="card-stack-back b1"></div>
        <div class="card-stack-back b2"></div>
        <div class="task-card-front" id="activeTaskCard">
          <div>
            <div class="task-card-top">
              <span class="kind-badge ${badgeClass}">${badgeLabel}</span>
              <span class="task-cat-lbl">${esc(t.emoji || '🎲')} ${esc(t.category_title || '')}</span>
            </div>
            <div class="task-text-main">${esc(t.text)}</div>
            ${STATE.showTwist && t.twist ? `<div class="twist-box">💬 <b>Поворот:</b> ${esc(t.twist)}</div>` : ''}
          </div>

          <div>
            <div class="timer-bar-wrap" id="timerBarTap" title="Нажмите для паузы/сброса">
              <div class="timer-bar-fill" id="taskTimerFill" style="width:${(STATE.timerLeft / 60) * 100}%"></div>
            </div>
            <div class="card-tools-row">
              <button class="card-tool-btn" id="btnCardTTS" type="button">🔊 Озвучить</button>
              <button class="card-tool-btn" id="btnCardTwist" type="button">💬 Поворот</button>
              <button class="card-tool-btn" id="btnCardPoster" type="button">📸 Сторис</button>
            </div>
          </div>
        </div>
      </div>

      <button class="btn-2d btn-lime" id="btnCardDone" type="button">✅ ВЫПОЛНЕНО! (+10 🪙)</button>

      <div class="impulse-grid">
        <button class="impulse-btn" id="btnCardSkip" type="button">⚡ Пропустить (-5)</button>
        <button class="impulse-btn star-tint" id="btnCardBailout" type="button">🛡 Откуп • 15 ⭐</button>
        <button class="impulse-btn star-tint" id="btnCardReverse" type="button">🪞 Зеркало • 25 ⭐</button>
        <button class="impulse-btn star-tint" id="btnCardTrap" type="button">🕵️ Подстава • 19 ⭐</button>
      </div>
    `;

    root.querySelector('#btnCardBack')?.addEventListener('click', () => {
      stopTaskTimer();
      STATE.playScreen = 'turn';
      renderPlayTab();
    });

    root.querySelector('#timerBarTap')?.addEventListener('click', () => {
      if (STATE.timerLeft === 0) startTaskTimer();
      else {
        STATE.timerRunning = !STATE.timerRunning;
        toast(STATE.timerRunning ? '⏱ Таймер продолжен' : '⏸ Таймер на паузе');
      }
    });

    root.querySelector('#btnCardTTS')?.addEventListener('click', () => speakText(t.text));
    root.querySelector('#btnCardTwist')?.addEventListener('click', () => {
      STATE.showTwist = !STATE.showTwist;
      SoundFX.play('tap');
      renderCardScreen(root);
    });
    root.querySelector('#btnCardPoster')?.addEventListener('click', () => exportStoryPoster(t, player));

    root.querySelector('#btnCardDone')?.addEventListener('click', () => finishCard(true));
    root.querySelector('#btnCardSkip')?.addEventListener('click', () => finishCard(false));
    root.querySelector('#btnCardBailout')?.addEventListener('click', () => {
      payWithStars('bailout_15', () => {
        stopTaskTimer();
        toast('🛡 Откуп сработал! Без штрафа.');
        advanceTurn();
      });
    });
    root.querySelector('#btnCardReverse')?.addEventListener('click', () => {
      payWithStars('reverse_25', () => {
        STATE.currentPlayerIdx = (STATE.currentPlayerIdx - 1 + STATE.players.length) % STATE.players.length;
        toast(`🪞 Зеркало! Теперь выполняет ${STATE.players[STATE.currentPlayerIdx]}!`);
        renderCardScreen(root);
      });
    });
    root.querySelector('#btnCardTrap')?.addEventListener('click', openTrapSheet);

    // Touch swipe on card (Right = Done, Left = Skip)
    const cardEl = root.querySelector('#activeTaskCard');
    if (cardEl) {
      let startX = 0;
      let dx = 0;
      cardEl.addEventListener('touchstart', (e) => {
        startX = e.touches[0].clientX;
        dx = 0;
      }, { passive: true });
      cardEl.addEventListener('touchmove', (e) => {
        dx = e.touches[0].clientX - startX;
        if (Math.abs(dx) > 12) {
          cardEl.style.transform = `translateX(${dx * 0.45}px) rotate(${dx * 0.03}deg)`;
        }
      }, { passive: true });
      cardEl.addEventListener('touchend', () => {
        cardEl.style.transform = '';
        if (dx > 95) finishCard(true);
        else if (dx < -95) finishCard(false);
      });
    }
  }

  function advanceTurn() {
    stopTaskTimer();
    STATE.currentPlayerIdx = (STATE.currentPlayerIdx + 1) % STATE.players.length;
    STATE.playScreen = 'turn';
    renderPlayTab();
  }

  async function finishCard(ok) {
    const t = STATE.currentTask;
    stopTaskTimer();
    if (ok) {
      SoundFX.play('win');
      haptic('success');
      burstConfetti(36);
    } else {
      SoundFX.play('boom');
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
          updateTopBar();
        }
        if (res.delta) {
          toast(res.delta > 0 ? `✅ +${res.delta} SCoins!` : `⚡ ${res.delta} SCoins`);
        }
      } catch (_) {}
    } else {
      toast(ok ? '✅ Засчитано!' : '⚡ Пропущено');
    }
    advanceTurn();
  }

  function speakText(text) {
    SoundFX.play('tap');
    try {
      if (STATE.audioPlayer) {
        STATE.audioPlayer.pause();
        STATE.audioPlayer = null;
      }
      const audio = new Audio(`/api/tts?text=${encodeURIComponent(text)}&lang=ru`);
      STATE.audioPlayer = audio;
      audio.play().catch(() => {
        if ('speechSynthesis' in window) {
          window.speechSynthesis.cancel();
          const u = new SpeechSynthesisUtterance(text);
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

  function exportStoryPoster(task, playerName) {
    const canvas = document.getElementById('storyCanvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const W = 1080;
    const H = 1920;

    // 2D Neo-Pop Background
    ctx.fillStyle = '#100E19';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    for (let y = 24; y < H; y += 36) {
      for (let x = 24; x < W; x += 36) {
        ctx.beginPath();
        ctx.arc(x, y, 4, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Header badge
    ctx.fillStyle = '#FFE600';
    ctx.strokeStyle = '#07060D';
    ctx.lineWidth = 10;
    roundRect(ctx, 120, 150, 840, 120, 44, true, true);
    ctx.fillStyle = '#07060D';
    ctx.font = '900 54px Unbounded, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('⚡ SPARK • 18+', W / 2, 230);

    // Tilted backing cards
    ctx.save();
    ctx.translate(W / 2, 920);
    ctx.rotate(-0.05);
    ctx.fillStyle = '#FF2A85';
    roundRect(ctx, -430, -420, 860, 840, 56, true, true);
    ctx.rotate(0.09);
    ctx.fillStyle = '#00E5FF';
    roundRect(ctx, -430, -420, 860, 840, 56, true, true);
    ctx.restore();

    // Front cream card
    ctx.fillStyle = '#FFFDF7';
    roundRect(ctx, 110, 500, 860, 840, 56, true, true);

    // Kind pill
    const isTruth = task.kind === 'truth';
    ctx.fillStyle = isTruth ? '#00E5FF' : '#FF2A85';
    roundRect(ctx, 170, 565, 360, 86, 43, true, true);
    ctx.fillStyle = isTruth ? '#07060D' : '#FFFFFF';
    ctx.font = '900 38px Unbounded, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(isTruth ? '🎯 ПРАВДА' : '🔥 ДЕЙСТВИЕ', 350, 622);

    // Player label
    ctx.fillStyle = '#4B4563';
    ctx.font = '800 34px Manrope, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`Игрок: ${playerName}`, 170, 725);

    // Wrapped Task Text
    ctx.fillStyle = '#07060D';
    ctx.font = '800 50px Manrope, sans-serif';
    wrapCanvasText(ctx, task.text, 170, 830, 740, 68);

    // Footer CTA
    ctx.fillStyle = '#C6FF2E';
    roundRect(ctx, 140, 1520, 800, 130, 44, true, true);
    ctx.fillStyle = '#07060D';
    ctx.font = '900 38px Unbounded, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`@${BOT_USERNAME}`, W / 2, 1600);

    try {
      const dataUrl = canvas.toDataURL('image/png');
      const a = document.createElement('a');
      a.href = dataUrl;
      a.download = `spark-story-${Date.now()}.png`;
      a.click();
      toast('📸 Постер 1080×1920 сохранён!');
    } catch (_) {
      toast('Не удалось сохранить изображение');
    }
  }

  function roundRect(ctx, x, y, w, h, r, fill, stroke) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
    if (fill) ctx.fill();
    if (stroke) ctx.stroke();
  }

  function wrapCanvasText(ctx, text, x, y, maxW, lineH) {
    const words = String(text).split(' ');
    let line = '';
    let curY = y;
    for (const w of words) {
      const test = line ? `${line} ${w}` : w;
      if (ctx.measureText(test).width > maxW && line) {
        ctx.fillText(line, x, curY);
        line = w;
        curY += lineH;
      } else {
        line = test;
      }
    }
    if (line) ctx.fillText(line, x, curY);
  }

  function openTrapSheet() {
    openSheet(`
      <h2 class="comic-h2">🕵️ ПОДКИНУТЬ КАРТУ ТАЙНО</h2>
      <p class="muted-note" style="margin-bottom:12px;">
        Ваша карта выпадет следующей в текущей колоде или комнате с пометкой «Тайная ловушка»!
      </p>
      <div class="seg-bar" id="trapKindBar">
        <button class="seg-btn active" data-tk="dare" type="button">🔥 Действие</button>
        <button class="seg-btn" data-tk="truth" type="button">🎯 Правда</button>
      </div>
      <textarea class="textarea-2d" id="trapTextInput" placeholder="Напишите дерзкое задание или каверзный вопрос…"></textarea>
      <button class="btn-2d btn-yellow" style="margin-top:12px;" id="btnSendTrap" type="button">🕵️ Зарядить карту • 19 ⭐</button>
    `);
    let tk = 'dare';
    document.querySelectorAll('#trapKindBar [data-tk]').forEach((b) => {
      b.addEventListener('click', () => {
        tk = b.dataset.tk;
        document.querySelectorAll('#trapKindBar [data-tk]').forEach((x) => x.classList.toggle('active', x === b));
      });
    });
    document.getElementById('btnSendTrap')?.addEventListener('click', () => {
      const text = (document.getElementById('trapTextInput')?.value || '').trim();
      if (text.length < 4) { toast('Напишите хотя бы 4 символа'); return; }
      const roomCode = STATE.arena.room ? STATE.arena.room.code : '';
      payWithStars('trap_19', async () => {
        try {
          await apiPost('/api/trap', { user_id: USER.id, room: roomCode, kind: tk, text });
          closeSheet();
          toast('🕵️ Ловушка заряжена! Выпадет на следующем ходе.');
        } catch (_) {
          toast('Ошибка загрузки карты');
        }
      });
    });
  }

  /* -------------------- 2D PARTY SPINNER (WHEEL + BOTTLE) -------------------- */
  function openPartySpinnerSheet() {
    SoundFX.play('tap');
    const renderBody = () => {
      const isWheel = STATE.spinnerMode === 'wheel';
      const nodesHtml = STATE.players.map((p, i) => {
        const ang = (i / STATE.players.length) * Math.PI * 2 - Math.PI / 2;
        const left = 50 + Math.cos(ang) * 40;
        const top = 50 + Math.sin(ang) * 40;
        return `<div class="bottle-node" data-bnode="${i}" style="left:${left}%;top:${top}%;">${esc(p)}</div>`;
      }).join('');

      openSheet(`
        <h2 class="comic-h2">🎡 КТО ХОДИТ СЛЕДУЮЩИМ?</h2>
        <div class="seg-bar">
          <button class="seg-btn ${isWheel ? 'active' : ''}" id="spModeWheel" type="button">🎡 Колесо</button>
          <button class="seg-btn ${!isWheel ? 'active' : ''}" id="spModeBottle" type="button">🍾 Бутылочка</button>
        </div>

        ${isWheel ? `
          <div class="wheel-wrap">
            <div class="wheel-pointer">🔻</div>
            <canvas id="partyWheelCanvas" class="wheel-canvas" width="268" height="268"></canvas>
          </div>
        ` : `
          <div class="bottle-arena" id="bottleArena">
            ${nodesHtml}
            <svg class="bottle-svg" id="bottleSvg" viewBox="0 0 100 100">
              <path d="M44 8 H56 V26 L66 42 V88 Q66 94 60 94 H40 Q34 94 34 88 V42 L44 26 Z" fill="#C6FF2E" stroke="#07060D" stroke-width="5" stroke-linejoin="round"/>
              <rect x="42" y="4" width="16" height="8" rx="3" fill="#FF2A85" stroke="#07060D" stroke-width="4"/>
              <circle cx="50" cy="60" r="10" fill="#FFE600" stroke="#07060D" stroke-width="4"/>
            </svg>
          </div>
        `}

        <div id="spinnerResult" style="text-align:center;font-weight:900;min-height:24px;margin-bottom:10px;color:#FFE600;"></div>
        <button class="btn-2d btn-lime" id="btnSpinPartyNow" type="button">⚡ КРУТИТЬ!</button>
      `);

      if (isWheel) drawPartyWheel();

      document.getElementById('spModeWheel')?.addEventListener('click', () => {
        STATE.spinnerMode = 'wheel';
        renderBody();
      });
      document.getElementById('spModeBottle')?.addEventListener('click', () => {
        STATE.spinnerMode = 'bottle';
        renderBody();
      });
      document.getElementById('btnSpinPartyNow')?.addEventListener('click', () => {
        const count = STATE.players.length;
        const winnerIdx = Math.floor(Math.random() * count);
        const sliceDeg = 360 / count;
        SoundFX.play('deal');
        haptic('medium');

        if (isWheel) {
          const canvas = document.getElementById('partyWheelCanvas');
          const targetDeg = 360 * 5 + (360 - (winnerIdx * sliceDeg + sliceDeg / 2));
          STATE.spinnerAngle += targetDeg;
          if (canvas) canvas.style.transform = `rotate(${STATE.spinnerAngle}deg)`;
        } else {
          const svg = document.getElementById('bottleSvg');
          const targetDeg = 360 * 5 + winnerIdx * sliceDeg;
          STATE.spinnerAngle += targetDeg;
          if (svg) svg.style.transform = `rotate(${STATE.spinnerAngle}deg)`;
        }

        setTimeout(() => {
          STATE.currentPlayerIdx = winnerIdx;
          SoundFX.play('win');
          haptic('success');
          const resEl = document.getElementById('spinnerResult');
          if (resEl) resEl.textContent = `🎯 Выпал(а): ${STATE.players[winnerIdx]}!`;
          document.querySelectorAll('[data-bnode]').forEach((n) => {
            n.classList.toggle('picked', Number(n.dataset.bnode) === winnerIdx);
          });
          if (STATE.playScreen === 'turn') renderPlayTab();
        }, 3300);
      });
    };
    renderBody();
  }

  function drawPartyWheel() {
    const canvas = document.getElementById('partyWheelCanvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const r = canvas.width / 2;
    const n = STATE.players.length;
    const colors = ['#00E5FF', '#FF2A85', '#FFE600', '#C6FF2E', '#8B3DFF', '#FF4D1A'];
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    for (let i = 0; i < n; i++) {
      const start = (i / n) * Math.PI * 2 - Math.PI / 2;
      const end = ((i + 1) / n) * Math.PI * 2 - Math.PI / 2;
      ctx.beginPath();
      ctx.moveTo(r, r);
      ctx.arc(r, r, r - 3, start, end);
      ctx.closePath();
      ctx.fillStyle = colors[i % colors.length];
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#07060D';
      ctx.stroke();

      ctx.save();
      ctx.translate(r, r);
      ctx.rotate((start + end) / 2);
      ctx.textAlign = 'right';
      ctx.fillStyle = (colors[i % colors.length] === '#FF2A85' || colors[i % colors.length] === '#8B3DFF' || colors[i % colors.length] === '#FF4D1A') ? '#FFFFFF' : '#07060D';
      ctx.font = '900 13px Manrope, sans-serif';
      ctx.fillText(STATE.players[i].slice(0, 12), r - 18, 5);
      ctx.restore();
    }
  }

  /* ============================================================
     TAB 2: АРЕНА (ONLINE ROOMS + 5 MINI-GAMES)
     ============================================================ */
  function startRoomPolling() {
    stopRoomPolling();
    if (!STATE.arena.room) return;
    STATE.arena.pollHandle = setInterval(async () => {
      if (!STATE.arena.room) { stopRoomPolling(); return; }
      try {
        const res = await apiGet(`/api/room/state?code=${encodeURIComponent(STATE.arena.room.code)}&user_id=${USER.id}`);
        if (res.ok && res.room) {
          const changed = res.room.version !== STATE.arena.room.version;
          STATE.arena.room = res.room;
          STATE.arena.game = res.room.game;
          if (changed && STATE.tab === 'arena') renderArenaTab();
        }
      } catch (_) {}
    }, 2400);
  }

  function stopRoomPolling() {
    if (STATE.arena.pollHandle) {
      clearInterval(STATE.arena.pollHandle);
      STATE.arena.pollHandle = null;
    }
  }

  async function sendRoomAction(action, payload = {}) {
    if (!STATE.arena.room) return;
    try {
      const res = await apiPost('/api/room/action', {
        code: STATE.arena.room.code,
        user_id: USER.id,
        action,
        payload,
      });
      if (res.ok && res.room) {
        STATE.arena.room = res.room;
        STATE.arena.game = res.room.game;
        renderArenaTab();
      }
    } catch (_) {
      toast('Ошибка синхронизации комнаты');
    }
  }

  function renderArenaTab() {
    const root = document.getElementById('view-arena');
    if (!root) return;
    const room = STATE.arena.room;
    const g = STATE.arena.game;

    const roomPanelHtml = room ? `
      <div class="panel-2d" style="border-color:#00E5FF;">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
          <div>
            <div class="room-code-pill">🔑 ${esc(room.code)}</div>
            <p class="muted-note" style="margin-top:6px;">
              Игроки: ${room.players.map((p) => `<b>${esc(p.name)}</b>`).join(' vs ')}
              ${room.players.length < 2 ? ' • ⏳ Ждём соперника…' : ' • 🟢 В игре'}
            </p>
          </div>
          <div style="display:flex;gap:6px;">
            <button class="btn-2d btn-cyan btn-sm" style="width:auto;" id="btnShareRoom" type="button">📤 Зови</button>
            <button class="btn-2d btn-dark btn-sm" style="width:auto;" id="btnLeaveRoom" type="button">Выйти</button>
          </div>
        </div>
      </div>
    ` : `
      <div class="panel-2d">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:10px;">
          <div>
            <h2 class="comic-h2" style="margin:0;">🌐 ОНЛАЙН-КОМНАТА 1v1</h2>
            <p class="muted-note">Играйте на одном экране или создайте комнату по коду</p>
          </div>
        </div>
        <div class="row-2">
          <button class="btn-2d btn-cyan btn-sm" id="btnCreateRoom" type="button">⚡ Создать комнату</button>
          <button class="btn-2d btn-dark btn-sm" id="btnJoinRoomPrompt" type="button">🔑 Войти по коду</button>
        </div>
      </div>
    `;

    root.innerHTML = `
      <div class="section-head">
        <div>
          <h1 class="comic-h1">АРЕНА ДУЭЛЕЙ</h1>
          <p class="muted-note">Проигравший выполняет Действие!</p>
        </div>
        <span class="mini-tag tag-vip">${room ? '🌐 Онлайн' : '📱 На 1 экране'}</span>
      </div>

      ${roomPanelHtml}

      <div class="seg-bar">
        <button class="seg-btn ${g === 'tictac' ? 'active' : ''}" data-ag="tictac" type="button">⭕ Крестики ∞</button>
        <button class="seg-btn ${g === 'mines' ? 'active' : ''}" data-ag="mines" type="button">💣 Мины</button>
        <button class="seg-btn ${g === 'reflex' ? 'active' : ''}" data-ag="reflex" type="button">⚡ Рефлекс</button>
        <button class="seg-btn ${g === 'desire' ? 'active' : ''}" data-ag="desire" type="button">💘 Совпадения</button>
        <button class="seg-btn ${g === 'quiz' ? 'active' : ''}" data-ag="quiz" type="button">🧠 Факт/Блеф</button>
      </div>

      <div id="arenaGameHost"></div>
    `;

    root.querySelectorAll('[data-ag]').forEach((b) => {
      b.addEventListener('click', () => {
        const nextG = b.dataset.ag;
        SoundFX.play('tap');
        if (room) {
          sendRoomAction('switch_game', { game: nextG });
        } else {
          STATE.arena.game = nextG;
          renderArenaTab();
        }
      });
    });

    root.querySelector('#btnCreateRoom')?.addEventListener('click', async () => {
      SoundFX.play('tap');
      try {
        const res = await apiPost('/api/room/create', { user_id: USER.id || Math.floor(Math.random() * 900000 + 100000), name: USER.name, game: STATE.arena.game });
        if (res.ok && res.room) {
          STATE.arena.room = res.room;
          startRoomPolling();
          renderArenaTab();
          toast(`🔑 Комната ${res.room.code} создана!`);
        }
      } catch (_) {
        toast('Не удалось создать комнату');
      }
    });

    root.querySelector('#btnJoinRoomPrompt')?.addEventListener('click', () => {
      openSheet(`
        <h2 class="comic-h2">🔑 ВОЙТИ В КОМНАТУ</h2>
        <input class="input-2d" id="joinCodeInput" placeholder="Код комнаты (6 символов)" maxlength="8" style="text-transform:uppercase;margin-bottom:10px;" />
        <button class="btn-2d btn-cyan" id="btnJoinRoomDo" type="button">Войти →</button>
      `);
      document.getElementById('btnJoinRoomDo')?.addEventListener('click', async () => {
        const code = (document.getElementById('joinCodeInput')?.value || '').trim().toUpperCase();
        if (code.length < 4) { toast('Введите код комнаты'); return; }
        await joinArenaRoomByCode(code);
        closeSheet();
      });
    });

    root.querySelector('#btnShareRoom')?.addEventListener('click', () => {
      const link = `https://t.me/${BOT_USERNAME}?startapp=room_${room.code}`;
      shareTelegramLink(link, `⚔️ Залетай ко мне на Арену Spark! Код комнаты: ${room.code}`);
    });

    root.querySelector('#btnLeaveRoom')?.addEventListener('click', () => {
      stopRoomPolling();
      STATE.arena.room = null;
      renderArenaTab();
    });

    const host = root.querySelector('#arenaGameHost');
    if (g === 'tictac') renderTicTacGame(host);
    else if (g === 'mines') renderMinesGame(host);
    else if (g === 'reflex') renderReflexGame(host);
    else if (g === 'desire') renderDesireGame(host);
    else if (g === 'quiz') renderQuizGame(host);
  }

  async function joinArenaRoomByCode(code) {
    try {
      const res = await apiPost('/api/room/join', {
        user_id: USER.id || Math.floor(Math.random() * 900000 + 100000),
        name: USER.name,
        code,
      });
      if (res.ok && res.room) {
        STATE.arena.room = res.room;
        STATE.arena.game = res.room.game;
        startRoomPolling();
        renderArenaTab();
        toast(`⚔️ Вы в комнате ${code}!`);
      } else {
        toast(res.error || 'Комната не найдена');
      }
    } catch (_) {
      toast('Ошибка подключения к комнате');
    }
  }

  function renderWinnerPunishmentBlock(winnerName, loserName, punishment, onReset) {
    return `
      <div class="panel-2d panel-cream" style="text-align:center;margin-top:12px;">
        <div class="kind-badge kind-dare" style="margin-bottom:8px;">🏆 ПОБЕДА: ${esc(winnerName)}</div>
        <p style="font-weight:800;margin:6px 0 4px;">🔥 Наказание для ${esc(loserName)}:</p>
        <p style="font-weight:700;margin:0 0 12px;">${esc(punishment)}</p>
        <div class="row-2">
          <button class="btn-2d btn-lime btn-sm" id="btnArenaReset" type="button">🔄 Реванш</button>
          <button class="btn-2d btn-yellow btn-sm" id="btnArenaTrophy" type="button">🏆 Трофей • 15 ⭐</button>
        </div>
      </div>
    `;
  }

  function bindArenaWinButtons(host, onReset) {
    host.querySelector('#btnArenaReset')?.addEventListener('click', () => {
      SoundFX.play('tap');
      if (STATE.arena.room) sendRoomAction('reset');
      else onReset();
    });
    host.querySelector('#btnArenaTrophy')?.addEventListener('click', () => {
      payWithStars('duel_gift_15', () => {
        burstConfetti(50);
        if (STATE.arena.room) sendRoomAction('gift_trophy');
        toast('🏆 Трофей вручён победителю!');
      });
    });
  }

  /* Game 1: Infinity Tic-Tac-Toe */
  function renderTicTacGame(host) {
    const room = STATE.arena.room;
    const st = room ? room.state : STATE.arena.localTic;
    const pNames = room
      ? [room.players[0]?.name || 'Игрок X', room.players[1]?.name || 'Игрок O']
      : [STATE.players[0] || 'Игрок X', STATE.players[1] || 'Игрок O'];
    const xHist = room ? (st.x_hist || []) : st.xHist;
    const oHist = room ? (st.o_hist || []) : st.oHist;
    const fadeIdx = st.winner == null
      ? (st.turn === 0 && xHist.length >= 3 ? xHist[0] : (st.turn === 1 && oHist.length >= 3 ? oHist[0] : -1))
      : -1;

    host.innerHTML = `
      <div class="panel-2d">
        <div style="text-align:center;">
          <b>⭕ КРЕСТИКИ-НОЛИКИ ∞</b>
          <p class="muted-note">На поле не больше 3 фигур у каждого — 4-я стирает самую старую!</p>
          <div style="margin-top:8px;">
            <span class="mini-tag ${st.turn === 0 ? 'tag-vip' : ''}">❌ ${esc(pNames[0])}</span>
            <span class="mini-tag ${st.turn === 1 ? 'tag-vip' : ''}">⭕ ${esc(pNames[1])}</span>
          </div>
        </div>
        <div class="arena-board-3x3">
          ${st.board.map((val, i) => `
            <button class="cell-2d ${val === 'X' ? 'mark-x' : val === 'O' ? 'mark-o' : ''} ${i === fadeIdx ? 'fading' : ''}" data-tc="${i}" type="button">
              ${val === 'X' ? '✕' : val === 'O' ? '○' : ''}
            </button>
          `).join('')}
        </div>
        ${st.winner != null ? renderWinnerPunishmentBlock(pNames[st.winner], pNames[1 - st.winner], st.punishment || DEMO_TASKS.dare[0]) : ''}
      </div>
    `;

    host.querySelectorAll('[data-tc]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.tc);
        if (st.winner != null || st.board[idx] !== '') return;
        SoundFX.play('tap');
        haptic('light');
        if (room) {
          sendRoomAction('tictac_move', { idx });
          return;
        }
        const mark = st.turn === 0 ? 'X' : 'O';
        const hist = st.turn === 0 ? st.xHist : st.oHist;
        if (hist.length >= 3) {
          const old = hist.shift();
          st.board[old] = '';
        }
        st.board[idx] = mark;
        hist.push(idx);
        const wins = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
        if (wins.some(([a,b,c]) => st.board[a] === mark && st.board[b] === mark && st.board[c] === mark)) {
          st.winner = st.turn;
          st.punishment = DEMO_TASKS.dare[Math.floor(Math.random() * DEMO_TASKS.dare.length)];
          SoundFX.play('win');
          haptic('success');
          burstConfetti(40);
        } else {
          st.turn = 1 - st.turn;
        }
        renderTicTacGame(host);
      });
    });

    bindArenaWinButtons(host, () => {
      STATE.arena.localTic = { board: Array(9).fill(''), xHist: [], oHist: [], turn: 0, winner: null, punishment: '' };
      renderTicTacGame(host);
    });
  }

  /* Game 2: Mines 3x3 */
  function renderMinesGame(host) {
    const room = STATE.arena.room;
    const st = room ? room.state : STATE.arena.localMines;
    const pNames = room
      ? [room.players[0]?.name || 'Игрок 1', room.players[1]?.name || 'Игрок 2']
      : [STATE.players[0] || 'Игрок 1', STATE.players[1] || 'Игрок 2'];

    host.innerHTML = `
      <div class="panel-2d">
        <div style="text-align:center;">
          <b>💣 МИНЫ 3×3 (РУЛЕТКА)</b>
          <p class="muted-note">Открывайте клетки по очереди. Кто попадёт на мину — выполняет Действие!</p>
          <div style="margin-top:8px;">
            <span class="mini-tag tag-vip">Ход: ${esc(pNames[st.turn] || 'Игрок')}</span>
          </div>
        </div>
        <div class="arena-board-3x3">
          ${st.board.map((v, i) => `
            <button class="cell-2d ${v === 1 ? 'safe' : v === -1 ? 'boom' : ''}" data-mc="${i}" type="button">
              ${v === 1 ? '✓' : v === -1 ? '💥' : '?'}
            </button>
          `).join('')}
        </div>
        ${st.winner != null ? renderWinnerPunishmentBlock(pNames[st.winner], pNames[st.loser], st.punishment || DEMO_TASKS.dare[1]) : ''}
      </div>
    `;

    host.querySelectorAll('[data-mc]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.mc);
        if (st.winner != null || st.board[idx] !== 0) return;
        if (room) {
          SoundFX.play('tap');
          sendRoomAction('mines_pick', { idx });
          return;
        }
        if (idx === st.bomb) {
          st.board[idx] = -1;
          st.loser = st.turn;
          st.winner = 1 - st.turn;
          st.punishment = DEMO_TASKS.dare[Math.floor(Math.random() * DEMO_TASKS.dare.length)];
          SoundFX.play('boom');
          haptic('error');
        } else {
          st.board[idx] = 1;
          st.turn = 1 - st.turn;
          SoundFX.play('tap');
          haptic('light');
        }
        renderMinesGame(host);
      });
    });

    bindArenaWinButtons(host, () => {
      STATE.arena.localMines = { board: Array(9).fill(0), bomb: Math.floor(Math.random() * 9), turn: 0, winner: null, loser: null, punishment: '' };
      renderMinesGame(host);
    });
  }

  /* Game 3: Reflex Duel */
  function renderReflexGame(host) {
    const st = STATE.arena.localReflex;
    const pNames = [STATE.players[0] || 'Игрок 1', STATE.players[1] || 'Игрок 2'];
    const padClass = st.phase === 'go' ? 'reflex-go' : (st.phase === 'wait' ? 'reflex-wait' : 'reflex-idle');
    const padText = st.phase === 'go'
      ? '⚡ ЖМИ СЕЙЧАС!'
      : (st.phase === 'wait' ? '⏳ ЖДИ ЗЕЛЁНЫЙ…' : `▶️ СТАРТ (${pNames[st.turn]})`);

    host.innerHTML = `
      <div class="panel-2d">
        <div style="text-align:center;">
          <b>⚡ ДУЭЛЬ НА РЕФЛЕКС</b>
          <p class="muted-note">Нажмите сразу, как экран станет салатовым. Кто медленнее — выполняет Действие!</p>
          <div style="margin-top:8px;display:flex;justify-content:center;gap:8px;">
            <span class="mini-tag">${esc(pNames[0])}: ${st.times[0] != null ? st.times[0] + ' мс' : '—'}</span>
            <span class="mini-tag">${esc(pNames[1])}: ${st.times[1] != null ? st.times[1] + ' мс' : '—'}</span>
          </div>
        </div>

        <button class="reflex-pad ${padClass}" id="btnReflexPad" type="button">
          <div>${padText}</div>
          <div style="font-size:12px;opacity:0.85;font-family:Manrope,sans-serif;">
            ${st.phase === 'idle' ? 'Коснитесь, чтобы начать раунд' : (st.phase === 'wait' ? 'Не жми раньше времени!' : 'ТАПАЙ БЫСТРЕЕ!')}
          </div>
        </button>

        ${st.winner != null ? renderWinnerPunishmentBlock(pNames[st.winner], pNames[1 - st.winner], st.punishment) : ''}
      </div>
    `;

    host.querySelector('#btnReflexPad')?.addEventListener('click', () => {
      if (st.winner != null) return;
      if (st.phase === 'idle') {
        st.phase = 'wait';
        renderReflexGame(host);
        const delay = 1400 + Math.random() * 2600;
        st.timer = setTimeout(() => {
          st.phase = 'go';
          st.startAt = performance.now();
          SoundFX.play('deal');
          haptic('medium');
          renderReflexGame(host);
        }, delay);
      } else if (st.phase === 'wait') {
        clearTimeout(st.timer);
        st.phase = 'idle';
        st.times[st.turn] = 9999;
        SoundFX.play('boom');
        toast('Фальстарт! Штраф 9999 мс');
        if (st.turn === 0) st.turn = 1;
        else finalizeReflex();
        renderReflexGame(host);
      } else if (st.phase === 'go') {
        const ms = Math.round(performance.now() - st.startAt);
        st.times[st.turn] = ms;
        st.phase = 'idle';
        SoundFX.play('tap');
        if (STATE.arena.room) sendRoomAction('reflex_tap', { ms });
        if (st.turn === 0) {
          st.turn = 1;
          toast(`${pNames[0]}: ${ms} мс! Передайте телефон ${pNames[1]}`);
        } else {
          finalizeReflex();
        }
        renderReflexGame(host);
      }
    });

    function finalizeReflex() {
      st.winner = st.times[0] <= st.times[1] ? 0 : 1;
      st.punishment = DEMO_TASKS.dare[Math.floor(Math.random() * DEMO_TASKS.dare.length)];
      SoundFX.play('win');
      burstConfetti(36);
    }

    bindArenaWinButtons(host, () => {
      clearTimeout(st.timer);
      STATE.arena.localReflex = { phase: 'idle', timer: null, startAt: 0, turn: 0, times: [null, null], winner: null, punishment: '' };
      renderReflexGame(host);
    });
  }

  /* Game 4: Desire Match (Тайное совпадение) */
  function renderDesireGame(host) {
    const st = STATE.arena.localDesire;
    const pNames = [STATE.players[0] || 'Партнёр 1', STATE.players[1] || 'Партнёр 2'];
    const bothDone = st.done[0] && st.done[1];

    if (bothDone) {
      const matches = DESIRE_CARDS.map((c, i) => ({ ...c, i })).filter((c) => st.picks[0][c.i] && st.picks[1][c.i]);
      const canSeeAll = STATE.profile.vip || st.unlocked || matches.length <= 2;
      const visible = canSeeAll ? matches : matches.slice(0, 2);

      host.innerHTML = `
        <div class="panel-2d panel-crimson" style="text-align:center;">
          <h2 class="comic-h1" style="margin-bottom:6px;">💘 СОВПАДЕНИЙ: ${matches.length}</h2>
          <p class="muted-note" style="margin-bottom:14px;">Показаны только идеи, которым оба сказали «ДА»</p>
          ${visible.length ? visible.map((m) => `
            <div class="item-card" style="text-align:left;">
              <b>✨ ${esc(m.title)}</b>
              <p class="muted-note" style="margin-top:3px;">${esc(m.text)}</p>
            </div>
          `).join('') : '<p class="muted-note">Пока нет общих совпадений — попробуйте ещё раз!</p>'}
          ${!canSeeAll ? `
            <button class="btn-2d btn-yellow" style="margin-top:10px;" id="btnUnlockDesire" type="button">
              🔓 Открыть ещё ${matches.length - 2} совпадений • 29 ⭐
            </button>
          ` : ''}
          <button class="btn-2d btn-dark btn-sm" style="margin-top:10px;" id="btnDesireReset" type="button">🔄 Пройти заново</button>
        </div>
      `;
      host.querySelector('#btnUnlockDesire')?.addEventListener('click', () => {
        payWithStars('desire_29', () => {
          st.unlocked = true;
          renderDesireGame(host);
        });
      });
      host.querySelector('#btnDesireReset')?.addEventListener('click', () => {
        STATE.arena.localDesire = { turn: 0, idx: 0, picks: [{}, {}], done: [false, false], unlocked: st.unlocked };
        renderDesireGame(host);
      });
      return;
    }

    const card = DESIRE_CARDS[st.idx];
    host.innerHTML = `
      <div class="panel-2d">
        <div style="display:flex;justify-content:space-between;align-items:center;">
          <span class="mini-tag tag-vip">👤 ${esc(pNames[st.turn])}</span>
          <span class="mini-tag">${st.idx + 1} / ${DESIRE_CARDS.length}</span>
        </div>
        <div class="desire-card">
          <div class="kind-badge kind-dare" style="align-self:center;">💘 ТАЙНЫЙ ВЫБОР</div>
          <div style="font-family:Unbounded,sans-serif;font-weight:900;font-size:17px;">${esc(card.title)}</div>
          <div class="desire-text">${esc(card.text)}</div>
        </div>
        <div class="row-2">
          <button class="btn-2d btn-dark" id="btnDesireNo" type="button">✕ Пропустить</button>
          <button class="btn-2d btn-pink" id="btnDesireYes" type="button">💘 Хочу!</button>
        </div>
      </div>
    `;

    const pick = (yes) => {
      SoundFX.play('tap');
      haptic('light');
      st.picks[st.turn][st.idx] = yes;
      const isLast = st.idx >= DESIRE_CARDS.length - 1;
      if (STATE.arena.room) sendRoomAction('desire_pick', { idx: st.idx, yes, done: isLast });
      if (!isLast) {
        st.idx++;
      } else {
        st.done[st.turn] = true;
        if (st.turn === 0) {
          st.turn = 1;
          st.idx = 0;
          toast(`Передайте телефон: теперь выбирает ${pNames[1]}!`);
        } else {
          SoundFX.play('win');
          burstConfetti(42);
        }
      }
      renderDesireGame(host);
    };

    host.querySelector('#btnDesireNo')?.addEventListener('click', () => pick(false));
    host.querySelector('#btnDesireYes')?.addEventListener('click', () => pick(true));
  }

  /* Game 5: Fact or Bluff Quiz */
  function renderQuizGame(host) {
    const st = STATE.arena.localQuiz;
    const pNames = [STATE.players[0] || 'Игрок 1', STATE.players[1] || 'Игрок 2'];
    if (st.finished) {
      const winner = st.scores[0] >= st.scores[1] ? 0 : 1;
      host.innerHTML = `
        <div class="panel-2d">
          <div style="text-align:center;">
            <b>🧠 ИТОГИ ФАКТ / БЛЕФ</b>
            <p class="muted-note" style="margin-top:6px;">
              ${esc(pNames[0])}: <b>${st.scores[0]}</b> • ${esc(pNames[1])}: <b>${st.scores[1]}</b>
            </p>
          </div>
          ${renderWinnerPunishmentBlock(pNames[winner], pNames[1 - winner], st.punishment)}
        </div>
      `;
      bindArenaWinButtons(host, () => {
        STATE.arena.localQuiz = { idx: 0, turn: 0, scores: [0, 0], lastFeedback: '', finished: false, punishment: '' };
        renderQuizGame(host);
      });
      return;
    }

    const q = QUIZ_QUESTIONS[st.idx];
    host.innerHTML = `
      <div class="panel-2d">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
          <span class="mini-tag tag-vip">Ход: ${esc(pNames[st.turn])}</span>
          <span class="mini-tag">Счёт ${st.scores[0]}:${st.scores[1]}</span>
        </div>
        <div class="item-card" style="background:#FFFDF7;color:#07060D;">
          <div style="font-size:17px;font-weight:800;line-height:1.4;">${esc(q.q)}</div>
        </div>
        ${st.lastFeedback ? `<p class="muted-note" style="margin-bottom:10px;">${esc(st.lastFeedback)}</p>` : ''}
        <div class="row-2">
          <button class="btn-2d btn-lime" id="btnQuizFact" type="button">✅ ФАКТ</button>
          <button class="btn-2d btn-orange" id="btnQuizBluff" type="button">🎭 БЛЕФ</button>
        </div>
      </div>
    `;

    const answer = (val) => {
      const ok = val === q.ans;
      if (ok) {
        st.scores[st.turn]++;
        SoundFX.play('win');
        haptic('success');
      } else {
        SoundFX.play('boom');
        haptic('warning');
      }
      st.lastFeedback = `${ok ? '✅ Верно!' : '❌ Мимо!'} ${q.exp}`;
      st.idx++;
      st.turn = 1 - st.turn;
      if (st.idx >= QUIZ_QUESTIONS.length) {
        st.finished = true;
        st.punishment = DEMO_TASKS.dare[Math.floor(Math.random() * DEMO_TASKS.dare.length)];
      }
      renderQuizGame(host);
    };

    host.querySelector('#btnQuizFact')?.addEventListener('click', () => answer(true));
    host.querySelector('#btnQuizBluff')?.addEventListener('click', () => answer(false));
  }

  /* ============================================================
     TAB 3: СВОИ & СОЦИАЛКА (CUSTOM, WALL, COMPAT, LEADERBOARD)
     ============================================================ */
  function renderCustomTab() {
    const root = document.getElementById('view-custom');
    if (!root) return;
    const sub = STATE.customTab;

    root.innerHTML = `
      <div class="section-head">
        <div>
          <h1 class="comic-h1">СВОИ И СОЦИАЛКА</h1>
          <p class="muted-note">Создавай карты, читай признания и проверяй химию</p>
        </div>
      </div>

      <div class="seg-bar">
        <button class="seg-btn ${sub === 'my' ? 'active' : ''}" data-csub="my" type="button">✍️ Свои</button>
        <button class="seg-btn ${sub === 'wall' ? 'active' : ''}" data-csub="wall" type="button">🎭 Стена</button>
        <button class="seg-btn ${sub === 'compat' ? 'active' : ''}" data-csub="compat" type="button">💘 Тест</button>
        <button class="seg-btn ${sub === 'top' ? 'active' : ''}" data-csub="top" type="button">🏆 Лига</button>
      </div>

      <div id="customSubHost"></div>
    `;

    root.querySelectorAll('[data-csub]').forEach((b) => {
      b.addEventListener('click', async () => {
        STATE.customTab = b.dataset.csub;
        SoundFX.play('tap');
        if (STATE.customTab === 'my') await loadCustomList();
        else if (STATE.customTab === 'wall') await loadConfessions();
        else if (STATE.customTab === 'compat' && !STATE.compat.questions.length) await loadCompatQuestions();
        else if (STATE.customTab === 'top') await loadStats();
        renderCustomTab();
      });
    });

    const host = root.querySelector('#customSubHost');
    if (sub === 'my') renderCustomMySub(host);
    else if (sub === 'wall') renderWallSub(host);
    else if (sub === 'compat') renderCompatSub(host);
    else if (sub === 'top') renderLeaderboardSub(host);
  }

  function renderCustomMySub(host) {
    host.innerHTML = `
      <div class="toggle-row">
        <div>
          <b>Играть только со своими картами</b>
          <p class="muted-note">Любая выбранная колода будет брать ваши задания</p>
        </div>
        <button class="switch-2d ${STATE.onlyCustom ? 'on' : ''}" id="swOnlyCustom" type="button" aria-label="Только свои карты"></button>
      </div>

      <div class="panel-2d">
        <h2 class="comic-h2">➕ ДОБАВИТЬ ЗАДАНИЕ</h2>
        <div class="seg-bar" id="newCustomKind">
          <button class="seg-btn active" data-ck="truth" type="button">🎯 Правда</button>
          <button class="seg-btn" data-ck="dare" type="button">🔥 Действие</button>
        </div>
        <textarea class="textarea-2d" id="customTaskText" placeholder="Напишите свой вопрос или дерзкое действие…" maxlength="280"></textarea>
        <div class="row-2" style="margin-top:10px;">
          <button class="btn-2d btn-lime btn-sm" id="btnSaveLocalCustom" type="button">💾 В мою колоду</button>
          <button class="btn-2d btn-violet btn-sm" id="btnSavePublicCustom" type="button">👥 В «От игроков»</button>
        </div>
        <button class="btn-2d btn-yellow btn-sm" style="margin-top:10px;" id="btnCustomTrapOpen" type="button">🕵️ Подкинуть карту тайно • 19 ⭐</button>
      </div>

      <div class="panel-2d">
        <h2 class="comic-h2">📝 ВАШИ КАРТЫ (${STATE.customList.length})</h2>
        ${STATE.customList.length ? STATE.customList.map((item) => `
          <div class="item-card" style="display:flex;align-items:flex-start;justify-content:space-between;gap:8px;">
            <div>
              <span class="mini-tag ${item.kind === 'truth' ? '' : 'tag-vip'}">${item.kind === 'truth' ? '🎯 Правда' : '🔥 Действие'}</span>
              <div style="margin-top:6px;font-weight:700;font-size:13.5px;">${esc(item.text)}</div>
            </div>
            <button class="btn-2d btn-dark btn-sm" style="width:auto;" data-del-custom="${item.id}" type="button">🗑</button>
          </div>
        `).join('') : '<p class="muted-note">Пока пусто — добавьте первую карту выше!</p>'}
      </div>
    `;

    let kind = 'truth';
    host.querySelectorAll('#newCustomKind [data-ck]').forEach((b) => {
      b.addEventListener('click', () => {
        kind = b.dataset.ck;
        host.querySelectorAll('#newCustomKind [data-ck]').forEach((x) => x.classList.toggle('active', x === b));
      });
    });

    host.querySelector('#swOnlyCustom')?.addEventListener('click', () => {
      STATE.onlyCustom = !STATE.onlyCustom;
      lsSet('spark_only_custom', STATE.onlyCustom);
      SoundFX.play('tap');
      renderCustomMySub(host);
    });

    const submitCustom = async (scope) => {
      const text = (host.querySelector('#customTaskText')?.value || '').trim();
      if (text.length < 5) { toast('Введите минимум 5 символов'); return; }
      try {
        const res = await apiPost('/api/custom', { user_id: USER.id, name: USER.name, kind, scope, text });
        if (!res.ok) { toast(res.error || 'Не удалось сохранить'); return; }
        STATE.profile.custom_count = res.custom_count || STATE.profile.custom_count;
        SoundFX.play('win');
        toast(scope === 'public' ? '⏳ Отправлено на модерацию!' : '✅ Карта добавлена в вашу колоду!');
        await loadCustomList();
        renderCustomMySub(host);
      } catch (_) {
        toast('Доступно внутри Telegram');
      }
    };

    host.querySelector('#btnSaveLocalCustom')?.addEventListener('click', () => submitCustom('local'));
    host.querySelector('#btnSavePublicCustom')?.addEventListener('click', () => submitCustom('public'));
    host.querySelector('#btnCustomTrapOpen')?.addEventListener('click', openTrapSheet);

    host.querySelectorAll('[data-del-custom]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const id = Number(btn.dataset.delCustom);
        try {
          await apiPost('/api/custom/delete', { user_id: USER.id, id });
          await loadCustomList();
          renderCustomMySub(host);
          toast('Карта удалена');
        } catch (_) {}
      });
    });
  }

  function renderWallSub(host) {
    host.innerHTML = `
      <div class="panel-2d">
        <h2 class="comic-h2">🎭 АНОНИМНОЕ ПРИЗНАНИЕ (+5 🪙)</h2>
        <textarea class="textarea-2d" id="confessInput" placeholder="Поделитесь секретом анонимно (10–400 символов, без ссылок и @)…" maxlength="400"></textarea>
        <button class="btn-2d btn-pink btn-sm" style="margin-top:10px;" id="btnPostConfession" type="button">✍️ Опубликовать анонимно</button>
      </div>

      ${STATE.confessions.length ? STATE.confessions.map((c) => `
        <div class="item-card">
          <div style="font-size:14.5px;font-weight:700;line-height:1.42;">«${esc(c.text)}»</div>
          <div class="rx-row">
            <button class="rx-btn ${c.my_reaction === 'fire' ? 'mine' : ''}" data-rx="${c.id}:fire" type="button">🔥 ${c.fire || 0}</button>
            <button class="rx-btn ${c.my_reaction === 'heart' ? 'mine' : ''}" data-rx="${c.id}:heart" type="button">❤️ ${c.heart || 0}</button>
            <button class="rx-btn ${c.my_reaction === 'shock' ? 'mine' : ''}" data-rx="${c.id}:shock" type="button">😱 ${c.shock || 0}</button>
            <button class="rx-btn" style="margin-left:auto;" data-rep="${c.id}" type="button">🚨</button>
          </div>
        </div>
      `).join('') : '<div class="panel-2d"><p class="muted-note">Пока нет признаний — станьте первым!</p></div>'}
    `;

    host.querySelector('#btnPostConfession')?.addEventListener('click', async () => {
      const text = (host.querySelector('#confessInput')?.value || '').trim();
      if (text.length < 10) { toast('Напишите минимум 10 символов'); return; }
      try {
        const res = await apiPost('/api/confessions', { user_id: USER.id, name: USER.name, text });
        if (!res.ok) { toast(res.error || 'Ошибка публикации'); return; }
        STATE.confessions = res.items || STATE.confessions;
        if (typeof res.score === 'number') { STATE.profile.score = res.score; updateTopBar(); }
        SoundFX.play('win');
        toast('✅ Опубликовано! +5 SCoins');
        renderWallSub(host);
      } catch (_) {
        toast('Публикация доступна внутри Telegram');
      }
    });

    host.querySelectorAll('[data-rx]').forEach((b) => {
      b.addEventListener('click', async () => {
        const [idS, reaction] = b.dataset.rx.split(':');
        SoundFX.play('tap');
        try {
          const res = await apiPost('/api/confessions/react', { user_id: USER.id, id: Number(idS), reaction });
          if (res.ok && res.item) {
            const idx = STATE.confessions.findIndex((x) => x.id === Number(idS));
            if (idx >= 0) STATE.confessions[idx] = res.item;
            renderWallSub(host);
          }
        } catch (_) {}
      });
    });

    host.querySelectorAll('[data-rep]').forEach((b) => {
      b.addEventListener('click', async () => {
        try {
          await apiPost('/api/confessions/report', { user_id: USER.id, id: Number(b.dataset.rep) });
          toast('🚨 Жалоба отправлена модераторам');
        } catch (_) {}
      });
    });
  }

  function renderCompatSub(host) {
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
        <div class="panel-2d panel-crimson" style="text-align:center;">
          <div class="kind-badge kind-trap" style="margin-bottom:10px;">💘 СОВМЕСТИМОСТЬ</div>
          <div style="font-family:Unbounded,sans-serif;font-size:46px;font-weight:900;color:#FFE600;text-shadow:3px 3px 0 #07060D;">
            ${c.result.score_pct}%
          </div>
          <div style="font-weight:900;font-size:16px;margin:6px 0;">${esc(c.result.verdict)}</div>
          <p class="muted-note">${esc(c.result.name1)} × ${esc(c.result.name2)} • Совпадений: ${c.result.matches}/5</p>
          <div class="item-card" style="text-align:left;margin-top:14px;">
            <b>💬 Тема на сближение:</b>
            <p class="muted-note" style="margin-top:4px;color:#fff;">${esc(c.result.bond)}</p>
          </div>
          <button class="btn-2d btn-lime" id="btnCompatRestart" type="button">🔄 Пройти ещё раз</button>
        </div>
      `;
      host.querySelector('#btnCompatRestart')?.addEventListener('click', () => {
        c.stage = 'intro'; c.step = 0; c.answers1 = []; c.answers2 = []; c.result = null;
        renderCompatSub(host);
      });
      return;
    }

    if (c.stage === 'link_wait') {
      host.innerHTML = `
        <div class="panel-2d" style="text-align:center;">
          <h2 class="comic-h2">💘 ССЫЛКА ГОТОВА!</h2>
          <p class="muted-note" style="margin-bottom:12px;">Отправьте ссылку партнёру или другу — как только он ответит, оба получите результат и +15 SCoins!</p>
          <button class="btn-2d btn-pink" id="btnCompatShare" type="button">📤 Отправить в Telegram</button>
          <button class="btn-2d btn-dark btn-sm" style="margin-top:8px;" id="btnCompatCopy" type="button">📋 Скопировать ссылку</button>
        </div>
      `;
      host.querySelector('#btnCompatShare')?.addEventListener('click', () => {
        shareTelegramLink(c.linkUrl, '💘 Проверим нашу совместимость в Spark за 15 секунд?');
      });
      host.querySelector('#btnCompatCopy')?.addEventListener('click', () => copyText(c.linkUrl));
      return;
    }

    if (c.stage === 'handoff') {
      host.innerHTML = `
        <div class="panel-2d" style="text-align:center;">
          <h2 class="comic-h2">📱 ПЕРЕДАЙТЕ ТЕЛЕФОН</h2>
          <p class="muted-note" style="margin-bottom:14px;">Теперь на 5 вопросов отвечает <b>${esc(c.name2)}</b></p>
          <button class="btn-2d btn-cyan" id="btnCompatStartP2" type="button">Поехали →</button>
        </div>
      `;
      host.querySelector('#btnCompatStartP2')?.addEventListener('click', () => {
        c.stage = 'p2'; c.step = 0; c.answers2 = [];
        renderCompatSub(host);
      });
      return;
    }

    if (c.stage === 'p1' || c.stage === 'p2') {
      const q = qs[c.step];
      const who = c.stage === 'p1' ? c.name1 : c.name2;
      host.innerHTML = `
        <div class="panel-2d">
          <div style="display:flex;justify-content:space-between;margin-bottom:10px;">
            <span class="mini-tag tag-vip">👤 ${esc(who)}</span>
            <span class="mini-tag">${c.step + 1} / ${qs.length}</span>
          </div>
          <h2 class="comic-h2" style="font-size:16px;margin-bottom:14px;">${esc(q.q)}</h2>
          <div style="display:grid;gap:10px;">
            <button class="btn-2d btn-cyan" data-ca="0" type="button">${esc(q.a)}</button>
            <button class="btn-2d btn-pink" data-ca="1" type="button">${esc(q.b)}</button>
          </div>
        </div>
      `;
      host.querySelectorAll('[data-ca]').forEach((b) => {
        b.addEventListener('click', async () => {
          const val = Number(b.dataset.ca);
          SoundFX.play('tap');
          if (c.stage === 'p1') {
            c.answers1.push(val);
            if (c.step < qs.length - 1) { c.step++; renderCompatSub(host); return; }
            if (c.mode === 'link') {
              try {
                const res = await apiPost('/api/compat', { mode: 'create_link', user_id: USER.id, name1: c.name1, answers1: c.answers1 });
                c.linkUrl = res.link || `https://t.me/${BOT_USERNAME}`;
                c.stage = 'link_wait';
              } catch (_) { toast('Ошибка создания ссылки'); }
            } else {
              c.stage = 'handoff';
            }
            renderCompatSub(host);
          } else {
            c.answers2.push(val);
            if (c.step < qs.length - 1) { c.step++; renderCompatSub(host); return; }
            try {
              const payload = c.mode === 'join'
                ? { mode: 'complete_link', code: c.code, user_id: USER.id, name2: USER.name, answers2: c.answers2 }
                : { mode: 'local', user_id: USER.id, name1: c.name1, name2: c.name2, answers1: c.answers1, answers2: c.answers2 };
              const res = await apiPost('/api/compat', payload);
              if (res.ok) {
                c.result = res;
                c.stage = 'result';
                SoundFX.play('win');
                burstConfetti(45);
              }
            } catch (_) { toast('Ошибка расчёта совместимости'); }
            renderCompatSub(host);
          }
        });
      });
      return;
    }

    // Intro stage
    host.innerHTML = `
      <div class="panel-2d">
        <h2 class="comic-h2">💘 ТЕСТ СОВМЕСТИМОСТИ (5 ВОПРОСОВ)</h2>
        <p class="muted-note" style="margin-bottom:12px;">Узнайте процент химии и получите персональный вопрос на сближение.</p>
        <div class="row-2" style="margin-bottom:10px;">
          <input class="input-2d" id="compatN1" value="${esc(c.name1)}" placeholder="Имя 1" />
          <input class="input-2d" id="compatN2" value="${esc(c.name2)}" placeholder="Имя 2" />
        </div>
        <div style="display:grid;gap:9px;">
          <button class="btn-2d btn-pink" id="btnCompatLocal" type="button">📱 Пройти вдвоём на этом экране</button>
          <button class="btn-2d btn-cyan" id="btnCompatLink" type="button">🔗 Создать ссылку для партнёра</button>
        </div>
      </div>
    `;
    host.querySelector('#btnCompatLocal')?.addEventListener('click', () => {
      c.name1 = (host.querySelector('#compatN1')?.value || 'Игрок 1').trim();
      c.name2 = (host.querySelector('#compatN2')?.value || 'Игрок 2').trim();
      c.mode = 'local'; c.stage = 'p1'; c.step = 0; c.answers1 = []; c.answers2 = [];
      renderCompatSub(host);
    });
    host.querySelector('#btnCompatLink')?.addEventListener('click', () => {
      c.name1 = (host.querySelector('#compatN1')?.value || USER.name).trim();
      c.mode = 'link'; c.stage = 'p1'; c.step = 0; c.answers1 = [];
      renderCompatSub(host);
    });
  }

  function renderLeaderboardSub(host) {
    const p = STATE.profile.pulse || {};
    const list = STATE.stats.leaderboard || [];
    const medals = ['🥇', '🥈', '🥉'];
    host.innerHTML = `
      <div class="panel-2d">
        <h2 class="comic-h2">🟢 ОНЛАЙН-ПУЛЬС SPARK</h2>
        <div class="row-2">
          <div class="item-card" style="margin:0;text-align:center;">
            <div style="font-size:20px;font-weight:900;color:#C6FF2E;">${p.online_users || 0}</div>
            <div class="muted-note">Онлайн сейчас</div>
          </div>
          <div class="item-card" style="margin:0;text-align:center;">
            <div style="font-size:20px;font-weight:900;color:#00E5FF;">${p.total_users || 0}</div>
            <div class="muted-note">Всего игроков</div>
          </div>
        </div>
      </div>

      <div class="panel-2d">
        <h2 class="comic-h2">🏆 ГЛОБАЛЬНЫЙ ТОП-15</h2>
        ${list.length ? list.map((r, i) => `
          <div class="item-card" style="display:flex;align-items:center;justify-content:space-between;gap:8px;${r.is_me ? 'border-color:#FFE600;' : ''}">
            <div>
              <b>${medals[i] || (i + 1) + '.'} ${esc(r.name)}</b> ${r.is_me ? '<span class="mini-tag tag-vip">ВЫ</span>' : ''}
              <div class="muted-note">${esc(r.title)} • ✅ ${r.completed}</div>
            </div>
            <div style="font-family:Unbounded,sans-serif;font-weight:900;color:#FFE600;">${r.score} 🪙</div>
          </div>
        `).join('') : '<p class="muted-note">Рейтинг загружается…</p>'}
      </div>
    `;
  }

  /* ============================================================
     TAB 4: VIP, ЕЖЕДНЕВНЫЙ БОНУС, КОЛЕСО, РЕФЕРАЛЫ, МАГАЗИН
     ============================================================ */
  function renderVipTab() {
    const root = document.getElementById('view-vip');
    if (!root) return;
    const p = STATE.profile;
    const streak = Number(p.streak || 0);

    const streakHtml = [1,2,3,4,5,6,7].map((d) => `
      <div class="streak-day ${d <= (streak % 7 || (streak > 0 ? 7 : 0)) ? 'done' : ''}">
        <div>Д${d}</div>
        <div>+${d * 10}</div>
      </div>
    `).join('');

    root.innerHTML = `
      <div class="vip-hero">
        <div class="mini-tag tag-vip" style="margin-bottom:8px;">${p.vip ? '👑 VIP АКТИВЕН' : '🔞 БЕЗ ОГРАНИЧЕНИЙ'}</div>
        <h1 class="comic-h1" style="margin-bottom:6px;">SPARK VIP 18+</h1>
        <p style="font-size:13px;font-weight:700;margin:0;opacity:0.95;">
          ${p.vip && p.vip_until
            ? `Активен до: ${esc(p.vip_until)} • Все 14 колод и бонусы открыты!`
            : 'Открывает Интим 18+, Хардкор, Экстрим, Голосовые, отключает рекламу и даёт ×1.5 SCoins!'}
        </p>
      </div>

      <button class="plan-card best" data-buy="year" type="button">
        <div>
          <div style="font-family:Unbounded,sans-serif;font-weight:900;font-size:14px;">👑 1 ГОД — ХИТ (-84%)</div>
          <div style="font-size:12px;font-weight:700;opacity:0.85;">Вместо 9125 ⭐ • Максимальная выгода</div>
        </div>
        <div class="plan-price">1499 ⭐</div>
      </button>

      <button class="plan-card" data-buy="halfyear" type="button">
        <div>
          <div style="font-family:Unbounded,sans-serif;font-weight:900;font-size:13.5px;">💎 6 МЕСЯЦЕВ (-78%)</div>
          <div class="muted-note">Вместо 4500 ⭐</div>
        </div>
        <div class="plan-price">999 ⭐</div>
      </button>

      <button class="plan-card" data-buy="month" type="button">
        <div>
          <div style="font-family:Unbounded,sans-serif;font-weight:900;font-size:13.5px;">🔥 1 МЕСЯЦ (-75%)</div>
          <div class="muted-note">Вместо 750 ⭐</div>
        </div>
        <div class="plan-price">188 ⭐</div>
      </button>

      <button class="plan-card" data-buy="day" type="button">
        <div>
          <div style="font-family:Unbounded,sans-serif;font-weight:900;font-size:13.5px;">⚡ 1 ДЕНЬ (НА ВЕЧЕР)</div>
          <div class="muted-note">Попробовать все 18+ колоды сегодня</div>
        </div>
        <div class="plan-price">25 ⭐</div>
      </button>

      <!-- DAILY BONUS & FORTUNE WHEEL -->
      <div class="panel-2d">
        <div style="display:flex;align-items:center;justify-content:space-between;">
          <h2 class="comic-h2" style="margin:0;">🎁 БОНУС ДНЯ И КОЛЕСО</h2>
          <span class="mini-tag">🔥 Серия: ${streak}</span>
        </div>
        <div class="streak-days">${streakHtml}</div>
        <div class="wheel-wrap">
          <div class="wheel-pointer">🔻</div>
          <canvas id="bonusWheelCanvas" class="wheel-canvas" width="268" height="268"></canvas>
        </div>
        <div class="row-2">
          <button class="btn-2d btn-lime btn-sm" id="btnClaimBonus" type="button">
            ${p.bonus_claimed_today ? '✅ Получено сегодня' : '🎡 Забрать бонус'}
          </button>
          <button class="btn-2d btn-yellow btn-sm" id="btnExtraSpin" type="button">⚡ Доп. спин • 9 ⭐</button>
        </div>
      </div>

      <!-- REFERRAL -->
      <div class="panel-2d">
        <h2 class="comic-h2">🤝 ПРИГЛАСИ ДРУЗЕЙ (+100 🪙)</h2>
        <p class="muted-note" style="margin-bottom:10px;">
          +100 SCoins за каждого друга (ему +50 🪙) и +25 🪙 за друзей 2-го уровня. Приглашено: <b>${p.ref_count || 0}</b>
        </p>
        <div class="row-2">
          <button class="btn-2d btn-cyan btn-sm" id="btnRefShare" type="button">📤 Поделиться</button>
          <button class="btn-2d btn-dark btn-sm" id="btnRefCopy" type="button">📋 Ссылка</button>
        </div>
      </div>

      <!-- SPARK STORE -->
      <div class="panel-2d">
        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:10px;">
          <h2 class="comic-h2" style="margin:0;">🛒 SPARK STORE</h2>
          <span class="mini-tag tag-vip">🪙 ${p.score || 0}</span>
        </div>
        ${SHOP_ITEMS.map((it) => `
          <div class="item-card" style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
            <div>
              <b>${esc(it.title)}</b>
              <div class="muted-note">${esc(it.desc)}</div>
            </div>
            <button class="btn-2d btn-lime btn-sm" style="width:auto;" data-shop="${it.key}" type="button">${it.cost} 🪙</button>
          </div>
        `).join('')}

        <h2 class="comic-h2" style="margin-top:14px;">⭐ ПОПОЛНИТЬ SCOINS</h2>
        <div class="row-2" style="margin-bottom:8px;">
          <button class="btn-2d btn-yellow btn-sm" data-buy="coins_500" type="button">+500 🪙 • 10 ⭐</button>
          <button class="btn-2d btn-yellow btn-sm" data-buy="coins_1500" type="button">+1500 🪙 • 30 ⭐</button>
        </div>
        <div class="row-2" style="margin-bottom:8px;">
          <button class="btn-2d btn-yellow btn-sm" data-buy="coins_5000" type="button">+5000 🪙 • 100 ⭐</button>
          <button class="btn-2d btn-yellow btn-sm" data-buy="coins_12000" type="button">+12000 🪙 • 240 ⭐</button>
        </div>
        <button class="btn-2d btn-dark btn-sm" data-buy="streak_freeze_12" type="button">🧊 Заморозка стрика (+1) • 12 ⭐</button>
      </div>
    `;

    drawBonusWheel();

    root.querySelectorAll('[data-buy]').forEach((b) => {
      b.addEventListener('click', () => payWithStars(b.dataset.buy, () => renderVipTab()));
    });

    root.querySelector('#btnClaimBonus')?.addEventListener('click', async () => {
      if (STATE.wheelSpinning) return;
      if (STATE.profile.bonus_claimed_today) {
        toast('Сегодня бонус уже получен! Можно взять доп. спин за 9 ⭐');
        return;
      }
      spinBonusWheel(async () => {
        try {
          const res = await apiPost('/api/bonus', { user_id: USER.id, name: USER.name });
          if (res.profile) STATE.profile = Object.assign({}, STATE.profile, res.profile);
          updateTopBar();
          toast(res.ok ? `🎁 +${res.reward} SCoins! Серия: ${res.streak}` : 'Сегодня бонус уже получен');
          renderVipTab();
        } catch (_) {
          toast('Бонус доступен внутри Telegram');
        }
      });
    });

    root.querySelector('#btnExtraSpin')?.addEventListener('click', () => {
      payWithStars('spin_9', () => {
        spinBonusWheel(() => {
          toast('🎡 Доп. спин завершён! Удача на твоей стороне!');
        });
      });
    });

    root.querySelector('#btnRefShare')?.addEventListener('click', () => {
      shareTelegramLink(p.ref_link || `https://t.me/${BOT_USERNAME}`, '🔥 Залетай со мной в Spark: Правда или Действие 18+! Тебе +50 SCoins бонус:');
    });
    root.querySelector('#btnRefCopy')?.addEventListener('click', () => {
      copyText(p.ref_link || `https://t.me/${BOT_USERNAME}`);
    });

    root.querySelectorAll('[data-shop]').forEach((b) => {
      b.addEventListener('click', async () => {
        const key = b.dataset.shop;
        SoundFX.play('tap');
        try {
          const res = await apiPost('/api/shop', { user_id: USER.id, name: USER.name, item_key: key });
          if (!res.ok) { toast(res.error || 'Недостаточно SCoins'); return; }
          if (res.profile) STATE.profile = Object.assign({}, STATE.profile, res.profile);
          updateTopBar();
          await loadCategories();
          SoundFX.play('win');
          burstConfetti(35);
          toast('✅ Покупка успешна!');
          renderVipTab();
        } catch (_) {
          toast('Магазин доступен внутри Telegram');
        }
      });
    });
  }

  function drawBonusWheel() {
    const canvas = document.getElementById('bonusWheelCanvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const r = canvas.width / 2;
    const n = WHEEL_PRIZES.length;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    for (let i = 0; i < n; i++) {
      const start = (i / n) * Math.PI * 2 - Math.PI / 2;
      const end = ((i + 1) / n) * Math.PI * 2 - Math.PI / 2;
      ctx.beginPath();
      ctx.moveTo(r, r);
      ctx.arc(r, r, r - 3, start, end);
      ctx.closePath();
      ctx.fillStyle = WHEEL_PRIZES[i].color;
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#07060D';
      ctx.stroke();

      ctx.save();
      ctx.translate(r, r);
      ctx.rotate((start + end) / 2);
      ctx.textAlign = 'right';
      ctx.fillStyle = (WHEEL_PRIZES[i].color === '#FF2A85' || WHEEL_PRIZES[i].color === '#8B3DFF' || WHEEL_PRIZES[i].color === '#FF4D1A') ? '#FFFFFF' : '#07060D';
      ctx.font = '900 14px Unbounded, sans-serif';
      ctx.fillText(WHEEL_PRIZES[i].label, r - 18, 5);
      ctx.restore();
    }
  }

  function spinBonusWheel(onDone) {
    STATE.wheelSpinning = true;
    SoundFX.play('deal');
    haptic('medium');
    const canvas = document.getElementById('bonusWheelCanvas');
    const deg = 360 * 5 + Math.floor(Math.random() * 360);
    STATE.wheelAngle += deg;
    if (canvas) canvas.style.transform = `rotate(${STATE.wheelAngle}deg)`;
    setTimeout(() => {
      STATE.wheelSpinning = false;
      SoundFX.play('win');
      burstConfetti(40);
      if (onDone) onDone();
    }, 3450);
  }

  /* -------------------- BOOT & DEEP LINKS -------------------- */
  function bindShellEvents() {
    document.querySelectorAll('.dock-btn').forEach((btn) => {
      btn.addEventListener('click', () => setTab(btn.dataset.nav));
    });
    document.getElementById('brandHomeBtn')?.addEventListener('click', () => {
      STATE.playScreen = 'decks';
      setTab('play');
    });
    document.getElementById('btnTopCoins')?.addEventListener('click', () => setTab('vip'));
    document.getElementById('btnTopBonus')?.addEventListener('click', () => setTab('vip'));
    document.getElementById('btnMute')?.addEventListener('click', () => {
      STATE.muted = !STATE.muted;
      lsSet('spark_muted', STATE.muted);
      updateTopBar();
      toast(STATE.muted ? '🔇 Звук выключен' : '🔊 Звук включён');
    });
    document.getElementById('sheetClose')?.addEventListener('click', closeSheet);
    document.getElementById('sheetBackdrop')?.addEventListener('click', (e) => {
      if (e.target.id === 'sheetBackdrop') closeSheet();
    });
  }

  async function handleStartParam() {
    const startParam = (tg && tg.initDataUnsafe && tg.initDataUnsafe.start_param)
      || new URLSearchParams(window.location.search).get('startapp')
      || '';
    if (!startParam) return;
    if (startParam.startsWith('room_')) {
      const code = startParam.slice(5).trim().toUpperCase();
      if (code) {
        setTab('arena');
        await joinArenaRoomByCode(code);
      }
    } else if (startParam.startsWith('compat_')) {
      const code = startParam.slice(7).trim();
      if (code) {
        STATE.customTab = 'compat';
        await loadCompatQuestions(code);
        setTab('custom');
      }
    }
  }

  function showOnboardingOnce() {
    if (lsGet('spark_onboarded_v2', false)) return;
    lsSet('spark_onboarded_v2', true);
    openSheet(`
      <div style="text-align:center;">
        <div style="font-size:48px;margin-bottom:6px;">⚡</div>
        <h2 class="comic-h1" style="margin-bottom:8px;">ДОБРО ПОЖАЛОВАТЬ В SPARK!</h2>
        <p class="muted-note" style="margin-bottom:14px;">
          14 колод Правда или Действие, Арена 1v1 (5 мини-игр), Анонимная стена признаний и Тест совместимости.
        </p>
        <button class="btn-2d btn-lime" id="btnOnboardGo" type="button">🔥 ПОГНАЛИ ИГРАТЬ!</button>
      </div>
    `);
    document.getElementById('btnOnboardGo')?.addEventListener('click', () => {
      SoundFX.play('win');
      closeSheet();
    });
  }

  async function boot() {
    bindShellEvents();
    updateTopBar();
    renderPlayTab();

    await Promise.all([
      refreshProfile(),
      loadCategories(),
      loadStats(),
      loadCustomList(),
      loadConfessions(),
    ]);

    renderCurrentTab();
    await handleStartParam();
    showOnboardingOnce();
  }

  boot();
})();
