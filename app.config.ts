import type { ExpoConfig } from 'expo/config';

const config: ExpoConfig = {
  name: 'HydraPace',
  slug: 'hydrapace',
  version: '2.0.0',
  orientation: 'portrait',
  icon: './assets/images/icon.png',
  scheme: 'hydrapace',
  userInterfaceStyle: 'dark',
  ios: {
    supportsTablet: false,
    bundleIdentifier: 'com.hydrapace.app',
    icon: './assets/images/icon.png',
  },
  android: {
    package: 'com.hydrapace.app',
    versionCode: 3,
    adaptiveIcon: {
      backgroundColor: '#0284C7',
      foregroundImage: './assets/images/android-icon-foreground.png',
      backgroundImage: './assets/images/android-icon-background.png',
      monochromeImage: './assets/images/android-icon-monochrome.png',
    },
    predictiveBackGestureEnabled: false,
  },
  web: {
    bundler: 'metro',
    output: 'single',
    favicon: './assets/images/favicon.png',
  },
  plugins: [
    'expo-router',
    'expo-sqlite',
    'react-native-health-connect',
    [
      'expo-audio',
      {
        microphonePermission: false,
        recordAudioAndroid: false,
        enableBackgroundPlayback: false,
        enableBackgroundRecording: false,
      },
    ],
    [
      'expo-sensors',
      {
        motionPermission:
          'HydraPace uses device motion so water and bioluminescent fish respond gently when you tilt your phone.',
      },
    ],
    [
      'expo-splash-screen',
      {
        backgroundColor: '#030914',
        image: './assets/images/splash-icon.png',
        imageWidth: 96,
      },
    ],
    './src/plugins/withHydraPaceNative',
  ],
  experiments: {
    typedRoutes: true,
  },
};

export default config;
