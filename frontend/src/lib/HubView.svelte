<script>
  import SparkMascot from './SparkMascot.svelte';
  import { haptic } from './api.js';

  let {
    mode = 'online',
    heat = 'medium',
    decks = [],
    selectedDeckIndex = 0,
    onlineCount = 2480,
    players = ['Аня', 'Макс'],
    dailyReady = false,
    isVip = false,
    onModeChange,
    onHeatChange,
    onDeckIndexChange,
    onStartPrimary,
    onOpenBottle,
    onOpenPlayers,
    onClaimDaily,
    onSparkPoke,
    onOpenVip
  } = $props();

  let drawerOpen = $state(false);
  let deckSearch = $state('');

  const heatSteps = [
    { key: 'light', label: 'Лёгкий', icon: '❄️' },
    { key: 'medium', label: 'Средний', icon: '⚡' },
    { key: 'hardcore', label: 'Хардкор 18+', icon: '🔥' }
  ];

  let heatIdx = $derived(heat === 'light' ? 0 : heat === 'hardcore' ? 2 : 1);

  let currentDeck = $derived(
    decks[selectedDeckIndex] || {
      key: 'mix',
      emoji: '🔥',
      title: 'Горячий микс',
      vip: false,
      total_count: 1746
    }
  );

  let filteredDecks = $derived(
    decks.filter((d) =>
      d.title.toLowerCase().includes(deckSearch.trim().toLowerCase())
    )
  );

  function prevDeck() {
    if (!decks.length) return;
    haptic('selection');
    onDeckIndexChange((selectedDeckIndex - 1 + decks.length) % decks.length);
  }

  function nextDeck() {
    if (!decks.length) return;
    haptic('selection');
    onDeckIndexChange((selectedDeckIndex + 1) % decks.length);
  }

  function setHeatByIndex(idx) {
    const clamped = Math.max(0, Math.min(2, idx));
    const next = heatSteps[clamped].key;
    if (next !== heat) {
      haptic('selection');
      onHeatChange(next);
    }
  }

  function handleTrackPointer(e) {
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    setHeatByIndex(Math.round(ratio * 2));
  }

  function pickDeck(idx) {
    haptic('light');
    const d = decks[idx];
    if (d?.vip && !isVip) {
      drawerOpen = false;
      onOpenVip?.();
      return;
    }
    onDeckIndexChange(idx);
    drawerOpen = false;
  }
</script>

<section class="hub view-enter">
  <!-- TOP MODE SWITCHER: Оффлайн / Онлайн -->
  <div class="hub-top">
    <div class="seg-track" role="tablist" aria-label="Режим игры">
      <button
        type="button"
        class="seg-btn"
        class:active={mode === 'offline'}
        onclick={() => { haptic('light'); onModeChange('offline'); }}
      >
        Оффлайн
      </button>
      <button
        type="button"
        class="seg-btn"
        class:active={mode === 'online'}
        onclick={() => { haptic('light'); onModeChange('online'); }}
      >
        Онлайн
        <span class="live-dot" aria-hidden="true"></span>
      </button>
    </div>

    {#if mode === 'online'}
      <span class="glass-pill mini-pill tabular">
        <span class="green-dot"></span>
        {onlineCount.toLocaleString('ru-RU')} в сети
      </span>
    {:else}
      <div class="status-row">
        <button type="button" class="glass-pill mini-pill" onclick={() => { haptic('light'); onOpenPlayers(); }}>
          👥 {players.length} {players.length === 1 ? 'игрок' : players.length < 5 ? 'игрока' : 'игроков'}
        </button>
        <button type="button" class="glass-pill mini-pill" onclick={() => { haptic('light'); onOpenBottle(); }}>
          🍾 Бутылочка
        </button>
        {#if dailyReady}
          <button type="button" class="glass-pill mini-pill accent" onclick={onClaimDaily}>
            🎁 +50
          </button>
        {/if}
      </div>
    {/if}
  </div>

  <!-- HERO STAGE: SPARK WORDMARK + 2 SIGNATURE SPARKLES + RIGGED MASCOT -->
  <div class="hero-stage">
    <svg class="deco-star star-tl" viewBox="0 0 36 36" aria-hidden="true">
      <path d="M18 0 L21.5 14.5 L36 18 L21.5 21.5 L18 36 L14.5 21.5 L0 18 L14.5 14.5 Z" fill="#141417" />
    </svg>
    <svg class="deco-star star-br" viewBox="0 0 36 36" aria-hidden="true">
      <path d="M18 0 L21.5 14.5 L36 18 L21.5 21.5 L18 36 L14.5 21.5 L0 18 L14.5 14.5 Z" fill="#141417" />
    </svg>

    <h1 class="spark-wordmark" aria-label="SPARK">SPARK</h1>
    <div class="mascot-wrap">
      <SparkMascot {heat} size={188} onPoke={onSparkPoke} />
    </div>
  </div>

  <!-- BOTTOM CONTROLS STACK -->
  <div class="hub-controls">
    <!-- Carousel Deck Picker (< ✨ Флирт и химия · 15 колод ▾ >) -->
    <div class="deck-carousel">
      <button type="button" class="arrow-btn" onclick={prevDeck} aria-label="Предыдущая колода">‹</button>
      <button
        type="button"
        class="deck-pill"
        onclick={() => { haptic('light'); drawerOpen = true; }}
      >
        <span class="deck-name">
          {currentDeck.emoji} {currentDeck.title}
          {#if currentDeck.vip && !isVip}🔒{/if}
        </span>
        <span class="deck-meta">· {decks.length || 15} ▾</span>
      </button>
      <button type="button" class="arrow-btn" onclick={nextDeck} aria-label="Следующая колода">›</button>
    </div>

    <!-- Custom Pixel-Perfect 3-Stop Heat Slider (Zero iOS WebKit Glitches) -->
    <div class="heat-slider-wrap">
      <div class="heat-label-row">
        Жёсткость: <strong>{heatSteps[heatIdx].label}</strong>
      </div>

      <div
        class="custom-slider"
        role="slider"
        tabindex="0"
        aria-label="Уровень жёсткости"
        aria-valuemin="0"
        aria-valuemax="2"
        aria-valuenow={heatIdx}
        onpointerdown={handleTrackPointer}
        onpointermove={(e) => e.buttons === 1 && handleTrackPointer(e)}
      >
        <div class="slider-rail">
          <div class="slider-fill" style:width="{heatIdx * 50}%"></div>
        </div>
        <div class="slider-thumb" style:left="{heatIdx * 50}%">
          <span>{heatSteps[heatIdx].icon}</span>
        </div>
      </div>

      <div class="heat-ticks">
        {#each heatSteps as step, i}
          <button
            type="button"
            class="tick-lbl"
            class:active={heatIdx === i}
            onclick={() => setHeatByIndex(i)}
          >
            {step.label}
          </button>
        {/each}
      </div>
    </div>

    <!-- Primary CTA -->
    <button
      type="button"
      class="primary-cta"
      onclick={() => { haptic('medium'); onStartPrimary(); }}
    >
      {#if mode === 'online'}
        <span>НАЙТИ ИГРОКА 1v1</span>
        <span>⚡</span>
      {:else}
        <span>ИГРАТЬ</span>
        <span>⚡</span>
      {/if}
    </button>
  </div>
</section>

<!-- FULL-BLEED TRANSLUCENT 15-DECK PICKER OVERLAY -->
{#if drawerOpen}
  <div class="deck-overlay" role="dialog" aria-modal="true" aria-label="Выбор колоды">
    <div class="overlay-head">
      <button type="button" class="glass-pill mini-pill" onclick={() => (drawerOpen = false)}>
        ← Назад
      </button>
      <h2 class="overlay-title">КОЛОДЫ · {decks.length}</h2>
      <span style="width:74px"></span>
    </div>

    <input
      type="search"
      class="glass-input"
      placeholder="Поиск колоды..."
      bind:value={deckSearch}
    />

    <div class="deck-list">
      {#each filteredDecks as d}
        {@const realIdx = decks.findIndex((x) => x.key === d.key)}
        <button
          type="button"
          class="deck-row"
          class:selected={realIdx === selectedDeckIndex}
          onclick={() => pickDeck(realIdx)}
        >
          <div class="deck-row-left">
            <span class="deck-row-emoji">{d.emoji}</span>
            <div>
              <div class="deck-row-title">
                {d.title}
                {#if d.vip}
                  <span class="vip-tag">{isVip ? 'VIP ✓' : '🔒 VIP'}</span>
                {/if}
              </div>
              <div class="deck-row-sub tabular">{d.total_count} заданий</div>
            </div>
          </div>
          <span class="deck-row-chev">›</span>
        </button>
      {/each}
    </div>
  </div>
{/if}

<style>
  .hub {
    flex: 1;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    gap: 8px;
    min-height: 100%;
  }

  .hub-top {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 7px;
  }

  .live-dot {
    display: inline-block;
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: #38ef7d;
    margin-left: 4px;
    box-shadow: 0 0 8px #38ef7d;
  }

  .green-dot {
    width: 7px;
    height: 7px;
    border-radius: 50%;
    background: #38ef7d;
    box-shadow: 0 0 10px #38ef7d;
    animation: pulseDot 1.8s ease-in-out infinite;
  }

  @keyframes pulseDot {
    0%, 100% { transform: scale(1); opacity: 1; }
    50% { transform: scale(1.35); opacity: 0.7; }
  }

  .status-row {
    display: flex;
    align-items: center;
    justify-content: center;
    flex-wrap: wrap;
    gap: 6px;
  }

  .mini-pill {
    min-height: 32px;
    padding: 0 12px;
    font-size: 12px;
  }

  .hero-stage {
    position: relative;
    flex: 1;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    min-height: 210px;
  }

  .deco-star {
    position: absolute;
    width: 28px;
    height: 28px;
    opacity: 0.9;
    pointer-events: none;
  }

  .star-tl {
    top: 6px;
    left: 16px;
    transform: rotate(-8deg);
  }

  .star-br {
    bottom: 14px;
    right: 18px;
    width: 24px;
    height: 24px;
    transform: rotate(10deg);
  }

  .spark-wordmark {
    margin: 0;
    font-family: var(--font-display);
    font-size: clamp(44px, 13.5vw, 60px);
    font-weight: 900;
    letter-spacing: -0.04em;
    color: #141417;
    line-height: 0.92;
    user-select: none;
    pointer-events: none;
    margin-bottom: -24px;
    z-index: 1;
  }

  .mascot-wrap {
    position: relative;
    z-index: 2;
  }

  .hub-controls {
    display: flex;
    flex-direction: column;
    gap: 12px;
  }

  .deck-carousel {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
  }

  .arrow-btn {
    flex-shrink: 0;
    width: 36px;
    height: 36px;
    border-radius: 50%;
    border: 1px solid var(--glass-border);
    background: var(--glass);
    backdrop-filter: blur(12px);
    color: #fff;
    font-size: 20px;
    line-height: 1;
    display: grid;
    place-items: center;
    cursor: pointer;
  }

  .arrow-btn:active {
    transform: scale(0.88);
  }

  .deck-pill {
    flex: 1;
    min-width: 0;
    height: 38px;
    padding: 0 14px;
    border-radius: 999px;
    border: 1px solid var(--glass-border);
    background: var(--glass);
    backdrop-filter: blur(16px);
    color: #fff;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 5px;
    font-family: var(--font-ui);
    font-size: 13px;
    font-weight: 800;
    cursor: pointer;
  }

  .deck-name {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .deck-meta {
    flex-shrink: 0;
    opacity: 0.78;
    font-size: 12px;
  }

  /* Custom Touch Heat Slider */
  .heat-slider-wrap {
    display: flex;
    flex-direction: column;
    gap: 6px;
    padding: 0 6px;
  }

  .heat-label-row {
    text-align: center;
    font-size: 13px;
    font-weight: 700;
    text-shadow: 0 1px 6px rgba(0, 0, 0, 0.2);
  }

  .custom-slider {
    position: relative;
    height: 34px;
    margin: 0 14px;
    display: flex;
    align-items: center;
    cursor: pointer;
    touch-action: none;
  }

  .slider-rail {
    width: 100%;
    height: 8px;
    border-radius: 999px;
    background: rgba(255, 255, 255, 0.42);
    overflow: hidden;
  }

  .slider-fill {
    height: 100%;
    border-radius: 999px;
    background: #ffffff;
    transition: width 220ms var(--ease-out-expo);
  }

  .slider-thumb {
    position: absolute;
    top: 50%;
    width: 32px;
    height: 32px;
    border-radius: 50%;
    background: var(--accent);
    border: 2.5px solid #141417;
    transform: translate(-50%, -50%);
    display: grid;
    place-items: center;
    font-size: 15px;
    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.32);
    transition: left 220ms var(--spring-snappy);
    pointer-events: none;
  }

  .heat-ticks {
    display: flex;
    justify-content: space-between;
  }

  .tick-lbl {
    border: none;
    background: transparent;
    color: rgba(255, 255, 255, 0.74);
    font-family: var(--font-ui);
    font-size: 11px;
    font-weight: 700;
    cursor: pointer;
    padding: 0 2px;
  }

  .tick-lbl.active {
    color: #fff;
    font-weight: 800;
  }

  .deck-overlay {
    position: fixed;
    inset: 0;
    z-index: 70;
    background: rgba(16, 10, 12, 0.86);
    backdrop-filter: blur(26px);
    -webkit-backdrop-filter: blur(26px);
    padding: calc(var(--safe-top) + 14px) 16px calc(var(--safe-bottom) + 24px);
    display: flex;
    flex-direction: column;
    gap: 12px;
    animation: viewPop 220ms var(--ease-out-expo) both;
  }

  .overlay-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }

  .overlay-title {
    margin: 0;
    font-family: var(--font-display);
    font-size: 15px;
    font-weight: 800;
  }

  .deck-list {
    flex: 1;
    overflow-y: auto;
    display: flex;
    flex-direction: column;
  }

  .deck-row {
    width: 100%;
    border: none;
    border-bottom: 1px solid rgba(255, 255, 255, 0.12);
    background: transparent;
    color: #fff;
    padding: 13px 4px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    text-align: left;
    cursor: pointer;
  }

  .deck-row.selected {
    color: var(--accent);
  }

  .deck-row-left {
    display: flex;
    align-items: center;
    gap: 12px;
  }

  .deck-row-emoji {
    font-size: 22px;
  }

  .deck-row-title {
    font-size: 14.5px;
    font-weight: 800;
    display: flex;
    align-items: center;
    gap: 8px;
  }

  .deck-row-sub {
    font-size: 12px;
    opacity: 0.68;
    margin-top: 2px;
  }

  .vip-tag {
    font-size: 10.5px;
    padding: 2px 7px;
    border-radius: 999px;
    background: rgba(232, 255, 71, 0.2);
    color: var(--accent);
  }

  .deck-row-chev {
    font-size: 20px;
    opacity: 0.5;
  }
</style>
