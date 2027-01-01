import fs from 'node:fs';
import path from 'node:path';
import {
  withAndroidManifest,
  withAppBuildGradle,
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

export const ANDROID_WIDGET_RECEIVER_NAME = '.widget.HydraPaceWidgetReceiver';
export const ANDROID_COMPOSE_PLUGIN_ID = 'org.jetbrains.kotlin.plugin.compose';
export const ANDROID_COMPOSE_CLASSPATH_ARTIFACT =
  'org.jetbrains.kotlin.plugin.compose:org.jetbrains.kotlin.plugin.compose.gradle.plugin';
export const ANDROID_GLANCE_APPWIDGET_DEP = 'androidx.glance:glance-appwidget:1.1.1';
export const ANDROID_GLANCE_MATERIAL3_DEP = 'androidx.glance:glance-material3:1.1.1';
export const ANDROID_WORK_RUNTIME_KTX_DEP = 'androidx.work:work-runtime-ktx:2.8.0';
export const ANDROID_WIDGET_PACKAGE_IMPORT =
  'import com.hydrapace.app.widget.HydraPaceWidgetPackage';

const ANDROID_WIDGET_KOTLIN_FILES = [
  'HydraPaceGlanceWidget.kt',
  'HydraPaceQuickLogAction.kt',
  'HydraPaceWidgetReceiver.kt',
  'HydraPaceWidgetBridgeModule.kt',
  'HydraPaceWidgetPackage.kt',
] as const;

const ANDROID_RES_XML_FILES = [
  'hydrapace_widget_info.xml',
  'backup_rules.xml',
  'data_extraction_rules.xml',
] as const;

export const REQUIRED_BOOT_RECEIVER_ACTIONS = [
  'android.intent.action.BOOT_COMPLETED',
  'android.intent.action.QUICKBOOT_POWERON',
  'android.intent.action.MY_PACKAGE_REPLACED',
  'android.intent.action.TIMEZONE_CHANGED',
  'android.intent.action.TIME_SET',
] as const;

const ANDROID_WIDGET_DRAWABLE_FILES = [
  'widget_bg_aquarium.xml',
  'ic_hydra_fish.xml',
  'ic_hydra_moon.xml',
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
    'android:label'?: string;
  };
  'intent-filter'?: Array<{
    action: Array<{ $: { 'android:name': string } }>;
  }>;
  'meta-data'?: Array<{
    $: {
      'android:name': string;
      'android:resource': string;
    };
  }>;
}

interface AndroidApplicationEntry {
  $?: Record<string, string | undefined>;
  receiver?: ManifestReceiverEntry[];
}

interface AndroidManifestObject {
  manifest: {
    'uses-permission'?: ManifestPermissionEntry[];
    application?: AndroidApplicationEntry[];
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
    mainApp.$ = {
      ...(mainApp.$ ?? {}),
      'android:allowBackup': 'true',
      'android:fullBackupContent': '@xml/backup_rules',
      'android:dataExtractionRules': '@xml/data_extraction_rules',
    };

    const receivers = mainApp.receiver ?? [];
    const existingBootReceiver = receivers.find(
      (r) => r.$['android:name'] === '.HydraPaceBootReceiver'
    );
    if (!existingBootReceiver) {
      receivers.push({
        $: {
          'android:name': '.HydraPaceBootReceiver',
          'android:enabled': 'true',
          'android:exported': 'false',
        },
        'intent-filter': [
          {
            action: REQUIRED_BOOT_RECEIVER_ACTIONS.map((actionName) => ({
              $: { 'android:name': actionName },
            })),
          },
        ],
      });
    } else {
      const filters = existingBootReceiver['intent-filter'] ?? [{ action: [] }];
      const primaryFilter = filters[0] ?? { action: [] };
      const existingActions = new Set(primaryFilter.action.map((a) => a.$['android:name']));
      const nextActions = [...primaryFilter.action];
      for (const actionName of REQUIRED_BOOT_RECEIVER_ACTIONS) {
        if (!existingActions.has(actionName)) {
          nextActions.push({ $: { 'android:name': actionName } });
          existingActions.add(actionName);
        }
      }
      primaryFilter.action = nextActions;
      filters[0] = primaryFilter;
      existingBootReceiver['intent-filter'] = filters;
    }

    const hasWidgetReceiver = receivers.some(
      (r) => r.$['android:name'] === ANDROID_WIDGET_RECEIVER_NAME
    );
    if (!hasWidgetReceiver) {
      receivers.push({
        $: {
          'android:name': ANDROID_WIDGET_RECEIVER_NAME,
          'android:exported': 'true',
          'android:label': 'HydraPace',
        },
        'intent-filter': [
          {
            action: [{ $: { 'android:name': 'android.appwidget.action.APPWIDGET_UPDATE' } }],
          },
        ],
        'meta-data': [
          {
            $: {
              'android:name': 'android.appwidget.provider',
              'android:resource': '@xml/hydrapace_widget_info',
            },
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
-keep class androidx.glance.** { *; }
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

const COMPOSE_BUILDSCRIPT_BLOCK = `buildscript {
    def composeKotlinVersion = project.rootProject.ext.has('kotlinVersion')
        ? project.rootProject.ext.get('kotlinVersion')
        : (project.findProperty('android.kotlinVersion') ?: '2.2.0')
    repositories {
        google()
        mavenCentral()
    }
    dependencies {
        classpath("${ANDROID_COMPOSE_CLASSPATH_ARTIFACT}:\${composeKotlinVersion}")
    }
}

`;

export function applyAndroidAppBuildGradle(contents: string): string {
  let next = contents;

  // 1. Ensure Compose compiler plugin classpath is available (matching Expo SDK 58 / RN 0.88 Kotlin version).
  if (!next.includes(ANDROID_COMPOSE_CLASSPATH_ARTIFACT)) {
    next = `${COMPOSE_BUILDSCRIPT_BLOCK}${next}`;
  }

  // 2. Apply org.jetbrains.kotlin.plugin.compose right after org.jetbrains.kotlin.android.
  const applyComposeLine = `apply plugin: "${ANDROID_COMPOSE_PLUGIN_ID}"`;
  const hasApplyComposePlugin =
    /apply\s+plugin:\s*["']org\.jetbrains\.kotlin\.plugin\.compose["']/.test(next);
  if (!hasApplyComposePlugin) {
    const kotlinApplyPattern = /apply plugin:\s*["']org\.jetbrains\.kotlin\.android["']/;
    if (kotlinApplyPattern.test(next)) {
      next = next.replace(kotlinApplyPattern, (match) => `${match}\n${applyComposeLine}`);
    } else if (/^buildscript\s*\{/m.test(next)) {
      next = next.replace(/(\nbuildscript\s*\{[\s\S]*?\n\}\s*)/, `$1\n${applyComposeLine}\n`);
    } else {
      next = `${applyComposeLine}\n${next}`;
    }
  }

  // 3. Enable Jetpack Compose inside android { buildFeatures { compose true } }.
  if (!/buildFeatures\s*\{[\s\S]*?\bcompose\s+true\b/.test(next)) {
    const existingBuildFeaturesPattern = /(buildFeatures\s*\{)/;
    if (existingBuildFeaturesPattern.test(next)) {
      next = next.replace(existingBuildFeaturesPattern, `$1\n        compose true`);
    } else {
      const androidBlockPattern = /(^android\s*\{)/m;
      if (androidBlockPattern.test(next)) {
        next = next.replace(
          androidBlockPattern,
          `$1\n    buildFeatures {\n        compose true\n    }`
        );
      }
    }
  }

  // 4. Add Jetpack Glance dependencies idempotently inside top-level dependencies { ... }.
  const glanceLines: string[] = [];
  if (!next.includes('androidx.glance:glance-appwidget')) {
    glanceLines.push(`    implementation("${ANDROID_GLANCE_APPWIDGET_DEP}")`);
  }
  if (!next.includes('androidx.glance:glance-material3')) {
    glanceLines.push(`    implementation("${ANDROID_GLANCE_MATERIAL3_DEP}")`);
  }
  if (!next.includes('androidx.work:work-runtime-ktx')) {
    glanceLines.push(`    implementation("${ANDROID_WORK_RUNTIME_KTX_DEP}")`);
  }
  if (glanceLines.length > 0) {
    const appDependenciesPattern = /(^dependencies\s*\{)/m;
    if (appDependenciesPattern.test(next)) {
      next = next.replace(appDependenciesPattern, `$1\n${glanceLines.join('\n')}`);
    } else {
      next = `${next}\n\ndependencies {\n${glanceLines.join('\n')}\n}\n`;
    }
  }

  return next;
}

export function applyMainApplication(contents: string): string {
  let next = contents;

  if (!next.includes(ANDROID_WIDGET_PACKAGE_IMPORT)) {
    const packageLinePattern = /^(package\s+[^\r\n]+\r?\n)/m;
    if (packageLinePattern.test(next)) {
      next = next.replace(packageLinePattern, `$1\n${ANDROID_WIDGET_PACKAGE_IMPORT}\n`);
    } else {
      next = `${ANDROID_WIDGET_PACKAGE_IMPORT}\n${next}`;
    }
  }

  if (!next.includes('HydraPaceWidgetPackage()')) {
    const packageListApplyPattern = /(PackageList\(this\)\.packages\.apply\s*\{)/;
    if (packageListApplyPattern.test(next)) {
      next = next.replace(
        packageListApplyPattern,
        `$1\n          add(HydraPaceWidgetPackage())`
      );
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

  config = withAppBuildGradle(config, (mod) => {
    if (mod.modResults.language === 'groovy') {
      mod.modResults.contents = applyAndroidAppBuildGradle(mod.modResults.contents);
    }
    return mod;
  });

  config = withDangerousMod(config, [
    'android',
    (mod) => {
      const appMainPath = path.join(
        mod.modRequest.platformProjectRoot,
        'app',
        'src',
        'main'
      );
      const packagePath = path.join(appMainPath, 'java', 'com', 'hydrapace', 'app');
      const widgetPackagePath = path.join(packagePath, 'widget');
      const resXmlPath = path.join(appMainPath, 'res', 'xml');
      const resDrawablePath = path.join(appMainPath, 'res', 'drawable');
      const resRawPath = path.join(appMainPath, 'res', 'raw');
      const templatesAndroidDir = path.resolve(__dirname, 'native-templates', 'android');

      fs.mkdirSync(packagePath, { recursive: true });
      fs.mkdirSync(widgetPackagePath, { recursive: true });
      fs.mkdirSync(resXmlPath, { recursive: true });
      fs.mkdirSync(resDrawablePath, { recursive: true });
      fs.mkdirSync(resRawPath, { recursive: true });

      // Write boot/upgrade/timezone/time receiver to refresh Glance widgets alongside Notifee.
      const receiverFile = path.join(packagePath, 'HydraPaceBootReceiver.kt');
      const receiverSource = `package com.hydrapace.app

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import androidx.glance.appwidget.updateAll
import com.hydrapace.app.widget.HydraPaceGlanceWidget
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch

class HydraPaceBootReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        // Triggered on boot, app upgrade, timezone, and time changes alongside Notifee's
        // RebootBroadcastReceiver to refresh exact-alarm schedules and Glance widgets.
        val pendingResult = goAsync()
        val appContext = context.applicationContext
        CoroutineScope(Dispatchers.IO).launch {
            try {
                HydraPaceGlanceWidget().updateAll(appContext)
            } catch (_: Exception) {
                // Ignore transient widget host errors during early boot or time changes.
            } finally {
                pendingResult.finish()
            }
        }
    }
}
`;
      fs.writeFileSync(receiverFile, receiverSource, 'utf8');

      // Copy Jetpack Glance widget Kotlin sources.
      for (const fileName of ANDROID_WIDGET_KOTLIN_FILES) {
        fs.copyFileSync(
          path.join(templatesAndroidDir, fileName),
          path.join(widgetPackagePath, fileName)
        );
      }

      // Copy widget provider XML, Auto Backup rules XML, and vector/shape drawables.
      for (const fileName of ANDROID_RES_XML_FILES) {
        fs.copyFileSync(
          path.join(templatesAndroidDir, 'res', 'xml', fileName),
          path.join(resXmlPath, fileName)
        );
      }
      for (const fileName of ANDROID_WIDGET_DRAWABLE_FILES) {
        fs.copyFileSync(
          path.join(templatesAndroidDir, 'res', 'drawable', fileName),
          path.join(resDrawablePath, fileName)
        );
      }

      // Copy notification chime audio asset to res/raw when present.
      const chimeAssetPath = path.join(
        mod.modRequest.projectRoot,
        'assets',
        'audio',
        'hydra_chime.mp3'
      );
      if (fs.existsSync(chimeAssetPath)) {
        fs.copyFileSync(chimeAssetPath, path.join(resRawPath, 'hydra_chime.mp3'));
      }

      // Register HydraPaceWidgetPackage in MainApplication.kt.
      const mainApplicationFile = path.join(packagePath, 'MainApplication.kt');
      if (fs.existsSync(mainApplicationFile)) {
        const existingMainApp = fs.readFileSync(mainApplicationFile, 'utf8');
        const nextMainApp = applyMainApplication(existingMainApp);
        if (nextMainApp !== existingMainApp) {
          fs.writeFileSync(mainApplicationFile, nextMainApp, 'utf8');
        }
      }

      // Append ProGuard keep rules (and heal missing Glance rule on upgraded projects).
      const proguardFile = path.join(
        mod.modRequest.platformProjectRoot,
        'app',
        'proguard-rules.pro'
      );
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
      } else if (!existingProguard.includes('androidx.glance.**')) {
        const prefix = existingProguard.endsWith('\n') ? '' : '\n';
        fs.writeFileSync(
          proguardFile,
          `${existingProguard}${prefix}-keep class androidx.glance.** { *; }\n`,
          'utf8'
        );
      }

      return mod;
    },
  ]);

  return config;
};

export default withHydraPaceNative;
