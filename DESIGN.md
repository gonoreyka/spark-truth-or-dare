# SPARK 18+ — Aura Minimalism Design System (5 Live Themes)

## 1. Visual Direction
Minimalist, borderless Telegram Mini App with colorful, GPU-accelerated fluid animations and a sleek floating glass bottom dock. Zero heavy cartoon outlines or boxy frames; depth comes from tonal layering, ambient light halos, and subtle glass surfaces.

### 5 Built-in Switchable Themes (`[data-theme]`)
1. **`plasma` — Аура Плазма (Default)**
   - Surface: Deep obsidian `#09090D`, elevated `#13131A`, glass dock `rgba(19, 19, 26, 0.78)`
   - Visual: Luminous morphing coral / amber / violet / cyan plasma orb with breathing halo
   - Primary CTA: Plasma gradient (`#8B5CF6` → `#FF4D8D` → `#FF9A44`)
   - Telegram Header/BG: `#09090D`
2. **`sorbet` — Свежий Сорбет**
   - Surface: Gallery white `#FBFBFD`, card `#FFFFFF`, glass dock `rgba(255, 255, 255, 0.84)`
   - Visual: Layered coral-mango-berry silk waves drifting smoothly
   - Primary CTA: Sorbet gradient (`#FF7A59` → `#FF4D8D`)
   - Telegram Header/BG: `#FBFBFD`
3. **`lava` — Матовая Лава**
   - Surface: Matte charcoal `#111016`, elevated `#1B1924`, glass dock `rgba(26, 24, 34, 0.82)`
   - Visual: Drifting molten orange / amber / magenta organic lava blobs
   - Primary CTA: Molten ember gradient (`#FF6B35` → `#E83E8C`)
   - Telegram Header/BG: `#111016`
4. **`aurora` — Северное Сияние**
   - Surface: Midnight slate `#070C14`, elevated `#101826`, glass dock `rgba(14, 22, 34, 0.80)`
   - Visual: Undulating emerald-cyan-violet aurora light ribbons
   - Primary CTA: Aurora mint-cyan gradient (`#18E0A8` → `#38BDF8`)
   - Telegram Header/BG: `#070C14`
5. **`sunset` — Тёплый Закат**
   - Surface: Warm alabaster `#FCF8F3`, card `#FFFFFF`, glass dock `rgba(255, 251, 246, 0.86)`
   - Visual: Glowing coral-peach-rose radiant sun disc with soft pulsing corona
   - Primary CTA: Sunset coral gradient (`#F28B66` → `#E85D75`)
   - Telegram Header/BG: `#FCF8F3`

## 2. Typography (Cyrillic-Verified)
- **Display**: `Unbounded` (700, 800) for wordmark, hero title, score figures, and card badges
- **UI / Body**: `Manrope` (500, 600, 700, 800) for crisp Cyrillic legibility, buttons, and cards
- **Mobile Inputs**: `>= 16px` to prevent iOS Safari zoom

## 3. Motion & Microinteractions
- Tokens: `--dur-instant: 80ms`, `--dur-fast: 140ms`, `--dur-base: 220ms`, `--dur-slow: 360ms`
- Curves: `--ease-out-expo: cubic-bezier(0.16, 1, 0.3, 1)`, `--ease-out-quart: cubic-bezier(0.25, 1, 0.5, 1)`, `--spring-snappy` (`linear()` spring with fallback)
- Button press: `scale(0.97)` in `80ms` + Telegram `HapticFeedback`
- Primary CTA: subtle diagonal light sheen sweep
- Ambient hero loops: `8s–14s` smooth `transform`/`opacity` choreography, fully paused under `@media (prefers-reduced-motion: reduce)`

## 4. Layout & Accessibility
- Target viewport: `375px–480px`, `min-height: var(--tg-viewport-stable-height, 100dvh)`
- Safe-area insets respected on topbar and floating bottom dock
- Minimum touch target: `44×44px`
- Icons: crisp `currentColor` SVGs (`1.8px–2px` stroke) adapting cleanly to dark and light themes
