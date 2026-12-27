# HydraPace Design System — Coastal Glass & Calm Cerulean

## 1. Visual Direction
Calm, precision hydration instrumentation inspired by architectural mineral glass, marine depth, and Apple Health / Oura-grade restraint. Crisp high-contrast daylight surfaces paired with a deep ocean night theme — zero purple-on-dark, zero neon outlines, zero gamified clutter.

## 2. Color Tokens

### Light Mode — Mineral Daylight
| Token | Hex | Usage |
| :--- | :--- | :--- |
| `canvas` | `#F4F7FA` | Primary screen backdrop (soft alabaster mineral) |
| `surface` | `#FFFFFF` | Primary elevated cards & bottom sheets |
| `surfaceMuted` | `#EAF0F6` | Inset controls, unselected chips, secondary tracks |
| `border` | `#D7E2EC` | Hairline mineral dividers |
| `ink` | `#0C1E2E` | Primary headings & tabular numbers |
| `inkSecondary` | `#445C70` | Subtitles, metadata, labels |
| `inkTertiary` | `#647D92` | Captions, muted timestamps |
| `primary` | `#0284C7` | Cerulean primary action, active tab, morning/afternoon fill |
| `primarySoft` | `#E0F2FE` | Soft cerulean tint pill & selected states |
| `accentTeal` | `#0D9488` | Sea-glass teal completion, streak freeze, ahead-of-pace |
| `accentTealSoft` | `#CCFBF1` | Soft teal tint |
| `warning` | `#D97706` | Behind pace, bedtime cutoff caution, coffee/soda offset |
| `warningSoft` | `#FEF3C7` | Soft amber tint |
| `danger` | `#DC2626` | Alcohol negative hydration offset & destructive delete |
| `dangerSoft` | `#FEE2E2` | Soft rose tint |

### Dark Mode — Midnight Reef
| Token | Hex | Usage |
| :--- | :--- | :--- |
| `canvas` | `#08131D` | Deep marine background |
| `surface` | `#0F1F2E` | Mineral slate card surface |
| `surfaceMuted` | `#162A3C` | Inset controls, unselected chips, secondary tracks |
| `border` | `#1F364B` | Subtle structural divider |
| `ink` | `#EFF6FC` | Primary headings & tabular numbers |
| `inkSecondary` | `#9BB4C9` | Subtitles & metadata |
| `inkTertiary` | `#6B87A0` | Captions & timestamps |
| `primary` | `#38BDF8` | Luminous sky cyan action & active fill |
| `primarySoft` | `#0C334D` | Deep translucent cyan tint |
| `accentTeal` | `#2DD4BF` | Seafoam teal completion & freeze badge |
| `accentTealSoft` | `#113836` | Deep seafoam tint |
| `warning` | `#FBBF24` | Warm amber cutoff / behind pace |
| `warningSoft` | `#3A2A0A` | Deep amber tint |
| `danger` | `#F87171` | Negative multiplier & destructive delete |
| `dangerSoft` | `#3B151A` | Deep coral tint |

## 3. Typography
- **Font Family:** `Plus Jakarta Sans` (Regular 400, Medium 500, SemiBold 600, Bold 700, ExtraBold 800)
- **Tabular Figures:** Always apply `fontVariant: ['tabular-nums']` to volumes, goals, percentages, multipliers, times, and streaks.
- **Scale:**
  - Hero Orb Counter: `38px` / `-1.2px` tracking / `800`
  - Screen Title: `26px` / `-0.6px` tracking / `700`
  - Section Title: `16px` / `-0.2px` tracking / `700`
  - Card Metric: `20px` / `-0.3px` tracking / `700`
  - Body / Primary Control: `15px` / `600`
  - Caption / Metadata: `12px` / `500`

## 4. Signature Component: Living Liquid Orb (`HydrationOrbRing`)
- Outer segmented SVG arc divided into 3 precision tracks mirroring **Morning (40%)**, **Afternoon (40%)**, and **Evening (20%)** with subtle 4px rounded gaps.
- Crisp time-of-day needle dot traveling around the perimeter arc between `wakeTime` and `cutoffTime`.
- Clipped circular mineral glass vessel filled with layered cerulean-to-sea-glass dual sine waves rising smoothly to `min(100%, effectiveMl / dynamicGoalMl)`.
- Subtle top-left specular arc reflection and bottom depth shadow for tangible glass dimensionality without neon glows.

## 5. Layout, Elevation & Motion
- **Radii:** Cards `22px`, Primary CTA `18px`, Chips/Pills `999px`, Modal Sheet top `28px`.
- **Spacing:** `4px` base grid; screen horizontal padding `20px`; card internal padding `16–20px`; section gap `16px`.
- **Max Nesting:** Keep card surface nesting `<= 2` levels.
- **Touch Targets:** Minimum `44×44` pt on every interactive button, row action, and chip.
- **Motion:** Spring press feedback (`scale: 0.97`), smooth animated wave phase & fill transitions, subtle 5-second floating Undo toast countdown bar.
