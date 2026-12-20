import { Redirect } from 'expo-router';
import React from 'react';
import { hasVideo } from '../src/lib/videoSupport';

/** A short bundled video with play/pause, a draggable seek bar and swipe down to close. */
export default function DemoVideo() {
  if (!hasVideo()) return <Redirect href="/(tabs)" />;
  // required here, not imported at the top: the screen's libraries must not load in an app built without them
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const Screen = (require('../src/components/video/DemoVideoScreen') as typeof import('../src/components/video/DemoVideoScreen')).default;
  return <Screen />;
}
