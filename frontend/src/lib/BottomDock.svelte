<script>
  import { haptic } from './api.js';

  let { activeTab = 'hub', onSelect } = $props();

  function pick(tab) {
    haptic(tab === 'hub' ? 'medium' : 'light');
    onSelect(tab);
  }
</script>

<nav class="dock-wrap" aria-label="Навигация">
  <div class="dock">
    <button
      type="button"
      class="dock-item"
      class:active={activeTab === 'arena'}
      onclick={() => pick('arena')}
    >
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <rect x="2" y="6" width="20" height="12" rx="4" />
        <path d="M6 12h4M8 10v4" />
        <circle cx="15.5" cy="11" r="1" fill="currentColor" />
        <circle cx="17.5" cy="13" r="1" fill="currentColor" />
      </svg>
      <span>Арена</span>
    </button>

    <button
      type="button"
      class="dock-item"
      class:active={activeTab === 'rooms'}
      onclick={() => pick('rooms')}
    >
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <circle cx="9" cy="9" r="3.5" />
        <path d="M3 19a6 6 0 0 1 12 0" />
        <circle cx="17" cy="10" r="2.5" />
        <path d="M16 19a4 4 0 0 1 5 0" />
      </svg>
      <span>Комнаты</span>
    </button>

    <!-- CENTERED SPARK MASCOT HUB BUTTON -->
    <button
      type="button"
      class="dock-hub"
      class:active={activeTab === 'hub'}
      onclick={() => pick('hub')}
      aria-label="Главная SPARK"
    >
      <svg viewBox="0 0 64 64" class="dock-spark-svg">
        <path
          d="M32 4 L37 14 L48 8 L47 19 L59 19 L52 28 L61 34 L52 40 L58 50 L46 49 L47 60 L37 53 L32 62 L27 53 L17 60 L18 49 L6 50 L12 40 L3 34 L12 28 L5 19 L17 19 L16 8 L27 14 Z"
          fill="var(--spark-fill)"
          stroke="#141417"
          stroke-width="3"
          stroke-linejoin="round"
        />
        <ellipse cx="26" cy="30" rx="3.4" ry="4.6" fill="#141417" />
        <ellipse cx="38" cy="30" rx="3.4" ry="4.6" fill="#141417" />
        <circle cx="25" cy="28.5" r="1.2" fill="#fff" />
        <circle cx="37" cy="28.5" r="1.2" fill="#fff" />
        <path d="M24 38 Q32 45 40 38" fill="none" stroke="#141417" stroke-width="3" stroke-linecap="round" />
      </svg>
    </button>

    <button
      type="button"
      class="dock-item"
      class:active={activeTab === 'wall'}
      onclick={() => pick('wall')}
    >
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
      </svg>
      <span>Стена</span>
    </button>

    <button
      type="button"
      class="dock-item"
      class:active={activeTab === 'profile'}
      onclick={() => pick('profile')}
    >
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
        <circle cx="12" cy="7" r="4" />
      </svg>
      <span>Профиль</span>
    </button>
  </div>
</nav>

<style>
  .dock-wrap {
    position: fixed;
    left: 0;
    right: 0;
    bottom: 0;
    z-index: 50;
    display: flex;
    justify-content: center;
    padding: 0 14px calc(var(--safe-bottom) + 10px);
    pointer-events: none;
  }

  .dock {
    pointer-events: auto;
    width: 100%;
    max-width: 448px;
    height: 66px;
    padding: 0 10px;
    border-radius: 999px;
    background: var(--glass-strong);
    backdrop-filter: blur(22px);
    -webkit-backdrop-filter: blur(22px);
    border: 1px solid rgba(255, 255, 255, 0.22);
    box-shadow: 0 16px 40px rgba(0, 0, 0, 0.34);
    display: grid;
    grid-template-columns: 1fr 1fr 72px 1fr 1fr;
    align-items: center;
  }

  .dock-item {
    border: none;
    background: transparent;
    color: rgba(255, 255, 255, 0.68);
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 3px;
    min-height: 48px;
    cursor: pointer;
    font-family: var(--font-ui);
    font-size: 11px;
    font-weight: 700;
    transition: color 160ms, transform 150ms cubic-bezier(0.34, 1.56, 0.64, 1);
  }

  .dock-item svg {
    width: 21px;
    height: 21px;
  }

  .dock-item.active {
    color: var(--accent);
    transform: translateY(-2px);
  }

  .dock-item:active {
    transform: scale(0.9);
  }

  .dock-hub {
    position: relative;
    top: -12px;
    width: 66px;
    height: 66px;
    margin: 0 auto;
    border-radius: 50%;
    border: 3px solid rgba(255, 255, 255, 0.35);
    background: rgba(20, 14, 16, 0.72);
    backdrop-filter: blur(12px);
    display: grid;
    place-items: center;
    cursor: pointer;
    box-shadow: 0 10px 26px rgba(0, 0, 0, 0.35);
    transition: transform 220ms cubic-bezier(0.34, 1.56, 0.64, 1), border-color 220ms;
  }

  .dock-hub.active {
    transform: scale(1.09);
    border-color: var(--accent);
    box-shadow: 0 12px 30px rgba(232, 255, 71, 0.32);
  }

  .dock-hub:active {
    transform: scale(0.92);
  }

  .dock-spark-svg {
    width: 54px;
    height: 54px;
  }
</style>
