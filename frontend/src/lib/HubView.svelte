<script>
  import SparkMascot from './SparkMascot.svelte';
  import { haptic } from './api.js';

  let {
    mode = 'online',
    heat = 'medium',
    decks = [],
    selectedDeckIndex = 0,
    onlineCount = 2480,
    players = ['Игрок 1', 'Игрок 2'],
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
    { key: 'light', label: 'Лёгкий', badge: '❄️ Лёгкий' },
    { key: 'medium', label: 'Средний', badge: '⚡ Средний' },
    { key: 'hardcore', label: 'Хардкор 18+', badge: '🔥 Хардкор 18+' }
  ];

  let heatIdx = $derived(
    heat === 'light' ? 0 : heat === 'hardcore' ? 2 : 1
  );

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

  function handleSliderInput(e) {
    const val = Number(e.target.value);
    const next = heatSteps[val]?.key || 'medium';
    if (next !== heat) {
      haptic('selection');
      onHeatChange(next);
    }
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

    <!-- Context status pill right below toggle -->
    {#if mode === 'online'}
      <div class="status-row">
        <span class="glass-pill mini-pill tabular">
          <span class="green-dot"></span>
          {onlineCount.toLocaleString('ru-RU')} в сети
        </span>
      </div>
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

  <!-- HERO STAGE: GIANT SPARK WORDMARK + PROCEDURAL RIGGED MASCOT -->
  <div class="hero-stage">
    <h1 class="spark-wordmark" aria-label="SPARK">SPARK</h1>
    <div class="mascot-wrap">
      <SparkMascot {heat} size={208} onPoke={onSparkPoke} />
    </div>
  </div>

  <!-- BOTTOM CONTROLS STACK (ZERO BOXES) -->
  <div class="hub-controls">
    <!-- Carousel Deck Picker (< ✨ Флирт и химия · 15 колод ▾ >) -->
    <div class="deck-carousel">
      <button type="button" class="arrow-btn" onclick={prevDeck} aria-label="Предыдущая колода">
        ‹
      </button>
      <button
        type="button"
        class="deck-pill"
        onclick={() => { haptic('light'); drawerOpen = true; }}
      >
        <span class="deck-name">
          {currentDeck.emoji} {currentDeck.title}
          {#if currentDeck.vip && !isVip}🔒{/if}
        </span>
        <span class="deck-meta">· {decks.length || 15} колод ▾</span>
      </button>
      <button type="button" class="arrow-btn" onclick={nextDeck} aria-label="Следующая колода">
        ›
      </button>
    </div>

    <!-- Dynamic 3-State Heat Slider -->
    <div class="heat-slider-wrap">
      <div class="heat-label-row">
        <span class="heat-title">Жёсткость: <strong>{heatSteps[heatIdx].badge}</strong></span>
      </div>
      <div class="slider-track-box">
        <input
          type="range"
          min="0"
          max="2"
          step="1"
          value={heatIdx}
          oninput={handleSliderInput}
          class="heat-range"
          aria-label="Уровень жёсткости"
        />
        <div class="heat-ticks">
          {#each heatSteps as step, i}
            <button
              type="button"
              class="tick-lbl"
              class:active={heatIdx === i}
              onclick={() => { haptic('selection'); onHeatChange(step.key); }}
            >
              {step.label}
            </button>
          {/each}
        </div>
      </div>
    </div>

    <!-- Primary Full-Width CTA -->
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
    gap: 10px;
  }

  .hub-top {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 8px;
  }

  .live-dot {
    display: inline-block;
    width: 7px;
    height: 7px;
    border-radius: 50%;
    background: #38ef7d;
    margin-left: 4px;
    box-shadow: 0 0 8px #38ef7d;
  }

  .green-dot {
    width: 8px;
    height: 8px;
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
    gap: 8px;
  }

  .mini-pill {
    min-height: 34px;
    padding: 0 13px;
    font-size: 12.5px;
  }

  .hero-stage {
    position: relative;
    display: grid;
    place-items: center;
    margin: 4px 0;
    min-height: 230px;
  }

  .spark-wordmark {
    position: absolute;
    top: 2px;
    margin: 0;
    font-family: var(--font-display);
    font-size: clamp(56px, 17vw, 78px);
    font-weight: 900;
    letter-spacing: -0.04em;
    color: #141417;
    line-height: 0.9;
    user-select: none;
    pointer-events: none;
    opacity: 0.94;
  }

  .mascot-wrap {
    position: relative;
    z-index: 2;
    margin-top: 28px;
  }

  .hub-controls {
    display: flex;
    flex-direction: column;
    gap: 14px;
  }

  .deck-carousel {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
  }

  .arrow-btn {
    width: 38px;
    height: 38px;
    border-radius: 50%;
    border: 1px solid var(--glass-border);
    background: var(--glass);
    backdrop-filter: blur(12px);
    color: #fff;
    font-size: 22px;
    line-height: 1;
    display: grid;
    place-items: center;
    cursor: pointer;
    transition: transform 120ms;
  }

  .arrow-btn:active {
    transform: scale(0.88);
  }

  .deck-pill {
    flex: 1;
    max-width: 310px;
    min-height: 42px;
    padding: 0 14px;
    border-radius: 999px;
    border: 1px solid var(--glass-border);
    background: var(--glass);
    backdrop-filter: blur(16px);
    color: #fff;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    font-family: var(--font-ui);
    font-size: 13.5px;
    font-weight: 800;
    cursor: pointer;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .deck-meta {
    opacity: 0.78;
    font-weight: 700;
    font-size: 12px;
  }

  .heat-slider-wrap {
    display: flex;
    flex-direction: column;
    gap: 8px;
    padding: 0 4px;
  }

  .heat-label-row {
    text-align: center;
    font-size: 13.5px;
    font-weight: 700;
    text-shadow: 0 1px 8px rgba(0, 0, 0, 0.25);
  }

  .slider-track-box {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }

  .heat-range {
    -webkit-appearance: none;
    appearance: none;
    width: 100%;
    height: 10px;
    border-radius: 999px;
    background: rgba(255, 255, 255, 0.88);
    outline: none;
    box-shadow: 0 4px 14px rgba(0, 0, 0, 0.2);
  }

  .heat-range::-webkit-slider-thumb {
    -webkit-appearance: none;
    appearance: none;
    width: 30px;
    height: 30px;
    border-radius: 50%;
    background: var(--accent);
    border: 3px solid #141417;
    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.35);
    cursor: pointer;
    transition: transform 150ms cubic-bezier(0.34, 1.56, 0.64, 1);
  }

  .heat-range::-webkit-slider-thumb:active {
    transform: scale(1.2);
  }

  .heat-ticks {
    display: flex;
    justify-content: space-between;
  }

  .tick-lbl {
    border: none;
    background: transparent;
    color: rgba(255, 255, 255, 0.72);
    font-family: var(--font-ui);
    font-size: 11.5px;
    font-weight: 700;
    cursor: pointer;
    padding: 2px 4px;
  }

  .tick-lbl.active {
    color: #fff;
    font-weight: 800;
  }

  /* Full-bleed translucent deck overlay */
  .deck-overlay {
    position: fixed;
    inset: 0;
    z-index: 70;
    background: rgba(16, 10, 12, 0.82);
    backdrop-filter: blur(26px);
    -webkit-backdrop-filter: blur(26px);
    padding: calc(var(--safe-top) + 14px) 16px calc(var(--safe-bottom) + 24px);
    display: flex;
    flex-direction: column;
    gap: 12px;
    animation: viewPop 240ms var(--ease-out-expo) both;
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
    padding: 14px 4px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    text-align: left;
    cursor: pointer;
    transition: background 140ms;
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
    font-size: 24px;
  }

  .deck-row-title {
    font-size: 15px;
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
    font-size: 11px;
    padding: 2px 7px;
    border-radius: 999px;
    background: rgba(232, 255, 71, 0.2);
    color: var(--accent);
  }

  .deck-row-chev {
    font-size: 22px;
    opacity: 0.5;
  }
</style>
