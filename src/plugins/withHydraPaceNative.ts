import fs from 'node:fs';
import path from 'node:path';
import {
  withAndroidManifest,
  withDangerousMod,
  withEntitlementsPlist,
  withGradleProperties,
  withInfoPlist,
  type ConfigPlugin,
} from '@expo/config-plugins';

export const IOS_APP_GROUP_IDENTIFIER = 'group.com.hydrapace.app';

export const REQUIRED_ANDROID_PERMISSIONS = [
  'android.permission.SCHEDULE_EXACT_ALARM',
  'android.permission.RECEIVE_BOOT_COMPLETED',
  'android.permission.REQUEST_IGNORE_BATTERY_OPTIMIZATIONS',
  'android.permission.POST_NOTIFICATIONS',
  'android.permission.health.READ_HYDRATION',
  'android.permission.health.WRITE_HYDRATION',
  'android.permission.health.READ_EXERCISE',
] as const;

export function applyIosEntitlements(
  entitlements: Record<string, unknown>
): Record<string, unknown> {
  const existingGroups = Array.isArray(entitlements['com.apple.security.application-groups'])
    ? (entitlements['com.apple.security.application-groups'] as string[])
    : [];
  const nextGroups = existingGroups.includes(IOS_APP_GROUP_IDENTIFIER)
    ? existingGroups
    : [...existingGroups, IOS_APP_GROUP_IDENTIFIER];

  return {
    ...entitlements,
    'com.apple.developer.healthkit': true,
    'com.apple.developer.healthkit.access': [],
    'com.apple.security.application-groups': nextGroups,
  };
}

export function applyIosInfoPlist(plist: Record<string, unknown>): Record<string, unknown> {
  return {
    ...plist,
    NSSupportsLiveActivities: true,
    NSHealthShareUsageDescription:
      'HydraPace reads hydration records and workouts to dynamically adjust your daily hydration target without double-counting.',
    NSHealthUpdateUsageDescription:
      'HydraPace writes your logged beverages back to Apple Health so all your health apps stay in sync.',
    NSLocationWhenInUseUsageDescription:
      'HydraPace uses coarse location once per morning to fetch your local high temperature for dynamic hydration goals.',
  };
}

interface ManifestPermissionEntry {
  $: {
    'android:name': string;
  };
}

interface ManifestReceiverEntry {
  $: {
    'android:name': string;
    'android:enabled'?: string;
    'android:exported'?: string;
  };
  'intent-filter'?: Array<{
    action: Array<{ $: { 'android:name': string } }>;
  }>;
}

interface AndroidManifestObject {
  manifest: {
    'uses-permission'?: ManifestPermissionEntry[];
    application?: Array<{
      receiver?: ManifestReceiverEntry[];
    }>;
  };
}

export function applyAndroidManifest(manifest: AndroidManifestObject): AndroidManifestObject {
  const permissions = manifest.manifest['uses-permission'] ?? [];
  const existingNames = new Set(permissions.map((p) => p.$['android:name']));
  const nextPermissions = [...permissions];

  for (const perm of REQUIRED_ANDROID_PERMISSIONS) {
    if (!existingNames.has(perm)) {
      nextPermissions.push({ $: { 'android:name': perm } });
      existingNames.add(perm);
    }
  }
  manifest.manifest['uses-permission'] = nextPermissions;

  const mainApp = manifest.manifest.application?.[0];
  if (mainApp) {
    const receivers = mainApp.receiver ?? [];
    const hasBootReceiver = receivers.some(
      (r) => r.$['android:name'] === '.HydraPaceBootReceiver'
    );
    if (!hasBootReceiver) {
      receivers.push({
        $: {
          'android:name': '.HydraPaceBootReceiver',
          'android:enabled': 'true',
          'android:exported': 'false',
        },
        'intent-filter': [
          {
            action: [
              { $: { 'android:name': 'android.intent.action.BOOT_COMPLETED' } },
              { $: { 'android:name': 'android.intent.action.QUICKBOOT_POWERON' } },
            ],
          },
        ],
      });
    }
    mainApp.receiver = receivers;
  }

  return manifest;
}

export const ANDROID_PROGUARD_MARKER = '# HydraPace keep rules';

export const ANDROID_PROGUARD_RULES = `${ANDROID_PROGUARD_MARKER}
-keep class expo.modules.ExpoModulesPackageList { *; }
-keep class expo.modules.** { *; }
-keep class androidx.work.** { *; }
-keep class androidx.room.** { *; }
-keep class * extends androidx.room.RoomDatabase { *; }
-keep class io.invertase.notifee.** { *; }
-keep class app.notifee.** { *; }
-keep class dev.matinzd.healthconnect.** { *; }
-keep class com.hydrapace.app.** { *; }
`;

interface GradlePropertyLike {
  type: string;
  key?: string;
  value?: string;
}

export function applyAndroidGradleProperties<T extends GradlePropertyLike>(
  properties: ReadonlyArray<T>
): T[] {
  const next = properties.map((item) => ({ ...item }));
  const requiredProps: Array<{ key: string; value: string }> = [
    { key: 'android.minSdkVersion', value: '26' },
    { key: 'android.enableMinifyInReleaseBuilds', value: 'false' },
  ];

  for (const { key, value } of requiredProps) {
    const existing = next.find((item) => item.type === 'property' && item.key === key);
    if (existing) {
      existing.value = value;
    } else {
      next.push({ type: 'property', key, value } as T);
    }
  }

  return next;
}

const withHydraPaceNative: ConfigPlugin = (config) => {
  config = withEntitlementsPlist(config, (mod) => {
    mod.modResults = applyIosEntitlements(
      mod.modResults as Record<string, unknown>
    ) as typeof mod.modResults;
    return mod;
  });

  config = withInfoPlist(config, (mod) => {
    mod.modResults = applyIosInfoPlist(
      mod.modResults as Record<string, unknown>
    ) as typeof mod.modResults;
    return mod;
  });

  config = withAndroidManifest(config, (mod) => {
    mod.modResults = applyAndroidManifest(
      mod.modResults as unknown as AndroidManifestObject
    ) as unknown as typeof mod.modResults;
    return mod;
  });

  config = withGradleProperties(config, (mod) => {
    mod.modResults = applyAndroidGradleProperties(mod.modResults);
    return mod;
  });

  config = withDangerousMod(config, [
    'android',
    (mod) => {
      const packagePath = path.join(
        mod.modRequest.platformProjectRoot,
        'app',
        'src',
        'main',
        'java',
        'com',
        'hydrapace',
        'app'
      );
      fs.mkdirSync(packagePath, { recursive: true });
      const receiverFile = path.join(packagePath, 'HydraPaceBootReceiver.kt');
      const receiverSource = `package com.hydrapace.app

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

class HydraPaceBootReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        // Triggered on BOOT_COMPLETED alongside Notifee's built-in RebootBroadcastReceiver
        // to ensure the app process initializes and retains exact alarm schedules.
    }
}
`;
      fs.writeFileSync(receiverFile, receiverSource, 'utf8');

      const proguardFile = path.join(mod.modRequest.platformProjectRoot, 'app', 'proguard-rules.pro');
      const existingProguard = fs.existsSync(proguardFile)
        ? fs.readFileSync(proguardFile, 'utf8')
        : '';
      if (!existingProguard.includes(ANDROID_PROGUARD_MARKER)) {
        const prefix =
          existingProguard.length === 0 || existingProguard.endsWith('\n') ? '' : '\n';
        fs.writeFileSync(
          proguardFile,
          `${existingProguard}${prefix}\n${ANDROID_PROGUARD_RULES}`,
          'utf8'
        );
      }
      return mod;
    },
  ]);

  return config;
};

export default withHydraPaceNative;
