import { requireOptionalNativeModule } from 'expo-modules-core';
import { Platform } from 'react-native';

/**
 * expo-video is native code. An app installed before it was added can still receive this JavaScript in an
 * over-the-air update, and loading the library there would crash it, so ask first.
 */
export const hasVideo = (): boolean => Platform.OS === 'web' || !!requireOptionalNativeModule('ExpoVideo');
