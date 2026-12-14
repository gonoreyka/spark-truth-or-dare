<script>
  import { apiGet, apiPost, haptic, payStars } from './api.js';

  let {
    subview = 'turn', // 'turn' | 'card' | 'bottle'
    players = ['Игрок 1', 'Игрок 2'],
    deckKey = 'mix',
    deckTitle = 'Горячий микс',
    heat = 'medium',
    userId = 1001,
    userName = 'Игрок',
    onlyCustom = false,
    onBack,
    onFx,
    onToast,
    onProfileUpdate
  } = $props();

  let currentView = $state('turn');
  $effect(() => {
    currentView = subview;
  });

  let turnIdx = $state(0);
  let activeCard = $state(null);
  let showTwist = $state(false);
  let loading = $state(false);

  // 60s countdown timer
  let seconds = $state(60);
  let timerRunning = $state(false);
  let timerHandle = null;

  // Card swipe gesture
  let dragX = $state(0);
  let startX = 0;

  // Trap modal
  let trapOpen = $state(false);
  let trapText = $state('');
  let queuedTrap = $state(null);

  // Bottle / Wheel spinner
  let spinMode = $state('bottle');
  let bottleAngle = $state(0);
  let spinResult = $state('Нажми, чтобы крутить');
  let spinning = $state(false);

  let currentPlayer = $derived(players[turnIdx % players.length] || 'Игрок 1');

  function resetTimer() {
    clearInterval(timerHandle);
    timerRunning = false;
    seconds = 60;
  }

  function toggleTimer() {
    haptic('light');
    if (timerRunning) {
      clearInterval(timerHandle);
      timerRunning = false;
      return;
    }
    timerRunning = true;
    timerHandle = setInterval(() => {
      if (seconds > 0) {
        seconds -= 1;
      } else {
        clearInterval(timerHandle);
        timerRunning = false;
        haptic('warning');
        onToast?.('⏱ Время вышло!');
      }
    }, 1000);
  }

  async function drawCard(kind) {
    haptic('medium');
    resetTimer();
    showTwist = false;
    dragX = 0;

    if (queuedTrap) {
      activeCard = {
        deck_title: '💣 Секретная ловушка',
        kind: kind === 'dare' ? 'dare' : 'truth',
        text: queuedTrap,
        twist: 'Отказаться нельзя!'
      };
      queuedTrap = null;
      currentView = 'card';
      return;
    }

    loading = true;
    currentView = 'card';
    try {
      const q = new URLSearchParams({
        user_id: String(userId),
        deck: deckKey,
        kind,
        heat,
        only_custom: onlyCustom ? 'true' : 'false'
      });
      const res = await apiGet(`/api/task?${q.toString()}`);
      if (res.ok) {
        activeCard = res;
      } else {
        onToast?.(res.error || 'Ошибка загрузки карты');
      }
    } catch {
      activeCard = {
        deck_title: deckTitle,
        kind: kind === 'dare' ? 'dare' : 'truth',
        text: 'Отправь партнёру голосовое с самым смелым признанием за последнюю неделю.',
        twist: 'У тебя ровно 20 секунд!'
      };
    } finally {
      loading = false;
    }
  }

  async function completeCard() {
    haptic('success');
    resetTimer();
    onFx?.('+15 🪙 ВЫПОЛНЕНО!');
    try {
      const res = await apiPost('/api/complete', { user_id: userId, name: userName });
      if (res.profile) onProfileUpdate?.(res.profile);
    } catch {}
    turnIdx = (turnIdx + 1) % players.length;
    currentView = 'turn';
  }

  function passCard() {
    haptic('light');
    resetTimer();
    turnIdx = (turnIdx + 1) % players.length;
    currentView = 'turn';
  }

  async function handleBailout() {
    const paid = await payStars('bailout', userId, onToast);
    if (paid) {
      onFx?.('🛡️ ОТКУП!');
      passCard();
    }
  }

  async function handleMirror() {
    const paid = await payStars('mirror', userId, onToast);
    if (paid) {
      onFx?.('🪞 ЗЕРКАЛО!');
      turnIdx = (turnIdx + 1) % players.length;
      onToast?.(`Задание отражено на: ${players[turnIdx % players.length]}`);
    }
  }

  async function submitTrap() {
    if (trapText.trim().length < 4) return;
    const paid = await payStars('trap', userId, onToast);
    if (paid) {
      queuedTrap = trapText.trim();
      trapText = '';
      trapOpen = false;
      onFx?.('💣 ЛОВУШКА ЗАЛОЖЕНА');
    }
  }

  function speakCard() {
    if (!activeCard?.text) return;
    haptic('light');
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(activeCard.text);
      u.lang = 'ru-RU';
      u.rate = 1.02;
      window.speechSynthesis.speak(u);
    } else {
      onToast?.('Озвучка недоступна на этом устройстве');
    }
  }

  function exportStoryPoster() {
    if (!activeCard?.text) return;
    haptic('medium');
    const c = document.createElement('canvas');
    c.width = 1080;
    c.height = 1920;
    const ctx = c.getContext('2d');
    const grad = ctx.createLinearGradient(0, 0, 1080, 1920);
    grad.addColorStop(0, heat === 'light' ? '#22C7B8' : heat === 'hardcore' ? '#D91656' : '#FF5B2E');
    grad.addColorStop(1, heat === 'light' ? '#16A6C4' : heat === 'hardcore' ? '#7A1CAC' : '#F7441A');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1080, 1920);

    ctx.fillStyle = '#E8FF47';
    ctx.font = '900 72px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('SPARK 18+', 540, 260);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = '800 54px sans-serif';
    const words = activeCard.text.split(' ');
    let line = '';
    let y = 780;
    for (const w of words) {
      if ((line + w).length > 24) {
        ctx.fillText(line.trim(), 540, y);
        line = w + ' ';
        y += 78;
      } else {
        line += w + ' ';
      }
    }
    if (line.trim()) ctx.fillText(line.trim(), 540, y);

    const a = document.createElement('a');
    a.href = c.toDataURL('image/png');
    a.download = 'spark-story.png';
    a.click();
    onToast?.('📸 Постер для сторис сохранён!');
  }

  function onCardPointerDown(e) {
    startX = e.clientX;
  }

  function onCardPointerMove(e) {
    if (!startX) return;
    dragX = Math.max(-130, Math.min(130, e.clientX - startX));
  }

  function onCardPointerUp() {
    if (dragX > 85) completeCard();
    else if (dragX < -85) passCard();
    dragX = 0;
    startX = 0;
  }

  function spinParty() {
    if (spinning) return;
    haptic('medium');
    spinning = true;
    const extra = 1080 + Math.floor(Math.random() * 720);
    bottleAngle += extra;
    setTimeout(() => {
      spinning = false;
      const pickedIdx = Math.floor(Math.random() * players.length);
      turnIdx = pickedIdx;
      spinResult = `Ходит: ${players[pickedIdx]} ⚡`;
      haptic('success');
      onFx?.(`🎯 ${players[pickedIdx]}`);
    }, 2200);
  }
</script>

<section class="play-flow view-enter">
  <!-- TOP NAVIGATION ROW -->
  <div class="play-top">
    <button
      type="button"
      class="glass-pill mini"
      onclick={() => {
        haptic('light');
        resetTimer();
        if (currentView === 'card') currentView = 'turn';
        else onBack();
      }}
    >
      ← Назад
    </button>

    {#if currentView === 'card' && activeCard}
      <div class="card-tools">
        <button type="button" class="glass-pill mini" onclick={toggleTimer}>
          ⏱ {String(Math.floor(seconds / 60)).padStart(2, '0')}:{String(seconds % 60).padStart(2, '0')}
        </button>
        <button type="button" class="icon-circle" onclick={speakCard} aria-label="Озвучить">🔊</button>
        <button type="button" class="icon-circle" onclick={exportStoryPoster} aria-label="Постер в сторис">📸</button>
      </div>
    {:else if currentView === 'turn'}
      <button type="button" class="glass-pill mini" onclick={() => { haptic('light'); currentView = 'bottle'; }}>
        🍾 Бутылочка
      </button>
    {/if}
  </div>

  <!-- VIEW 1: TURN SCREEN -->
  {#if currentView === 'turn'}
    <div class="turn-stage">
      <div class="player-chips">
        {#each players as p, idx}
          <button
            type="button"
            class="glass-pill mini"
            class:accent={idx === turnIdx % players.length}
            onclick={() => { haptic('selection'); turnIdx = idx; }}
          >
            {p}
          </button>
        {/each}
      </div>

      <div class="turn-hero">
        <span class="kicker">СЕЙЧАС ХОДИТ</span>
        <h2 class="display-title turn-name">{currentPlayer}</h2>
        <p class="turn-hint">{deckTitle}</p>
      </div>

      <div class="choice-stack">
        <button type="button" class="primary-cta" onclick={() => drawCard('truth')}>
          ПРАВДА
        </button>
        <button type="button" class="primary-cta lime" onclick={() => drawCard('dare')}>
          ДЕЙСТВИЕ
        </button>
      </div>

      <div class="bottom-pills">
        <button type="button" class="glass-pill" onclick={() => drawCard('random')}>
          🎲 Случайно
        </button>
        <button type="button" class="glass-pill" onclick={() => { haptic('light'); trapOpen = true; }}>
          💣 Ловушка 19⭐
        </button>
      </div>
    </div>

  <!-- VIEW 2: FULL-BLEED ACTIVE CARD -->
  {:else if currentView === 'card'}
    <div
      class="card-stage"
      role="region"
      aria-label="Активная карта задания"
      onpointerdown={onCardPointerDown}
      onpointermove={onCardPointerMove}
      onpointerup={onCardPointerUp}
      style:transform="translate3d({dragX}px, 0, 0) rotate({(dragX * 0.05).toFixed(2)}deg)"
    >
      <div class="card-badges">
        <span class="glass-pill accent mini">
          {activeCard?.kind === 'dare' ? 'ДЕЙСТВИЕ' : 'ПРАВДА'} · {heat === 'hardcore' ? '18+' : heat === 'light' ? 'ЛАЙТ' : 'МИКС'}
        </span>
      </div>

      <div class="task-text-wrap">
        {#if loading}
          <p class="task-big">Вытягиваем карту...</p>
        {:else}
          <p class="task-big">{activeCard?.text}</p>
          {#if showTwist && activeCard?.twist}
            <div class="twist-pill">⚡ ТВИСТ: {activeCard.twist}</div>
          {/if}
        {/if}
      </div>

      <div class="card-actions">
        <button type="button" class="primary-cta" onclick={completeCard}>
          ✓ ВЫПОЛНЕНО (+15 🪙)
        </button>

        <div class="secondary-row">
          <button type="button" class="glass-pill mini" onclick={passCard}>✕ Пас</button>
          <button type="button" class="glass-pill mini" onclick={handleBailout}>Откуп 15⭐</button>
          <button type="button" class="glass-pill mini" onclick={handleMirror}>Зеркало 25⭐</button>
        </div>

        <div class="extra-row">
          <button type="button" class="link-btn" onclick={() => { haptic('light'); showTwist = !showTwist; }}>
            ⚡ Добавить твист
          </button>
          <button type="button" class="link-btn" onclick={() => drawCard(activeCard?.kind || 'truth')}>
            ↻ Другая карта
          </button>
        </div>
      </div>
    </div>

  <!-- VIEW 3: BOTTLE & WHEEL SPINNER -->
  {:else if currentView === 'bottle'}
    <div class="bottle-stage">
      <div class="seg-track">
        <button type="button" class="seg-btn" class:active={spinMode === 'bottle'} onclick={() => (spinMode = 'bottle')}>
          Бутылочка
        </button>
        <button type="button" class="seg-btn" class:active={spinMode === 'wheel'} onclick={() => (spinMode = 'wheel')}>
          Колесо
        </button>
      </div>

      <div class="spinner-ring">
        {#each players as p, idx}
          {@const angle = (360 / players.length) * idx - 90}
          <span
            class="ring-player"
            style="transform: rotate({angle}deg) translate(112px) rotate({-angle}deg);"
          >
            {p}
          </span>
        {/each}

        <div
          class="bottle-pointer"
          style:transform="rotate({bottleAngle}deg)"
        >
          <svg viewBox="0 0 80 180" width="76" height="160">
            <path
              d="M32 10 h16 v28 l16 28 v90 a14 14 0 0 1 -14 14 h-20 a14 14 0 0 1 -14 -14 v-90 l16 -28 z"
              fill="#E8FF47"
              stroke="#141417"
              stroke-width="6"
              stroke-linejoin="round"
            />
            <circle cx="40" cy="112" r="12" fill="#141417" opacity="0.22" />
          </svg>
        </div>
      </div>

      <div class="spin-result">{spinResult}</div>

      <div class="choice-stack">
        <button type="button" class="primary-cta" onclick={spinParty} disabled={spinning}>
          {spinning ? 'КРУТИМ...' : 'КРУТИТЬ ⚡'}
        </button>
        <button type="button" class="glass-pill" onclick={() => (currentView = 'turn')}>
          К выбору Правды / Действия →
        </button>
      </div>
    </div>
  {/if}
</section>

{#if trapOpen}
  <div class="trap-modal" role="dialog" aria-modal="true">
    <h3 class="display-title" style="font-size:20px;">💣 Секретная ловушка · 19⭐</h3>
    <p style="opacity:0.8;margin:0;">Тайно подкинь своё задание следующему игроку:</p>
    <textarea class="glass-input" rows="3" placeholder="Напиши каверзное задание..." bind:value={trapText}></textarea>
    <div class="secondary-row">
      <button type="button" class="glass-pill" onclick={() => (trapOpen = false)}>Отмена</button>
      <button type="button" class="primary-cta lime" onclick={submitTrap}>Заложить · 19⭐</button>
    </div>
  </div>
{/if}

<style>
  .play-flow {
    flex: 1;
    display: flex;
    flex-direction: column;
    gap: 14px;
  }

  .play-top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
  }

  .mini {
    min-height: 36px;
    padding: 0 13px;
    font-size: 12.5px;
  }

  .card-tools {
    display: flex;
    align-items: center;
    gap: 6px;
  }

  .icon-circle {
    width: 38px;
    height: 38px;
    border-radius: 50%;
    border: 1px solid var(--glass-border);
    background: var(--glass);
    backdrop-filter: blur(12px);
    color: #fff;
    font-size: 16px;
    cursor: pointer;
  }

  .turn-stage,
  .card-stage,
  .bottle-stage {
    flex: 1;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    align-items: center;
    gap: 18px;
    padding: 6px 0;
  }

  .player-chips {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 8px;
  }

  .turn-hero {
    text-align: center;
  }

  .kicker {
    display: inline-block;
    font-size: 12px;
    font-weight: 800;
    letter-spacing: 0.14em;
    opacity: 0.85;
    margin-bottom: 8px;
  }

  .turn-name {
    font-size: clamp(32px, 10vw, 44px);
    color: #141417;
    text-shadow: 0 2px 0 rgba(255, 255, 255, 0.35);
  }

  .turn-hint {
    margin: 8px 0 0;
    font-weight: 700;
    opacity: 0.86;
  }

  .choice-stack {
    width: 100%;
    display: flex;
    flex-direction: column;
    gap: 12px;
  }

  .bottom-pills {
    display: flex;
    gap: 10px;
    justify-content: center;
  }

  .card-stage {
    transition: transform 180ms cubic-bezier(0.16, 1, 0.3, 1);
    touch-action: pan-y;
  }

  .task-text-wrap {
    flex: 1;
    display: flex;
    flex-direction: column;
    justify-content: center;
    align-items: center;
    text-align: center;
    padding: 0 6px;
  }

  .task-big {
    margin: 0;
    font-family: var(--font-display);
    font-size: clamp(22px, 6.4vw, 30px);
    font-weight: 800;
    line-height: 1.24;
    color: #fff;
    text-shadow:
      0 3px 0 #141417,
      0 10px 28px rgba(0, 0, 0, 0.35);
  }

  .twist-pill {
    margin-top: 18px;
    padding: 10px 16px;
    border-radius: 18px;
    background: var(--accent);
    color: #141417;
    font-weight: 800;
    font-size: 13.5px;
    animation: viewPop 240ms var(--ease-out-expo) both;
  }

  .card-actions {
    width: 100%;
    display: flex;
    flex-direction: column;
    gap: 10px;
  }

  .secondary-row {
    width: 100%;
    display: flex;
    gap: 6px;
    justify-content: center;
  }

  .secondary-row .mini {
    flex: 1;
    padding: 0 8px;
    font-size: 12px;
    white-space: nowrap;
  }

  .extra-row {
    display: flex;
    justify-content: space-around;
    padding-top: 4px;
  }

  .link-btn {
    border: none;
    background: transparent;
    color: rgba(255, 255, 255, 0.9);
    font-family: var(--font-ui);
    font-size: 13px;
    font-weight: 800;
    cursor: pointer;
  }

  .spinner-ring {
    position: relative;
    width: min(244px, 68vw);
    height: min(244px, 68vw);
    display: grid;
    place-items: center;
  }

  .ring-player {
    position: absolute;
    padding: 5px 11px;
    border-radius: 999px;
    background: rgba(18, 12, 14, 0.56);
    border: 1px solid rgba(255, 255, 255, 0.25);
    font-size: 12px;
    font-weight: 800;
    white-space: nowrap;
  }

  .bottle-pointer {
    transition: transform 2.2s cubic-bezier(0.12, 0.88, 0.16, 1);
  }

  .spin-result {
    font-family: var(--font-display);
    font-size: 17px;
    font-weight: 800;
    text-align: center;
  }

  .trap-modal {
    position: fixed;
    inset: 0;
    z-index: 80;
    background: rgba(14, 8, 12, 0.88);
    backdrop-filter: blur(24px);
    padding: 28px 20px;
    display: flex;
    flex-direction: column;
    justify-content: center;
    gap: 14px;
  }
</style>
