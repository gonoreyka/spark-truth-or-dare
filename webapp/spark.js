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
    profile: null,
    activeDeck: 'classic',
    playMode: 'couple',
    arenaMode: 'local',
    arenaGame: 'tictac',
    roomCode: null,
    roomPoll: null,
    selectedPlan: 'year',
    selectedPrice: 1499,
    currentTask: null,
    muted: localStorage.getItem('spark_muted') === '1',
    wheelDeg: 0,
  };

  // --- Procedural Web Audio SoundFX + Haptics ---
  const SoundFX = {
    ctx: null,
    getCtx() {
      if (!this.ctx && (window.AudioContext || window.webkitAudioContext)) {
        this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      }
      return this.ctx;
    },
    play(freq1, freq2, dur, gainVal = 0.04) {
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
    win() {
      this.play(587, 880, 0.16, 0.05);
      tg?.HapticFeedback?.notificationOccurred('success');
    },
    explosion() {
      this.play(140, 45, 0.22, 0.08);
      tg?.HapticFeedback?.notificationOccurred('error');
    },
  };

  function showToast(msg) {
    const el = document.getElementById('toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(el._t);
    el._t = setTimeout(() => el.classList.remove('show'), 2200);
  }

  async function api(path, opts = {}) {
    const res = await fetch(path, {
      headers: { 'Content-Type': 'application/json' },
      ...opts,
    });
    return res.json();
  }

  // --- Profile & Init ---
  async function loadProfile() {
    try {
      const p = await api(`/api/profile?user_id=${UID}&name=${encodeURIComponent(UNAME)}&username=${encodeURIComponent(user.username || '')}`);
      state.profile = p;
      document.getElementById('avatarInitial').textContent = (UNAME[0] || 'S').toUpperCase();
      document.getElementById('userName').textContent = UNAME;
      document.getElementById('userSub').textContent = `🔥 ${p.streak || 0} · ${p.active_title || p.title || '⚡ Искра'}`;
      document.getElementById('scBalance').textContent = `${(p.score || 0).toLocaleString('ru-RU')} SC`;
      document.getElementById('coupleStreakVal').textContent = p.couple_streak || 0;
      document.getElementById('refStatsLabel').textContent = `Приглашено: ${p.ref_count || 0}`;
      renderDecks();
      renderShop();
    } catch {
      showToast('Офлайн-режим: демо-данные');
    }
  }

  // --- Navigation ---
  document.querySelectorAll('.dock-item').forEach((btn) => {
    btn.addEventListener('click', () => {
      SoundFX.tap();
      const tab = btn.dataset.tab;
      document.querySelectorAll('.dock-item').forEach((b) => b.classList.toggle('active', b === btn));
      document.querySelectorAll('.tab-panel').forEach((p) => p.classList.toggle('active', p.id === `tab-${tab}`));
      if (tab === 'social') loadSocial();
      if (tab === 'arena') renderArenaGame();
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

  // --- Decks & Play Tab ---
  const DECKS = [
    { id: 'classic', label: 'Разогрев' },
    { id: 'romantic', label: 'Флирт' },
    { id: 'party', label: 'Вечеринка' },
    { id: 'cringe_secrets', label: 'Кринж и Тайны 🪙', sc: 450 },
    { id: 'prank_phone', label: 'Пранк и Телефон 🪙', sc: 700 },
    { id: 'night_vibe', label: 'Ночной Вайб 🪙', sc: 1000 },
    { id: 'blitz_madness', label: 'Блиц-Безумие ⚡', sc: 1500 },
    { id: 'intimate', label: 'Интим 18+ 🔒', vip: true },
    { id: 'hardcore', label: 'Хардкор 18+ 🔒', vip: true },
    { id: 'extreme', label: 'Экстрим 18+ 🔒', vip: true },
    { id: 'custom', label: 'Свои карты' },
  ];

  function renderDecks() {
    const strip = document.getElementById('deckStrip');
    const vip = state.profile?.vip;
    const unlocked = state.profile?.unlocked_decks || [];
    strip.innerHTML = DECKS.map((d) => {
      const locked = (d.vip && !vip) || (d.sc && !vip && !unlocked.includes(d.id));
      return `<button class="deck-chip ${state.activeDeck === d.id ? 'active' : ''}" data-deck="${d.id}" type="button">${d.label}${locked && !d.label.includes('🔒') ? ' 🔒' : ''}</button>`;
    }).join('');
    strip.querySelectorAll('.deck-chip').forEach((c) => {
      c.addEventListener('click', () => {
        SoundFX.tap();
        state.activeDeck = c.dataset.deck;
        const aura = document.getElementById('mascotAura');
        const isVipDeck = ['intimate', 'hardcore', 'extreme'].includes(state.activeDeck);
        aura.classList.toggle('vip-aura', isVipDeck);
        renderDecks();
      });
    });
  }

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

  async function drawTask(kind) {
    SoundFX.tap();
    const res = await api(`/api/task?cat=${state.activeDeck}&kind=${kind}&user_id=${UID}`);
    if (res.locked) {
      showToast(res.text || 'Откройте колоду в VIP / Магазине');
      document.querySelector('.dock-item[data-tab="vip"]').click();
      return;
    }
    state.currentTask = res;
    const badge = document.getElementById('taskBadge');
    badge.textContent = res.kind === 'dare' ? 'ДЕЙСТВИЕ' : 'ПРАВДА';
    badge.classList.toggle('dare', res.kind === 'dare');
    document.getElementById('taskText').textContent = res.text;
    document.getElementById('taskTwist').textContent = res.twist || '';
    document.getElementById('taskOverlay').classList.remove('hidden');
  }

  document.getElementById('btnTruth').addEventListener('click', () => drawTask('truth'));
  document.getElementById('btnDare').addEventListener('click', () => drawTask('dare'));
  document.getElementById('btnRandom').addEventListener('click', () => drawTask('random'));
  document.getElementById('btnCloseTask').addEventListener('click', () => {
    document.getElementById('taskOverlay').classList.add('hidden');
  });

  async function finishTask(ok) {
    document.getElementById('taskOverlay').classList.add('hidden');
    if (ok) SoundFX.win(); else SoundFX.explosion();
    if (!state.currentTask?.id) return;
    const res = await api('/api/complete', {
      method: 'POST',
      body: JSON.stringify({ user_id: UID, name: UNAME, ok, task_id: state.currentTask.id }),
    });
    if (res.profile) {
      state.profile = res.profile;
      document.getElementById('scBalance').textContent = `${res.profile.score.toLocaleString('ru-RU')} SC`;
    }
    showToast(ok ? `+${res.delta || 15} SC начислено!` : 'Задание пропущено');
  }

  document.getElementById('btnTaskDone').addEventListener('click', () => finishTask(true));
  document.getElementById('btnTaskSkip').addEventListener('click', () => finishTask(false));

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
    ctx.fillStyle = '#07090D';
    ctx.fillRect(0, 0, 1080, 1920);
    const grad = ctx.createRadialGradient(540, 860, 40, 540, 860, 520);
    grad.addColorStop(0, 'rgba(92,225,230,0.22)');
    grad.addColorStop(1, 'rgba(7,9,13,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1080, 1920);

    ctx.strokeStyle = 'rgba(255,255,255,0.14)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(84, 420, 912, 960, 64);
    ctx.fillStyle = 'rgba(18,24,36,0.85)';
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#5CE1E6';
    ctx.font = 'bold 34px -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(badgeText, 540, 540);

    ctx.fillStyle = '#F5F7FA';
    ctx.font = 'bold 54px -apple-system, sans-serif';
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

    ctx.fillStyle = '#94A0B2';
    ctx.font = '32px -apple-system, sans-serif';
    ctx.fillText(`Играй в Telegram → @${state.profile?.bot_username || 'spark_bot'}`, 540, 1280);

    canvas.toBlob(async (blob) => {
      if (!blob) return;
      const file = new File([blob], 'spark-story.png', { type: 'image/png' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title });
      } else {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = 'spark-story.png';
        a.click();
        showToast('Карточка сохранена для Stories ✨');
      }
    }, 'image/png');
  }

  document.getElementById('btnShareStory').addEventListener('click', () => {
    shareCardToStory('Spark', document.getElementById('taskText').textContent, `SPARK · ${document.getElementById('taskBadge').textContent}`);
  });

  // --- Payments (Telegram Stars) ---
  async function openStarInvoice(plan, extra = {}) {
    SoundFX.tap();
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
          showToast('Оплата прошла успешно ✨');
          loadProfile();
        }
      });
    } else {
      window.open(res.url, '_blank');
    }
  }

  document.getElementById('btnBailout').addEventListener('click', () => openStarInvoice('bailout_15'));
  document.getElementById('btnMirror').addEventListener('click', () => openStarInvoice('reverse_25'));
  document.getElementById('btnTrap').addEventListener('click', () => openStarInvoice('trap_19'));

  // --- Arena (5 Minigames + Online Rooms) ---
  document.querySelectorAll('#arenaModeSwitch .seg-btn').forEach((b) => {
    b.addEventListener('click', () => {
      SoundFX.tap();
      document.querySelectorAll('#arenaModeSwitch .seg-btn').forEach((x) => x.classList.toggle('active', x === b));
      state.arenaMode = b.dataset.amode;
      document.getElementById('onlineRoomBar').classList.toggle('hidden', state.arenaMode !== 'online');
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
      }),
    });
    if (res.ok) {
      state.roomCode = res.code;
      document.getElementById('roomCodeLabel').textContent = res.code;
      showToast(`Комната ${res.code} создана`);
    }
  });

  document.getElementById('btnInviteRoom').addEventListener('click', () => {
    if (!state.roomCode) return showToast('Сначала создайте комнату');
    const botUser = state.profile?.bot_username || 'spark_bot';
    const link = `https://t.me/${botUser}?startapp=room_${state.roomCode}`;
    const shareUrl = `https://t.me/share/url?url=${encodeURIComponent(link)}&text=${encodeURIComponent('Сыграем на желание в Spark? Кто проиграет — выполняет задание 🔥')}`;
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
      document.getElementById('roomCodeLabel').textContent = code;
      showToast(`Вошли в комнату ${code}`);
    } else showToast(res.error || 'Ошибка входа');
  });

  function renderArenaGame() {
    const stage = document.getElementById('arenaStage');
    if (state.arenaGame === 'tictac') {
      let board = Array(9).fill(''), movesX = [], movesO = [], turn = 'X', over = false;
      const draw = () => {
        const fading = turn === 'X' && movesX.length === 3 ? movesX[0] : (turn === 'O' && movesO.length === 3 ? movesO[0] : -1);
        stage.innerHTML = `<p class="caption center-text">Ход: <strong>${turn}</strong> · Без ничьих (4-й ход стирает 1-й)</p>
          <div class="grid-3x3">${board.map((v, i) => `<button class="cell-3x3 ${v.toLowerCase()} ${i === fading ? 'fading' : ''}" data-i="${i}">${v}</button>`).join('')}</div>
          <button class="btn-ghost-full" id="resetTT">Сбросить</button>`;
        stage.querySelectorAll('.cell-3x3').forEach((c) => c.addEventListener('click', () => {
          const i = +c.dataset.i;
          if (over || board[i]) return;
          SoundFX.tap();
          const q = turn === 'X' ? movesX : movesO;
          if (q.length >= 3) board[q.shift()] = '';
          q.push(i); board[i] = turn;
          const wins = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
          if (wins.some(([a,b,c]) => board[a] && board[a] === board[b] && board[a] === board[c])) {
            over = true; SoundFX.win();
            showToast(`Победил ${turn}! Проигравший тянет карту`);
            drawTask('dare');
          } else turn = turn === 'X' ? 'O' : 'X';
          draw();
        }));
        document.getElementById('resetTT').onclick = () => renderArenaGame();
      };
      draw();
    } else if (state.arenaGame === 'mines') {
      const mine = Math.floor(Math.random() * 9);
      const revealed = new Set();
      let over = false;
      const draw = () => {
        stage.innerHTML = `<p class="caption center-text">Нажимайте сферы по очереди. Не нарвитесь на Искру-мину!</p>
          <div class="grid-3x3">${Array.from({length: 9}, (_, i) => {
            const isRev = revealed.has(i);
            const cls = isRev ? (i === mine ? 'boom' : 'safe') : '';
            return `<button class="mine-sphere ${cls}" data-i="${i}">${isRev ? (i === mine ? '💥' : '✓') : ''}</button>`;
          }).join('')}</div>
          <button class="btn-ghost-full" id="resetMines">Новая игра</button>`;
        stage.querySelectorAll('.mine-sphere').forEach((b) => b.addEventListener('click', () => {
          const i = +b.dataset.i;
          if (over || revealed.has(i)) return;
          revealed.add(i);
          if (i === mine) {
            over = true; SoundFX.explosion();
            showToast('💥 БУМ! Наказание!');
            drawTask('dare');
          } else SoundFX.win();
          draw();
        }));
        document.getElementById('resetMines').onclick = () => renderArenaGame();
      };
      draw();
    } else if (state.arenaGame === 'reflex') {
      let stateR = 'idle', t0 = 0, timer = null;
      stage.innerHTML = `<div class="reflex-pad" id="reflexPad">Нажми, чтобы начать дуэль реакции</div>`;
      const pad = document.getElementById('reflexPad');
      pad.addEventListener('click', () => {
        if (stateR === 'idle') {
          stateR = 'wait';
          pad.className = 'reflex-pad';
          pad.textContent = 'Жди вспышку...';
          timer = setTimeout(() => {
            stateR = 'go'; t0 = performance.now();
            pad.className = 'reflex-pad flash';
            pad.textContent = 'ЖМИ СЕЙЧАС ⚡';
            SoundFX.tap();
          }, 1800 + Math.random() * 2500);
        } else if (stateR === 'wait') {
          clearTimeout(timer); stateR = 'idle'; SoundFX.explosion();
          pad.textContent = 'Фальстарт! Наказание! (Нажми снова)';
          drawTask('dare');
        } else if (stateR === 'go') {
          const ms = Math.round(performance.now() - t0);
          stateR = 'idle'; SoundFX.win();
          pad.className = 'reflex-pad';
          pad.textContent = `Твоя реакция: ${ms} мс ⚡ (Нажми снова)`;
        }
      });
    } else if (state.arenaGame === 'desire') {
      api(`/api/desire/cards?user_id=${UID}`).then((res) => {
        const cards = res.cards || [];
        let idx = 0, p1 = new Set(), p2 = new Set(), player = 1;
        const draw = () => {
          if (idx >= cards.length && player === 1) { player = 2; idx = 0; showToast('Теперь отвечает Партнёр 2'); }
          if (idx >= cards.length && player === 2) {
            const matches = cards.filter((c) => p1.has(c.id) && p2.has(c.id));
            stage.innerHTML = `<h3 class="screen-title center-text">Совпадения (${matches.length})</h3>
              <div class="editorial-list">${matches.length ? matches.map((m) => `<div>❤️ ${m.text}</div>`).join('') : '<div class="caption center-text">Пока нет совпадений</div>'}</div>`;
            return;
          }
          const c = cards[idx];
          stage.innerHTML = `<p class="caption center-text">Игрок ${player} · Карта ${idx + 1}/${cards.length}</p>
            <div class="task-card" style="min-height:200px"><p class="task-text" style="font-size:19px">${c.text}</p>
            <div class="task-primary-row"><button class="btn-complete" id="dYes">Да 🔥</button><button class="btn-skip" id="dNo">Нет</button></div></div>`;
          document.getElementById('dYes').onclick = () => { (player === 1 ? p1 : p2).add(c.id); idx++; SoundFX.tap(); draw(); };
          document.getElementById('dNo').onclick = () => { idx++; SoundFX.tap(); draw(); };
        };
        draw();
      });
    } else if (state.arenaGame === 'quiz') {
      api(`/api/quiz/pack?pack=quiz_movies&user_id=${UID}`).then((res) => {
        const items = res.items || [];
        let idx = 0;
        const draw = () => {
          const item = items[idx % items.length];
          if (!item) return;
          stage.innerHTML = `<p class="caption center-text">Правда или Ложь · Вопрос ${idx + 1}</p>
            <div class="task-card" style="min-height:220px"><p class="task-text" style="font-size:18px">${item.q}</p>
            <div class="onboard-pills">${item.options.map((o, oi) => `<button class="onboard-btn q-opt" data-oi="${oi}">${o}</button>`).join('')}</div></div>`;
          stage.querySelectorAll('.q-opt').forEach((b) => b.addEventListener('click', () => {
            if (+b.dataset.oi === item.answer) { SoundFX.win(); showToast('Верно! ' + (item.fact || '')); }
            else { SoundFX.explosion(); showToast('Ошибка! Наказание!'); drawTask('dare'); }
            idx++; draw();
          }));
        };
        draw();
      });
    }
  }

  // --- Social Tab ---
  document.querySelectorAll('#socialSubSwitch .seg-btn').forEach((b) => {
    b.addEventListener('click', () => {
      SoundFX.tap();
      document.querySelectorAll('#socialSubSwitch .seg-btn').forEach((x) => x.classList.toggle('active', x === b));
      document.querySelectorAll('#tab-social .sub-view').forEach((v) => v.classList.toggle('active', v.id === `social-${b.dataset.sub}`));
    });
  });

  async function loadSocial() {
    const [conf, league] = await Promise.all([
      api(`/api/confessions?user_id=${UID}`),
      api('/api/league'),
    ]);
    const cList = document.getElementById('confessionsList');
    cList.innerHTML = (conf.items || []).slice(0, 15).map((c) => `
      <div>
        <div class="row-title" style="font-size:14px">${c.text}</div>
        <div class="caption">🔥 ${c.fire || 0} · ❤️ ${c.heart || 0}</div>
      </div>`).join('') || '<div class="caption">Пока нет признаний</div>';

    const lList = document.getElementById('leagueList');
    lList.innerHTML = (league.league || []).map((u) => `
      <div class="row-between">
        <div><strong>#${u.rank} ${u.name}</strong> <span class="caption">${u.title}</span></div>
        <span class="tabular caption">${u.weekly_xp} XP · ${u.division}</span>
      </div>`).join('') || '<div class="caption">Лига формируется</div>';
  }

  document.getElementById('btnCalcCompat').addEventListener('click', async () => {
    const n1 = document.getElementById('compatName1').value.trim();
    const n2 = document.getElementById('compatName2').value.trim();
    if (!n1 || !n2) return showToast('Введите оба имени');
    SoundFX.tap();
    const res = await api('/api/compat', { method: 'POST', body: JSON.stringify({ name1: n1, name2: n2, user_id: UID }) });
    const pct = res.percent ?? Math.floor(65 + Math.random() * 34);
    document.getElementById('compatPct').textContent = `${pct}%`;
    document.getElementById('compatCircle').style.strokeDashoffset = 327 - (327 * pct) / 100;
    document.getElementById('compatResultText').textContent = res.verdict || 'Отличная химия!';
  });

  document.getElementById('btnFreezeStreak').addEventListener('click', () => openStarInvoice('streak_freeze_12'));

  // --- Bonus Tab ---
  document.getElementById('btnSpinWheel').addEventListener('click', async () => {
    SoundFX.tap();
    state.wheelDeg += 1080 + Math.floor(Math.random() * 360);
    document.getElementById('wheelDisc').style.transform = `rotate(${state.wheelDeg}deg)`;
    setTimeout(() => { SoundFX.win(); showToast('🎉 Выигрыш +50 SC!'); }, 2400);
  });
  document.getElementById('btnDailyBonus').addEventListener('click', async () => {
    SoundFX.tap();
    const res = await api('/api/bonus', { method: 'POST', body: JSON.stringify({ user_id: UID, name: UNAME }) });
    if (res.ok) { SoundFX.win(); showToast(`+${res.reward} SC!`); loadProfile(); }
    else showToast(res.error || 'Бонус уже забран сегодня');
  });
  document.getElementById('btnExtraSpin').addEventListener('click', () => openStarInvoice('spin_9'));
  document.getElementById('btnShareRef').addEventListener('click', () => {
    const link = state.profile?.ref_link || `https://t.me/${state.profile?.bot_username || 'spark_bot'}`;
    const url = `https://t.me/share/url?url=${encodeURIComponent(link)}&text=${encodeURIComponent('Заходи в Spark — Правда или Действие 🔥')}`;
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
  document.getElementById('btnTrialVip').addEventListener('click', async () => {
    const res = await api('/api/shop', { method: 'POST', body: JSON.stringify({ user_id: UID, name: UNAME, item_key: 'vip_24h' }) });
    if (res.ok) { SoundFX.win(); showToast('VIP на 24 часа активирован!'); loadProfile(); }
    else showToast(res.reason || 'Недостаточно SCoins');
  });

  function renderShop() {
    const pList = document.getElementById('shopPowerupsList');
    const unlockedDecks = state.profile?.unlocked_decks || [];
    const scDecks = DECKS.filter((d) => d.sc);
    pList.innerHTML = [
      `<div class="list-row"><div><div class="row-title">🛡 Щит от наказания</div><div class="caption">Отмена любого задания</div></div><button class="chip-btn" onclick="window._buyStar('bailout_15')">15 ⭐</button></div>`,
      `<div class="list-row"><div><div class="row-title">🪞 Зеркало сопернику</div><div class="caption">Перевод задания на другого</div></div><button class="chip-btn" onclick="window._buyStar('reverse_25')">25 ⭐</button></div>`,
      ...scDecks.map((d) => {
        const owned = unlockedDecks.includes(d.id);
        return `<div class="list-row"><div><div class="row-title">${d.label}</div><div class="caption">Эксклюзивная колода</div></div><button class="chip-btn ${owned ? '' : 'accent'}" onclick="window._buySC('deck:${d.id}')">${owned ? 'Открыто ✓' : d.sc + ' SC'}</button></div>`;
      }),
    ].join('');

    const titles = [
      { id: 'night_predator', name: '🕶 Ночной хищник', cost: 500 },
      { id: 'party_soul', name: '🥂 Душа компании', cost: 800 },
      { id: 'no_brakes', name: '😈 Без тормозов', cost: 1200 },
      { id: 'spark_lord', name: '⚡ Повелитель искр', cost: 2000 },
      { id: 'obsidian_vip', name: '🖤 Обсидиановый VIP', cost: 3500 },
      { id: 'spark_legend', name: '🌟 Легенда Spark', cost: 5000 },
    ];
    const uTitles = state.profile?.unlocked_titles || [];
    document.getElementById('shopTitlesList').innerHTML = titles.map((t) => {
      const owned = uTitles.includes(t.id);
      return `<div class="list-row"><div><div class="row-title">${t.name}</div></div><button class="chip-btn ${owned ? '' : 'accent'}" onclick="window._buySC('${owned ? 'equip_title:' : 'title:'}${t.id}')">${owned ? 'Надеть' : t.cost + ' SC'}</button></div>`;
    }).join('');
  }

  window._buyStar = (plan) => openStarInvoice(plan);
  window._buySC = async (itemKey) => {
    SoundFX.tap();
    const res = await api('/api/shop', { method: 'POST', body: JSON.stringify({ user_id: UID, name: UNAME, item_key: itemKey }) });
    if (res.ok) { SoundFX.win(); showToast('Готово ✨'); loadProfile(); }
    else showToast(res.reason || res.error || 'Недостаточно SCoins');
  };

  // --- 3-Second Onboarding ---
  if (!localStorage.getItem('spark_onboarded')) {
    document.getElementById('onboardingSheet').classList.remove('hidden');
    document.querySelectorAll('.onboard-btn').forEach((b) => {
      b.addEventListener('click', () => {
        SoundFX.win();
        localStorage.setItem('spark_onboarded', '1');
        document.getElementById('onboardingSheet').classList.add('hidden');
        showToast('Добро пожаловать! +100 SC 🪙');
        drawTask('truth');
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

  loadProfile();
})();
