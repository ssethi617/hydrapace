<div align="center">
  <img src="./assets/images/icon.png" alt="HydraPace app icon" width="112" height="112" style="border-radius: 24px;" />

  <h1>HydraPace</h1>
  <p><strong>Local-first, offline-first smart hydration pacing for iOS, Android &amp; Web.</strong></p>
  <p>Built with Expo SDK 58, React Native, TypeScript (strict), Drizzle SQLite, Coastal Glass theme tokens, Notifee exact alarms, and two-way HealthKit / Health Connect sync.</p>

  <p>
    <a href="https://github.com/ssethi617/hydrapace/raw/apk-release/HydraPace-v1.0.1.apk"><strong>Download Android APK (v1.0.1 · 75.1 MB)</strong></a>
    &nbsp;·&nbsp;
    <a href="https://github.com/ssethi617/hydrapace/releases/tag/v1.0.1">Release Notes</a>
    &nbsp;·&nbsp;
    <a href="./SPEC.md">Product &amp; Technical Spec</a>
    &nbsp;·&nbsp;
    <a href="./docs/DESIGN_SYSTEM.md">Design System</a>
  </p>
</div>

---

## Direct Android Download (v1.0.1)

| Field | Value |
| :--- | :--- |
| **Release** | [`v1.0.1`](https://github.com/ssethi617/hydrapace/releases/tag/v1.0.1) |
| **APK Asset** | [`HydraPace-v1.0.1.apk`](https://github.com/ssethi617/hydrapace/raw/apk-release/HydraPace-v1.0.1.apk) (`78,736,786` bytes / 75.1 MB) |
| **Package ID** | `com.hydrapace.app` (`versionCode 2`, `versionName 1.0.1`) |
| **Android Support** | Android 8.0+ (`minSdkVersion 26`) · `targetSdkVersion 36` · `compileSdkVersion 37` |
| **Architectures** | `arm64-v8a`, `armeabi-v7a` (embedded Hermes JS bundle, R8 release minification disabled for runtime reliability, no dev server needed) |
| **Signature** | APK Signature Scheme v2 verified (`apksigner verify --verbose`, `zipalign -c -P 16 4` 16 KB page-aligned, signed with Android debug keystore for sideloading) |
| **SHA-256** | `44dccc6f0ab02c026a9dffb7571f5557f01502cc5edb8d417f5ba75233fce052` |

> **Hosting note:** The APK binary is stored on the dedicated orphan [`apk-release`](https://github.com/ssethi617/hydrapace/tree/apk-release) branch (alongside `SHA256SUMS.txt`) so `main` stays lightweight for cloning and development.
>
> **Sideloading on Android:** Download the APK directly onto your phone, tap it, enable **Install unknown apps** when prompted, and complete the 4-step setup to grant exact alarms, battery optimization exemption, and Health Connect permissions. (`v1.0.1` uses `versionCode 2`, so it installs directly over `v1.0.0`, though uninstalling `v1.0.0` first is also fine.)

### v1.0.1 Release Notes (Android Launch Fix & Emulator Verified)

- **Fixed v1.0.0 Android launch crash (R8):** Reproduced on Android 12 (`API 31`) where `androidx.startup.InitializationProvider` failed to instantiate `androidx.work.impl.WorkDatabase_Impl` (and R8 also risked stripping `ExpoModulesPackageList`). Updated [`src/plugins/withHydraPaceNative.ts`](./src/plugins/withHydraPaceNative.ts) to set `android.enableMinifyInReleaseBuilds=false` and append idempotent ProGuard keep rules (`expo.modules.**`, `androidx.work.**`, `androidx.room.**`, `RoomDatabase`, Notifee, Health Connect, and `com.hydrapace.app.**`).
- **Android 14+ exact-alarm fallback & native hardening:** Added `SET_AND_ALLOW_WHILE_IDLE` fallback when exact alarms are not granted, and wrapped Notifee setup, widget snapshot persistence, diagnostics, and entitlement checks in `try/catch` across [`src/native/notifications.ts`](./src/native/notifications.ts) and [`src/store/useHydraStore.ts`](./src/store/useHydraStore.ts).
- **Hardened startup & recovery UI:** Wrapped root layout in `GestureHandlerRootView`, added a 2.5 s font-load timeout so the splash screen cannot hang, and added a Retry screen when `bootstrapError` is set in [`src/app/_layout.tsx`](./src/app/_layout.tsx).
- **Native-driver liquid orb & UI polish:** Replaced the 60 fps JS `requestAnimationFrame` + `setState` wave loop in [`src/components/HydrationOrbRing.tsx`](./src/components/HydrationOrbRing.tsx) with a native-driver `Animated.loop` `translateX` animation (eliminating GC thrash and blocked taps), removed the unused NativeWind Babel/Metro pipeline, and applied `useSafeAreaInsets` spacing to the bottom tab bar and onboarding footer.
- **Emulator-verified end-to-end:** Tested `v1.0.1` on an Android 12 (`API 31`) emulator with zero `FATAL EXCEPTION` or `ReactNativeJS` errors: completed 4-step onboarding, logged `+750 ml` to SQLite, verified History and Settings navigation, performed `pm install -r` in-place upgrade, and verified persistence after force-stop and cold relaunch (verified via view hierarchy dumps and `logcat`).

---

## Product Overview

Most hydration apps fail because they rely on dumb interval timers, tedious logging flows, static targets, and fragile streaks. **HydraPace** fixes the top 10 failure modes of category leaders (WaterMinder, Waterllama, Hydro Coach, Plant Nanny, My Water) while keeping core logging, custom containers, beverage science, and reliable reminders **100% free and ad-free** with **zero forced accounts**.

### Top 10 Competitor Failures Solved

| # | Competitor Failure | HydraPace MVP Solution |
| :--- | :--- | :--- |
| 1 | **Notification fatigue** (rigid timers) | Context-aware pacing windows, soft bedtime cutoff, and adaptive backoff after 2 consecutive ignores (doubles interval & pauses until next window) |
| 2 | **Manual logging friction** | Zero-open interactive lock-screen actions (`+ [My Bottle]`, `Snooze 30m`), 1-tap primary CTA, Home/Lock widgets & Live Activity templates |
| 3 | **Static daily goals** | Weight baseline (`weightKg × 33`) plus Pro dynamic weather (`+250 ml > 27°C`, `+500 ml > 32°C`) and workout scaling (`+350 ml / 30 min`) |
| 4 | **Unreliable Android reminders** | Native Notifee exact alarms (`SCHEDULE_EXACT_ALARM` + `RECEIVE_BOOT_COMPLETED`) paired with a 10-second onboarding battery-optimization diagnostic |
| 5 | **Poor beverage science** | Free built-in hydration multipliers for 8 drink categories (electrolytes `115%` through alcohol `-50%`) using integer-scaled rounding |
| 6 | **Gamification cliff** | Anti-fragile Streak Freezes (1 earned per 7 consecutive met days, max 2 stored) + optional 1-tap evening energy check-in |
| 7 | **Aggressive paywalls & ads** | Zero ads, zero tracking SDKs, zero interstitial paywalls blocking core logging, custom bottles, or multipliers |
| 8 | **Clunky back-dating** | Effortless back-date logging/editing that immediately recalculates the active window deficit and reschedules the next exact alarm |
| 9 | **App fatigue & siloed data** | Two-way Apple HealthKit & Android Health Connect sync (`READ_HYDRATION` / `WRITE_HYDRATION` / `READ_EXERCISE`) with bundle-ID + `externalSyncId` deduplication |
| 10 | **The 9 PM chug problem** | 3 time-boxed windows (**Morning 40% · Afternoon 40% · Evening 20%**) ending at a soft bedtime cutoff (`bedtime - 2h`) |

---

## Key Features

- **60-Second Zero-Auth Onboarding:** 4 quick inputs (unit & weight with live baseline preview, wake/bedtime with live 40/40/20 & cutoff timeline, primary container size, and permissions + Android exact-alarm diagnostic).
- **Living Liquid Orb & Precision Pacing Ring:** Animated dual-sine liquid fill vessel with a frosted inner readout lens (high WCAG contrast from `0%`–`100%`), segmented 3-window outer ring, and live time-of-day needle marker.
- **Built-In Beverage Science (Free Core):**

  | Beverage | Multiplier | Effect |
  | :--- | :---: | :--- |
  | Electrolytes / ORS | `115%` | Enhanced retention |
  | Milk (Dairy / Plant) | `110%` | Slow emptying + electrolytes |
  | Water / Sparkling | `100%` | Baseline reference |
  | Tea (Herbal / Green / Black) | `95%` | Mildly hydrating |
  | Juice / Smoothie | `90%` | Mild sugar/solute offset |
  | Coffee / Espresso | `85%` | Net positive despite caffeine |
  | Soda | `85%` | Light sweetened offset |
  | Alcohol (Beer / Wine / Spirits) | `-50%` | Net dehydrating fluid balance |

- **Zero-Open Background Logging & Adaptive Backoff:** Headless Notifee action handler writes directly to SQLite, refreshes the shared Widget snapshot, resets backoff, and recalculates the next alarm without foregrounding the app. Includes an interactive **Smart Notification Simulator** in Settings to test `+Bottle`, `Snooze 30m`, and `Ignore` backoff behavior.
- **History, Streaks & Outcome Correlation:** Interactive `7D` / `30D` SVG bar chart with target reference line, Streak Freeze markers, tap-to-inspect glass-by-glass day breakdown, Hydration × Energy correlation (`High / OK / Low`), and Beverage Science Mix.
- **Coastal Glass Light & Dark Themes:** Mineral Daylight (Light) and Midnight Reef (Dark) palettes with tabular numeric typography (`Plus Jakarta Sans`) and full system/light/dark switching.
- **Dynamic Goals (Pro, Feature-Flagged):** Open-Meteo daily high temperature (no API key, coarse location, cached once per day, offline fallback) + logged workout minutes, managed via RevenueCat with graceful offline fallback.

---

## Technical Architecture

HydraPace enforces strict layer isolation: **100% of business logic lives in pure TypeScript under `src/domain/`** with zero React, React Native, Expo, SQLite, Notifee, or network imports and **100% Jest coverage**.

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

### Tech Stack

| Layer | Technology |
| :--- | :--- |
| Framework | React Native `0.88.2` · Expo SDK `58` (CNG / Prebuild) · TypeScript `6` (`strict`, `noUncheckedIndexedAccess`) |
| Navigation | Expo Router (file-based routes in `src/app/`) |
| Local Storage | `expo-sqlite` + Drizzle ORM (`drizzle-kit` migrations) + offline `localStorage` `.web.ts` adapter |
| State | Zustand (thin reactive bridge delegating all math to `src/domain/`) |
| Styling | Typed Coastal Glass theme tokens (`StyleSheet`) + `react-native-svg` + `lucide-react-native` |
| Notifications | `@notifee/react-native` (`SCHEDULE_EXACT_ALARM`, `RECEIVE_BOOT_COMPLETED`, headless background events) |
| Health Sync | `react-native-health` (iOS HealthKit) + `react-native-health-connect` `v5.2` (Android Health Connect) |
| Weather & Billing | Open-Meteo API (keyless) · RevenueCat (`react-native-purchases`) |
| Testing | Jest (`ts-jest`, 100% `src/domain/` coverage threshold) + `better-sqlite3` real SQLite tests |

### Repository Layout

```text
hydrapace/
├── SPEC.md                          # Unified product & technical specification
├── AGENTS.md                        # Always-on Antigravity workspace invariants & Expo rules
├── .agents/
│   ├── rules/                       # Domain isolation & Coastal Glass UI rules
│   └── skills/                      # hydrapace-verify & hydrapace-native-prebuild runbooks
├── docs/
│   ├── IMPLEMENTATION_PLAN.md       # 4-phase delivery checklist
│   └── DESIGN_SYSTEM.md             # Light/Dark color tokens, typography & component specs
├── drizzle/                         # Generated SQL migrations (drizzle-kit)
├── app.config.ts                    # Expo CNG config (bundle IDs, plugins, web SPA output)
└── src/
    ├── app/                         # Expo Router screens (+html, _layout, onboarding, (tabs)/*)
    ├── components/                  # Presentational UI components (Orb, PacingStrip, Modal, Chart…)
    ├── theme/                       # Mineral Daylight & Midnight Reef tokens + ThemeProvider
    ├── domain/                      # PURE TypeScript engine (100% Jest coverage required)
    ├── data/                        # Drizzle schema, SQLite & web repositories, Widget snapshot writer
    ├── native/                      # Platform-isolated Notifee, Health, Weather & Purchases bridges
    ├── store/                       # Thin Zustand store coordinating domain, data & native bridges
    └── plugins/                     # Expo Config Plugin + SwiftUI WidgetKit & Jetpack Glance templates
```

---

## Build, Test & Run Locally

### Prerequisites
- **Node.js** `22+` and `npm`
- **For Android native builds:** JDK `21`, Android SDK (`platforms;android-37.0`, `build-tools;37.0.0`, `targetSdk 36`), NDK `27.1.12297006`, CMake `3.22.1`
- **For iOS native builds:** macOS with Xcode & CocoaPods

### 1. Install Dependencies
```bash
git clone https://github.com/ssethi617/hydrapace.git
cd hydrapace
npm install
```

### 2. Run Verification & Tests
```bash
npm run typecheck       # tsc --noEmit (strict mode, zero errors)
npm run test:coverage   # Jest suite + 100% coverage gate on src/domain/
npm run verify          # Runs both typecheck and test:coverage
npm run db:generate     # Regenerate Drizzle SQL migrations after schema edits
```

Current automated verification status: **9/9 Jest suites passed (29/29 tests)**, **100% statements / branches / functions / lines** on `src/domain/**/*.ts`, real SQLite Drizzle migration tests via `better-sqlite3`, and Expo Config Plugin tests (`withHydraPaceNative.test.ts`).

### 3. Run the Web Preview
```bash
npm run web
```
*(Web uses an automatic offline `localStorage` repository adapter, simulated Health Sync deduplication, and interactive notification controls so all core flows work without native mobile SDKs.)*

### 4. Build & Run Native Dev Builds (iOS / Android)
Because HydraPace uses native modules (`@notifee/react-native`, `react-native-health`, `react-native-health-connect`, `react-native-purchases`), run it with a native Dev Client rather than Expo Go:

```bash
# Generate ios/ and android/ from app.config.ts & src/plugins/withHydraPaceNative.ts
npx expo prebuild

# Run locally
npx expo run:android    # Requires Android SDK / Emulator or USB device
npx expo run:ios        # Requires macOS / Xcode

# Or build in the cloud with EAS
npx eas-cli@latest build --profile development
```

> **Continuous Native Generation (CNG):** Do not manually edit generated `android/` or `ios/` folders. All permissions, entitlements (`group.com.hydrapace.app`, HealthKit, Live Activities), `android.minSdkVersion=26`, `android.enableMinifyInReleaseBuilds=false` (R8 disabled for runtime reliability), idempotent ProGuard keep rules, and `HydraPaceBootReceiver.kt` are injected cleanly by [`src/plugins/withHydraPaceNative.ts`](./src/plugins/withHydraPaceNative.ts).

### 5. Build a Standalone Signed Android Release APK
```bash
npx expo prebuild --platform android --no-install
cd android
./gradlew :app:assembleRelease -PreactNativeArchitectures=arm64-v8a,armeabi-v7a --no-daemon
```
*(R8 release minification is automatically disabled via `android.enableMinifyInReleaseBuilds=false` and ProGuard keep rules are appended during `prebuild` by `src/plugins/withHydraPaceNative.ts` to prevent stripping `WorkDatabase_Impl` and `ExpoModulesPackageList`.)*
The signed APK is written to:
```text
android/app/build/outputs/apk/release/app-release.apk
```
Verify and install over USB with ADB:
```bash
"$ANDROID_HOME/build-tools/37.0.0/apksigner" verify --verbose android/app/build/outputs/apk/release/app-release.apk
adb install -r android/app/build/outputs/apk/release/app-release.apk
```
*(For Google Play production releases, replace `signingConfigs.debug` with your own release keystore.)*

---

## Intentional MVP Scope Exclusions
To keep HydraPace fast, local-first, and distraction-free, v1.0 deliberately excludes:
- User authentication, login screens, OAuth, or cloud sync backends
- Ads, ad SDKs, third-party tracking/analytics SDKs, or paywalls blocking core logging
- Standalone watchOS / Wear OS apps (relies on mirrored interactive phone notifications)
- Social feeds, leaderboards, virtual pets, collectible characters, or AI camera/meal scanning
- Polling background timers (`setInterval` / `BackgroundFetch`) for reminders
