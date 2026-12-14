<script>
  import { onMount } from 'svelte';
  import BottomDock from './lib/BottomDock.svelte';
  import HubView from './lib/HubView.svelte';
  import PlayFlow from './lib/PlayFlow.svelte';
  import ArenaView from './lib/ArenaView.svelte';
  import RoomsView from './lib/RoomsView.svelte';
  import WallView from './lib/WallView.svelte';
  import ProfileView from './lib/ProfileView.svelte';
  import SparkFx from './lib/SparkFx.svelte';
  import {
    apiGet,
    apiPost,
    connectRoomWs,
    getUser,
    haptic,
    initTelegram,
    shareTelegramLink,
    syncTgColors
  } from './lib/api.js';

  const user = getUser();

  let activeTab = $state('hub'); // 'hub' | 'arena' | 'rooms' | 'wall' | 'profile'
  let playSubview = $state(null); // null | 'turn' | 'card' | 'bottle'
  let profileInitialPane = $state('me');

  let mode = $state('online'); // 'online' | 'offline'
  let heat = $state('medium'); // 'light' | 'medium' | 'hardcore'
  let mood = $state('default');

  let decks = $state([
    { key: 'mix', emoji: '🔥', title: 'Горячий микс', vip: false, total_count: 1746 },
    { key: 'flirt_chemistry', emoji: '🥂', title: 'Флирт и химия', vip: false, total_count: 20 },
    { key: 'classic', emoji: '🎲', title: 'Классика', vip: false, total_count: 168 },
    { key: 'party', emoji: '🎉', title: 'Вечеринка', vip: false, total_count: 173 },
    { key: 'intimate_18', emoji: '🔞', title: 'Интим 18+', vip: true, total_count: 200 },
    { key: 'hardcore', emoji: '💀', title: 'Хардкор 18+', vip: true, total_count: 179 }
  ]);
  let selectedDeckIndex = $state(0);

  let onlineCount = $state(2480);
  let players = $state(['Аня', 'Макс']);
  let newPlayerName = $state('');
  let playersModalOpen = $state(false);
  let onlyCustom = $state(false);

  let profile = $state({
    user_id: user.id,
    name: user.name,
    score: 120,
    xp: 40,
    level: 1,
    streak: 1,
    completed: 0,
    vip: false,
    referrals: 0,
    daily_ready: true,
    wheel_free_ready: true,
    rank: 12,
    badges: ['Искра', 'Топ-Игрок']
  });

  let room = $state(null);
  let wsConn = null;

  let fxBurst = $state(null);
  let toastMsg = $state('');
  let toastTimer = null;

  $effect(() => {
    document.documentElement.dataset.heat = heat;
    document.documentElement.dataset.mood = mood;
    syncTgColors(heat);
  });

  function triggerFx(label = '') {
    fxBurst = { id: Date.now() + Math.random(), label };
  }

  function showToast(msg) {
    toastMsg = msg;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => (toastMsg = ''), 2800);
  }

  function attachRoom(code, initialSnap = null) {
    if (wsConn) {
      try { wsConn.close(); } catch {}
    }
    room = initialSnap || { code, players: [] };
    try {
      wsConn = connectRoomWs(code, (evt) => {
        if (evt.type === 'room_update' && evt.room) {
          room = evt.room;
        }
      });
    } catch {}
  }

  function sendRoomAction(payload) {
    if (wsConn && wsConn.readyState === WebSocket.OPEN) {
      wsConn.send(JSON.stringify(payload));
    }
  }

  function leaveRoom() {
    if (wsConn) {
      try { wsConn.close(); } catch {}
      wsConn = null;
    }
    room = null;
    showToast('Вы вышли из комнаты');
  }

  function shareRoom() {
    if (!room?.code) return;
    const url = `${location.origin}?room=${room.code}`;
    shareTelegramLink(url, `⚡ Залетай в комнату #${room.code} в SPARK 18+ (Арена + Правда или Действие)!`);
  }

  async function claimDaily() {
    haptic('success');
    try {
      const res = await apiPost('/api/bonus', { user_id: user.id, name: user.name });
      if (res.ok) {
        profile = res.profile;
        triggerFx(`🎁 +${res.reward} 🪙`);
      }
    } catch {
      profile = { ...profile, score: profile.score + 50, daily_ready: false };
      triggerFx('🎁 +50 🪙');
    }
  }

  function addPlayer() {
    const clean = newPlayerName.trim();
    if (!clean) return;
    haptic('light');
    players = [...players, clean];
    newPlayerName = '';
  }

  function removePlayer(idx) {
    if (players.length <= 1) return;
    haptic('light');
    players = players.filter((_, i) => i !== idx);
  }

  onMount(async () => {
    initTelegram();
    try {
      const [cats, st, prof] = await Promise.all([
        apiGet('/api/categories'),
        apiGet('/api/stats'),
        apiGet(`/api/profile?user_id=${user.id}&name=${encodeURIComponent(user.name)}`)
      ]);
      if (cats?.categories?.length) {
        decks = [
          { key: 'mix', emoji: '🔥', title: 'Горячий микс', vip: false, total_count: 1746 },
          ...cats.categories
        ];
      }
      if (st?.online) onlineCount = st.online;
      if (prof?.profile) profile = prof.profile;
    } catch {}

    const params = new URLSearchParams(location.search);
    const roomParam = params.get('room');
    if (roomParam) {
      attachRoom(roomParam);
      activeTab = 'arena';
    }
  });

  let currentDeck = $derived(decks[selectedDeckIndex] || decks[0]);
</script>

<!-- 100% FULL-BLEED ANIMATED SUNBURST CANVAS -->
<div class="sunburst-bg" aria-hidden="true">
  <div class="sunburst-rays"></div>
  <div class="sunburst-grain"></div>
</div>

<!-- POP-OUT 3D SPARKS FX LAYER -->
<SparkFx burst={fxBurst} />

<main class="app-shell">
  {#if activeTab === 'hub' && playSubview}
    <PlayFlow
      subview={playSubview}
      {players}
      deckKey={currentDeck?.key || 'mix'}
      deckTitle={currentDeck?.title || 'Горячий микс'}
      {heat}
      userId={profile.user_id}
      userName={profile.name}
      {onlyCustom}
      onBack={() => (playSubview = null)}
      onFx={triggerFx}
      onToast={showToast}
      onProfileUpdate={(p) => (profile = p)}
    />
  {:else if activeTab === 'hub'}
    <HubView
      {mode}
      {heat}
      {decks}
      {selectedDeckIndex}
      {onlineCount}
      {players}
      dailyReady={profile.daily_ready}
      isVip={profile.vip}
      onModeChange={(m) => (mode = m)}
      onHeatChange={(h) => (heat = h)}
      onDeckIndexChange={(i) => (selectedDeckIndex = i)}
      onStartPrimary={() => {
        if (mode === 'online') activeTab = 'rooms';
        else playSubview = 'turn';
      }}
      onOpenBottle={() => (playSubview = 'bottle')}
      onOpenPlayers={() => (playersModalOpen = true)}
      onClaimDaily={claimDaily}
      onSparkPoke={() => triggerFx('⚡ SPARK!')}
      onOpenVip={() => {
        profileInitialPane = 'shop';
        activeTab = 'profile';
      }}
    />
  {:else if activeTab === 'arena'}
    <ArenaView
      {room}
      userId={profile.user_id}
      onRoomAction={sendRoomAction}
      onCreateRoom={() => (activeTab = 'rooms')}
      onShareRoom={shareRoom}
      onLeaveRoom={leaveRoom}
      onFx={triggerFx}
      onToast={showToast}
    />
  {:else if activeTab === 'rooms'}
    <RoomsView
      userId={profile.user_id}
      userName={profile.name}
      {heat}
      deckKey={currentDeck?.key || 'mix'}
      {onlineCount}
      {room}
      onRoomJoined={(code, snap) => {
        attachRoom(code, snap);
        triggerFx(`⚡ #${code}`);
      }}
      onShareRoom={shareRoom}
      onLeaveRoom={leaveRoom}
      onOpenArena={() => (activeTab = 'arena')}
      onToast={showToast}
    />
  {:else if activeTab === 'wall'}
    <WallView
      userId={profile.user_id}
      userName={profile.name}
      {onlyCustom}
      onToggleOnlyCustom={(v) => (onlyCustom = v)}
      onFx={triggerFx}
      onToast={showToast}
    />
  {:else if activeTab === 'profile'}
    <ProfileView
      {profile}
      {heat}
      {mood}
      initialPane={profileInitialPane}
      onMoodChange={(m) => (mood = m)}
      onProfileUpdate={(p) => (profile = p)}
      onFx={triggerFx}
      onToast={showToast}
    />
  {/if}
</main>

<!-- 5-ITEM FROSTED GLASS BOTTOM DOCK WITH CENTERED SPARK MASCOT -->
<BottomDock
  {activeTab}
  onSelect={(t) => {
    playSubview = null;
    if (t === 'profile') profileInitialPane = 'me';
    activeTab = t;
  }}
/>

<!-- PLAYERS ROSTER OVERLAY (OFFLINE MODE) -->
{#if playersModalOpen}
  <div class="players-overlay" role="dialog" aria-modal="true">
    <h3 class="display-title" style="font-size:22px;">ИГРОКИ ЗА СТОЛОМ</h3>
    <div class="players-list">
      {#each players as p, idx}
        <div class="glass-pill player-row">
          <span>{p}</span>
          {#if players.length > 1}
            <button type="button" class="del-btn" onclick={() => removePlayer(idx)}>✕</button>
          {/if}
        </div>
      {/each}
    </div>
    <div class="add-row">
      <input
        type="text"
        class="glass-input"
        placeholder="Имя нового игрока..."
        maxlength="18"
        bind:value={newPlayerName}
        onkeydown={(e) => e.key === 'Enter' && addPlayer()}
      />
      <button type="button" class="glass-pill accent" onclick={addPlayer}>+</button>
    </div>
    <button type="button" class="primary-cta" onclick={() => (playersModalOpen = false)}>ГОТОВО</button>
  </div>
{/if}

{#if toastMsg}
  <div class="toast" role="status">{toastMsg}</div>
{/if}

<style>
  .players-overlay {
    position: fixed;
    inset: 0;
    z-index: 80;
    background: rgba(16, 10, 12, 0.86);
    backdrop-filter: blur(26px);
    padding: 32px 20px;
    display: flex;
    flex-direction: column;
    justify-content: center;
    gap: 14px;
  }

  .players-list {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }

  .player-row {
    gap: 10px;
  }

  .del-btn {
    border: none;
    background: transparent;
    color: #fff;
    font-weight: 900;
    cursor: pointer;
  }

  .add-row {
    display: flex;
    gap: 8px;
  }

  .toast {
    position: fixed;
    top: calc(var(--safe-top) + 16px);
    left: 50%;
    transform: translateX(-50%);
    z-index: 95;
    padding: 10px 18px;
    border-radius: 999px;
    background: #141417;
    color: #e8ff47;
    border: 1px solid rgba(232, 255, 71, 0.35);
    font-size: 13px;
    font-weight: 800;
    box-shadow: 0 12px 28px rgba(0, 0, 0, 0.35);
    animation: viewPop 200ms var(--ease-out-expo) both;
  }
</style>
