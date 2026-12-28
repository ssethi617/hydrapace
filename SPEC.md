# HydraPace (MVP v1.0) — Product & Technical Specification

## 1. Objective
Build a local-first, cross-platform (iOS & Android, with Web preview) hydration tracking app that eliminates the top 10 failure modes of category leaders (WaterMinder, Waterllama, Hydro Coach, Plant Nanny, My Water): notification fatigue, manual logging friction, static goals, unreliable Android background reminders, poor beverage science, fragile gamification cliffs, aggressive paywalls/ads, clunky back-dating, siloed health data, and the 9 PM catch-up chug problem.

---

## 2. Competitive Matrix: Top 10 Failures Eliminated

| # | Competitor Failure | HydraPace MVP Solution |
| :--- | :--- | :--- |
| 1 | Notification Fatigue (dumb timers) | Context-aware pacing windows (Morning/Afternoon/Evening), soft bedtime cutoff, adaptive backoff after 2 consecutive ignores |
| 2 | Manual Logging Friction | Zero-open interactive notifications (`+ [My Bottle]`, `Snooze 30m`), Home/Lock Widgets, Live Activity / Dynamic Island, 1-tap primary preset |
| 3 | Static Daily Goals | Weight baseline + dynamic weather (>27°C / >32°C) and workout duration scaling (+350ml per 30m) |
| 4 | Unreliable Background Reminders (Android) | Native Notifee exact alarms (`SCHEDULE_EXACT_ALARM` + `RECEIVE_BOOT_COMPLETED`) + 10-second onboarding battery-optimization diagnostic |
| 5 | Poor Beverage Science | Free built-in hydration multipliers for 8 drink categories (electrolytes 1.15x, milk 1.10x, water 1.0x, tea 0.95x, juice 0.90x, coffee/soda 0.85x, alcohol -0.50x) |
| 6 | Gamification Cliff | Anti-fragile Streak Freezes (1 earned per 7 consecutive met days, max 2 stored) + 1-tap evening energy check-in |
| 7 | Aggressive Paywalls & Ads | Zero ads forever; core logging, custom containers, beverage science, and reliable reminders 100% free |
| 8 | Clunky Back-Dating & Rigid Pacing | Effortless back-date logging/editing that immediately recalculates window deficit and reschedules the next exact alarm |
| 9 | App Fatigue & Siloed Health Data | Two-way HealthKit & Health Connect sync (`READ_HYDRATION` / `WRITE_HYDRATION` / `READ_EXERCISE`) with bundle-ID + `externalSyncId` deduplication |
| 10 | The 9 PM Chug Problem | 3 time-boxed windows (40% Morning / 40% Afternoon / 20% Evening) ending at soft cutoff = `bedtime - 2h` |

### Table Stakes Included
- Visual liquid progress ring/fill with immediate scannability
- Custom container presets (`ml` or `oz`) with one-tap logging
- Instant 5-second undo toast + tap-to-edit / delete on every log entry
- Local-first storage with zero forced account creation (< 60s onboarding to first log)
- Clean 7-day / 30-day history view with glass-by-glass day breakdown and native Light/Dark mode

---

## 3. Tech Stack & Dependencies
- **Framework:** React Native + Expo SDK 58 (Continuous Native Generation / Prebuild, Dev Client) + TypeScript (`strict: true`, `noUncheckedIndexedAccess: true`)
- **Navigation:** Expo Router (file-based routing in `src/app/`)
- **Local Storage:** `expo-sqlite` + Drizzle ORM (`drizzle-orm/expo-sqlite`, `drizzle-kit` migrations) with offline `localStorage` adapter on Web
- **State Management:** Zustand (thin reactive bridge over repository + `src/domain/`)
- **Styling:** NativeWind v4.2.7 (Tailwind CSS 3) with Mineral Daylight (Light) / Midnight Reef (Dark) design tokens
- **Notifications & Alarms:** `@notifee/react-native` (Android `SCHEDULE_EXACT_ALARM`, `RECEIVE_BOOT_COMPLETED`, headless `onBackgroundEvent`)
- **Health Integrations:** `react-native-health` (iOS HealthKit) + `react-native-health-connect` v5.2 (Android Health Connect)
- **Widgets & Live Activities:** Expo Config Plugin (`src/plugins/withHydraPaceNative.ts`) + SwiftUI WidgetKit (iOS) / Jetpack Glance (Android) reading shared local snapshot storage
- **Weather (Pro):** Open-Meteo API (`api.open-meteo.com`, no API key, cached once per morning via coarse location)
- **Monetization:** `react-native-purchases` (RevenueCat) for Pro entitlements (Annual / Lifetime)
- **Testing:** Jest (`ts-jest`) + `better-sqlite3` for real SQLite Drizzle repository tests

---

## 4. Technical Architecture

### 4.1 System & Data Flow Diagram
```mermaid
graph TD
    subgraph Presentation["Presentation & Entry Points"]
        UI[Expo Router Screens]
        WDG[iOS WidgetKit / Android Glance]
        NTF[Notifee Background Action]
    end

    subgraph Domain["Pure Domain Engine (src/domain/)"]
        PACE[Pacing & Cutoff Engine]
        BEV[Beverage Multiplier Math]
        GOAL[Dynamic Goal Calculator]
        BOFF[Adaptive Backoff & Streak Freeze]
        SYNC[Health Sync Deduplicator]
        INS[History & Correlation Insights]
    end

    subgraph Data["Local Data Layer (src/data/)"]
        DB[(SQLite via Drizzle)]
        GRP[Shared Storage / App Groups]
    end

    subgraph Native["Native OS Bridges (src/native/)"]
        ALM[Notifee Exact Alarm Scheduler]
        HK[Apple HealthKit / Health Connect]
        WX[Open-Meteo Weather Client]
        RC[RevenueCat Entitlements]
    end

    UI --> Domain
    WDG --> GRP
    NTF --> Domain

    Domain --> DB
    DB --> GRP
    Domain --> ALM
    HK <--> SYNC
    SYNC --> DB
    WX --> GOAL
    RC --> GOAL
```

### 4.2 Directory Structure & Module Boundaries
Agents MUST respect strict layer isolation. Never import React, React Native, Expo, SQLite, Notifee, or network libraries inside `src/domain/`.

```text
src/
├── app/                  # Expo Router screens (_layout, +html, onboarding, (tabs)/index, history, settings)
├── components/           # Pure presentational UI components (no domain math)
├── theme/                # Design tokens (Light/Dark palettes, typography) & ThemeProvider
├── domain/               # PURE TypeScript modules (100% Jest coverage required)
│   ├── types.ts          # Shared domain models & contracts
│   ├── beverage.ts       # Hydration multipliers -> effectiveVolumeMl
│   ├── pacing.ts         # 3-window split (40/40/20), bedtime cutoff, back-date recalculation
│   ├── goal.ts           # Baseline weight formula + weather/workout modifiers
│   ├── backoff.ts        # Adaptive notification backoff & streak freeze state machine
│   ├── sync.ts           # HealthKit/Health Connect deduplication & outbound selection
│   ├── units.ts          # ml/oz & kg/lb conversion and formatting
│   ├── insights.ts       # 7d/30d summaries, energy correlation, beverage mix
│   └── index.ts          # Clean barrel exports
├── data/                 # Drizzle schema, migrations, SQLite repository (+ .web adapter), Widget snapshot writer
├── native/               # Isolated wrappers for Notifee, HealthKit/Health Connect, Open-Meteo, RevenueCat
├── store/                # Zustand store bridging repository, domain engine, and native wrappers
└── plugins/              # Expo Config Plugin + SwiftUI WidgetKit & Jetpack Glance templates
```

### 4.3 Critical Execution Flows
1. **Zero-Open Background Logging:** Register `notifee.onBackgroundEvent` at the root entry point (`src/app/_layout.tsx`). Tapping `+ [Primary Container]` on a lock-screen notification writes the `DrinkLog` (`source: 'notification'`) to SQLite, refreshes the shared widget snapshot, resets adaptive backoff, recalculates the next pacing alarm via `src/domain/pacing.ts`, and cancels the displayed notification without foregrounding the app.
2. **Two-Way Health Sync (No Double-Counting):** On outbound write to HealthKit or Health Connect, store the returned external UUID in `drink_logs.external_sync_id` and tag the record with `com.hydrapace.app`. On inbound read, `src/domain/sync.ts` skips any record whose source matches `com.hydrapace.app`, whose `externalSyncId` already exists locally, or whose volume is non-positive.
3. **Back-Dated Log Recalculation:** Whenever a user adds, edits, or deletes a past `DrinkLog`, immediately recompute the active window deficit and reschedule the next exact alarm so the user is never nagged right after catching up.
4. **Android Alarm Reliability:** Schedule reminders with `SCHEDULE_EXACT_ALARM` (`alarmManager: { allowWhileIdle: true }`) and register `RECEIVE_BOOT_COMPLETED` to reschedule active window alarms after reboot.

---

## 5. Functional Requirements

### 5.1 Zero-Friction Onboarding (< 60s, No Auth)
- Collect only 4 inputs:
  1. Unit preference (`ml` or `oz`) & Weight (`kg` / `lb`) with live `weightKg * 33` baseline preview
  2. Wake time & Bedtime (auto-sets soft hydration cutoff = `bedtime - 2h`)
  3. Primary container preset (e.g., `My Bottle — 750ml`)
  4. Notification permission + HealthKit / Health Connect permission (+ Android-only 1-screen battery-optimization / `SCHEDULE_EXACT_ALARM` diagnostic)

### 5.2 Smart Pacing & Cutoff Engine
- Divide daily goal between `wakeTime` and `cutoffTime` (`bedtime - 2h`):
  - **Morning (40%)** | **Afternoon (40%)** | **Evening (20%)**
- **Adaptive Backoff:** After 2 consecutive ignored notifications, double the interval multiplier (capped at 4x) and pause reminders until the next pacing window. Logging a drink resets ignores, multiplier, and pause; snoozing resets ignores and pause.
- **Hard Cutoff Guard:** Never schedule a reminder at or after `cutoffTime` or while in `sleep` window.

### 5.3 Built-In Beverage Science (Free Core)
| Beverage Type | Multiplier | Effect |
| :--- | :--- | :--- |
| Water / Sparkling Water | `1.00` | Baseline reference |
| Electrolytes / ORS | `1.15` | Enhanced retention |
| Milk (Dairy / Plant) | `1.10` | Slow gastric emptying + electrolytes |
| Tea (Herbal / Green / Black) | `0.95` | Mildly hydrating |
| Juice / Smoothie | `0.90` | Sugar/solute offset |
| Coffee / Espresso | `0.85` | Net positive despite caffeine |
| Soda | `0.85` | Light offset |
| Alcohol (Beer / Wine / Spirits) | `-0.50` | Net dehydrating |

### 5.4 Dynamic Goals (Pro, Feature-Flagged)
- **Baseline:** `baseMl = Math.round(weightKg * 33)`
- **Workout:** `+350ml` per 30 min of logged workout (via HealthKit / Health Connect)
- **Local Weather:** `+250ml` when daily high > `27°C` (80°F); `+500ml` when > `32°C` (90°F)

### 5.5 Anti-Fragile Motivation & History
- 7-day & 30-day bar chart showing daily completion vs. dynamic target with tap-to-inspect glass-by-glass breakdown
- **Streak Freeze:** Earn 1 automatic freeze per 7 consecutive met days (max 2 stored); automatically shields 1 missed day so progress does not collapse
- **Optional 1-Tap Evening Check-In:** At cutoff time, prompt `Energy: Low / OK / High` and correlate hydration % with reported energy

### 5.6 Local Data Schema (Drizzle / SQLite)
- `drink_logs`: `id` (text PK), `timestamp` (text ISO-8601), `beverage_type` (text), `raw_volume_ml` (integer), `multiplier` (real), `effective_volume_ml` (integer), `source` (`app | widget | notification | health_sync`), `external_sync_id` (text nullable unique)
- `user_profile`: `id` (integer PK default 1), `unit` (`ml | oz`), `weight_kg` (real), `wake_time` (text HH:mm), `bedtime` (text HH:mm), `cutoff_minutes_before_bed` (integer default 120), `primary_container_ml` (integer), `streak_freezes` (integer default 0), `is_pro` (integer boolean default 0), `onboarding_completed` (integer boolean default 0), `theme_mode` (`system | light | dark`)
- `container_presets`: `id` (text PK), `label` (text), `volume_ml` (integer), `beverage_type` (text), `is_primary` (integer boolean), `sort_order` (integer)
- `daily_checkins`: `date` (text PK YYYY-MM-DD), `energy_level` (`low | ok | high`)
- `reminder_state`: `id` (integer PK default 1), `consecutive_ignores` (integer default 0), `interval_multiplier` (integer default 1), `paused_until_window` (text nullable), `snooze_until` (text nullable), `last_scheduled_at` (text nullable), `last_reason` (text nullable)

---

## 6. Negative Constraints (Strict Prohibitions)

### 6.1 Product Scope Exclusions (Do NOT Build in MVP)
- NO user authentication, login screens, OAuth, or cloud sync backends.
- NO ads, ad SDKs, third-party tracking/analytics SDKs, or interstitial paywalls blocking core logging, custom containers, or beverage multipliers.
- NO standalone watchOS or Wear OS apps (rely on mirrored interactive notifications).
- NO social feeds, leaderboards, punishing/dying virtual pets, or AI camera/meal scanning. *(v2.0's zero-guilt Bioluminescent Aquarium visitors never die or punish — they simply swim into deeper, dimmer shadows on a broken streak and brighten immediately on the next log.)*
- NO rigid interval-only timers that fire past `cutoffTime`.

### 6.2 Technical & Architectural Anti-Patterns (Do NOT Write)
- NO business logic (pacing, multipliers, goal math, backoff, sync dedupe) inside React components, Zustand stores, or SQLite repositories — keep 100% of it in `src/domain/`.
- NO raw SQL string interpolation — use Drizzle ORM query builders exclusively.
- NO background polling intervals (`setInterval` / `BackgroundFetch`) for reminder delivery — use native Notifee exact triggers only.
- NO `any` types, `@ts-ignore`, or unvalidated external API responses.
- NO manual edits to `ios/` or `android/` native folders wiped by `expo prebuild` — all native config MUST live in Expo Config Plugins (`src/plugins/`).
- NO external network calls required for cold app launch or core logging (must work 100% offline).

---

## 7. Verification & Exit Gates
Before marking any task or phase complete:
1. `npx tsc --noEmit` — zero TypeScript errors.
2. `npm run test:coverage` — 100% pass rate across all Jest suites and **100% statements/branches/functions/lines coverage on `src/domain/**/*.ts`**.
3. Architecture audit — zero React/Native/Expo/SQLite imports in `src/domain/`, zero `any` or `@ts-ignore` in `src/`, zero raw SQL string interpolation in `src/data/`.
4. Offline cold launch & onboarding-to-first-log verification under 60 seconds with zero console errors.
