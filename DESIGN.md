# SPARK 18+ — Design System (`DESIGN.md`)

## 1. Art Direction
- **Archetype**: Acid Vinyl Rave (Borderless Dynamic Fusion of Retro 70s Poster Warmth + Berlin Rave Lime).
- **Audience & Context**: Mobile-first Telegram Mini App (`375px–440px`) for parties, couples, and 1v1 duels.
- **Core Principles**:
  1. **Zero Heavy Frames**: No chunky outlines or hard box borders. Depth is achieved purely through surface contrast, soft ambient elevation shadows, and subtle gradient washes.
  2. **Kinetic Contrast**: Deep vinyl charcoal (`#0C0C0E`) canvas paired with high-voltage acid lime (`#CCFF00`), hot terracotta-orange (`#FF5A26`), and warm analog cream (`#F4EFE2`) poster cards.
  3. **Sleek Floating Bottom Dock**: Borderless frosted-charcoal capsule dock (`backdrop-filter: blur(22px)`) with a luminous acid-lime active pill and crisp SVG icons.
  4. **WCAG 2.2 AA+ Legibility**: High-contrast `#F6F4EF` on dark surfaces and `#0D0D10` on lime, orange, and cream surfaces.

## 2. Three-Tier Design Tokens

### Primitive Tokens
- `--p-vinyl: #0C0C0E`
- `--p-vinyl-elevated: #17171B`
- `--p-vinyl-soft: #222228`
- `--p-cream: #F4EFE2`
- `--p-ink: #0D0D10`
- `--p-ink-light: #F6F4EF`
- `--p-ink-muted: #9E9CA8`
- `--p-lime: #CCFF00`
- `--p-orange: #FF5A26`
- `--p-mint: #34D399`
- `--p-cyan: #38BDF8`
- `--p-lavender: #A78BFA`
- `--p-radius-card: 24px`
- `--p-radius-btn: 16px`
- `--p-radius-pill: 999px`

### Semantic Tokens
- `--bg: var(--p-vinyl)`
- `--surface: var(--p-vinyl-elevated)`
- `--surface-2: var(--p-vinyl-soft)`
- `--text: var(--p-ink-light)`
- `--text-muted: var(--p-ink-muted)`
- `--focus-ring: 0 0 0 3px rgba(204, 255, 0, 0.45)`

### Component Tokens
- **Borderless Card**: `border: none`, `border-radius: 24px`, `box-shadow: 0 14px 34px rgba(0, 0, 0, 0.38)`
- **Dynamic Button**: `border: none`, `border-radius: 16px`, smooth spring press `transform: scale(0.97)`
- **Typography**: `Unbounded` (700–900) for display titles, scores, and badges; `Inter` (500–800) for tasks and controls.
