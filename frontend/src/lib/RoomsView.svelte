<script>
  import SparkMascot from './SparkMascot.svelte';
  import { apiGet, apiPost, haptic } from './api.js';

  let {
    userId = 1001,
    userName = 'Игрок',
    heat = 'medium',
    deckKey = 'mix',
    onlineCount = 2480,
    room = null,
    onRoomJoined,
    onShareRoom,
    onLeaveRoom,
    onOpenArena,
    onToast
  } = $props();

  let searching = $state(false);
  let joinCode = $state('');
  let pollTimer = null;

  async function toggleMatchmaking() {
    haptic('medium');
    if (searching) {
      searching = false;
      clearInterval(pollTimer);
      apiPost('/api/match/leave', { user_id: userId, name: userName }).catch(() => {});
      return;
    }

    searching = true;
    try {
      const res = await apiPost('/api/match/join', {
        user_id: userId,
        name: userName,
        heat,
        deck: deckKey
      });
      if (res.matched && res.code) {
        searching = false;
        onToast?.(`⚡ Соперник найден: ${res.opponent}!`);
        onRoomJoined?.(res.code);
        return;
      }
      pollTimer = setInterval(async () => {
        try {
          const st = await apiGet(`/api/match/status?user_id=${userId}`);
          if (st.matched && st.code) {
            clearInterval(pollTimer);
            searching = false;
            haptic('success');
            onToast?.(`⚡ Соперник найден: ${st.opponent}!`);
            onRoomJoined?.(st.code);
          }
        } catch {}
      }, 2000);
    } catch {
      onToast?.('Поиск активен — можно также создать комнату по коду');
    }
  }

  async function createPrivateRoom() {
    haptic('medium');
    try {
      const res = await apiPost('/api/room/create', {
        user_id: userId,
        name: userName,
        heat,
        deck: deckKey
      });
      if (res.ok && res.room) {
        onRoomJoined?.(res.room.code, res.room);
      }
    } catch {
      const code = Math.random().toString(16).slice(2, 6).toUpperCase();
      onRoomJoined?.(code, { code, players: [{ user_id: userId, name: userName }] });
    }
  }

  async function joinPrivateRoom() {
    const clean = joinCode.trim().toUpperCase();
    if (clean.length < 3) return;
    haptic('medium');
    try {
      const res = await apiPost('/api/room/join', {
        code: clean,
        user_id: userId,
        name: userName
      });
      if (res.ok && res.room) {
        joinCode = '';
        onRoomJoined?.(res.room.code, res.room);
      } else {
        onToast?.(res.error || 'Комната не найдена');
      }
    } catch {
      onToast?.('Не удалось подключиться к комнате');
    }
  }
</script>

<section class="rooms view-enter">
  <div class="rooms-head">
    <h2 class="display-title">ОНЛАЙН 1v1</h2>
    <span class="glass-pill mini tabular">
      <span class="dot"></span>
      {onlineCount.toLocaleString('ru-RU')} игроков в сети
    </span>
  </div>

  <!-- RADAR STAGE -->
  <div class="radar-stage">
    <div class="radar-ring r1" class:active={searching}></div>
    <div class="radar-ring r2" class:active={searching}></div>
    <div class="radar-ring r3" class:active={searching}></div>
    <SparkMascot {heat} size={162} scanning={searching} />
  </div>

  {#if room?.code}
    <div class="active-room">
      <div class="room-code-big">КОМНАТА #{room.code}</div>
      <div class="room-btns">
        <button type="button" class="primary-cta lime" onclick={onOpenArena}>В АРЕНУ ⚡</button>
        <div class="row-two">
          <button type="button" class="glass-pill" onclick={onShareRoom}>Позвать друга</button>
          <button type="button" class="glass-pill" onclick={onLeaveRoom}>Выйти</button>
        </div>
      </div>
    </div>
  {:else}
    <div class="rooms-actions">
      <button type="button" class="primary-cta" onclick={toggleMatchmaking}>
        {searching ? 'ОТМЕНИТЬ ПОИСК...' : 'НАЙТИ ИГРОКА 1v1 ⚡'}
      </button>

      <div class="divider-label">или приватная комната с другом</div>

      <button type="button" class="glass-pill full" onclick={createPrivateRoom}>
        + Создать приватную комнату
      </button>

      <div class="join-row">
        <input
          type="text"
          class="glass-input"
          placeholder="Код комнаты (напр. X9K2)"
          maxlength="8"
          bind:value={joinCode}
        />
        <button type="button" class="glass-pill accent" onclick={joinPrivateRoom}>Войти</button>
      </div>
    </div>
  {/if}
</section>

<style>
  .rooms {
    flex: 1;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    align-items: center;
    gap: 14px;
  }

  .rooms-head {
    text-align: center;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 8px;
  }

  .rooms-head h2 {
    font-size: 28px;
    color: #141417;
  }

  .mini {
    min-height: 34px;
    font-size: 12.5px;
  }

  .dot {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: #38ef7d;
    box-shadow: 0 0 8px #38ef7d;
  }

  .radar-stage {
    position: relative;
    width: 240px;
    height: 210px;
    display: grid;
    place-items: center;
  }

  .radar-ring {
    position: absolute;
    border-radius: 50%;
    border: 2px solid rgba(255, 255, 255, 0.28);
    pointer-events: none;
  }

  .r1 { width: 150px; height: 150px; }
  .r2 { width: 205px; height: 205px; }
  .r3 { width: 256px; height: 256px; }

  .radar-ring.active {
    border-color: var(--accent);
    animation: sonar 1.8s ease-out infinite;
  }
  .r2.active { animation-delay: 0.45s; }
  .r3.active { animation-delay: 0.9s; }

  @keyframes sonar {
    0% { transform: scale(0.75); opacity: 0.9; }
    100% { transform: scale(1.22); opacity: 0; }
  }

  .rooms-actions,
  .active-room {
    width: 100%;
    display: flex;
    flex-direction: column;
    gap: 10px;
    align-items: center;
  }

  .divider-label {
    font-size: 12px;
    font-weight: 700;
    opacity: 0.78;
  }

  .full {
    width: 100%;
    min-height: 46px;
  }

  .join-row {
    width: 100%;
    display: flex;
    gap: 8px;
  }

  .room-code-big {
    font-family: var(--font-display);
    font-size: 24px;
    font-weight: 900;
    color: var(--accent);
    text-shadow: 0 2px 0 #141417;
  }

  .room-btns {
    width: 100%;
    display: flex;
    flex-direction: column;
    gap: 10px;
  }

  .row-two {
    display: flex;
    gap: 8px;
    justify-content: center;
  }
</style>
