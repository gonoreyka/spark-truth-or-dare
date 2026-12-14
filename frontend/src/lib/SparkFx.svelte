<script>
  let { burst = null } = $props();
  let particles = $state([]);
  let label = $state('');

  $effect(() => {
    if (!burst) return;
    const count = 16;
    const colors = ['#E8FF47', '#FFFFFF', '#FF9F1C', '#FF4D8D', '#22C7B8'];
    const next = Array.from({ length: count }, (_, i) => {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
      const dist = 85 + Math.random() * 115;
      return {
        id: `${burst.id}-${i}`,
        tx: Math.cos(angle) * dist,
        ty: Math.sin(angle) * dist - 40,
        rot: (Math.random() - 0.5) * 320,
        scale: 0.7 + Math.random() * 0.9,
        color: colors[i % colors.length],
        shape: i % 3 === 0 ? 'spark' : 'star'
      };
    });
    particles = next;
    label = burst.label || '';

    const timer = setTimeout(() => {
      particles = [];
      label = '';
    }, 1350);

    return () => clearTimeout(timer);
  });
</script>

{#if particles.length > 0}
  <div class="fx-layer" aria-hidden="true">
    {#if label}
      <div class="fx-badge">{label}</div>
    {/if}
    {#each particles as p (p.id)}
      <div
        class="fx-item"
        style="--tx:{p.tx}px; --ty:{p.ty}px; --rot:{p.rot}deg; --sc:{p.scale}; --col:{p.color};"
      >
        <svg viewBox="0 0 36 36" width="32" height="32">
          {#if p.shape === 'spark'}
            <path
              d="M18 2 L22 14 L34 18 L22 22 L18 34 L14 22 L2 18 L14 14 Z"
              fill={p.color}
              stroke="#141417"
              stroke-width="2.4"
              stroke-linejoin="round"
            />
          {:else}
            <polygon
              points="18,3 22,12 32,13 24,20 26,30 18,25 10,30 12,20 4,13 14,12"
              fill={p.color}
              stroke="#141417"
              stroke-width="2.4"
              stroke-linejoin="round"
            />
          {/if}
        </svg>
      </div>
    {/each}
  </div>
{/if}

<style>
  .fx-layer {
    position: fixed;
    inset: 0;
    z-index: 90;
    pointer-events: none;
    display: grid;
    place-items: center;
  }

  .fx-badge {
    position: absolute;
    padding: 10px 22px;
    border-radius: 999px;
    background: #e8ff47;
    color: #141417;
    border: 3px solid #141417;
    font-family: var(--font-display);
    font-size: 16px;
    font-weight: 900;
    box-shadow: 0 12px 30px rgba(0, 0, 0, 0.28);
    animation: badgePop 1.25s cubic-bezier(0.16, 1, 0.3, 1) forwards;
  }

  .fx-item {
    position: absolute;
    animation: sparkFly 1.25s cubic-bezier(0.16, 1, 0.3, 1) forwards;
    will-change: transform, opacity;
  }

  @keyframes badgePop {
    0% { opacity: 0; transform: scale(0.4) translateY(20px); }
    18% { opacity: 1; transform: scale(1.1) translateY(-14px); }
    35% { opacity: 1; transform: scale(1) translateY(-22px); }
    100% { opacity: 0; transform: scale(0.92) translateY(-76px); }
  }

  @keyframes sparkFly {
    0% {
      opacity: 1;
      transform: translate3d(0, 0, 0) rotate(0deg) scale(0.3);
    }
    25% {
      opacity: 1;
      transform: translate3d(calc(var(--tx) * 0.72), calc(var(--ty) * 0.72), 0)
        rotate(calc(var(--rot) * 0.5)) scale(var(--sc));
    }
    100% {
      opacity: 0;
      transform: translate3d(var(--tx), calc(var(--ty) + 60px), 0)
        rotate(var(--rot)) scale(0.2);
    }
  }
</style>
