---
trigger: always_on
description: Enforces HydraPace's Coastal Glass & Calm Cerulean visual system, light/dark parity, accessibility, and motion standards.
---

# UI Design System Rules — Coastal Glass & Calm Cerulean

- Follow [docs/DESIGN_SYSTEM.md](../../docs/DESIGN_SYSTEM.md) for all colors, typography, radii, and elevation tokens.
- **Light Mode (Mineral Daylight):** `#F4F7FA` alabaster canvas, `#FFFFFF` mineral cards, `#0C1E2E` deep marine ink, `#0284C7` cerulean primary, `#0D9488` sea-glass teal success, `#D97706` amber warning.
- **Dark Mode (Midnight Reef):** `#08131D` marine canvas, `#0F1F2E` deep slate cards, `#EFF6FC` crisp ink, `#38BDF8` luminous cyan primary, `#2DD4BF` seafoam teal success, `#FBBF24` warm amber.
- **Forbidden Visual Clichés:**
  - NO purple or violet accents on dark backgrounds.
  - NO glowing colored borders or neon outlines.
  - NO pulsing biscuit/pill badges above headlines.
  - NO gradient-filled text headlines or grid-mesh backgrounds.
  - NO over-nested cards (keep surface nesting <= 2 levels).
  - NO icon-stuffed bento clutter or gratuitous dashboard boxes.
- **Typography & Precision:** Use `Plus Jakarta Sans` with `fontVariant: ['tabular-nums']` on every volume readout, percentage, multiplier, clock time, and streak counter.
- **Ergonomics:** Minimum `44×44` tap targets on every interactive control; subtle spring press feedback and Expo haptics on native log/undo actions; full Light and Dark parity with WCAG AA contrast.
- **Mobile-First Web Presentation:** On desktop web viewports (`>= 520px`), `AppShell` frames the app in a calm centered `430px` phone canvas with subtle mineral depth so the visual audit mirrors a real device.
