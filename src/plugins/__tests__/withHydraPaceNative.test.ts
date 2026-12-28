import {
  ANDROID_PROGUARD_RULES,
  IOS_APP_GROUP_IDENTIFIER,
  REQUIRED_ANDROID_PERMISSIONS,
  applyAndroidGradleProperties,
  applyAndroidManifest,
  applyIosEntitlements,
  applyIosInfoPlist,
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

  it('injects Android exact alarm, battery, Health Connect permissions and boot receiver idempotently', () => {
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
    expect(once.manifest.application?.[0]?.receiver).toHaveLength(1);
    expect(once.manifest.application?.[0]?.receiver?.[0]?.$['android:name']).toBe(
      '.HydraPaceBootReceiver'
    );

    const twice = applyAndroidManifest(once);
    const onceLength = once.manifest['uses-permission']?.length ?? 0;
    expect(twice.manifest['uses-permission']).toHaveLength(onceLength);
    expect(twice.manifest.application?.[0]?.receiver).toHaveLength(1);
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

  it('defines ProGuard keep rules for Expo Modules, WorkManager/Room, Notifee, and Health Connect', () => {
    expect(ANDROID_PROGUARD_RULES).toContain('expo.modules.ExpoModulesPackageList');
    expect(ANDROID_PROGUARD_RULES).toContain('androidx.work.**');
    expect(ANDROID_PROGUARD_RULES).toContain('androidx.room.RoomDatabase');
    expect(ANDROID_PROGUARD_RULES).toContain('io.invertase.notifee.**');
    expect(ANDROID_PROGUARD_RULES).toContain('app.notifee.**');
    expect(ANDROID_PROGUARD_RULES).toContain('dev.matinzd.healthconnect.**');
    expect(ANDROID_PROGUARD_RULES).toContain('com.hydrapace.app.**');
  });
});
