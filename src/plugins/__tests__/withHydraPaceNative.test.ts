import {
  ANDROID_COMPOSE_CLASSPATH_ARTIFACT,
  ANDROID_COMPOSE_PLUGIN_ID,
  ANDROID_GLANCE_APPWIDGET_DEP,
  ANDROID_GLANCE_MATERIAL3_DEP,
  ANDROID_WORK_RUNTIME_KTX_DEP,
  ANDROID_PROGUARD_RULES,
  ANDROID_WIDGET_PACKAGE_IMPORT,
  ANDROID_WIDGET_RECEIVER_NAME,
  IOS_APP_GROUP_IDENTIFIER,
  REQUIRED_ANDROID_PERMISSIONS,
  REQUIRED_BOOT_RECEIVER_ACTIONS,
  applyAndroidAppBuildGradle,
  applyAndroidGradleProperties,
  applyAndroidManifest,
  applyIosEntitlements,
  applyIosInfoPlist,
  applyMainApplication,
} from '@/plugins/withHydraPaceNative';

describe('withHydraPaceNative Expo Config Plugin', () => {
  it('injects iOS HealthKit entitlements and App Group without duplicates', () => {
    const once = applyIosEntitlements({
      'com.apple.security.application-groups': ['group.existing.app'],
    });
    expect(once['com.apple.developer.healthkit']).toBe(true);
    expect(once['com.apple.developer.healthkit.access']).toEqual([]);
    expect(once['com.apple.security.application-groups']).toEqual([
      'group.existing.app',
      IOS_APP_GROUP_IDENTIFIER,
    ]);

    const twice = applyIosEntitlements(once);
    expect(twice['com.apple.security.application-groups']).toEqual([
      'group.existing.app',
      IOS_APP_GROUP_IDENTIFIER,
    ]);
  });

  it('sets iOS Live Activities and permission usage descriptions', () => {
    const plist = applyIosInfoPlist({ CFBundleDisplayName: 'HydraPace' });
    expect(plist.NSSupportsLiveActivities).toBe(true);
    expect(typeof plist.NSHealthShareUsageDescription).toBe('string');
    expect(typeof plist.NSHealthUpdateUsageDescription).toBe('string');
    expect(typeof plist.NSLocationWhenInUseUsageDescription).toBe('string');
  });

  it('injects Android permissions, Auto Backup attributes, boot receiver actions, and Glance widget receiver idempotently', () => {
    const manifest = {
      manifest: {
        'uses-permission': [{ $: { 'android:name': 'android.permission.INTERNET' } }],
        application: [{ receiver: [] }],
      },
    };
    const once = applyAndroidManifest(manifest);
    const permNames = (once.manifest['uses-permission'] ?? []).map((p) => p.$['android:name']);
    for (const required of REQUIRED_ANDROID_PERMISSIONS) {
      expect(permNames).toContain(required);
    }

    const appAttrs = once.manifest.application?.[0]?.$;
    expect(appAttrs?.['android:allowBackup']).toBe('true');
    expect(appAttrs?.['android:fullBackupContent']).toBe('@xml/backup_rules');
    expect(appAttrs?.['android:dataExtractionRules']).toBe('@xml/data_extraction_rules');

    const receivers = once.manifest.application?.[0]?.receiver ?? [];
    expect(receivers).toHaveLength(2);
    expect(receivers.map((r) => r.$['android:name'])).toEqual([
      '.HydraPaceBootReceiver',
      ANDROID_WIDGET_RECEIVER_NAME,
    ]);

    const bootReceiver = receivers[0];
    const bootActions = (bootReceiver?.['intent-filter']?.[0]?.action ?? []).map(
      (a) => a.$['android:name']
    );
    expect(bootActions).toEqual([...REQUIRED_BOOT_RECEIVER_ACTIONS]);

    const widgetReceiver = receivers[1];
    expect(widgetReceiver?.$['android:exported']).toBe('true');
    expect(widgetReceiver?.['intent-filter']?.[0]?.action[0]?.$['android:name']).toBe(
      'android.appwidget.action.APPWIDGET_UPDATE'
    );
    expect(widgetReceiver?.['meta-data']?.[0]?.$).toEqual({
      'android:name': 'android.appwidget.provider',
      'android:resource': '@xml/hydrapace_widget_info',
    });

    const twice = applyAndroidManifest(once);
    const onceLength = once.manifest['uses-permission']?.length ?? 0;
    expect(twice.manifest['uses-permission']).toHaveLength(onceLength);
    expect(twice.manifest.application?.[0]?.receiver).toHaveLength(2);
    expect(
      (twice.manifest.application?.[0]?.receiver?.[0]?.['intent-filter']?.[0]?.action ?? []).map(
        (a) => a.$['android:name']
      )
    ).toEqual([...REQUIRED_BOOT_RECEIVER_ACTIONS]);
  });

  it('upgrades an existing HydraPaceBootReceiver missing newer intent-filter actions without duplicating', () => {
    const legacyManifest = {
      manifest: {
        application: [
          {
            $: { 'android:name': '.MainApplication' },
            receiver: [
              {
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
              },
            ],
          },
        ],
      },
    };

    const upgraded = applyAndroidManifest(legacyManifest);
    const appAttrs = upgraded.manifest.application?.[0]?.$;
    expect(appAttrs?.['android:name']).toBe('.MainApplication');
    expect(appAttrs?.['android:allowBackup']).toBe('true');
    expect(appAttrs?.['android:fullBackupContent']).toBe('@xml/backup_rules');
    expect(appAttrs?.['android:dataExtractionRules']).toBe('@xml/data_extraction_rules');

    const bootActions = (
      upgraded.manifest.application?.[0]?.receiver?.[0]?.['intent-filter']?.[0]?.action ?? []
    ).map((a) => a.$['android:name']);
    expect(bootActions).toEqual([...REQUIRED_BOOT_RECEIVER_ACTIONS]);
  });

  it('sets Android minSdkVersion=26 and disables R8 minification idempotently', () => {
    const initial = [
      { type: 'property', key: 'android.enableMinifyInReleaseBuilds', value: 'true' },
      { type: 'property', key: 'newArchEnabled', value: 'true' },
    ];
    const once = applyAndroidGradleProperties(initial);
    expect(once.find((p) => p.key === 'android.minSdkVersion')?.value).toBe('26');
    expect(once.find((p) => p.key === 'android.enableMinifyInReleaseBuilds')?.value).toBe('false');
    expect(once.find((p) => p.key === 'newArchEnabled')?.value).toBe('true');

    const twice = applyAndroidGradleProperties(once);
    expect(twice).toHaveLength(once.length);
  });

  it('injects Compose compiler plugin, buildFeatures, and Glance dependencies into app/build.gradle idempotently', () => {
    const initialGradle = `apply plugin: "com.android.application"
apply plugin: "org.jetbrains.kotlin.android"
apply plugin: "com.facebook.react"

android {
    namespace 'com.hydrapace.app'
    defaultConfig {
        applicationId 'com.hydrapace.app'
    }
}

dependencies {
    implementation("com.facebook.react:react-android")
}
`;
    const once = applyAndroidAppBuildGradle(initialGradle);
    expect(once).toContain(ANDROID_COMPOSE_CLASSPATH_ARTIFACT);
    expect(once).toContain(`apply plugin: "${ANDROID_COMPOSE_PLUGIN_ID}"`);
    expect(once).toContain('compose true');
    expect(once).toContain(`implementation("${ANDROID_GLANCE_APPWIDGET_DEP}")`);
    expect(once).toContain(`implementation("${ANDROID_GLANCE_MATERIAL3_DEP}")`);
    expect(once).toContain(`implementation("${ANDROID_WORK_RUNTIME_KTX_DEP}")`);
    expect(once.indexOf('buildscript {')).toBe(0);
    expect(once.indexOf(`apply plugin: "${ANDROID_COMPOSE_PLUGIN_ID}"`)).toBeGreaterThan(
      once.indexOf('apply plugin: "org.jetbrains.kotlin.android"')
    );
    expect(once.indexOf(`implementation("${ANDROID_GLANCE_APPWIDGET_DEP}")`)).toBeGreaterThan(
      once.indexOf('\ndependencies {')
    );

    const twice = applyAndroidAppBuildGradle(once);
    expect(twice).toBe(once);
  });

  it('registers HydraPaceWidgetPackage in MainApplication.kt idempotently', () => {
    const initialMainApp = `package com.hydrapace.app

import android.app.Application
import com.facebook.react.PackageList

class MainApplication : Application() {
  val packages = PackageList(this).packages.apply {
    // Packages that cannot be autolinked yet can be added manually here
  }
}
`;
    const once = applyMainApplication(initialMainApp);
    expect(once).toContain(ANDROID_WIDGET_PACKAGE_IMPORT);
    expect(once).toContain('add(HydraPaceWidgetPackage())');

    const twice = applyMainApplication(once);
    expect(twice).toBe(once);
  });

  it('defines ProGuard keep rules for Expo Modules, WorkManager/Room, Glance, Notifee, and Health Connect', () => {
    expect(ANDROID_PROGUARD_RULES).toContain('expo.modules.ExpoModulesPackageList');
    expect(ANDROID_PROGUARD_RULES).toContain('androidx.work.**');
    expect(ANDROID_PROGUARD_RULES).toContain('androidx.room.RoomDatabase');
    expect(ANDROID_PROGUARD_RULES).toContain('androidx.glance.**');
    expect(ANDROID_PROGUARD_RULES).toContain('io.invertase.notifee.**');
    expect(ANDROID_PROGUARD_RULES).toContain('app.notifee.**');
    expect(ANDROID_PROGUARD_RULES).toContain('dev.matinzd.healthconnect.**');
    expect(ANDROID_PROGUARD_RULES).toContain('com.hydrapace.app.**');
  });
});
