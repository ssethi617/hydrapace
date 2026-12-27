---
name: hydrapace-native-prebuild
description: >-
  Use this skill when configuring or modifying HydraPace native iOS/Android
  capabilities via Continuous Native Generation (Expo Prebuild), including
  HealthKit, Android Health Connect, exact alarms, boot receivers, App Groups,
  WidgetKit, Jetpack Glance, and Live Activities.
---

# HydraPace Native Prebuild & Config Plugin Workflow

HydraPace uses Continuous Native Generation (CNG). Never manually edit `ios/` or `android/` directories; all native configuration lives in `app.config.ts` and `src/plugins/withHydraPaceNative.ts`.

## Required Native Capabilities

### iOS
- Entitlements:
  - `com.apple.developer.healthkit: true`
  - `com.apple.developer.healthkit.access: []`
  - `com.apple.security.application-groups: ["group.com.hydrapace.app"]`
- `Info.plist`:
  - `NSSupportsLiveActivities: true`
  - `NSHealthShareUsageDescription`
  - `NSHealthUpdateUsageDescription`
  - `NSLocationWhenInUseUsageDescription`
- Shared snapshot template: `src/plugins/native-templates/ios/HydraPaceWidget.swift`

### Android
- `AndroidManifest.xml` permissions:
  - `android.permission.SCHEDULE_EXACT_ALARM`
  - `android.permission.RECEIVE_BOOT_COMPLETED`
  - `android.permission.REQUEST_IGNORE_BATTERY_OPTIMIZATIONS`
  - `android.permission.POST_NOTIFICATIONS`
  - `android.permission.health.READ_HYDRATION`
  - `android.permission.health.WRITE_HYDRATION`
  - `android.permission.health.READ_EXERCISE`
- Boot receiver: `.HydraPaceBootReceiver` subscribed to `android.intent.action.BOOT_COMPLETED`
- Shared snapshot template: `src/plugins/native-templates/android/HydraPaceWidgetReceiver.kt`

## Steps

1. Edit `src/plugins/withHydraPaceNative.ts` or `app.config.ts`.
2. Run config plugin unit tests:
   ```bash
   npx jest src/plugins/__tests__/withHydraPaceNative.test.ts
   ```
3. Run `npx expo prebuild --clean` (on macOS/Linux CI with native SDKs) to regenerate `ios/` and `android/` from plugins.
4. Build a custom Expo Dev Client (Expo Go does NOT include `@notifee/react-native`, `react-native-health`, `react-native-health-connect`, or `react-native-purchases`).
   ```bash
   npx eas-cli@latest build --profile development
   ```
5. Verify Android alarm reliability on an emulator/device with Doze mode enabled: confirm `SCHEDULE_EXACT_ALARM` grant, reboot reschedule, and lock-screen `+ [Primary Container]` headless background logging.
