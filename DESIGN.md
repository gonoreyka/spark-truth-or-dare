# SPARK 18+ — Design System (`DESIGN.md`)

## 1. Art Direction
- **Archetype**: Tactile Candy Cartoon Minimal (2D flat cartoon clarity + generous whitespace).
- **Audience & Context**: Mobile-first Telegram Mini App (`375px–440px`) for parties and couples.
- **Core Principles**:
  1. One primary focus per screen with generous breathing room.
  2. Flat, vivid cartoon color blocks with crisp `2.5px` ink outlines (`#1A1A24`) and tactile `5px` bottom-lip depth.
  3. Custom 2D vector SVG icons with bold strokes instead of raw system emojis for UI controls and deck illustrations.
  4. High-contrast ink (`#1A1A24` on bright pastels, `#FFFFFF` on `#1A1A24`) exceeding WCAG 2.2 AA (4.5:1+).

## 2. Three-Tier Design Tokens

### Primitive Tokens
- `--p-cream: #FFFDF7`
- `--p-ink: #1A1A24`
- `--p-ink-soft: #525266`
- `--p-yellow: #FFD43B`
- `--p-mint: #5EEAD4`
- `--p-coral: #FF7597`
- `--p-cyan: #60A5FA`
- `--p-lavender: #C4B5FD`
- `--p-white: #FFFFFF`
- `--p-radius-card: 22px`
- `--p-radius-btn: 16px`
- `--p-radius-pill: 999px`

### Semantic Tokens
- `--bg: var(--p-cream)`
- `--surface: var(--p-white)`
- `--text: var(--p-ink)`
- `--text-muted: var(--p-ink-soft)`
- `--border-w: 2.5px`
- `--border-color: var(--p-ink)`
- `--focus-ring: 0 0 0 3px var(--p-cyan)`

### Component Tokens
- **Tactile Card**: `border: 2.5px solid #1A1A24`, `border-radius: 22px`, `box-shadow: 0 5px 0 #1A1A24`
- **Tactile Button**: `border: 2.5px solid #1A1A24`, `border-radius: 16px`, `box-shadow: 0 4px 0 #1A1A24`, active press `translateY(3px)` + `box-shadow: 0 1px 0 #1A1A24`
- **Typography**: `Unbounded` (800–900) for display titles/badges; `Inter` (500–800) for body, tasks, and controls.
