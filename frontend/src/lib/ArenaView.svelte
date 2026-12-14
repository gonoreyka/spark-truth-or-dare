<script>
  import { apiGet, haptic } from './api.js';

  let {
    room = null,
    userId = 1001,
    onRoomAction,
    onCreateRoom,
    onShareRoom,
    onLeaveRoom,
    onFx,
    onToast
  } = $props();

  let game = $state('tictac'); // 'tictac' | 'mines' | 'rps' | 'reflex' | 'desire'

  // 1. Tic-Tac-Toe ∞ (vanishing 4th mark)
  let tttBoard = $state(Array(9).fill(null));
  let tttHistX = $state([]);
  let tttHistO = $state([]);
  let tttTurn = $state('X');
  let tttWin = $state(null);

  // 2. Mines 4x4
  let minesBombs = $state(makeBombs());
  let minesRevealed = $state([]);
  let minesTurn = $state(1);
  let minesOver = $state(false);
  let minesShake = $state(false);

  // 3. Rock-Paper-Scissors 1v1
  let rpsP1 = $state(null);
  let rpsP2 = $state(null);
  let rpsStatus = $state('Игрок 1 выбирает жест');
  let rpsShaking = $state(false);

  // 4. Reflex Split-Screen Duel
  let reflexPhase = $state('idle'); // 'idle' | 'wait' | 'go' | 'done'
  let reflexMsg = $state('НАЖМИ СТАРТ');
  let reflexStartTs = 0;
  let reflexTimer = null;

  // 5. Desire 18+ Matches
  let desireCards = $state([
    'Массаж спины с маслом при приглушённом свете',
    'Ночная прогулка вдвоём без телефонов',
    'Повязка на глаза и угадывание прикосновений',
    'Свидание-сюрприз, где один планирует всё',
    'Ролевая встреча в баре, будто вы не знакомы'
  ]);
  let desireIdx = $state(0);
  let desireP1 = $state([]);
  let desireP2 = $state([]);
  let desireStep = $state(1); // 1 -> P1, 2 -> P2, 3 -> Results

  function makeBombs() {
    const arr = Array.from({ length: 16 }, (_, i) => i);
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr.slice(0, 3);
  }

  function checkWin(b, m) {
    const lines = [
      [0, 1, 2], [3, 4, 5], [6, 7, 8],
      [0, 3, 6], [1, 4, 7], [2, 5, 8],
      [0, 4, 8], [2, 4, 6]
    ];
    return lines.some((l) => l.every((i) => b[i] === m));
  }

  function playTtt(idx) {
    if (tttBoard[idx] || tttWin) return;
    haptic('medium');
    if (room?.code) {
      onRoomAction?.({ action: 'ttt_move', cell: idx, player: tttTurn === 'X' ? 'Игрок 1' : 'Игрок 2' });
    }
    const next = [...tttBoard];
    if (tttTurn === 'X') {
      const h = [...tttHistX];
      if (h.length >= 3) next[h.shift()] = null;
      h.push(idx);
      tttHistX = h;
      next[idx] = 'X';
    } else {
      const h = [...tttHistO];
      if (h.length >= 3) next[h.shift()] = null;
      h.push(idx);
      tttHistO = h;
      next[idx] = 'O';
    }
    tttBoard = next;
    if (checkWin(next, tttTurn)) {
      tttWin = tttTurn === 'X' ? '✕ Победил! ○ выполняет Действие' : '○ Победил! ✕ выполняет Действие';
      haptic('success');
      onFx?.('🏆 ПОБЕДА!');
    } else {
      tttTurn = tttTurn === 'X' ? 'O' : 'X';
    }
  }

  function resetTtt() {
    haptic('light');
    tttBoard = Array(9).fill(null);
    tttHistX = [];
    tttHistO = [];
    tttTurn = 'X';
    tttWin = null;
  }

  function pickMine(idx) {
    if (minesOver || minesRevealed.includes(idx)) return;
    minesRevealed = [...minesRevealed, idx];
    if (minesBombs.includes(idx)) {
      minesOver = true;
      minesShake = true;
      haptic('error');
      onFx?.(`💥 ИГРОК ${minesTurn} — ДЕЙСТВИЕ!`);
      setTimeout(() => (minesShake = false), 420);
    } else {
      haptic('light');
      minesTurn = minesTurn === 1 ? 2 : 1;
    }
  }

  function resetMines() {
    haptic('light');
    minesBombs = makeBombs();
    minesRevealed = [];
    minesTurn = 1;
    minesOver = false;
  }

  const rpsItems = [
    { key: 'rock', icon: '✊', label: 'Камень' },
    { key: 'scissors', icon: '✌️', label: 'Ножницы' },
    { key: 'paper', icon: '🖐️', label: 'Бумага' }
  ];

  function pickRps(choice) {
    haptic('medium');
    if (!rpsP1) {
      rpsP1 = choice;
      rpsStatus = 'Теперь выбирает Игрок 2 (тайно)';
    } else if (!rpsP2) {
      rpsP2 = choice;
      rpsShaking = true;
      setTimeout(() => {
        rpsShaking = false;
        if (rpsP1 === rpsP2) {
          rpsStatus = 'Ничья! Ещё раунд';
        } else if (
          (rpsP1 === 'rock' && rpsP2 === 'scissors') ||
          (rpsP1 === 'scissors' && rpsP2 === 'paper') ||
          (rpsP1 === 'paper' && rpsP2 === 'rock')
        ) {
          rpsStatus = '🏆 Игрок 1 победил — Игрок 2 выполняет Действие!';
          onFx?.('⚡ ПОБЕДА ИГРОКА 1');
        } else {
          rpsStatus = '🏆 Игрок 2 победил — Игрок 1 выполняет Действие!';
          onFx?.('⚡ ПОБЕДА ИГРОКА 2');
        }
        haptic('success');
      }, 360);
    }
  }

  function resetRps() {
    haptic('light');
    rpsP1 = null;
    rpsP2 = null;
    rpsStatus = 'Игрок 1 выбирает жест';
  }

  function startReflex() {
    clearTimeout(reflexTimer);
    haptic('light');
    reflexPhase = 'wait';
    reflexMsg = 'ЖДИ СИГНАЛ...';
    const delay = 1400 + Math.random() * 2400;
    reflexTimer = setTimeout(() => {
      reflexPhase = 'go';
      reflexMsg = 'ЖМИ!! ⚡';
      reflexStartTs = performance.now();
      haptic('medium');
    }, delay);
  }

  function tapReflex(playerNum) {
    if (reflexPhase === 'idle' || reflexPhase === 'done') return;
    if (reflexPhase === 'wait') {
      clearTimeout(reflexTimer);
      reflexPhase = 'done';
      reflexMsg = `Фальстарт Игрока ${playerNum}! Выполняет Действие`;
      haptic('error');
      return;
    }
    if (reflexPhase === 'go') {
      const ms = Math.round(performance.now() - reflexStartTs);
      reflexPhase = 'done';
      reflexMsg = `⚡ Игрок ${playerNum} быстрее (${ms} мс)!`;
      haptic('success');
      onFx?.(`⚡ ${ms} мс!`);
    }
  }

  function voteDesire(yes) {
    haptic('light');
    if (desireStep === 1) {
      if (yes) desireP1 = [...desireP1, desireIdx];
      if (desireIdx + 1 < desireCards.length) desireIdx += 1;
      else {
        desireIdx = 0;
        desireStep = 2;
        onToast?.('Передайте телефон Игроку 2');
      }
    } else if (desireStep === 2) {
      if (yes) desireP2 = [...desireP2, desireIdx];
      if (desireIdx + 1 < desireCards.length) desireIdx += 1;
      else {
        desireStep = 3;
        onFx?.('💞 СОВПАДЕНИЯ ГОТОВЫ!');
      }
    }
  }

  function resetDesire() {
    desireIdx = 0;
    desireP1 = [];
    desireP2 = [];
    desireStep = 1;
  }

  $effect(() => {
    if (game === 'desire') {
      apiGet(`/api/desire/cards?user_id=${userId}`)
        .then((d) => {
          if (d?.cards?.length) desireCards = d.cards;
        })
        .catch(() => {});
    }
  });
</script>

<section class="arena view-enter">
  <!-- TOP ROOM CAPSULE -->
  <div class="room-bar">
    {#if room?.code}
      <span class="glass-pill mini">Код #{room.code}</span>
      <button type="button" class="glass-pill mini accent" onclick={onShareRoom}>Позвать</button>
      <button type="button" class="glass-pill mini" onclick={() => onRoomAction?.({ action: 'add_bot' })}>Бот</button>
      <button type="button" class="glass-pill mini" onclick={onLeaveRoom}>✕</button>
    {:else}
      <span class="glass-pill mini">Локально · 1v1</span>
      <button type="button" class="glass-pill mini accent" onclick={onCreateRoom}>+ Онлайн-комната</button>
    {/if}
  </div>

  <!-- HORIZONTAL GAME SWITCHER PILLS -->
  <div class="game-pills">
    <button type="button" class="glass-pill mini" class:accent={game === 'tictac'} onclick={() => { haptic('light'); game = 'tictac'; }}>
      Крестики ∞
    </button>
    <button type="button" class="glass-pill mini" class:accent={game === 'mines'} onclick={() => { haptic('light'); game = 'mines'; }}>
      Мины
    </button>
    <button type="button" class="glass-pill mini" class:accent={game === 'rps'} onclick={() => { haptic('light'); game = 'rps'; }}>
      К·Н·Б
    </button>
    <button type="button" class="glass-pill mini" class:accent={game === 'reflex'} onclick={() => { haptic('light'); game = 'reflex'; }}>
      Рефлекс
    </button>
    <button type="button" class="glass-pill mini" class:accent={game === 'desire'} onclick={() => { haptic('light'); game = 'desire'; }}>
      18+ Желания
    </button>
  </div>

  <!-- GAME 1: TIC-TAC-TOE ∞ -->
  {#if game === 'tictac'}
    <div class="game-stage">
      <div class="game-head">
        <h2 class="display-title">КРЕСТИКИ ∞</h2>
        <span class="glass-pill mini">{tttWin || `Ходит: ${tttTurn === 'X' ? '✕ Игрок 1' : '○ Игрок 2'}`}</span>
      </div>

      <div class="ttt-grid">
        {#each tttBoard as cell, i}
          {@const fading = (tttTurn === 'X' && tttHistX.length === 3 && tttHistX[0] === i) || (tttTurn === 'O' && tttHistO.length === 3 && tttHistO[0] === i)}
          <button
            type="button"
            class="ttt-cell"
            class:is-x={cell === 'X'}
            class:is-o={cell === 'O'}
            class:fading={fading && !tttWin}
            onclick={() => playTtt(i)}
          >
            {cell === 'X' ? '✕' : cell === 'O' ? '○' : ''}
          </button>
        {/each}
      </div>

      <button type="button" class="glass-pill" onclick={resetTtt}>↻ Новая партия</button>
    </div>

  <!-- GAME 2: MINES 4x4 -->
  {:else if game === 'mines'}
    <div class="game-stage" class:shake={minesShake}>
      <div class="game-head">
        <h2 class="display-title">МИНЫ</h2>
        <span class="glass-pill mini">
          {minesOver ? `💥 Игрок ${minesTurn} выполняет Действие!` : `Ход: Игрок ${minesTurn} · 3 мины`}
        </span>
      </div>

      <div class="mines-grid">
        {#each Array(16) as _, i}
          {@const open = minesRevealed.includes(i)}
          {@const isBomb = minesBombs.includes(i)}
          <button
            type="button"
            class="mine-cell"
            class:open
            class:bomb={open && isBomb}
            onclick={() => pickMine(i)}
          >
            {#if open}
              {isBomb ? '💣' : '⭐'}
            {/if}
          </button>
        {/each}
      </div>

      <button type="button" class="glass-pill" onclick={resetMines}>↻ Новое поле</button>
    </div>

  <!-- GAME 3: ROCK PAPER SCISSORS 1v1 -->
  {:else if game === 'rps'}
    <div class="game-stage" class:shake={rpsShaking}>
      <div class="game-head">
        <h2 class="display-title">К·Н·Б 1v1</h2>
        <span class="glass-pill mini">{rpsStatus}</span>
      </div>

      <div class="rps-duel">
        {#each rpsItems as item}
          <button
            type="button"
            class="rps-orb"
            onclick={() => pickRps(item.key)}
            disabled={Boolean(rpsP1 && rpsP2)}
          >
            <span class="rps-ic">{item.icon}</span>
            <span class="rps-lbl">{item.label}</span>
          </button>
        {/each}
      </div>

      {#if rpsP1 && rpsP2}
        <button type="button" class="primary-cta" onclick={resetRps}>ЕЩЁ РАУНД ⚡</button>
      {/if}
    </div>

  <!-- GAME 4: REFLEX SPLIT-SCREEN DUEL -->
  {:else if game === 'reflex'}
    <div class="reflex-stage">
      <button type="button" class="reflex-zone top" onclick={() => tapReflex(1)}>
        <span class="reflex-title">ИГРОК 1</span>
        <small>Тапни первым на «ЖМИ!»</small>
      </button>

      <button type="button" class="reflex-center" onclick={startReflex}>
        {reflexMsg}
      </button>

      <button type="button" class="reflex-zone bot" onclick={() => tapReflex(2)}>
        <span class="reflex-title">ИГРОК 2</span>
        <small>Тапни первым на «ЖМИ!»</small>
      </button>
    </div>

  <!-- GAME 5: DESIRE 18+ MATCHES -->
  {:else if game === 'desire'}
    <div class="game-stage">
      <div class="game-head">
        <h2 class="display-title">ЖЕЛАНИЯ 18+</h2>
        <span class="glass-pill mini">
          {desireStep < 3 ? `Игрок ${desireStep} · ${desireIdx + 1}/${desireCards.length}` : 'Взаимные «Да»'}
        </span>
      </div>

      {#if desireStep < 3}
        <p class="desire-text">{desireCards[desireIdx]}</p>
        <div class="desire-btns">
          <button type="button" class="glass-pill" onclick={() => voteDesire(false)}>✕ Нет</button>
          <button type="button" class="primary-cta lime" onclick={() => voteDesire(true)}>❤️ Да, хочу</button>
        </div>
      {:else}
        {@const matches = desireCards.filter((_, idx) => desireP1.includes(idx) && desireP2.includes(idx))}
        <div class="desire-matches">
          {#if matches.length === 0}
            <p class="desire-text">Пока без совпадений — попробуйте снова!</p>
          {:else}
            {#each matches as m}
              <div class="glass-pill match-pill">🔥 {m}</div>
            {/each}
          {/if}
        </div>
        <button type="button" class="glass-pill" onclick={resetDesire}>↻ Пройти снова</button>
      {/if}
    </div>
  {/if}
</section>

<style>
  .arena {
    flex: 1;
    display: flex;
    flex-direction: column;
    gap: 12px;
  }

  .room-bar {
    display: flex;
    align-items: center;
    justify-content: center;
    flex-wrap: wrap;
    gap: 6px;
  }

  .game-pills {
    display: flex;
    align-items: center;
    flex-wrap: nowrap;
    overflow-x: auto;
    gap: 6px;
    width: 100%;
    padding: 2px 0;
    scrollbar-width: none;
    -webkit-overflow-scrolling: touch;
  }

  .game-pills::-webkit-scrollbar {
    display: none;
  }

  .game-pills .mini {
    flex: 0 0 auto;
    white-space: nowrap;
  }

  .mini {
    min-height: 34px;
    padding: 0 12px;
    font-size: 12px;
  }

  .game-stage {
    flex: 1;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 4px 0;
  }

  .game-head {
    text-align: center;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 6px;
  }

  .game-head h2 {
    font-size: clamp(22px, 6.5vw, 26px);
    color: #141417;
  }

  /* Tic-Tac-Toe ∞ */
  .ttt-grid {
    width: min(276px, 76vw, 36dvh);
    aspect-ratio: 1;
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 8px;
  }

  .ttt-cell {
    border-radius: 22px;
    border: 1px solid rgba(255, 255, 255, 0.28);
    background: rgba(255, 255, 255, 0.16);
    backdrop-filter: blur(12px);
    font-family: var(--font-display);
    font-size: clamp(32px, 9vw, 42px);
    font-weight: 900;
    color: #fff;
    cursor: pointer;
    transition: transform 160ms var(--spring-snappy), opacity 220ms;
  }

  .ttt-cell:active { transform: scale(0.92); }
  .ttt-cell.is-x { color: #e8ff47; text-shadow: 0 3px 0 #141417; }
  .ttt-cell.is-o { color: #ffffff; text-shadow: 0 3px 0 #141417; }
  .ttt-cell.fading { opacity: 0.42; animation: pulseDot 1s infinite; }

  /* Mines 4x4 */
  .mines-grid {
    width: min(284px, 78vw, 37dvh);
    aspect-ratio: 1;
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 7px;
  }

  .mine-cell {
    border-radius: 16px;
    border: 1px solid rgba(255, 255, 255, 0.28);
    background: rgba(255, 255, 255, 0.16);
    backdrop-filter: blur(10px);
    font-size: clamp(20px, 6vw, 25px);
    cursor: pointer;
    transition: transform 150ms var(--spring-snappy), background 200ms;
  }

  .mine-cell:active { transform: scale(0.9); }
  .mine-cell.open { background: rgba(232, 255, 71, 0.28); }
  .mine-cell.bomb { background: #141417; border-color: #ff4d8d; }

  /* RPS */
  .rps-duel {
    width: 100%;
    display: flex;
    justify-content: center;
    gap: 10px;
  }

  .rps-orb {
    flex: 1;
    max-width: 102px;
    height: 108px;
    border-radius: 26px;
    border: 2px solid #141417;
    background: rgba(255, 255, 255, 0.92);
    color: #141417;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 6px;
    cursor: pointer;
    box-shadow: 0 12px 26px rgba(0, 0, 0, 0.22);
    transition: transform 150ms var(--spring-snappy);
  }

  .rps-orb:active { transform: scale(0.92); }
  .rps-ic { font-size: 34px; }
  .rps-lbl { font-size: 12px; font-weight: 800; }

  /* Reflex Split-Screen */
  .reflex-stage {
    flex: 1;
    position: relative;
    display: flex;
    flex-direction: column;
    gap: 10px;
    min-height: 280px;
    max-height: 52dvh;
  }

  .reflex-zone {
    flex: 1;
    border-radius: 28px;
    border: 2px solid rgba(255, 255, 255, 0.26);
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 4px;
    cursor: pointer;
    font-family: var(--font-display);
    transition: transform 90ms;
  }

  .reflex-zone:active { transform: scale(0.97); }
  .reflex-zone.top { background: rgba(20, 14, 16, 0.34); color: #fff; }
  .reflex-zone.bot { background: #e8ff47; color: #141417; border-color: #141417; }
  .reflex-title { font-size: 22px; font-weight: 900; }

  .reflex-center {
    position: absolute;
    top: 50%;
    left: 50%;
    transform: translate(-50%, -50%);
    padding: 14px 24px;
    border-radius: 999px;
    border: 3px solid #141417;
    background: #ffffff;
    color: #141417;
    font-family: var(--font-display);
    font-size: 15px;
    font-weight: 900;
    cursor: pointer;
    box-shadow: 0 14px 32px rgba(0, 0, 0, 0.35);
    white-space: nowrap;
  }

  .desire-text {
    font-family: var(--font-display);
    font-size: 21px;
    font-weight: 800;
    text-align: center;
    line-height: 1.3;
    text-shadow: 0 2px 0 #141417;
  }

  .desire-btns {
    width: 100%;
    display: flex;
    gap: 10px;
  }

  .desire-matches {
    display: flex;
    flex-direction: column;
    gap: 8px;
    width: 100%;
  }

  .match-pill {
    padding: 12px 16px;
    border-radius: 20px;
    text-align: left;
    justify-content: flex-start;
  }
</style>
