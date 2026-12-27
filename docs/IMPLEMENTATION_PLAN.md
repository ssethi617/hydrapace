# HydraPace — 4-Phase Implementation Plan

Status legend: `[x]` Complete · `[ ]` Pending

## Phase 1 — Pure Domain Engine & Drizzle Data Layer
- [x] Scaffold Expo SDK 58 + TypeScript strict mode (`src/app/` routing, NativeWind v4.2.7, Drizzle ORM)
- [x] Author `SPEC.md`, `AGENTS.md`, `.agents/rules/*`, `.agents/skills/*`, `docs/DESIGN_SYSTEM.md`
- [x] `src/domain/types.ts` — shared contracts
- [x] `src/domain/beverage.ts` — 8 beverage multipliers & effective ml math (integer-scaled rounding)
- [x] `src/domain/goal.ts` — `weightKg * 33` baseline + Pro weather/workout modifiers
- [x] `src/domain/pacing.ts` — 40/40/20 split, `bedtime - 2h` cutoff, back-date alarm recalculation
- [x] `src/domain/backoff.ts` — adaptive backoff state machine & streak freeze engine (max 2)
- [x] `src/domain/sync.ts` — HealthKit / Health Connect deduplication & outbound selection
- [x] `src/domain/units.ts` — `ml`/`oz`, `kg`/`lb`, clock formatting
- [x] `src/domain/insights.ts` — 7d/30d summaries, energy correlation, beverage mix
- [x] `src/data/schema.ts` + `drizzle/0000_living_mach_iv.sql` generated SQL migration
- [x] `src/data/client.ts`, `src/data/client.web.ts`, `src/data/repository.ts`, `src/data/repository.web.ts`
- [x] `src/data/widgetSnapshot.ts` + `src/data/widgetSnapshot.web.ts`
- [x] Jest unit tests with **100% coverage on `src/domain/`** + real SQLite `better-sqlite3` repository tests

## Phase 2 — Theme, State Bridge, Onboarding & Core UI
- [x] `src/theme/tokens.ts` + `src/theme/ThemeProvider.tsx` (Light: Mineral Daylight, Dark: Midnight Reef)
- [x] `src/store/useHydraStore.ts` (thin Zustand bridge delegating all math to `src/domain/`)
- [x] `src/app/+html.tsx` + `src/app/_layout.tsx` (fonts, background handler registration, onboarding guard)
- [x] `src/app/onboarding.tsx` (< 60s, 4 steps, zero auth, Android battery check)
- [x] `src/app/(tabs)/_layout.tsx` (`Today`, `History`, `Settings`)
- [x] `src/app/(tabs)/index.tsx` (Hero Liquid Orb, 3-Window Pacing Strip, Quick-Log Dock, Evening Check-In, Timeline, Beverage & Back-Date Modal, 5s Undo Toast)
- [x] `src/app/(tabs)/history.tsx` (7D/30D SVG Bar Chart, tap-to-inspect day breakdown, Streak Freeze card, Hydration × Energy correlation, Beverage Mix)
- [x] `src/app/(tabs)/settings.tsx` (Profile & Schedule, Containers, Notification Simulator, Android Exact Alarm Diagnostic, Pro Dynamic Goals & Health Sync, Appearance, Live Widget Preview)

## Phase 3 — Exact Alarms & Zero-Open Background Notification Logging
- [x] `src/native/notifications.ts` & `src/native/notifications.web.ts`
- [x] Android high-importance channel + iOS category (`LOG_PRIMARY_CONTAINER`, `SNOOZE_30M`)
- [x] `notifee.onBackgroundEvent` headless SQLite write + widget refresh + backoff reset + next alarm reschedule
- [x] Android exact-alarm & battery-optimization diagnostic helpers

## Phase 4 — Two-Way Health Sync, Open-Meteo Weather, RevenueCat & Native Widgets
- [x] `src/native/health.ts` & `src/native/health.web.ts` (deduplicated two-way sync via `src/domain/sync.ts`)
- [x] `src/native/weather.ts` (Open-Meteo daily high, no key, coarse location, cached daily, validated)
- [x] `src/native/purchases.ts` & `src/native/purchases.web.ts` (RevenueCat Pro entitlement wrapper)
- [x] `src/plugins/withHydraPaceNative.ts` + `app.config.ts` + SwiftUI WidgetKit & Jetpack Glance templates
- [x] `src/plugins/__tests__/withHydraPaceNative.test.ts`

## Verification Exit Gate
- [x] `npx tsc --noEmit` exits 0
- [x] `npm run test:coverage` passes with 100% `src/domain/` coverage (9/9 suites, 27/27 tests)
- [x] Layer isolation & negative-constraint grep audit passes
- [x] Live browser end-to-end walkthrough + Light & Dark mode screenshot audit
