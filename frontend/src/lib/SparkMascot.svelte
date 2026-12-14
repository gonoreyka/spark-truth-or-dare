<script>
  import { onMount } from 'svelte';
  import { haptic } from './api.js';

  let { heat = 'medium', size = 196, scanning = false, onPoke = null } = $props();

  let rootEl = $state(null);
  let bodyEl = $state(null);
  let faceEl = $state(null);
  let pupilL = $state(null);
  let pupilR = $state(null);
  let eyeL = $state(null);
  let eyeR = $state(null);

  let kickFn = null;

  $effect(() => {
    const _h = heat;
    if (kickFn) {
      kickFn(-2.2, 3.0, _h === 'hardcore' ? 120 : _h === 'light' ? -55 : 65, -120);
    }
  });

  function handleTap() {
    haptic('medium');
    kickFn?.(3.2, -2.8, (Math.random() - 0.5) * 100, 70);
    onPoke?.();
  }

  onMount(() => {
    const spring = { sx: 1, vx: 0, sy: 1, vy: 0, rot: 0, vr: 0, ty: 0, vy2: 0 };
    let targetPupil = { x: 0, y: 0 };
    let curPupil = { x: 0, y: 0 };
    let lookResetTimer = null;
    let blinkTimer = null;
    let rafId = 0;

    kickFn = (dsx, dsy, drot = 0, dty = 0) => {
      spring.vx += dsx;
      spring.vy += dsy;
      spring.vr += drot;
      spring.vy2 += dty;
    };

    function doBlink(doubleChance = true) {
      if (eyeL && eyeR) {
        eyeL.style.transform = 'scaleY(0.07)';
        eyeR.style.transform = 'scaleY(0.07)';
        setTimeout(() => {
          if (eyeL && eyeR) {
            eyeL.style.transform = 'scaleY(1)';
            eyeR.style.transform = 'scaleY(1)';
          }
          if (doubleChance && Math.random() < 0.25) {
            setTimeout(() => doBlink(false), 140);
          }
        }, 105);
      }
      if (doubleChance) {
        blinkTimer = setTimeout(() => doBlink(true), 2400 + Math.random() * 2600);
      }
    }
    blinkTimer = setTimeout(() => doBlink(true), 1600);

    function onPointerMove(e) {
      if (!rootEl || scanning) return;
      const r = rootEl.getBoundingClientRect();
      const dx = e.clientX - (r.left + r.width / 2);
      const dy = e.clientY - (r.top + r.height / 2);
      const dist = Math.hypot(dx, dy) || 1;
      const mag = Math.min(1, dist / 150);
      targetPupil = { x: (dx / dist) * 4.0 * mag, y: (dy / dist) * 2.8 * mag };
      clearTimeout(lookResetTimer);
      lookResetTimer = setTimeout(() => {
        targetPupil = { x: 0, y: 0 };
      }, 2000);
    }

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerdown', onPointerMove, { passive: true });

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let tPrev = performance.now();

    function tick(now) {
      if (document.hidden) {
        tPrev = now;
        rafId = requestAnimationFrame(tick);
        return;
      }
      const dt = Math.min(0.032, (now - tPrev) / 1000);
      tPrev = now;

      const k = 260;
      const damp = 14;
      spring.vx += ((1 - spring.sx) * k - spring.vx * damp) * dt;
      spring.vy += ((1 - spring.sy) * k - spring.vy * damp) * dt;
      spring.vr += ((0 - spring.rot) * 210 - spring.vr * 12) * dt;
      spring.vy2 += ((0 - spring.ty) * 240 - spring.vy2 * 13) * dt;

      spring.sx += spring.vx * dt;
      spring.sy += spring.vy * dt;
      spring.rot += spring.vr * dt;
      spring.ty += spring.vy2 * dt;

      const breatheY = Math.sin(now * 0.0033) * 0.025;
      const bobY = Math.cos(now * 0.0033) * 3.0;

      if (bodyEl) {
        bodyEl.style.transform = `translate3d(0, ${(spring.ty + bobY).toFixed(2)}px, 0) rotate(${spring.rot.toFixed(2)}deg) scale(${(spring.sx - breatheY * 0.5).toFixed(4)}, ${(spring.sy + breatheY).toFixed(4)})`;
      }

      if (scanning) {
        targetPupil = {
          x: Math.cos(now * 0.0045) * 4.5,
          y: Math.sin(now * 0.0045) * 2.5
        };
      }

      curPupil.x += (targetPupil.x - curPupil.x) * Math.min(1, dt * 14);
      curPupil.y += (targetPupil.y - curPupil.y) * Math.min(1, dt * 14);

      if (faceEl) {
        faceEl.style.transform = `translate3d(${(curPupil.x * 0.65).toFixed(2)}px, ${(curPupil.y * 0.65).toFixed(2)}px, 0)`;
      }
      if (pupilL) {
        pupilL.style.transform = `translate3d(${curPupil.x.toFixed(2)}px, ${curPupil.y.toFixed(2)}px, 0)`;
      }
      if (pupilR) {
        pupilR.style.transform = `translate3d(${curPupil.x.toFixed(2)}px, ${curPupil.y.toFixed(2)}px, 0)`;
      }

      rafId = requestAnimationFrame(tick);
    }

    if (!reduced) {
      rafId = requestAnimationFrame(tick);
    }

    return () => {
      cancelAnimationFrame(rafId);
      clearTimeout(blinkTimer);
      clearTimeout(lookResetTimer);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerdown', onPointerMove);
    };
  });
</script>

<button
  type="button"
  class="mascot-btn"
  bind:this={rootEl}
  onclick={handleTap}
  style:width="{size}px"
  style:height="{size}px"
  aria-label="Спарк"
>
  <svg viewBox="0 0 240 240" class="mascot-svg" overflow="visible">
    <g bind:this={bodyEl} style="transform-origin: 120px 185px;">
      <!-- Clean 14-point Neo-Pop Starburst matching mockup -->
      <path
        class="spark-shell"
        d="M120 12 L139 48 L178 24 L173 66 L216 64 L191 99 L228 120 L191 141 L214 177 L171 173 L174 214 L137 189 L118 226 L100 189 L62 212 L67 171 L24 173 L49 138 L12 120 L49 101 L26 64 L69 68 L66 26 L103 49 Z"
        fill="var(--spark-fill)"
        stroke="var(--spark-stroke)"
        stroke-width="7.5"
        stroke-linejoin="round"
      />

      <!-- 2.5D Parallax Face Group -->
      <g bind:this={faceEl} style="transform-origin: 120px 120px;">
        <!-- Left Eye -->
        <g bind:this={eyeL} class="eyelid" style="transform-origin: 96px 105px;">
          <ellipse cx="96" cy="105" rx="14.5" ry="20.5" fill="#141417" transform="rotate(-11 96 105)" />
          <g bind:this={pupilL}>
            <circle cx="94" cy="99" r="5.5" fill="#FFFFFF" />
          </g>
        </g>

        <!-- Right Eye -->
        <g bind:this={eyeR} class="eyelid" style="transform-origin: 143px 103px;">
          <ellipse cx="143" cy="103" rx="14.5" ry="20.5" fill="#141417" transform="rotate(-6 143 103)" />
          <g bind:this={pupilR}>
            <circle cx="141" cy="97" r="5.5" fill="#FFFFFF" />
          </g>
        </g>

        <!-- Dynamic Brows -->
        {#if heat === 'hardcore'}
          <path
            d="M78 80 L110 91 M162 80 L130 91"
            stroke="#141417"
            stroke-width="6.5"
            stroke-linecap="round"
          />
        {/if}

        <!-- Morphing Mouth -->
        {#if heat === 'light'}
          <path
            d="M96 138 Q120 156 144 138"
            fill="none"
            stroke="#141417"
            stroke-width="7.5"
            stroke-linecap="round"
          />
        {:else if heat === 'hardcore'}
          <path
            d="M88 134 Q120 168 152 132"
            fill="#141417"
            stroke="#141417"
            stroke-width="6"
            stroke-linecap="round"
            stroke-linejoin="round"
          />
          <polygon points="103,139 110,149 116,140" fill="#FFFFFF" />
          <polygon points="131,140 138,149 143,138" fill="#FFFFFF" />
        {:else}
          <path
            d="M90 136 Q122 162 152 131"
            fill="none"
            stroke="#141417"
            stroke-width="7.5"
            stroke-linecap="round"
          />
        {/if}
      </g>
    </g>
  </svg>
</button>

<style>
  .mascot-btn {
    position: relative;
    border: none;
    background: transparent;
    padding: 0;
    cursor: pointer;
    display: grid;
    place-items: center;
    user-select: none;
    touch-action: manipulation;
  }

  .mascot-svg {
    width: 100%;
    height: 100%;
    filter: drop-shadow(0 16px 24px rgba(0, 0, 0, 0.2));
  }

  .spark-shell {
    transition: fill 420ms cubic-bezier(0.16, 1, 0.3, 1);
  }

  .eyelid {
    transition: transform 95ms ease-out;
  }
</style>
