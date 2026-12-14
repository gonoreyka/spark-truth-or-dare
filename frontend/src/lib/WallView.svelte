<script>
  import { onMount } from 'svelte';
  import { apiGet, apiPost, haptic } from './api.js';

  let {
    userId = 1001,
    userName = 'Игрок',
    onlyCustom = false,
    onToggleOnlyCustom,
    onFx,
    onToast
  } = $props();

  let pane = $state('confessions'); // 'confessions' | 'custom' | 'compat'

  // Confessions
  let confessions = $state([]);
  let newConfText = $state('');
  let newConfTag = $state('Секреты');

  // Custom cards
  let customCards = $state([]);
  let customKind = $state('truth');
  let customText = $state('');
  let customPublic = $state(false);

  // Compatibility test
  let questions = $state([
    'Идеальный вечер пятницы: громкая вечеринка или приватное свидание?',
    'Кто делает первый шаг в смелых идеях?',
    'Секрет на двоих: честная правда сразу или интрига?',
    'Спонтанная ночная поездка без плана — да или нет?',
    'Насколько вы готовы к экспериментам в колоде 18+?'
  ]);
  let compatStep = $state(0);
  let compatAnswers = $state([]);
  let compatPct = $state(null);

  async function loadAll() {
    try {
      const c = await apiGet('/api/confessions');
      if (c?.items) confessions = c.items;
    } catch {}
    try {
      const cu = await apiGet(`/api/custom?user_id=${userId}`);
      if (cu?.items) customCards = cu.items;
    } catch {}
    try {
      const cp = await apiGet('/api/compat');
      if (cp?.questions?.length) questions = cp.questions;
    } catch {}
  }

  onMount(loadAll);

  async function publishConfession() {
    if (newConfText.trim().length < 4) return;
    haptic('medium');
    try {
      const res = await apiPost('/api/confessions', {
        user_id: userId,
        tag: newConfTag,
        text: newConfText.trim()
      });
      if (res.ok) {
        newConfText = '';
        onFx?.('+5 🪙 ПРИЗНАНИЕ!');
        loadAll();
      }
    } catch {
      confessions = [
        { id: Date.now(), tag: newConfTag, text: newConfText.trim(), likes: 1, fires: 0 },
        ...confessions
      ];
      newConfText = '';
    }
  }

  async function react(id, reaction) {
    haptic('light');
    confessions = confessions.map((c) =>
      c.id === id
        ? { ...c, likes: c.likes + (reaction === 'like' ? 1 : 0), fires: c.fires + (reaction === 'fire' ? 1 : 0) }
        : c
    );
    apiPost('/api/confessions/react', { id, reaction }).catch(() => {});
  }

  async function saveCustom() {
    if (customText.trim().length < 4) return;
    haptic('medium');
    try {
      await apiPost('/api/custom', {
        user_id: userId,
        kind: customKind,
        text: customText.trim(),
        is_public: customPublic
      });
      customText = '';
      onToast?.('Карта сохранена!');
      loadAll();
    } catch {
      customCards = [
        { id: Date.now(), kind: customKind, text: customText.trim(), is_public: customPublic },
        ...customCards
      ];
      customText = '';
    }
  }

  async function deleteCustom(id) {
    haptic('light');
    customCards = customCards.filter((x) => x.id !== id);
    apiPost('/api/custom/delete', { user_id: userId, id }).catch(() => {});
  }

  async function answerCompat(val) {
    haptic('light');
    compatAnswers = [...compatAnswers, val];
    if (compatStep + 1 < questions.length) {
      compatStep += 1;
    } else {
      try {
        const res = await apiPost('/api/compat', {
          user_id: userId,
          name1: userName,
          answers1: compatAnswers
        });
        compatPct = res.match_pct || 92;
      } catch {
        compatPct = 92;
      }
      haptic('success');
      onFx?.(`💞 ${compatPct}% СОВПАДЕНИЕ!`);
    }
  }

  function resetCompat() {
    compatStep = 0;
    compatAnswers = [];
    compatPct = null;
  }
</script>

<section class="wall view-enter">
  <div class="seg-track" style="align-self:center;">
    <button type="button" class="seg-btn" class:active={pane === 'confessions'} onclick={() => { haptic('light'); pane = 'confessions'; }}>
      Признания
    </button>
    <button type="button" class="seg-btn" class:active={pane === 'custom'} onclick={() => { haptic('light'); pane = 'custom'; }}>
      Свои карты
    </button>
    <button type="button" class="seg-btn" class:active={pane === 'compat'} onclick={() => { haptic('light'); pane = 'compat'; }}>
      Тест пары
    </button>
  </div>

  <!-- PANE 1: CONFESSIONS -->
  {#if pane === 'confessions'}
    <div class="feed">
      {#each confessions as item (item.id)}
        <div class="bubble">
          <div class="bubble-tag">{item.tag}</div>
          <p class="bubble-text">{item.text}</p>
          <div class="bubble-reacts">
            <button type="button" class="react-btn" onclick={() => react(item.id, 'like')}>❤️ {item.likes}</button>
            <button type="button" class="react-btn" onclick={() => react(item.id, 'fire')}>🔥 {item.fires}</button>
          </div>
        </div>
      {/each}
    </div>

    <div class="compose-bar">
      <input
        type="text"
        class="glass-input"
        placeholder="+5 🪙 Поделись секретом анонимно..."
        maxlength="280"
        bind:value={newConfText}
      />
      <button type="button" class="glass-pill accent" onclick={publishConfession}>➤</button>
    </div>

  <!-- PANE 2: CUSTOM CARDS -->
  {:else if pane === 'custom'}
    <div class="custom-wrap">
      <div class="custom-top">
        <div class="seg-track">
          <button type="button" class="seg-btn" class:active={customKind === 'truth'} onclick={() => (customKind = 'truth')}>Правда</button>
          <button type="button" class="seg-btn" class:active={customKind === 'dare'} onclick={() => (customKind = 'dare')}>Действие</button>
        </div>

        <label class="toggle-chip">
          <input type="checkbox" checked={onlyCustom} onchange={(e) => onToggleOnlyCustom(e.currentTarget.checked)} />
          <span>Только свои</span>
        </label>
      </div>

      <textarea class="glass-input" rows="3" placeholder="Напиши свою карту Правда или Действие..." bind:value={customText}></textarea>
      <button type="button" class="primary-cta lime" onclick={saveCustom}>СОХРАНИТЬ КАРТУ ⚡</button>

      <div class="feed">
        {#each customCards as card (card.id)}
          <div class="bubble row-between">
            <div>
              <div class="bubble-tag">{card.kind === 'dare' ? 'ДЕЙСТВИЕ' : 'ПРАВДА'}</div>
              <p class="bubble-text">{card.text}</p>
            </div>
            <button type="button" class="react-btn" onclick={() => deleteCustom(card.id)}>✕</button>
          </div>
        {/each}
      </div>
    </div>

  <!-- PANE 3: COMPATIBILITY TEST -->
  {:else if pane === 'compat'}
    <div class="compat-stage">
      {#if compatPct === null}
        <span class="glass-pill mini">Вопрос {compatStep + 1} из {questions.length}</span>
        <h3 class="compat-q">{questions[compatStep]}</h3>
        <div class="compat-btns">
          <button type="button" class="primary-cta" onclick={() => answerCompat(1)}>Однозначно да ⚡</button>
          <button type="button" class="glass-pill full" onclick={() => answerCompat(0)}>Скорее нет / По-разному</button>
        </div>
      {:else}
        <div class="compat-ring">
          <span class="compat-val tabular">{compatPct}%</span>
          <small>совпадение</small>
        </div>
        <p class="compat-desc">Отличная химия! Запускайте «Флирт и химия» или «18+ Желания».</p>
        <button type="button" class="primary-cta lime" onclick={resetCompat}>ПРОЙТИ ЗАНОВО</button>
      {/if}
    </div>
  {/if}
</section>

<style>
  .wall {
    flex: 1;
    display: flex;
    flex-direction: column;
    gap: 14px;
  }

  .feed {
    flex: 1;
    display: flex;
    flex-direction: column;
    gap: 10px;
    overflow-y: auto;
    max-height: 56dvh;
  }

  .bubble {
    padding: 14px 16px;
    border-radius: 22px;
    background: rgba(255, 255, 255, 0.16);
    border: 1px solid rgba(255, 255, 255, 0.22);
    backdrop-filter: blur(14px);
  }

  .row-between {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: 10px;
  }

  .bubble-tag {
    font-size: 11px;
    font-weight: 800;
    letter-spacing: 0.08em;
    color: var(--accent);
    margin-bottom: 4px;
  }

  .bubble-text {
    margin: 0;
    font-size: 14.5px;
    font-weight: 600;
    line-height: 1.4;
  }

  .bubble-reacts {
    display: flex;
    gap: 8px;
    margin-top: 10px;
  }

  .react-btn {
    border: none;
    border-radius: 999px;
    padding: 5px 11px;
    background: rgba(18, 12, 14, 0.36);
    color: #fff;
    font-size: 12.5px;
    font-weight: 700;
    cursor: pointer;
  }

  .compose-bar {
    display: flex;
    gap: 8px;
  }

  .custom-wrap {
    display: flex;
    flex-direction: column;
    gap: 12px;
  }

  .custom-top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
  }

  .toggle-chip {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    font-size: 13px;
    font-weight: 700;
  }

  .compat-stage {
    flex: 1;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 18px;
    text-align: center;
  }

  .compat-q {
    margin: 0;
    font-family: var(--font-display);
    font-size: 21px;
    line-height: 1.3;
    text-shadow: 0 2px 0 #141417;
  }

  .compat-btns {
    width: 100%;
    display: flex;
    flex-direction: column;
    gap: 10px;
  }

  .full {
    width: 100%;
    min-height: 48px;
  }

  .compat-ring {
    width: 170px;
    height: 170px;
    border-radius: 50%;
    border: 8px solid var(--accent);
    background: rgba(18, 12, 14, 0.45);
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    box-shadow: 0 16px 38px rgba(0, 0, 0, 0.28);
  }

  .compat-val {
    font-family: var(--font-display);
    font-size: 40px;
    font-weight: 900;
    color: var(--accent);
  }

  .compat-desc {
    margin: 0;
    font-weight: 700;
    max-width: 300px;
  }
</style>
