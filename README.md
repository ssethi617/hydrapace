<div align="center">
  <img src="./assets/images/icon.png" alt="HydraPace app icon" width="112" height="112" style="border-radius: 24px;" />

  <h1>HydraPace</h1>
  <p><strong>Local-first, offline-first smart hydration pacing inside a living bioluminescent aquarium for iOS, Android &amp; Web.</strong></p>
  <p>Built with Expo SDK 58, React Native, TypeScript (strict), Drizzle SQLite, Reanimated + SVG living aquarium visuals, sensory audio &amp; haptics, Jetpack Glance &amp; WidgetKit companion widgets, Notifee exact alarms, and two-way HealthKit / Health Connect sync.</p>

  <p>
    <a href="https://github.com/ssethi617/hydrapace/raw/apk-release/HydraPace-v2.0.0.apk"><strong>Download Android APK (v2.0.0 · 78.8 MB)</strong></a>
    &nbsp;·&nbsp;
    <a href="https://github.com/ssethi617/hydrapace/releases/tag/v2.0.0">Release Notes</a>
    &nbsp;·&nbsp;
    <a href="./SPEC.md">Product &amp; Technical Spec</a>
    &nbsp;·&nbsp;
    <a href="./docs/DESIGN_SYSTEM.md">Design System</a>
  </p>
</div>

---

## Direct Android Download (v2.0.0)

| Field | Value |
| :--- | :--- |
| **Release** | [`v2.0.0`](https://github.com/ssethi617/hydrapace/releases/tag/v2.0.0) |
| **APK Asset** | [`HydraPace-v2.0.0.apk`](https://github.com/ssethi617/hydrapace/raw/apk-release/HydraPace-v2.0.0.apk) (`82,583,838` bytes / 78.8 MB) |
| **Package ID** | `com.hydrapace.app` (`versionCode 3`, `versionName 2.0.0`) |
| **Android Support** | Android 8.0+ (`minSdkVersion 26`) · `targetSdkVersion 36` · `compileSdkVersion 37` |
| **Architectures** | `arm64-v8a`, `armeabi-v7a` (embedded Hermes JS bundle, 4 MP3 sensory assets, Jetpack Glance home widget, R8 release minification disabled for runtime reliability, no dev server needed) |
| **Signature** | APK Signature Scheme v2 verified (`apksigner verify --verbose`, `zipalign -c -P 16 4` 16 KB page-aligned, signed with Android debug keystore for sideloading) |
| **SHA-256** | `ff33370ba27deb00d7898a9624ac8519a5fa48ef3b62d90448a6a043db539e58` |

> **Hosting note:** The APK binary is stored on the dedicated orphan [`apk-release`](https://github.com/ssethi617/hydrapace/tree/apk-release) branch (alongside `SHA256SUMS.txt`) so `main` stays lightweight for cloning and development.
>
> **Sideloading on Android:** Download the APK directly onto your phone, tap it, enable **Install unknown apps** when prompted, and complete the 4-step graphical setup to grant notifications, exact alarms, battery optimization exemption, and Health Connect permissions. (`v2.0.0` uses `versionCode 3`, so it upgrades directly over `v1.0.x`.)

### v2.0.0 Release Notes (Bioluminescent Aquarium Overhaul)

- **Full-Screen Bioluminescent Aquarium (Today):** Replaced the static orb ring with an edge-to-edge dark-mode living aquarium (top 35% midnight sky with header, ambient sound toggle, luminous `%` & volume, and glassmorphic streak capsule; bottom 65% wavy cyan/turquoise/azure living water with caustics, light shafts, bubbles, animated koi & neon tetras, floating `+ 750 ml · Hold to Pour` CTA, horizontal timeline, and ultra-minimal frosted tab bar).
- **Five Interactive Aquarium Mechanics:**
  - *Water Level = Living Space:* Water depth tracks `currentEffectiveMl / dynamicGoalMl`, keeping shallow levels grounded while unlocking vertical swim room as you hydrate.
  - *Playful Pour & Gyroscope:* Press-and-hold pours from above with rising bubbles while fish swim toward the stream; device tilt turns fish against the sloshing current (`expo-sensors`); tapping the water creates ripple waves.
  - *Zero-Guilt Bioluminescent Streaks:* Consecutive days unlock glowing reef visitors (extra neon tetras at Day 3–5, glass catfish at Day 7, moon jellyfish at Day 14, golden koi at Day 30). Broken streaks dim fish into deeper shadows without dying until you log again.
  - *Beverage Science Effects:* Crystal cyan water, shimmering mineral particles for electrolytes, and transient warm amber/gold surface swirls for coffee/tea.
  - *Bedtime Cutoff Sleep Mode:* After the cutoff window, the tank dims to restful midnight blue, light beams fade, and fish rest calmly near the bottom.
- **Sensory Audio & Haptic Manifest (`assets/audio/`):** Added procedurally synthesized `pour.mp3`, `chime.mp3`, `slosh.mp3`, and `ambient_stream.mp3` with `expo-audio` (mic, recording, and background playback disabled so zero `RECORD_AUDIO` permission is requested), escalating `expo-haptics` ticks, mute/SFX toggles in Settings, and safe `try/catch` fallbacks in [`src/native/audio.ts`](./src/native/audio.ts).
- **Companion Home & Lock Screen Widgets:** Added Expo Config Plugin wiring in [`src/plugins/withHydraPaceNative.ts`](./src/plugins/withHydraPaceNative.ts) for an Android Jetpack Glance 1.1.1 miniature aquarium widget (`HydraPaceGlanceWidget.kt`, `HydraPaceQuickLogAction.kt` writing directly to `SQLite/hydrapace.db` + `SharedPreferences` sync queue without launching the app) and native iOS SwiftUI WidgetKit templates (`systemSmall`, `systemMedium`, `accessoryRectangular`, `accessoryCircular`, and iOS 17 `LogHydrationIntent`). Aligned `androidx.work:work-runtime-ktx:2.8.0` to resolve duplicate-class conflicts with Notifee.
- **Graphical Timeline Tracker:** Replaced the text-heavy "Today's Log" list with proportional, volume-scaled, beverage-color-coded glowing droplets spanning `wakeTime` to `cutoffTime` ([`src/components/GraphicalTimelineTracker.tsx`](./src/components/GraphicalTimelineTracker.tsx)), fanning same-minute clusters cleanly and opening an edit/delete/back-date sheet on tap.
- **Visually Themed Onboarding (< 60s):** Upgraded [`src/app/onboarding.tsx`](./src/app/onboarding.tsx) with a tactile haptic weight ruler slider, draggable 24-hour Sun/Moon arc highlighting the 2-hour bedtime cutoff zone, animated water-filling vessel silhouettes, and illustrated permissions & Android exact-alarm cards.
- **Aquarium Notifications & Deep-Linking:** Updated notification copy to aquarium-themed pacing prompts and wired `hydrapace://log?amount=...` routing via [`src/app/log.tsx`](./src/app/log.tsx) and [`src/domain/deeplink.ts`](./src/domain/deeplink.ts) to trigger the pour animation, audio, and haptics immediately on launch.
- **Verification Status:**
  - *Automated verification PASSED:* `tsc --noEmit` (0 errors), **13/13 Jest suites (43/43 tests)**, **100% statements/branches/functions/lines** across all 11 `src/domain/` files, and clean architecture audit.
  - *Web preview visual audit PASSED:* Two browser passes fixed and verified 6 UI/layout items (0% waterline floor, unblurred `+` icon, unclipped frosted tab labels, fanned droplet clusters, `UndoToast` offset above CTA, and zero-dwell tap fallback).
  - *Static Android APK verification PASSED:* Clean `npx expo prebuild --platform android --no-install --clean` + release build (`arm64-v8a` & `armeabi-v7a`); `apksigner verify --verbose` (v2), `zipalign -c -P 16 4`, `aapt2` metadata (`versionCode 3`, `versionName 2.0.0`, no `RECORD_AUDIO`), embedded 4 MP3 assets + Hermes bundle + native `.so`, and `dexdump` confirmed `HydraPaceGlanceWidget`, `HydraPaceQuickLogAction`, `HydraPaceWidgetBridgeModule`, `WorkDatabase_Impl`, `ExpoModulesPackageList`, `SQLiteModule`, and `NotifeeApiModule`.
  - *Runtime limitations to test on physical devices:* The non-KVM single-core TCG Android 12 (`aosp_atd`) emulator experienced `system_server` `IllegalStateException: Lost network stack` crash loops under CPU contention before/during APK installation, so v2.0.0 runtime launch, gyroscope tilt sloshing, audio playback, and Glance widget tap behavior were **not** verified end-to-end on the emulator; iOS SwiftUI WidgetKit templates were verified via config-plugin unit tests only (built on Linux without macOS/Xcode).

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

- **Full-Screen Bioluminescent Aquarium (Today):** Edge-to-edge living dark-mode water vessel with a wavy bioluminescent waterline, refractive light shafts, floating micro-particles, rising bubbles, animated koi & neon tetras, ambient sound toggle, and frosted glass overlays (`+ 750 ml · Hold to Pour`, horizontal timeline, minimal tab bar).
- **Five Interactive Mechanics & Zero-Guilt Streaks:** Water level tracks daily progress, hold-to-pour pulls fish into the bubble stream, gyroscope tilt creates current + slosh (`expo-sensors`), beverage VFX distinguish water/electrolytes/coffee-tea, bedtime cutoff activates calm tank sleep mode, and consecutive days unlock rare glowing reef visitors (Day 3–5 tetras, Day 7 glass catfish, Day 14 jellyfish, Day 30 golden koi) that dim rather than die if a streak breaks.
- **Sensory Audio & Haptic Feedback:** Local procedurally synthesized soundscape (`pour.mp3`, `chime.mp3`, `slosh.mp3`, `ambient_stream.mp3`) powered by `expo-audio` (no microphone or background-playback permissions) and escalating `expo-haptics` ticks with Settings toggles and silent fallback wrappers.
- **Graphical Timeline Tracker:** Replaces text-heavy log lists with proportional, volume-scaled, beverage-color-coded glowing droplets spanning `wakeTime` to `cutoffTime`, fanning clustered pours and opening an edit/delete/back-date sheet on tap.
- **Visually Themed Onboarding (< 60s):** 4-step graphical flow featuring a tactile haptic weight ruler slider, draggable 24-hour Sun/Moon arc with the 2-hour bedtime cutoff zone, animated water-filling vessel silhouettes, and illustrated permissions + Android exact-alarm cards.
- **Companion Home & Lock Screen Widgets:** Expo Config Plugin + native Android Jetpack Glance 1.1.1 miniature aquarium widget with 1-tap `+ 750ml` SQLite quick-log without opening the app, plus iOS SwiftUI WidgetKit templates (`systemSmall`, `systemMedium`, `accessoryRectangular`, `accessoryCircular`, `LogHydrationIntent`).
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

- **Zero-Open Background Logging, Deep Links & Adaptive Backoff:** Headless Notifee action handler writes directly to SQLite, refreshes the shared Widget snapshot, resets backoff, and recalculates the next alarm without foregrounding the app. Aquarium-themed notifications deep-link via `hydrapace://log?amount=...` straight into Today's pour animation, audio, and haptics. Includes an interactive **Smart Notification Simulator** in Settings.
- **History, Streaks & Outcome Correlation:** Interactive `7D` / `30D` SVG bar chart with target reference line, Streak Freeze markers, tap-to-inspect glass-by-glass day breakdown, Hydration × Energy correlation (`High / OK / Low`), and Beverage Science Mix.
- **Theme Support:** Today always showcases the Deep Bioluminescent Dark Aquarium (`themeMode: 'dark'` default), while Settings still supports System / Light / Dark palettes for History and Settings (`Plus Jakarta Sans` tabular numerals).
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
| Navigation | Expo Router (file-based routes in `src/app/`, including `hydrapace://log` deep links) |
| Animation & UI | `react-native-reanimated` `4.7.1` · `react-native-svg` `15.16.0` · `expo-linear-gradient` · `expo-blur` · `lucide-react-native` |
| Sensory Audio & Motion | `expo-audio` (mic & bg playback disabled) · `expo-haptics` · `expo-sensors` (gyroscope tilt) |
| Companion Widgets | Android Jetpack Glance `1.1.1` (direct SQLite quick-log) · iOS SwiftUI WidgetKit + `LogHydrationIntent` |
| Local Storage | `expo-sqlite` + Drizzle ORM (`drizzle-kit` migrations) + offline `localStorage` `.web.ts` adapter |
| State | Zustand (thin reactive bridge delegating all math to `src/domain/`) |
| Notifications | `@notifee/react-native` (`SCHEDULE_EXACT_ALARM`, `RECEIVE_BOOT_COMPLETED`, headless background events) |
| Health Sync | `react-native-health` (iOS HealthKit) + `react-native-health-connect` `v5.2` (Android Health Connect) |
| Weather & Billing | Open-Meteo API (keyless) · RevenueCat (`react-native-purchases`) |
| Testing | Jest (`ts-jest`, 100% `src/domain/` coverage threshold) + `better-sqlite3` real SQLite tests |

### Repository Layout

```text
hydrapace/
├── SPEC.md                          # Unified product & technical specification
├── AGENTS.md                        # Always-on Antigravity workspace invariants & Expo rules
├── assets/
│   ├── audio/                       # Synthesized pour, chime, slosh & ambient_stream MP3 assets
│   └── images/                      # App icons & splash assets
├── .agents/
│   ├── rules/                       # Domain isolation & Coastal Glass / Aquarium UI rules
│   └── skills/                      # hydrapace-verify & hydrapace-native-prebuild runbooks
├── docs/
│   ├── IMPLEMENTATION_PLAN.md       # Delivery checklist
│   └── DESIGN_SYSTEM.md             # Light/Dark & Bioluminescent Aquarium design tokens
├── drizzle/                         # Generated SQL migrations (drizzle-kit)
├── app.config.ts                    # Expo CNG config (bundle IDs, plugins, web SPA output)
└── src/
    ├── app/                         # Expo Router screens (+html, _layout, log, onboarding, (tabs)/*)
    ├── components/                  # Aquarium layers, HoldToPour, GraphicalTimelineTracker, Onboarding…
    ├── theme/                       # Bioluminescent Aquarium, Midnight Reef & Mineral Daylight tokens
    ├── domain/                      # PURE TypeScript engine (100% Jest coverage required)
    ├── data/                        # Drizzle schema, SQLite & web repos, sensory prefs, Widget snapshot
    ├── native/                      # Platform-isolated audio, motion, widget bridge, Notifee, Health, Weather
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

Current automated verification status: **13/13 Jest suites passed (43/43 tests)**, **100% statements / branches / functions / lines** across all 11 `src/domain/**/*.ts` files, real SQLite Drizzle migration tests via `better-sqlite3`, and Expo Config Plugin tests (`withHydraPaceNative.test.ts`).

### 3. Run the Web Preview
```bash
npm run web
```
*(Web uses an automatic offline `localStorage` repository adapter, silent audio/motion shims, simulated Health Sync deduplication, and interactive notification controls so all core flows work without native mobile SDKs.)*

### 4. Build & Run Native Dev Builds (iOS / Android)
Because HydraPace uses native modules (`@notifee/react-native`, `react-native-health`, `react-native-health-connect`, `react-native-purchases`, `expo-audio`, `expo-sensors`, Jetpack Glance), run it with a native Dev Client rather than Expo Go:

```bash
# Generate ios/ and android/ from app.config.ts & src/plugins/withHydraPaceNative.ts
npx expo prebuild

# Run locally
npx expo run:android    # Requires Android SDK / Emulator or USB device
npx expo run:ios        # Requires macOS / Xcode

# Or build in the cloud with EAS
npx eas-cli@latest build --profile development
```

> **Continuous Native Generation (CNG):** Do not manually edit generated `android/` or `ios/` folders. All permissions, entitlements (`group.com.hydrapace.app`, HealthKit, Live Activities), `android.minSdkVersion=26`, `android.enableMinifyInReleaseBuilds=false` (R8 disabled for runtime reliability), idempotent ProGuard keep rules (including `androidx.glance.**`), Jetpack Glance `1.1.1` / `work-runtime-ktx:2.8.0` alignment, `HydraPaceWidgetReceiver`, and `HydraPaceBootReceiver.kt` are injected cleanly by [`src/plugins/withHydraPaceNative.ts`](./src/plugins/withHydraPaceNative.ts).

### 5. Build a Standalone Signed Android Release APK
```bash
npx expo prebuild --platform android --no-install --clean
cd android
./gradlew :app:assembleRelease -PreactNativeArchitectures=arm64-v8a,armeabi-v7a --no-daemon
```
*(R8 release minification is automatically disabled via `android.enableMinifyInReleaseBuilds=false` and ProGuard keep rules are appended during `prebuild` by `src/plugins/withHydraPaceNative.ts` to prevent stripping `WorkDatabase_Impl`, `androidx.glance.**`, and `ExpoModulesPackageList`.)*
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

## Intentional Scope Exclusions
To keep HydraPace fast, local-first, and distraction-free, v2.0 deliberately excludes:
- User authentication, login screens, OAuth, or cloud sync backends
- Ads, ad SDKs, third-party tracking/analytics SDKs, or paywalls blocking core logging
- Punishing streak wipes or dying virtual pets (broken streaks simply dim the bioluminescent reef into deeper shadows until your next log)
- Standalone watchOS / Wear OS apps (relies on mirrored interactive phone notifications)
- Social feeds, leaderboards, or AI camera/meal scanning
- Polling background timers (`setInterval` / `BackgroundFetch`) for reminders
