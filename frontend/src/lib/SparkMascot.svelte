<script>
  import { onMount } from 'svelte';
  import { haptic } from './api.js';

  let { heat = 'medium', size = 210, scanning = false, onPoke = null } = $props();

  let rootEl = $state(null);
  let bodyEl = $state(null);
  let faceEl = $state(null);
  let pupilL = $state(null);
  let pupilR = $state(null);
  let eyeL = $state(null);
  let eyeR = $state(null);
  let haloEl = $state(null);

  let kickFn = null;

  // React physically whenever heat changes (Anticipation + Jump)
  $effect(() => {
    const _h = heat;
    if (kickFn) {
      kickFn(-2.4, 3.2, _h === 'hardcore' ? 140 : _h === 'light' ? -60 : 70, -140);
    }
  });

  function handleTap() {
    haptic('medium');
    kickFn?.(3.4, -3.0, (Math.random() - 0.5) * 110, 75);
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
        }, 110);
      }
      if (doubleChance) {
        blinkTimer = setTimeout(() => doBlink(true), 2300 + Math.random() * 2700);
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
      targetPupil = { x: (dx / dist) * 4.2 * mag, y: (dy / dist) * 3.0 * mag };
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

      // Volume-preserving cartoon spring (k=260, damp=14)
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

      const breatheY = Math.sin(now * 0.0033) * 0.028;
      const bobY = Math.cos(now * 0.0033) * 3.2;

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
        faceEl.style.transform = `translate3d(${(curPupil.x * 0.7).toFixed(2)}px, ${(curPupil.y * 0.7).toFixed(2)}px, 0)`;
      }
      if (pupilL) {
        pupilL.style.transform = `translate3d(${curPupil.x.toFixed(2)}px, ${curPupil.y.toFixed(2)}px, 0)`;
      }
      if (pupilR) {
        pupilR.style.transform = `translate3d(${curPupil.x.toFixed(2)}px, ${curPupil.y.toFixed(2)}px, 0)`;
      }
      if (haloEl) {
        haloEl.style.transform = `rotate(${((now * 0.022) % 360).toFixed(2)}deg)`;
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
  aria-label="Спарк — нажми для реакции"
>
  <svg viewBox="0 0 240 240" class="mascot-svg" overflow="visible">
    <!-- Layer 1: Rotating Ambient Halo -->
    <g bind:this={haloEl} style="transform-origin: 120px 120px;">
      <circle
        cx="120"
        cy="120"
        r="102"
        fill="none"
        stroke="rgba(255,255,255,0.22)"
        stroke-width="2"
        stroke-dasharray="10 14"
      />
    </g>

    <!-- Layer 2 + 3: Spiky Body Shell (Rubber-Hose Squash & Stretch Pivot at bottom-center) -->
    <g bind:this={bodyEl} style="transform-origin: 120px 180px;">
      <!-- Soft drop shadow under mascot -->
      <ellipse cx="120" cy="212" rx="54" ry="11" fill="rgba(0,0,0,0.22)" />

      <!-- 14-point Neo-Pop Starburst Silhouette -->
      <path
        class="spark-shell"
        d="M120 14 L138 48 L175 26 L172 66 L214 64 L190 98 L226 118 L190 138 L212 174 L170 172 L172 212 L136 188 L118 224 L100 188 L64 210 L68 170 L26 172 L50 136 L14 118 L50 98 L28 62 L70 66 L68 26 L104 48 Z"
        fill="var(--spark-fill)"
        stroke="var(--spark-stroke)"
        stroke-width="7"
        stroke-linejoin="round"
      />

      <!-- Layer 4: Face Group (2.5D Parallax) -->
      <g bind:this={faceEl} style="transform-origin: 120px 120px;">
        <!-- Subtle Blush Cheeks -->
        <ellipse
          cx="74"
          cy="132"
          rx="11"
          ry="6"
          fill={heat === 'hardcore' ? 'rgba(255, 40, 90, 0.45)' : 'rgba(255, 110, 90, 0.34)'}
        />
        <ellipse
          cx="166"
          cy="132"
          rx="11"
          ry="6"
          fill={heat === 'hardcore' ? 'rgba(255, 40, 90, 0.45)' : 'rgba(255, 110, 90, 0.34)'}
        />

        <!-- Layer 5: Left Eye + Eyelid + Tracking Pupil -->
        <g bind:this={eyeL} class="eyelid" style="transform-origin: 96px 104px;">
          <ellipse cx="96" cy="104" rx="15" ry="20" fill="#141417" transform="rotate(-8 96 104)" />
          <g bind:this={pupilL}>
            <circle cx="93" cy="98" r="5.5" fill="#FFFFFF" />
            <circle cx="101" cy="109" r="2.3" fill="rgba(255,255,255,0.75)" />
          </g>
        </g>

        <!-- Layer 5: Right Eye (Winks slightly on Medium, Fierce Brow on Hardcore) -->
        <g bind:this={eyeR} class="eyelid" style="transform-origin: 144px 104px;">
          {#if heat === 'medium' && !scanning}
            <ellipse cx="144" cy="104" rx="15" ry="18" fill="#141417" transform="rotate(6 144 104)" />
            <g bind:this={pupilR}>
              <circle cx="141" cy="99" r="5.5" fill="#FFFFFF" />
              <circle cx="148" cy="109" r="2.2" fill="rgba(255,255,255,0.75)" />
            </g>
          {:else}
            <ellipse cx="144" cy="104" rx="15" ry="20" fill="#141417" transform="rotate(8 144 104)" />
            <g bind:this={pupilR}>
              <circle cx="141" cy="98" r="5.5" fill="#FFFFFF" />
              <circle cx="149" cy="109" r="2.3" fill="rgba(255,255,255,0.75)" />
            </g>
          {/if}
        </g>

        <!-- Dynamic Brows by Heat State -->
        {#if heat === 'hardcore'}
          <path
            d="M78 80 L110 91 M162 80 L130 91"
            stroke="#141417"
            stroke-width="6.5"
            stroke-linecap="round"
          />
        {:else if heat === 'light'}
          <path
            d="M82 78 Q96 72 108 79 M132 79 Q144 72 158 78"
            fill="none"
            stroke="#141417"
            stroke-width="4.5"
            stroke-linecap="round"
            opacity="0.7"
          />
        {/if}

        <!-- Layer 6: Morphing Mouth by Heat State -->
        {#if heat === 'light'}
          <!-- Chill happy smile -->
          <path
            d="M98 136 Q120 154 142 136"
            fill="none"
            stroke="#141417"
            stroke-width="7"
            stroke-linecap="round"
          />
        {:else if heat === 'hardcore'}
          <!-- Devilish cheeky grin with fang -->
          <path
            d="M88 132 Q120 164 152 130"
            fill="#141417"
            stroke="#141417"
            stroke-width="6"
            stroke-linecap="round"
            stroke-linejoin="round"
          />
          <polygon points="103,137 110,147 116,138" fill="#FFFFFF" />
          <polygon points="131,138 138,147 143,136" fill="#FFFFFF" />
        {:else}
          <!-- Medium: playful mischievous Neo-Pop grin -->
          <path
            d="M92 134 Q120 160 148 131"
            fill="none"
            stroke="#141417"
            stroke-width="7.5"
            stroke-linecap="round"
          />
          <path
            d="M144 127 L153 135"
            stroke="#141417"
            stroke-width="5"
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
    filter: drop-shadow(0 18px 28px rgba(0, 0, 0, 0.22));
  }

  .spark-shell {
    transition: fill 460ms cubic-bezier(0.16, 1, 0.3, 1);
  }

  .eyelid {
    transition: transform 95ms ease-out;
  }
</style>
