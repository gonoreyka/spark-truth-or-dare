(() => {
  const tg = window.Telegram?.WebApp;
  if (tg) {
    tg.ready();
    tg.expand();
  }

  const user = tg?.initDataUnsafe?.user || { id: 0, first_name: 'Гость', username: '' };
  const UID = user.id || 0;
  const UNAME = user.first_name || 'Игрок';

  const state = {
    theme: localStorage.getItem('spark_theme') || 'dark',
    profile: null,
    activeDeck: 'classic',
    playMode: 'couple',
    arenaMode: 'local',
    arenaGame: 'mines',
    minesCount: 1,
    roomCode: null,
    roomPoll: null,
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
  };

  // --- Theme Engine (Dark Blue-Red / Light Sky-Coral Gradients) ---
  function applyTheme(t) {
    state.theme = t === 'light' ? 'light' : 'dark';
    document.documentElement.dataset.theme = state.theme;
    localStorage.setItem('spark_theme', state.theme);
    document.getElementById('themeIconSun').classList.toggle('hidden', state.theme !== 'dark');
    document.getElementById('themeIconMoon').classList.toggle('hidden', state.theme === 'dark');
    const bgHex = state.theme === 'light' ? '#F4F7FF' : '#060913';
    if (tg?.themeParams?.bg_color) {
      document.documentElement.style.setProperty('--tg-theme-bg-color', bgHex);
    }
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

  // --- Procedural Web Audio SoundFX + Haptics ---
  const SoundFX = {
    ctx: null,
    getCtx() {
      if (!this.ctx && (window.AudioContext || window.webkitAudioContext)) {
        this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      }
      return this.ctx;
    },
    play(freq1, freq2, dur, gainVal = 0.045) {
      if (state.muted) return;
      try {
        const ctx = this.getCtx();
        if (!ctx) return;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq1, ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(freq2, ctx.currentTime + dur);
        gain.gain.setValueAtTime(gainVal, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + dur);
      } catch {}
    },
    tap() {
      this.play(420, 180, 0.04, 0.04);
      tg?.HapticFeedback?.impactOccurred('light');
    },
    safeStep(step = 0) {
      const f = 440 + step * 55;
      this.play(f, f * 1.25, 0.10, 0.05);
      tg?.HapticFeedback?.impactOccurred('medium');
    },
    win() {
      this.play(587, 880, 0.16, 0.055);
      tg?.HapticFeedback?.notificationOccurred('success');
    },
    explosion() {
      this.play(150, 42, 0.28, 0.09);
      tg?.HapticFeedback?.notificationOccurred('error');
    },
  };

  function showToast(msg) {
    const el = document.getElementById('toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(el._t);
    el._t = setTimeout(() => el.classList.remove('show'), 2400);
  }

  async function api(path, opts = {}) {
    const res = await fetch(path, {
      headers: { 'Content-Type': 'application/json' },
      ...opts,
    });
    return res.json();
  }

  function trackEvent(event, meta = {}) {
    api('/api/analytics', { method: 'POST', body: JSON.stringify({ user_id: UID, event, meta }) }).catch(() => {});
  }

  // --- Alive Mascot & Dual-Color Spark Particles ---
  const QUIPS = [
    'Готовы зажечь?',
    'Проверь удачу в Искрах-Минах!',
    'Кто сегодня проиграет желание?',
    'Смелее! Тапай Правду или Действие',
    'В светлой теме я тоже огонь!',
  ];
  let quipIdx = 0;
  let burstFn = () => {};

  function initMascotParticles() {
    const canvas = document.getElementById('sparkParticles');
    if (!canvas || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const ctx = canvas.getContext('2d');
    const sparks = [];
    const spawn = (burst = false) => {
      const blue = Math.random() > 0.5;
      return {
        x: canvas.width * (0.2 + Math.random() * 0.6),
        y: canvas.height * (0.35 + Math.random() * 0.55),
        vx: (Math.random() - 0.5) * (burst ? 2.4 : 0.6),
        vy: -0.4 - Math.random() * (burst ? 2.2 : 0.8),
        r: 1.5 + Math.random() * 2.4,
        alpha: 0.75,
        color: blue ? '56, 189, 248' : '255, 77, 109',
      };
    };
    const resize = () => {
      canvas.width = canvas.clientWidth || 320;
      canvas.height = canvas.clientHeight || 228;
    };
    resize();
    for (let i = 0; i < 16; i++) sparks.push(spawn());

    burstFn = () => {
      for (let i = 0; i < 10; i++) sparks.push(spawn(true));
    };

    const tick = () => {
      if (document.getElementById('tab-play').classList.contains('active')) {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        for (let i = sparks.length - 1; i >= 0; i--) {
          const s = sparks[i];
          s.x += s.vx;
          s.y += s.vy;
          s.alpha -= 0.011;
          if (s.alpha <= 0 || s.y < 0) {
            if (sparks.length <= 16) sparks[i] = spawn();
            else sparks.splice(i, 1);
            continue;
          }
          ctx.beginPath();
          ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(${s.color}, ${s.alpha})`;
          ctx.fill();
        }
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  document.getElementById('mascotHero').addEventListener('click', () => {
    SoundFX.tap();
    burstFn();
    const img = document.getElementById('sparkMascotImg');
    img.classList.remove('is-bouncing');
    void img.offsetWidth;
    img.classList.add('is-bouncing');
    const quipEl = document.getElementById('mascotQuip');
    quipIdx = (quipIdx + 1) % QUIPS.length;
    quipEl.textContent = QUIPS[quipIdx];
    quipEl.classList.add('show');
    clearTimeout(quipEl._t);
    quipEl._t = setTimeout(() => quipEl.classList.remove('show'), 2600);
  });

  // --- Profile & Sync ---
  function applyProfile(p) {
    if (!p) return;
    state.profile = p;
    document.getElementById('avatarInitial').textContent = (UNAME[0] || 'S').toUpperCase();
    document.getElementById('userName').textContent = UNAME;
    document.getElementById('userSub').textContent = `Серия ${p.streak || 0} · ${p.active_title || p.title || 'Искра'}`;
    document.getElementById('scBalance').textContent = `${(p.score || 0).toLocaleString('ru-RU')} SC`;
    document.getElementById('coupleStreakVal').textContent = p.couple_streak || 0;
    document.getElementById('refStatsLabel').textContent = `Приглашено: ${p.ref_count || 0}`;
    renderDecks();
    renderStreakStrip(p.streak || 0);
    renderShop();
  }

  async function loadProfile() {
    try {
      const p = await api(`/api/profile?user_id=${UID}&name=${encodeURIComponent(UNAME)}&username=${encodeURIComponent(user.username || '')}`);
      applyProfile(p);
    } catch {
      renderDecks();
      renderStreakStrip(0);
      renderShop();
      showToast('Офлайн-режим: локальная игра');
    }
  }

  // --- Navigation & Polling Guard ---
  function stopRoomPolling() {
    if (state.roomPoll) {
      clearInterval(state.roomPoll);
      state.roomPoll = null;
    }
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

  document.querySelectorAll('.dock-item').forEach((btn) => {
    btn.addEventListener('click', () => {
      SoundFX.tap();
      const tab = btn.dataset.tab;
      document.querySelectorAll('.dock-item').forEach((b) => b.classList.toggle('active', b === btn));
      document.querySelectorAll('.tab-panel').forEach((p) => p.classList.toggle('active', p.id === `tab-${tab}`));
      if (tab === 'social') loadSocial();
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

  // Sound toggle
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

  // --- Decks & Play Tab (Synced to real tasks.py + tasks_extended.py keys) ---
  const DECKS = [
    { id: 'classic', label: 'Классика' },
    { id: 'romantic', label: 'Романтика' },
    { id: 'party', label: 'Вечеринка' },
    { id: 'funny', label: 'Ржака' },
    { id: 'confessions', label: 'Откровения' },
    { id: 'philosophical', label: 'Философия' },
    { id: 'cringe_secrets', label: 'Кринж и Тайны', sc: 450 },
    { id: 'prank_phone', label: 'Пранк и Телефон', sc: 700 },
    { id: 'night_vibe', label: 'Ночной Вайб', sc: 1000 },
    { id: 'blitz_madness', label: 'Блиц-Безумие', sc: 1500 },
    { id: 'intimate_18', label: 'Интим 18+', vip: true },
    { id: 'hardcore', label: 'Хардкор 18+', vip: true },
    { id: 'extreme', label: 'Экстрим 18+', vip: true },
    { id: 'voice_tasks', label: 'Кружочки 18+', vip: true },
    { id: 'custom', label: 'Свои карты' },
  ];

  function renderDecks() {
    const strip = document.getElementById('deckStrip');
    const vip = state.profile?.vip;
    const unlocked = state.profile?.unlocked_decks || [];
    document.getElementById('btnAddCustom').classList.toggle('hidden', state.activeDeck !== 'custom');

    strip.innerHTML = DECKS.map((d) => {
      const locked = (d.vip && !vip) || (d.sc && !vip && !unlocked.includes(d.id));
      return `<button class="deck-chip ${state.activeDeck === d.id ? 'active' : ''} ${locked ? 'vip-locked' : ''}" data-deck="${d.id}" type="button">${d.label}${locked ? ' 🔒' : ''}</button>`;
    }).join('');

    strip.querySelectorAll('.deck-chip').forEach((c) => {
      c.addEventListener('click', () => {
        SoundFX.tap();
        const deckId = c.dataset.deck;
        const deckObj = DECKS.find((x) => x.id === deckId);
        const isVip = state.profile?.vip;
        const unlockedList = state.profile?.unlocked_decks || [];

        if (deckObj?.vip && !isVip) {
          document.getElementById('fomoDeckTitle').textContent = deckObj.label;
          document.getElementById('vipFomoSheet').classList.remove('hidden');
          trackEvent('paywall_viewed', { deck: deckId });
          return;
        }
        if (deckObj?.sc && !isVip && !unlockedList.includes(deckId)) {
          showToast(`Колода «${deckObj.label}» стоит ${deckObj.sc} SC — открыто в Магазине`);
          document.querySelector('.dock-item[data-tab="vip"]').click();
          return;
        }
        state.activeDeck = deckId;
        document.getElementById('mascotAura').classList.toggle('vip-aura', !!deckObj?.vip);
        renderDecks();
      });
    });
  }

  document.getElementById('btnCloseFomo').onclick = () => document.getElementById('vipFomoSheet').classList.add('hidden');
  document.getElementById('btnFomoGoVip').onclick = () => {
    document.getElementById('vipFomoSheet').classList.add('hidden');
    document.querySelector('.dock-item[data-tab="vip"]').click();
  };

  // Custom Cards Sheet
  let customKind = 'truth';
  document.getElementById('btnAddCustom').onclick = () => {
    SoundFX.tap();
    document.getElementById('customTaskSheet').classList.remove('hidden');
  };
  document.getElementById('btnCloseCustom').onclick = () => document.getElementById('customTaskSheet').classList.add('hidden');
  document.querySelectorAll('#customKindSwitch .seg-btn').forEach((b) => {
    b.onclick = () => {
      SoundFX.tap();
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
      showToast('Карта добавлена в «Свои карты»');
    } else showToast(res.error || 'Откройте приложение в Telegram');
  };

  document.querySelectorAll('#playModeSwitch .seg-btn').forEach((b) => {
    b.addEventListener('click', () => {
      SoundFX.tap();
      document.querySelectorAll('#playModeSwitch .seg-btn').forEach((x) => x.classList.toggle('active', x === b));
      state.playMode = b.dataset.mode;
      if (state.playMode === 'online') {
        document.querySelector('.dock-item[data-tab="arena"]').click();
        document.querySelector('#arenaModeSwitch .seg-btn[data-amode="online"]').click();
      }
    });
  });

  function startTaskTimer(seconds) {
    clearInterval(state.taskTimer);
    const fill = document.getElementById('taskTimerFill');
    if (!seconds) {
      fill.style.width = '100%';
      return;
    }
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

  function showTaskOverlay(taskObj) {
    state.currentTask = taskObj;
    const badge = document.getElementById('taskBadge');
    badge.textContent = taskObj.kind === 'dare' ? 'ДЕЙСТВИЕ' : 'ПРАВДА';
    badge.classList.toggle('dare', taskObj.kind === 'dare');
    document.getElementById('taskText').textContent = taskObj.text;
    document.getElementById('taskTwist').textContent = taskObj.twist || '';
    const card = document.getElementById('taskCard');
    card.style.transform = '';
    card.classList.remove('flipped');
    document.getElementById('stampDone').style.opacity = '0';
    document.getElementById('stampSkip').style.opacity = '0';
    document.getElementById('taskOverlay').classList.remove('hidden');
    startTaskTimer(state.activeDeck === 'blitz_madness' ? 15 : 0);
  }

  async function drawTask(kind) {
    SoundFX.tap();
    if (state.pendingTrapText) {
      const txt = state.pendingTrapText;
      state.pendingTrapText = '';
      showTaskOverlay({ id: null, kind: 'dare', text: txt, twist: 'Тайная карта-подстава активирована!' });
      return;
    }
    try {
      const res = await api(`/api/task?cat=${state.activeDeck}&kind=${kind}&user_id=${UID}`);
      if (res.locked) {
        document.getElementById('fomoDeckTitle').textContent = res.category_title || 'Колода VIP';
        document.getElementById('vipFomoSheet').classList.remove('hidden');
        return;
      }
      showTaskOverlay(res);
    } catch {
      showTaskOverlay({
        id: null,
        kind: kind === 'random' ? 'truth' : kind,
        text: kind === 'dare' ? 'Сделай самый неожиданный комплимент игроку напротив!' : 'Какой поступок в этом году ты считаешь самым смелым?',
        twist: '',
      });
    }
  }

  document.getElementById('btnTruth').addEventListener('click', () => drawTask('truth'));
  document.getElementById('btnDare').addEventListener('click', () => drawTask('dare'));
  document.getElementById('btnRandom').addEventListener('click', () => drawTask('random'));
  document.getElementById('btnCloseTask').addEventListener('click', () => {
    clearInterval(state.taskTimer);
    document.getElementById('taskOverlay').classList.add('hidden');
  });

  // Tinder Pointer Swipe Physics on Task Card
  (() => {
    const card = document.getElementById('taskCard');
    const stampDone = document.getElementById('stampDone');
    const stampSkip = document.getElementById('stampSkip');
    let startX = 0, curX = 0, dragging = false;
    card.addEventListener('pointerdown', (e) => {
      if (e.target.closest('button')) return;
      dragging = true;
      startX = e.clientX;
      curX = 0;
      card.style.transition = 'none';
    });
    window.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      curX = e.clientX - startX;
      card.style.transform = `translateX(${curX}px) rotate(${curX * 0.04}deg)`;
      stampDone.style.opacity = curX > 25 ? Math.min(1, curX / 90) : 0;
      stampSkip.style.opacity = curX < -25 ? Math.min(1, -curX / 90) : 0;
    });
    window.addEventListener('pointerup', () => {
      if (!dragging) return;
      dragging = false;
      card.style.transition = 'transform 220ms var(--ease-spring)';
      if (curX > 85) finishTask(true);
      else if (curX < -85) finishTask(false);
      else {
        card.style.transform = '';
        stampDone.style.opacity = '0';
        stampSkip.style.opacity = '0';
      }
    });
  })();

  async function finishTask(ok) {
    clearInterval(state.taskTimer);
    document.getElementById('taskOverlay').classList.add('hidden');
    if (ok) {
      SoundFX.win();
      trackEvent('aha_completed', { deck: state.activeDeck });
    } else SoundFX.explosion();
    if (!state.currentTask?.id) {
      showToast(ok ? 'Отлично! +15 SC' : 'Задание пропущено');
      return;
    }
    const res = await api('/api/complete', {
      method: 'POST',
      body: JSON.stringify({ user_id: UID, name: UNAME, ok, task_id: state.currentTask.id }),
    });
    if (res.profile) applyProfile(res.profile);
    showToast(ok ? `+${res.delta || 10} SC начислено!` : 'Штраф за пропуск');
  }

  document.getElementById('btnTaskDone').addEventListener('click', () => finishTask(true));
  document.getElementById('btnTaskSkip').addEventListener('click', () => finishTask(false));

  // Shield / Mirror / Trap Impulse Actions
  document.getElementById('btnBailout').addEventListener('click', async () => {
    SoundFX.tap();
    if ((state.profile?.inventory?.shields || 0) > 0) {
      const res = await api('/api/shop', { method: 'POST', body: JSON.stringify({ user_id: UID, name: UNAME, item_key: 'use_shield' }) });
      if (res.ok) {
        applyProfile(res.profile);
        document.getElementById('taskOverlay').classList.add('hidden');
        SoundFX.win();
        showToast('Щит спас от наказания!');
        return;
      }
    }
    openStarInvoice('bailout_15');
  });

  document.getElementById('btnMirror').addEventListener('click', () => {
    const card = document.getElementById('taskCard');
    card.classList.add('flipped');
    openStarInvoice('reverse_25');
  });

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

  // Neural TTS
  document.getElementById('btnSpeakTask').addEventListener('click', () => {
    SoundFX.tap();
    const txt = document.getElementById('taskText').textContent;
    const audio = new Audio(`/api/tts?lang=ru&text=${encodeURIComponent(txt)}`);
    audio.play().catch(() => showToast('Озвучка недоступна'));
  });

  // 1080x1920 Canvas Story Share
  async function shareCardToStory(title, taskText, badgeText) {
    SoundFX.tap();
    const canvas = document.createElement('canvas');
    canvas.width = 1080;
    canvas.height = 1920;
    const ctx = canvas.getContext('2d');
    const bgGrad = ctx.createLinearGradient(0, 0, 1080, 1920);
    bgGrad.addColorStop(0, '#091224');
    bgGrad.addColorStop(1, '#1A0B18');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, 1080, 1920);

    const g1 = ctx.createRadialGradient(220, 320, 20, 220, 320, 560);
    g1.addColorStop(0, 'rgba(56,189,248,0.28)');
    g1.addColorStop(1, 'transparent');
    ctx.fillStyle = g1;
    ctx.fillRect(0, 0, 1080, 1920);

    ctx.strokeStyle = 'rgba(255,255,255,0.16)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(84, 420, 912, 960, 64);
    ctx.fillStyle = 'rgba(13,20,36,0.82)';
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#38BDF8';
    ctx.font = 'bold 34px -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(badgeText, 540, 540);

    ctx.fillStyle = '#F5F7FA';
    ctx.font = 'bold 52px -apple-system, sans-serif';
    const words = taskText.split(' ');
    let line = '', y = 740;
    for (const w of words) {
      const test = line + w + ' ';
      if (ctx.measureText(test).width > 760) {
        ctx.fillText(line, 540, y);
        line = w + ' ';
        y += 72;
      } else line = test;
    }
    ctx.fillText(line, 540, y);

    ctx.fillStyle = '#A6B2C5';
    ctx.font = '32px -apple-system, sans-serif';
    ctx.fillText(`Играй в Telegram → @${state.profile?.bot_username || 'spark_bot'}`, 540, 1280);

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
    const res = await api('/api/invoice', {
      method: 'POST',
      body: JSON.stringify({ plan, ...extra }),
    });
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
          if (plan === 'bailout_15') document.getElementById('taskOverlay').classList.add('hidden');
          loadProfile();
        }
      });
    } else {
      window.open(res.url, '_blank');
    }
  }

  // --- Arena: 5 Minigames + Online Rooms ---
  document.querySelectorAll('#arenaModeSwitch .seg-btn').forEach((b) => {
    b.addEventListener('click', () => {
      SoundFX.tap();
      document.querySelectorAll('#arenaModeSwitch .seg-btn').forEach((x) => x.classList.toggle('active', x === b));
      state.arenaMode = b.dataset.amode;
      document.getElementById('onlineRoomBar').classList.toggle('hidden', state.arenaMode !== 'online');
      renderArenaGame();
    });
  });

  document.querySelectorAll('#arenaGameTabs .pill-chip').forEach((b) => {
    b.addEventListener('click', () => {
      SoundFX.tap();
      document.querySelectorAll('#arenaGameTabs .pill-chip').forEach((x) => x.classList.toggle('active', x === b));
      state.arenaGame = b.dataset.game;
      renderArenaGame();
    });
  });

  document.getElementById('btnCreateRoom').addEventListener('click', async () => {
    SoundFX.tap();
    const res = await api('/api/room/create', {
      method: 'POST',
      body: JSON.stringify({
        user_id: UID,
        name: UNAME,
        game: state.arenaGame,
        deck: document.getElementById('arenaDeckSelect').value,
        mines_count: state.minesCount,
      }),
    });
    if (res.ok) {
      state.roomCode = res.code;
      state.localRoom = res.room;
      document.getElementById('roomCodeLabel').textContent = res.code;
      startRoomPolling();
      renderArenaGame();
      showToast(`Комната ${res.code} создана`);
    }
  });

  document.getElementById('btnInviteRoom').addEventListener('click', () => {
    if (!state.roomCode) return showToast('Сначала создайте комнату');
    const botUser = state.profile?.bot_username || 'spark_bot';
    const link = `https://t.me/${botUser}?startapp=room_${state.roomCode}`;
    const shareUrl = `https://t.me/share/url?url=${encodeURIComponent(link)}&text=${encodeURIComponent('Сыграем в Искры-Мины на желание в Spark?')}`;
    if (tg?.openTelegramLink) tg.openTelegramLink(shareUrl);
    else window.open(shareUrl, '_blank');
  });

  document.getElementById('btnJoinRoom').addEventListener('click', async () => {
    const code = document.getElementById('joinCodeInput').value.trim().toUpperCase();
    if (!code) return;
    const res = await api('/api/room/join', {
      method: 'POST',
      body: JSON.stringify({ code, user_id: UID, name: UNAME }),
    });
    if (res.ok) {
      state.roomCode = code;
      state.localRoom = res.room;
      state.arenaGame = res.room.game || state.arenaGame;
      document.getElementById('roomCodeLabel').textContent = code;
      startRoomPolling();
      renderArenaGame();
      showToast(`Вошли в комнату ${code}`);
    } else showToast(res.error || 'Ошибка входа');
  });

  function renderPunishmentBanner(dareText, loserName = 'Проигравший') {
    const stake = document.getElementById('arenaStakeSelect').value;
    const giftBtn = stake === 'gift15'
      ? `<button class="chip-btn accent" id="btnPayDuelTrophy" type="button" style="margin-top:8px">Оплатить трофей победителю — 15 ⭐</button>`
      : '';
    return `
      <div class="arena-result-banner">
        <div class="row-title">${loserName} выполняет задание:</div>
        <p class="caption" style="margin:6px 0 8px;color:var(--text-primary);font-weight:560">${dareText}</p>
        <button class="chip-btn" id="btnOpenArenaDare" type="button">Открыть карточку</button>
        ${giftBtn}
      </div>`;
  }

  // Persistent local state for Mines & TicTac
  let localMines = null;
  function resetLocalMines() {
    const all = [0, 1, 2, 3, 4, 5, 6, 7, 8];
    for (let i = all.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [all[i], all[j]] = [all[j], all[i]];
    }
    localMines = {
      mines: all.slice(0, state.minesCount),
      revealed: [],
      turn: 0,
      pot: 0,
      loser: null,
      boomIdx: -1,
      dare: '',
    };
  }
  resetLocalMines();

  let localTT = { board: Array(9).fill(''), movesX: [], movesO: [], turn: 'X', over: false, winner: '' };
  function resetLocalTT() {
    localTT = { board: Array(9).fill(''), movesX: [], movesO: [], turn: 'X', over: false, winner: '' };
  }

  function renderArenaGame(fromPoll = false) {
    const stage = document.getElementById('arenaStage');
    const isOnline = state.arenaMode === 'online' && state.roomCode && state.localRoom;

    const svgSpark = `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="12 2 15.5 8.5 22 12 15.5 15.5 12 22 8.5 15.5 2 12 8.5 8.5 12 2"/></svg>`;
    const svgBoom = `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="5"/><path d="M12 2v3M12 19v3M4.93 4.93l2.12 2.12M16.95 16.95l2.12 2.12M2 12h3M19 12h3M4.93 19.07l2.12-2.12M16.95 7.05l2.12-2.12"/></svg>`;

    if (state.arenaGame === 'mines') {
      const r = isOnline ? state.localRoom : null;
      const revealed = isOnline ? (r.revealed || []) : localMines.revealed;
      const turn = isOnline ? r.turn : localMines.turn;
      const pot = isOnline ? (r.pot_sc || 0) : localMines.pot;
      const over = isOnline ? r.winner !== null : localMines.loser !== null;
      const mines = isOnline ? (r.mine_indices || []) : localMines.mines;
      const p1Name = isOnline ? (r.players?.[0]?.name || 'Игрок 1') : 'Игрок 1';
      const p2Name = isOnline ? (r.players?.[1]?.name || 'Игрок 2') : 'Игрок 2';

      stage.innerHTML = `
        <div class="mines-hud">
          <span class="turn-pill ${turn === 0 ? 'p1' : 'p2'}">Ход: ${turn === 0 ? p1Name : p2Name}</span>
          <span class="pot-pill tabular">Банк: +${pot} SC</span>
        </div>
        <div class="mines-diff-row">
          ${[1, 2, 3].map((n) => `<button class="diff-btn ${state.minesCount === n ? 'active' : ''}" data-m="${n}" type="button">${n} ${n === 1 ? 'мина' : 'мины'}</button>`).join('')}
        </div>
        <div class="grid-3x3 ${over && !fromPoll ? 'shake' : ''}" id="minesGrid">
          ${Array.from({ length: 9 }, (_, i) => {
            const isRev = revealed.includes(i);
            const isMine = mines.includes(i) && (isRev || over);
            const cls = isMine ? 'boom' : (isRev ? 'safe' : '');
            const inner = isMine ? svgBoom : (isRev ? `${svgSpark}<span class="orb-burst">+15</span>` : '');
            return `<button class="mine-orb ${cls}" data-i="${i}" ${isRev || over ? 'disabled' : ''} type="button" aria-label="Сфера ${i + 1}">${inner}</button>`;
          }).join('')}
        </div>
        ${over ? renderPunishmentBanner(isOnline ? r.punishment : localMines.dare, (isOnline ? r.loser : localMines.loser) === 0 ? p1Name : p2Name) : ''}
        <button class="btn-ghost-full" id="resetMines" type="button">Новый раунд</button>`;

      stage.querySelectorAll('.diff-btn').forEach((b) => b.onclick = async () => {
        SoundFX.tap();
        state.minesCount = +b.dataset.m;
        if (isOnline) {
          const res = await api('/api/room/action', { method: 'POST', body: JSON.stringify({ code: state.roomCode, action: 'reset', mines_count: state.minesCount }) });
          if (res.ok) state.localRoom = res.room;
        } else resetLocalMines();
        renderArenaGame();
      });

      stage.querySelectorAll('.mine-orb').forEach((b) => b.onclick = async () => {
        const i = +b.dataset.i;
        if (isOnline) {
          const res = await api('/api/room/action', { method: 'POST', body: JSON.stringify({ code: state.roomCode, user_id: UID, action: 'mines_tap', index: i }) });
          if (res.ok) {
            state.localRoom = res.room;
            if (res.room.winner !== null) SoundFX.explosion(); else SoundFX.safeStep(res.room.revealed.length);
            renderArenaGame();
          }
          return;
        }
        if (localMines.loser !== null || localMines.revealed.includes(i)) return;
        localMines.revealed.push(i);
        if (localMines.mines.includes(i)) {
          localMines.loser = localMines.turn;
          localMines.boomIdx = i;
          SoundFX.explosion();
          try {
            const dk = document.getElementById('arenaDeckSelect').value;
            const res = await api(`/api/task?cat=${dk}&kind=dare&user_id=${UID}`);
            localMines.dare = res.text || 'Выполни желание соперника!';
          } catch {
            localMines.dare = 'Расскажи самый смелый секрет или выполни желание!';
          }
        } else {
          localMines.pot += 15;
          SoundFX.safeStep(localMines.revealed.length);
          localMines.turn = 1 - localMines.turn;
        }
        renderArenaGame();
      });

      document.getElementById('resetMines').onclick = async () => {
        SoundFX.tap();
        if (isOnline) {
          const res = await api('/api/room/action', { method: 'POST', body: JSON.stringify({ code: state.roomCode, action: 'reset', mines_count: state.minesCount }) });
          if (res.ok) state.localRoom = res.room;
        } else resetLocalMines();
        renderArenaGame();
      };

      const openDare = document.getElementById('btnOpenArenaDare');
      if (openDare) openDare.onclick = () => showTaskOverlay({ id: null, kind: 'dare', text: isOnline ? r.punishment : localMines.dare, twist: 'Наказание Арены' });
      const giftBtn = document.getElementById('btnPayDuelTrophy');
      if (giftBtn) giftBtn.onclick = () => openStarInvoice('duel_gift_15');

    } else if (state.arenaGame === 'tictac') {
      const r = isOnline ? state.localRoom : null;
      const board = isOnline ? r.board : localTT.board;
      const movesX = isOnline ? r.movesX : localTT.movesX;
      const movesO = isOnline ? r.movesO : localTT.movesO;
      const turn = isOnline ? (r.turn === 0 ? 'X' : 'O') : localTT.turn;
      const over = isOnline ? r.winner !== null : localTT.over;
      const fading = !over && turn === 'X' && movesX.length === 3 ? movesX[0] : (!over && turn === 'O' && movesO.length === 3 ? movesO[0] : -1);

      stage.innerHTML = `
        <div class="mines-hud">
          <span class="turn-pill ${turn === 'X' ? 'p1' : 'p2'}">Ход: ${turn}</span>
          <span class="caption">4-й ход стирает 1-й (без ничьих)</span>
        </div>
        <div class="grid-3x3">
          ${board.map((v, i) => `<button class="cell-3x3 ${v.toLowerCase()} ${i === fading ? 'fading' : ''}" data-i="${i}" type="button">${v}</button>`).join('')}
        </div>
        ${over ? renderPunishmentBanner(isOnline ? r.punishment : 'Победа! Проигравший тянет карточку Действия', `Проигравший (${turn === 'X' ? 'O' : 'X'})`) : ''}
        <button class="btn-ghost-full" id="resetTT" type="button">Сбросить поле</button>`;

      stage.querySelectorAll('.cell-3x3').forEach((c) => c.onclick = async () => {
        const i = +c.dataset.i;
        if (isOnline) {
          const res = await api('/api/room/action', { method: 'POST', body: JSON.stringify({ code: state.roomCode, user_id: UID, action: 'tictac_tap', index: i }) });
          if (res.ok) { state.localRoom = res.room; SoundFX.tap(); renderArenaGame(); }
          return;
        }
        if (localTT.over || localTT.board[i]) return;
        SoundFX.tap();
        const q = localTT.turn === 'X' ? localTT.movesX : localTT.movesO;
        if (q.length >= 3) localTT.board[q.shift()] = '';
        q.push(i);
        localTT.board[i] = localTT.turn;
        const wins = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
        if (wins.some(([a, b, d]) => localTT.board[a] && localTT.board[a] === localTT.board[b] && localTT.board[a] === localTT.board[d])) {
          localTT.over = true;
          localTT.winner = localTT.turn;
          SoundFX.win();
        } else {
          localTT.turn = localTT.turn === 'X' ? 'O' : 'X';
        }
        renderArenaGame();
      });

      document.getElementById('resetTT').onclick = async () => {
        SoundFX.tap();
        if (isOnline) {
          const res = await api('/api/room/action', { method: 'POST', body: JSON.stringify({ code: state.roomCode, action: 'reset' }) });
          if (res.ok) state.localRoom = res.room;
        } else resetLocalTT();
        renderArenaGame();
      };
      const openDare = document.getElementById('btnOpenArenaDare');
      if (openDare) openDare.onclick = () => drawTask('dare');

    } else if (state.arenaGame === 'reflex') {
      let stateR = 'idle', t0 = 0, timer = null;
      stage.innerHTML = `
        <div class="reflex-split">
          <button class="reflex-pad p1" id="refP1" type="button">Игрок 1 (жми Старт ниже)</button>
          <button class="btn-primary-cta" id="btnStartReflex" type="button">Старт дуэли 1v1</button>
          <button class="reflex-pad" id="refP2" type="button">Игрок 2 (жми Старт выше)</button>
        </div>`;
      const p1 = document.getElementById('refP1');
      const p2 = document.getElementById('refP2');
      const startBtn = document.getElementById('btnStartReflex');

      const handleTap = (who) => {
        if (stateR === 'wait') {
          clearTimeout(timer);
          stateR = 'idle';
          SoundFX.explosion();
          p1.className = 'reflex-pad p1';
          p2.className = 'reflex-pad';
          startBtn.textContent = `Фальстарт: Игрок ${who}! Тянет Действие`;
          drawTask('dare');
        } else if (stateR === 'go') {
          const ms = Math.round(performance.now() - t0);
          stateR = 'idle';
          SoundFX.win();
          p1.className = 'reflex-pad p1';
          p2.className = 'reflex-pad';
          startBtn.textContent = `Победил Игрок ${who} (${ms} мс)! Заново`;
        }
      };
      p1.onclick = () => handleTap(1);
      p2.onclick = () => handleTap(2);
      startBtn.onclick = () => {
        if (stateR === 'wait') return;
        SoundFX.tap();
        stateR = 'wait';
        startBtn.textContent = 'Ждите вспышку...';
        p1.textContent = 'Не нажимай раньше времени';
        p2.textContent = 'Не нажимай раньше времени';
        timer = setTimeout(() => {
          stateR = 'go';
          t0 = performance.now();
          p1.className = 'reflex-pad p1 flash';
          p2.className = 'reflex-pad flash';
          p1.textContent = 'ЖМИ!';
          p2.textContent = 'ЖМИ!';
          SoundFX.tap();
        }, 1600 + Math.random() * 2600);
      };

    } else if (state.arenaGame === 'desire') {
      api(`/api/desire/cards?user_id=${UID}`).then((res) => {
        const cards = res.cards || [];
        let idx = 0, p1 = new Set(), p2 = new Set(), player = 1, handoff = false;
        const draw = () => {
          if (handoff) {
            stage.innerHTML = `<div class="center-text" style="padding:28px 8px">
              <h3 class="screen-title">Передай телефон Партнёру 2</h3>
              <p class="caption">Ответы первого игрока скрыты до финала.</p>
              <button class="btn-primary-cta" id="btnNextP2" style="margin-top:16px" type="button">Я Партнёр 2 — начать</button>
            </div>`;
            document.getElementById('btnNextP2').onclick = () => { handoff = false; SoundFX.tap(); draw(); };
            return;
          }
          if (idx >= cards.length && player === 1) {
            player = 2; idx = 0; handoff = true; draw(); return;
          }
          if (idx >= cards.length && player === 2) {
            const matches = cards.filter((c) => p1.has(c.id) && p2.has(c.id));
            stage.innerHTML = `<h3 class="screen-title center-text">Взаимные совпадения (${matches.length})</h3>
              <div class="editorial-list">${matches.length ? matches.map((m) => `<div>${m.text}</div>`).join('') : '<div class="caption center-text">Пока совпадений нет</div>'}</div>
              ${!state.profile?.vip ? `<button class="btn-primary-cta" id="btnUnlockDesire" style="margin-top:12px" type="button">Открыть пакет 18+ — 29 ⭐</button>` : ''}`;
            const ub = document.getElementById('btnUnlockDesire');
            if (ub) ub.onclick = () => openStarInvoice('desire_29');
            return;
          }
          const c = cards[idx];
          stage.innerHTML = `<p class="caption center-text">Игрок ${player} · Карта ${idx + 1} из ${cards.length}</p>
            <div style="padding:20px 6px;text-align:center"><p class="task-text" style="font-size:19px">${c.text}</p></div>
            <div class="task-primary-row">
              <button class="btn-complete" id="dYes" type="button">Да</button>
              <button class="btn-skip" id="dNo" type="button">Нет</button>
            </div>`;
          document.getElementById('dYes').onclick = () => { (player === 1 ? p1 : p2).add(c.id); idx++; SoundFX.tap(); draw(); };
          document.getElementById('dNo').onclick = () => { idx++; SoundFX.tap(); draw(); };
        };
        draw();
      });

    } else if (state.arenaGame === 'quiz') {
      const packs = [
        { id: 'quiz_movies', label: 'Кино' },
        { id: 'quiz_games', label: 'Игры · 350 SC' },
        { id: 'quiz_psych', label: 'Психология · 500 SC' },
        { id: 'quiz_spicy', label: '18+ Факты' },
      ];
      api(`/api/quiz/pack?pack=${state.activeQuizPack}&user_id=${UID}`).then((res) => {
        const packBar = `<div class="game-pills" id="quizPackBar">${packs.map((p) => `<button class="pill-chip ${state.activeQuizPack === p.id ? 'active' : ''}" data-qp="${p.id}" type="button">${p.label}</button>`).join('')}</div>`;
        if (res.locked) {
          stage.innerHTML = `${packBar}<div class="center-text" style="padding:24px 8px">
            <h3 class="screen-title">${res.title}</h3>
            <p class="caption">Пакет открывается в Магазине за ${res.cost_sc} SC или через VIP.</p>
            <button class="btn-primary-cta" id="btnBuyQuizPack" style="margin-top:12px" type="button">Открыть за ${res.cost_sc} SC</button>
          </div>`;
          stage.querySelectorAll('[data-qp]').forEach((b) => b.onclick = () => { state.activeQuizPack = b.dataset.qp; renderArenaGame(); });
          document.getElementById('btnBuyQuizPack').onclick = () => window._buySC(`quiz:${state.activeQuizPack}`);
          return;
        }
        const items = res.items || [];
        let idx = 0;
        const draw = () => {
          const item = items[idx % items.length];
          if (!item) return;
          stage.innerHTML = `${packBar}
            <p class="caption center-text">${res.title} · Вопрос ${(idx % items.length) + 1}/${items.length}</p>
            <div style="padding:14px 4px;text-align:center"><p class="task-text" style="font-size:18px">${item.q}</p></div>
            <div class="onboard-pills">${item.options.map((o, oi) => `<button class="onboard-btn q-opt" data-oi="${oi}" type="button">${o}</button>`).join('')}</div>`;
          stage.querySelectorAll('[data-qp]').forEach((b) => b.onclick = () => { state.activeQuizPack = b.dataset.qp; renderArenaGame(); });
          stage.querySelectorAll('.q-opt').forEach((b) => b.onclick = () => {
            if (+b.dataset.oi === item.answer) {
              SoundFX.win();
              showToast('Верно! ' + (item.fact || ''));
            } else {
              SoundFX.explosion();
              showToast('Неверно! ' + (item.fact || 'Наказание!'));
              drawTask('dare');
            }
            idx++;
            draw();
          });
        };
        draw();
      });
    }
  }

  // --- Social Tab (Confessions + 5-Question Compatibility + Weekly League) ---
  document.querySelectorAll('#socialSubSwitch .seg-btn').forEach((b) => {
    b.addEventListener('click', () => {
      SoundFX.tap();
      document.querySelectorAll('#socialSubSwitch .seg-btn').forEach((x) => x.classList.toggle('active', x === b));
      document.querySelectorAll('#tab-social .sub-view').forEach((v) => v.classList.toggle('active', v.id === `social-${b.dataset.sub}`));
      if (b.dataset.sub === 'compat') renderCompatQuiz();
    });
  });

  document.getElementById('btnNewConfession').onclick = () => {
    SoundFX.tap();
    document.getElementById('confessionSheet').classList.remove('hidden');
  };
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
      const [conf, league] = await Promise.all([
        api(`/api/confessions?user_id=${UID}`),
        api('/api/league'),
      ]);
      const cList = document.getElementById('confessionsList');
      cList.innerHTML = (conf.items || []).slice(0, 15).map((c) => `
        <div>
          <div class="row-title" style="font-size:14.5px">${c.text}</div>
          <div class="rx-row">
            <div class="rx-group">
              <button class="rx-pill" data-cid="${c.id}" data-rx="fire" type="button">🔥 ${c.fire || 0}</button>
              <button class="rx-pill" data-cid="${c.id}" data-rx="heart" type="button">❤️ ${c.heart || 0}</button>
              <button class="rx-pill" data-cid="${c.id}" data-rx="shock" type="button">😳 ${c.shock || 0}</button>
            </div>
            <button class="caption" data-report="${c.id}" type="button">Пожаловаться</button>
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

      const lList = document.getElementById('leagueList');
      lList.innerHTML = (league.league || []).map((u) => `
        <div class="row-between">
          <div><strong>#${u.rank} ${u.name}</strong> <span class="caption">${u.title}</span></div>
          <span class="tabular caption">${u.weekly_xp} XP · ${u.division}</span>
        </div>`).join('') || '<div class="caption">Лига формируется</div>';
    } catch {}
  }

  let compatQuestions = [];
  async function renderCompatQuiz() {
    const area = document.getElementById('compatArea');
    if (!compatQuestions.length) {
      try {
        const res = await api('/api/compat');
        compatQuestions = res.questions || [];
      } catch {
        compatQuestions = [
          { q: 'Идеальный вечер вдвоём?', options: ['Кино и плед', 'Спонтанная поездка', 'Ужин и свечи'] },
          { q: 'Что важнее в отношениях?', options: ['Доверие', 'Страсть', 'Юмор'] },
        ];
      }
    }
    let step = 0, name1 = UNAME, name2 = 'Партнёр', ans1 = [], ans2 = [], pTurn = 1;
    const draw = () => {
      if (step === 0) {
        area.innerHTML = `
          <div class="compat-inputs">
            <input id="cName1" class="clean-input" value="${name1}" placeholder="Твоё имя" />
            <input id="cName2" class="clean-input" value="" placeholder="Имя партнёра" />
          </div>
          <button class="btn-primary-cta" id="btnCompatGo" type="button">Начать тест (5 вопросов)</button>`;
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
            <button class="btn-primary-cta" id="btnCompatP2" style="margin-top:14px" type="button">Продолжить</button>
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
            <button class="btn-ghost-full" id="btnShareCompat" type="button">Поделиться результатом</button>`;
          setTimeout(() => { document.getElementById('compatCircle').style.strokeDashoffset = 327 - (327 * pct) / 100; }, 50);
          document.getElementById('btnShareCompat').onclick = () => shareCardToStory('Совместимость Spark', `${name1} + ${name2} = ${pct}% совместимости! ${res.verdict || ''}`, 'SPARK · СОВМЕСТИМОСТЬ');
        });
        return;
      }
      const q = compatQuestions[qIdx];
      area.innerHTML = `<p class="caption center-text">${pTurn === 1 ? name1 : name2} · Вопрос ${step}/${compatQuestions.length}</p>
        <div style="padding:14px 4px;text-align:center"><p class="task-text" style="font-size:18px">${q.q}</p></div>
        <div class="onboard-pills">${(q.options || ['Да', 'Нет']).map((o, oi) => `<button class="onboard-btn c-opt" data-oi="${oi}" type="button">${o}</button>`).join('')}</div>`;
      area.querySelectorAll('.c-opt').forEach((b) => b.onclick = () => {
        (pTurn === 1 ? ans1 : ans2).push(+b.dataset.oi);
        step++; SoundFX.tap(); draw();
      });
    };
    draw();
  }

  document.getElementById('btnFreezeStreak').addEventListener('click', () => openStarInvoice('streak_freeze_12'));

  // --- Bonus Tab: Real SVG Wheel + 7-Day Streak ---
  const WHEEL_WEDGES = [25, 50, 75, 100, 150, 250];
  function buildWheelSvg() {
    const g = document.getElementById('wheelSegments');
    if (!g) return;
    const colors = ['#1E3A8A', '#0F172A', '#9F1239', '#0F172A', '#0369A1', '#BE123C'];
    let html = '';
    for (let i = 0; i < 6; i++) {
      const a0 = (i * 60 - 90) * Math.PI / 180;
      const a1 = ((i + 1) * 60 - 90) * Math.PI / 180;
      const x1 = 100 + 96 * Math.cos(a0), y1 = 100 + 96 * Math.sin(a0);
      const x2 = 100 + 96 * Math.cos(a1), y2 = 100 + 96 * Math.sin(a1);
      const amid = ((i * 60 + 30) - 90) * Math.PI / 180;
      const tx = 100 + 64 * Math.cos(amid), ty = 100 + 64 * Math.sin(amid);
      html += `<path d="M100,100 L${x1},${y1} A96,96 0 0,1 ${x2},${y2} Z" fill="${colors[i]}" stroke="rgba(255,255,255,0.22)" stroke-width="1"/>`;
      html += `<text x="${tx}" y="${ty}" fill="#F5F7FA" font-size="13" font-weight="700" text-anchor="middle" dominant-baseline="middle">+${WHEEL_WEDGES[i]}</text>`;
    }
    g.innerHTML = html;
  }
  buildWheelSvg();

  function renderStreakStrip(streak) {
    const el = document.getElementById('streakStrip');
    if (!el) return;
    el.innerHTML = Array.from({ length: 7 }, (_, i) => `<div class="streak-day ${i < (streak % 7 || (streak > 0 ? 7 : 0)) ? 'done' : ''}">Д${i + 1}</div>`).join('');
  }

  document.getElementById('btnSpinWheel').addEventListener('click', async () => {
    if (state.wheelSpinning) return;
    SoundFX.tap();
    state.wheelSpinning = true;
    try {
      const res = await api('/api/wheel', { method: 'POST', body: JSON.stringify({ user_id: UID, name: UNAME, extra_paid: false }) });
      if (!res.ok) {
        state.wheelSpinning = false;
        showToast(res.error || 'Колесо уже крутили сегодня');
        return;
      }
      const targetAngle = 360 - (res.wedge_index * 60 + 30);
      state.wheelDeg = state.wheelDeg - (state.wheelDeg % 360) + 1440 + targetAngle;
      document.getElementById('wheelSvg').style.transform = `rotate(${state.wheelDeg}deg)`;
      setTimeout(() => {
        state.wheelSpinning = false;
        SoundFX.win();
        if (res.profile) applyProfile(res.profile);
        showToast(`Выигрыш: +${res.prize} SC!`);
      }, 2650);
    } catch {
      state.wheelSpinning = false;
      showToast('Не удалось прокрутить колесо');
    }
  });

  document.getElementById('btnDailyBonus').addEventListener('click', async () => {
    SoundFX.tap();
    const res = await api('/api/bonus', { method: 'POST', body: JSON.stringify({ user_id: UID, name: UNAME }) });
    if (res.ok) { SoundFX.win(); showToast(`+${res.reward} SC начислено!`); loadProfile(); }
    else showToast(res.error || 'Бонус уже забран сегодня');
  });

  document.getElementById('btnExtraSpin').addEventListener('click', () => openStarInvoice('spin_9'));
  document.getElementById('btnShareRef').addEventListener('click', () => {
    const link = state.profile?.ref_link || `https://t.me/${state.profile?.bot_username || 'spark_bot'}`;
    const url = `https://t.me/share/url?url=${encodeURIComponent(link)}&text=${encodeURIComponent('Заходи в Spark — Правда или Действие и Искры-Мины!')}`;
    if (tg?.openTelegramLink) tg.openTelegramLink(url); else window.open(url, '_blank');
  });

  // --- VIP & Shop Tab ---
  document.querySelectorAll('#vipPlansList .radio-row').forEach((r) => {
    r.addEventListener('click', () => {
      SoundFX.tap();
      document.querySelectorAll('#vipPlansList .radio-row').forEach((x) => x.classList.toggle('selected', x === r));
      state.selectedPlan = r.dataset.plan;
      state.selectedPrice = r.dataset.price;
      document.getElementById('btnBuyVip').textContent = `Открыть VIP — ${Number(state.selectedPrice).toLocaleString('ru-RU')} ⭐`;
    });
  });

  document.getElementById('btnBuyVip').addEventListener('click', () => openStarInvoice(state.selectedPlan));
  document.getElementById('btnTrialVip').addEventListener('click', () => window._buySC('vip_day'));

  function renderShop() {
    const pList = document.getElementById('shopPowerupsList');
    const unlockedDecks = state.profile?.unlocked_decks || [];
    const scDecks = DECKS.filter((d) => d.sc);
    const shields = state.profile?.inventory?.shields || 0;
    pList.innerHTML = [
      `<div class="list-row"><div><div class="row-title">Щит от наказания (у вас: ${shields})</div><div class="caption">Отмена любого задания за SCoins</div></div><button class="chip-btn accent" onclick="window._buySC('bailout_sc')">600 SC</button></div>`,
      `<div class="list-row"><div><div class="row-title">Щит от наказания (за Stars)</div><div class="caption">Мгновенная покупка</div></div><button class="chip-btn" onclick="window._buyStar('bailout_15')">15 ⭐</button></div>`,
      `<div class="list-row"><div><div class="row-title">Зеркало сопернику</div><div class="caption">Перевод задания на другого</div></div><button class="chip-btn" onclick="window._buyStar('reverse_25')">25 ⭐</button></div>`,
      ...scDecks.map((d) => {
        const owned = unlockedDecks.includes(d.id);
        return `<div class="list-row"><div><div class="row-title">${d.label}</div><div class="caption">Эксклюзивная колода</div></div><button class="chip-btn ${owned ? '' : 'accent'}" onclick="window._buySC('deck:${d.id}')">${owned ? 'Открыто ✓' : d.sc + ' SC'}</button></div>`;
      }),
    ].join('');

    const titles = [
      { id: 'spark', name: '⚡ Искра', cost: 0 },
      { id: 'night_predator', name: '🕶 Ночной хищник', cost: 500 },
      { id: 'party_soul', name: '🥂 Душа компании', cost: 800 },
      { id: 'no_brakes', name: '😈 Без тормозов', cost: 1200 },
      { id: 'spark_lord', name: '⚡ Повелитель искр', cost: 2000 },
      { id: 'obsidian_vip', name: '🖤 Обсидиановый VIP', cost: 3500 },
      { id: 'spark_legend', name: '🌟 Легенда Spark', cost: 5000 },
    ];
    const uTitles = state.profile?.unlocked_titles || ['spark'];
    document.getElementById('shopTitlesList').innerHTML = titles.map((t) => {
      const owned = uTitles.includes(t.id) || t.cost === 0;
      const equipped = state.profile?.active_title === t.name;
      return `<div class="list-row"><div><div class="row-title">${t.name}</div></div><button class="chip-btn ${owned ? '' : 'accent'}" onclick="window._buySC('${owned ? 'equip_title:' : 'title:'}${t.id}')">${equipped ? 'Надет ✓' : (owned ? 'Надеть' : t.cost + ' SC')}</button></div>`;
    }).join('');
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
          document.querySelector('#arenaModeSwitch .seg-btn[data-amode="online"]').click();
        } else {
          state.activeDeck = mode === 'party' ? 'party' : 'romantic';
          renderDecks();
          drawTask('truth');
        }
      });
    });
  }

  // Deep-link room_ auto-join
  const startParam = tg?.initDataUnsafe?.start_param || new URLSearchParams(location.search).get('startapp') || '';
  if (startParam.startsWith('room_')) {
    const code = startParam.replace('room_', '').toUpperCase();
    document.querySelector('.dock-item[data-tab="arena"]').click();
    document.querySelector('#arenaModeSwitch .seg-btn[data-amode="online"]').click();
    document.getElementById('joinCodeInput').value = code;
    document.getElementById('btnJoinRoom').click();
  }

  trackEvent('app_open');
  initMascotParticles();
  loadProfile();
})();
