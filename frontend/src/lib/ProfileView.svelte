<script>
  import { onMount } from 'svelte';
  import SparkMascot from './SparkMascot.svelte';
  import { apiGet, apiPost, haptic, payStars, shareTelegramLink } from './api.js';

  let {
    profile,
    heat = 'medium',
    mood = 'default',
    initialPane = 'me',
    onMoodChange,
    onProfileUpdate,
    onFx,
    onToast
  } = $props();

  let pane = $state('me');
  $effect(() => {
    if (initialPane) pane = initialPane;
  });

  let league = $state([]);
  let wheelAngle = $state(0);
  let spinning = $state(false);

  const moods = [
    { key: 'default', color: '#FF5B2E', label: 'Оригинал' },
    { key: 'aurora', color: '#0F9D8A', label: 'Аврора' },
    { key: 'sunset', color: '#FF785A', label: 'Закат' },
    { key: 'berry', color: '#9B23EA', label: 'Ягода' },
    { key: 'obsidian', color: '#22222B', label: 'Ночь' }
  ];

  const prizes = [25, 50, 75, 100, 150, 200, 250, 40];
  const vipPlans = [
    { id: 'day', name: 'Вечер VIP', price: '25 ⭐', sub: '24 часа 18+' },
    { id: 'month', name: 'Месяц VIP', price: '188 ⭐', sub: 'Хит · Все колоды' },
    { id: 'halfyear', name: '6 месяцев', price: '999 ⭐', sub: 'Выгода 12%' },
    { id: 'year', name: 'Год VIP', price: '1499 ⭐', sub: 'Максимум' }
  ];
  const coinPacks = [
    { id: 'coins_500', label: '500 🪙', price: '10 ⭐' },
    { id: 'coins_1500', label: '1 500 🪙', price: '30 ⭐' },
    { id: 'coins_5000', label: '5 000 🪙', price: '100 ⭐' },
    { id: 'coins_12000', label: '12 000 🪙', price: '240 ⭐' }
  ];

  onMount(async () => {
    try {
      const res = await apiGet('/api/league');
      if (res?.items) league = res.items;
    } catch {}
  });

  async function spinWheel(extraPaid = false) {
    if (spinning) return;
    if (extraPaid) {
      const paid = await payStars('wheel_extra', profile.user_id, onToast);
      if (!paid) return;
    }
    haptic('medium');
    spinning = true;
    let sector = Math.floor(Math.random() * prizes.length);
    let reward = prizes[sector];

    try {
      const res = await apiPost('/api/wheel', {
        user_id: profile.user_id,
        name: profile.name,
        extra_paid: extraPaid
      });
      if (!res.ok) {
        spinning = false;
        onToast?.(res.error || 'Спин уже использован сегодня');
        return;
      }
      sector = res.sector_index ?? sector;
      reward = res.prize ?? reward;
      if (res.profile) onProfileUpdate?.(res.profile);
    } catch {}

    const sectorCenter = sector * 45 + 22.5;
    const currentMod = ((wheelAngle % 360) + 360) % 360;
    const delta = (360 - sectorCenter - currentMod + 360) % 360;
    wheelAngle += 1440 + delta;

    setTimeout(() => {
      spinning = false;
      haptic('success');
      onFx?.(`🎰 +${reward} 🪙`);
    }, 2600);
  }

  async function buyPlan(planId) {
    const ok = await payStars(planId, profile.user_id, onToast);
    if (ok) {
      onFx?.('⚡ АКТИВИРОВАНО!');
    }
  }

  function inviteFriends() {
    haptic('light');
    const url = `${location.origin}?ref=${profile.user_id}`;
    shareTelegramLink(url, '⚡ Залетай в SPARK 18+ — Правда или Действие и Арена 1v1! Тебе +100 SCoins.');
  }

  let xpProgress = $derived(Math.min(100, (profile.xp % 100) || 12));
</script>

<section class="profile view-enter">
  <div class="seg-track" style="align-self:center;">
    <button type="button" class="seg-btn" class:active={pane === 'me'} onclick={() => { haptic('light'); pane = 'me'; }}>
      Профиль
    </button>
    <button type="button" class="seg-btn" class:active={pane === 'shop'} onclick={() => { haptic('light'); pane = 'shop'; }}>
      Магазин
    </button>
    <button type="button" class="seg-btn" class:active={pane === 'league'} onclick={() => { haptic('light'); pane = 'league'; }}>
      Лига
    </button>
  </div>

  <!-- PANE 1: PROFILE -->
  {#if pane === 'me'}
    <div class="me-stage">
      <SparkMascot {heat} size={104} />

      <div class="me-name-block">
        <h2 class="display-title me-name">{profile.name} · Ур. {profile.level}</h2>
        <div class="xp-bar">
          <div class="xp-fill" style:width="{xpProgress}%"></div>
        </div>
        <!-- Compact Single Row of 2 Achievement Badges -->
        <div class="badges-row">
          {#each (profile.badges || ['Искра', 'Топ-Игрок']).slice(0, 2) as b}
            <span class="glass-pill mini accent">✦ {b}</span>
          {/each}
        </div>
      </div>

      <!-- 3 Translucent Stat Pills -->
      <div class="stats-row tabular">
        <div class="stat-pill">
          <strong>{profile.completed}</strong>
          <span>Карт</span>
        </div>
        <div class="stat-pill">
          <strong>{profile.streak}</strong>
          <span>Стрик</span>
        </div>
        <div class="stat-pill">
          <strong>#{profile.rank}</strong>
          <span>Топ</span>
        </div>
      </div>

      <!-- 5 Theme Color Dots -->
      <div class="mood-picker">
        <span class="mood-lbl">Вайб-тема</span>
        <div class="mood-dots">
          {#each moods as m}
            <button
              type="button"
              class="mood-dot"
              class:active={mood === m.key}
              style:background={m.color}
              aria-label={m.label}
              onclick={() => { haptic('selection'); onMoodChange(m.key); }}
            ></button>
          {/each}
        </div>
      </div>

      <button type="button" class="primary-cta" onclick={inviteFriends}>
        Пригласить друзей · +100 🪙
      </button>
    </div>

  <!-- PANE 2: SHOP & FORTUNE WHEEL & VIP -->
  {:else if pane === 'shop'}
    <div class="shop-stage">
      <div class="balance-row">
        <span class="glass-pill accent tabular">🪙 {profile.score} SCoins</span>
        <span class="glass-pill mini">{profile.vip ? 'VIP 18+ Активен ✓' : 'Обычный доступ'}</span>
      </div>

      <!-- Neo-Pop Fortune Wheel -->
      <div class="wheel-box">
        <div class="wheel-ptr">▼</div>
        <div class="wheel-disc" style:transform="rotate({wheelAngle}deg)">
          {#each prizes as p, i}
            <span class="wheel-num" style="transform: rotate({i * 45 + 22.5}deg) translateY(-60px);">
              {p}
            </span>
          {/each}
        </div>
        <div class="wheel-btns">
          <button type="button" class="primary-cta lime" onclick={() => spinWheel(false)} disabled={spinning}>
            {spinning ? 'КРУТИМ...' : 'КРУТИТЬ БЕСПЛАТНО'}
          </button>
          <button type="button" class="glass-pill mini" onclick={() => spinWheel(true)} disabled={spinning}>
            Ещё спин · 9 ⭐
          </button>
        </div>
      </div>

      <!-- VIP 18+ Plans -->
      <div class="plans-grid">
        {#each vipPlans as vp}
          <button type="button" class="plan-pill" onclick={() => buyPlan(vp.id)}>
            <strong>{vp.name}</strong>
            <span class="plan-price">{vp.price}</span>
            <small>{vp.sub}</small>
          </button>
        {/each}
      </div>

      <!-- SCoins Packs -->
      <div class="packs-row">
        {#each coinPacks as cp}
          <button type="button" class="glass-pill mini" onclick={() => buyPlan(cp.id)}>
            {cp.label} · {cp.price}
          </button>
        {/each}
      </div>
    </div>

  <!-- PANE 3: LEAGUE TOP-15 -->
  {:else if pane === 'league'}
    <div class="league-list">
      {#if league.length === 0}
        <p style="text-align:center;opacity:0.8;">Загружаем таблицу лидеров...</p>
      {:else}
        {#each league as row}
          <div class="league-row tabular">
            <span class="rank">#{row.rank}</span>
            <span class="lname">{row.name} {row.vip ? '⚡' : ''}</span>
            <span class="lscore">{row.score} 🪙</span>
          </div>
        {/each}
      {/if}
    </div>
  {/if}
</section>

<style>
  .profile {
    flex: 1;
    display: flex;
    flex-direction: column;
    gap: 14px;
  }

  .me-stage {
    flex: 1;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
  }

  .me-name-block {
    width: 100%;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 8px;
  }

  .me-name {
    font-size: 20px;
    text-align: center;
  }

  .xp-bar {
    width: 80%;
    height: 10px;
    border-radius: 999px;
    background: rgba(18, 12, 14, 0.36);
    overflow: hidden;
  }

  .xp-fill {
    height: 100%;
    border-radius: 999px;
    background: var(--accent);
    transition: width 400ms var(--ease-out-expo);
  }

  .badges-row {
    display: flex;
    gap: 8px;
    justify-content: center;
  }

  .mini {
    min-height: 32px;
    padding: 0 12px;
    font-size: 12px;
  }

  .stats-row {
    width: 100%;
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 8px;
  }

  .stat-pill {
    padding: 12px 8px;
    border-radius: 20px;
    background: rgba(255, 255, 255, 0.16);
    border: 1px solid rgba(255, 255, 255, 0.22);
    backdrop-filter: blur(12px);
    text-align: center;
    display: flex;
    flex-direction: column;
    gap: 2px;
  }

  .stat-pill strong {
    font-family: var(--font-display);
    font-size: 20px;
  }

  .stat-pill span {
    font-size: 11.5px;
    opacity: 0.78;
    font-weight: 700;
  }

  .mood-picker {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 8px;
  }

  .mood-lbl {
    font-size: 12px;
    font-weight: 800;
    opacity: 0.8;
  }

  .mood-dots {
    display: flex;
    gap: 12px;
  }

  .mood-dot {
    width: 30px;
    height: 30px;
    border-radius: 50%;
    border: 3px solid rgba(255, 255, 255, 0.5);
    cursor: pointer;
    transition: transform 160ms var(--spring-snappy), border-color 160ms;
  }

  .mood-dot.active {
    transform: scale(1.22);
    border-color: #ffffff;
    box-shadow: 0 0 0 3px #141417;
  }

  /* Shop & Wheel */
  .shop-stage {
    display: flex;
    flex-direction: column;
    gap: 14px;
    align-items: center;
  }

  .balance-row {
    display: flex;
    gap: 8px;
    justify-content: center;
  }

  .wheel-box {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 10px;
    width: 100%;
  }

  .wheel-ptr {
    font-size: 20px;
    color: var(--accent);
    text-shadow: 0 2px 0 #141417;
    margin-bottom: -14px;
    z-index: 2;
  }

  .wheel-disc {
    position: relative;
    width: 176px;
    height: 176px;
    border-radius: 50%;
    border: 5px solid #141417;
    background: conic-gradient(
      #e8ff47 0deg 45deg,
      #ffffff 45deg 90deg,
      #ff9f1c 90deg 135deg,
      #22c7b8 135deg 180deg,
      #e8ff47 180deg 225deg,
      #ff4d8d 225deg 270deg,
      #ffffff 270deg 315deg,
      #9b23ea 315deg 360deg
    );
    display: grid;
    place-items: center;
    transition: transform 2.6s cubic-bezier(0.12, 0.88, 0.16, 1);
    box-shadow: 0 14px 30px rgba(0, 0, 0, 0.28);
  }

  .wheel-num {
    position: absolute;
    font-family: var(--font-display);
    font-size: 11px;
    font-weight: 900;
    color: #141417;
  }

  .wheel-btns {
    width: 100%;
    display: flex;
    flex-direction: column;
    gap: 8px;
    align-items: center;
  }

  .plans-grid {
    width: 100%;
    display: grid;
    grid-template-columns: repeat(2, 1fr);
    gap: 8px;
  }

  .plan-pill {
    padding: 12px;
    border-radius: 20px;
    border: 1px solid rgba(255, 255, 255, 0.26);
    background: rgba(18, 12, 14, 0.34);
    backdrop-filter: blur(12px);
    color: #fff;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 2px;
    cursor: pointer;
  }

  .plan-price {
    font-family: var(--font-display);
    font-size: 16px;
    color: var(--accent);
  }

  .plan-pill small {
    font-size: 11px;
    opacity: 0.75;
  }

  .packs-row {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 6px;
  }

  .league-list {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }

  .league-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 12px 16px;
    border-radius: 18px;
    background: rgba(255, 255, 255, 0.16);
    border: 1px solid rgba(255, 255, 255, 0.2);
    font-weight: 800;
  }

  .rank { color: var(--accent); width: 34px; }
  .lname { flex: 1; }
  .lscore { color: #fff; }
</style>
