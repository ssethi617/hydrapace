import {
  IOS_APP_GROUP_IDENTIFIER,
  REQUIRED_ANDROID_PERMISSIONS,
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
});
