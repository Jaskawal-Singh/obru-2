# OBRU — Design System & Visual Principles

> **Status Reference**
> - **CURRENT**: Tailwind CSS v4 design tokens and utility styles in `obru-2/src/styles.css` sharing the identical warm glowing ember aesthetic and typography of `obru-waitlist`.
> - **PROPOSED**: Shared cross-platform design token package (`packages/design-tokens`) driving both Web and React Native mobile clients.
> - **NOT YET IMPLEMENTED**: Native mobile design tokens bridge, haptic interaction system, adaptive mobile gesture sheet, and fluid bottom-bar navigation.

---

## 1. Design Philosophy

OBRU is built on three core aesthetic and functional tenets:

1. **Warmth & Tactility (Not Cold Utility)**: Memory is deeply human. OBRU avoids sterile, clinical productivity software aesthetics (cold grays, harsh blues) in favor of warm stone, glowing embers, and organic paper textures.
2. **Effortless Ingestion (Sub-Second Cognitive Friction)**: Capture interfaces must be instant, thumb-friendly, and require zero mandatory organization, folder selection, or tag typing.
3. **Calm Discovery (Context When Needed)**: Search and recall interfaces present clear, focused, distilled cards with rich typography and structured entity badges rather than overwhelming information tables.

---

## 2. Color Palette (OKLCH Native)

All colors are specified in perceptually uniform `oklch` color space to ensure smooth gradients, harmonious contrast, and consistent optical weight across light and dark modes.

### Light Theme (Primary Experience)

| Token | OKLCH Value | Semantic Purpose |
| :--- | :--- | :--- |
| `--background` | `oklch(0.977 0.008 84.6)` | Warm natural stone/parchment background |
| `--foreground` | `oklch(0.242 0.014 55.2)` | Deep warm ink for high-legibility body text |
| `--ink` | `oklch(0.242 0.014 55.2)` | Primary text and sharp boundary accents |
| `--card` | `oklch(0.995 0.004 84.6)` | Elevated pure warm surface for memory cards |
| `--primary` | `oklch(0.52 0.14 46.5)` | Terracotta / rich warm ember for active actions |
| `--glow` | `oklch(0.66 0.15 58)` | Radiant amber accent for highlights and active badges |
| `--muted` | `oklch(0.945 0.012 82)` | Subdued container fills and pill backgrounds |
| `--muted-foreground` | `oklch(0.53 0.02 60)` | Secondary metadata, timestamps, and captions |
| `--border` | `oklch(0.905 0.012 80)` | Subtle organic card borders and dividers |

### Gradients & Elevation

* **`--gradient-warm`**: `linear-gradient(140deg, oklch(0.985 0.012 86), oklch(0.955 0.028 76))`
* **`--gradient-ember`**: `linear-gradient(135deg, var(--primary), var(--glow))`
* **`--shadow-soft`**: `0 1px 2px oklch(0.3 0.03 60 / 0.04), 0 12px 32px -18px oklch(0.35 0.05 55 / 0.28)`
* **`--shadow-lift`**: `0 2px 6px oklch(0.3 0.03 60 / 0.05), 0 24px 48px -24px oklch(0.4 0.08 50 / 0.35)`

### Dark Theme

* `--background`: `oklch(0.129 0.042 264.695)`
* `--card`: `oklch(0.208 0.042 265.755)`
* `--foreground`: `oklch(0.984 0.003 247.858)`
* `--primary`: `oklch(0.929 0.013 255.508)`

---

## 3. Typography Hierarchy

OBRU pairs an expressive, editorial serif with a high-readability geometric sans:

| Role | Font Family | Tailwind Class | Usage |
| :--- | :--- | :--- | :--- |
| **Display & Titles** | **Instrument Serif** | `font-display` / `h1`, `h2` | Memory titles, hero section headers, screen titles |
| **UI & Body** | **DM Sans** | `font-sans` / default | Body copy, search input, metadata pills, buttons |
| **Code & Numbers** | Standard Monospace | `font-mono` | Serial numbers, dates, SKU codes, verification hashes |

---

## 4. Radii & Surface Design

OBRU uses generous, organic corner radii to evoke tactile physical cards:

* Base Radius: `--radius: 1.25rem` (20px)
* Card Radius: `--radius-2xl` (28px)
* Pill / Badge Radius: `rounded-full` (9999px)

### Utility Classes

* **`surface`**: Applies `--color-card`, organic border, `rounded-2xl`, and `--shadow-soft`.
* **`ember`**: Applies `--gradient-ember` with high-contrast text for high-importance actions.
* **`rise`**: Applies smooth entry translation animation (`translateY(10px)` → `0`).
* **`breathe`**: Applies subtle pulse animation for active recording and AI processing states.

---

## 5. Mobile-First Experience Patterns

1. **Thumb-Zone Capture**: The primary capture action is permanently accessible in the bottom center / bottom right of the viewport.
2. **Zero-Organization Feed**: The home feed surfaces memories grouped intelligently by recency and relevance without forcing folder trees.
3. **Status Feedback**:
   * `processing`: Subtle amber glowing spinner / "breathe" indicator ("Understanding…").
   * `ready`: Crisp card reveal with automatically extracted tags and entities.
   * `failed`: Gentle failure banner with direct single-tap "Retry" action.
4. **Adaptive Modals & Sheets**: Bottom sheets for quick details on mobile devices, transitioning to centered dialogs on desktop viewports.
