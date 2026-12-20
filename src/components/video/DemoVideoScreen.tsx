import { useEvent, useEventListener } from 'expo';
import { useVideoPlayer, VideoView } from 'expo-video';
import React, { useState } from 'react';
import { Linking, StyleSheet, useWindowDimensions, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';
import { useT } from '../../i18n/useT';
import { goBack } from '../../lib/nav';
import { formatTime, SEEK_STEP_SECONDS, shouldDismiss } from '../../lib/videoControls';
import { radius, useColors, useThemedStyles, type Colors } from '../../theme';
import { Dots } from '../Dots';
import { Ionicons } from '../Ionicons';
import { Pressable } from '../Pressable';
import { Text } from '../Text';
import { Button, Card } from '../ui';
import { SeekBar } from './SeekBar';

// bundled with the app; who made it and its licence are in assets/video/CREDITS.md
const SOURCE = require('../../../assets/video/big-buck-bunny-trailer.mp4');
const LICENCE_URL = 'https://creativecommons.org/licenses/by/3.0/';
const SOURCE_URL = 'https://www.bigbuckbunny.org';
/** How often the player reports its position, in seconds. */
const TICK = 0.25;

export default function DemoVideoScreen() {
  const colors = useColors();
  const styles = useThemedStyles(makeStyles);
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const { t } = useT();

  // ---- the video ----
  const player = useVideoPlayer(SOURCE, (p) => {
    p.timeUpdateEventInterval = TICK; // the default, 0, sends no time updates at all
  });
  const { isPlaying } = useEvent(player, 'playingChange', { isPlaying: player.playing });
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [scrubTime, setScrubTime] = useState<number | null>(null); // where the finger is, while it is on the bar
  const [failed, setFailed] = useState(false);
  const progress = useSharedValue(0); // 0 to 1, drives the seek bar
  const scrubbing = useSharedValue(false);

  useEventListener(player, 'statusChange', ({ status }) => {
    if (status === 'error') setFailed(true);
    if (status === 'readyToPlay' && player.duration > 0) setDuration(player.duration);
  });
  useEventListener(player, 'timeUpdate', ({ currentTime }) => {
    const length = player.duration;
    if (!(length > 0) || scrubbing.get()) return;
    setDuration(length);
    setTime(currentTime);
    // glide to the new position over one tick, so the bar moves smoothly instead of in four steps a second
    progress.set(withTiming(currentTime / length, { duration: TICK * 1000, easing: Easing.linear }));
  });

  const seekTo = (seconds: number) => {
    setScrubTime(null);
    if (!(duration > 0)) return;
    const target = Math.min(duration, Math.max(0, seconds));
    player.seekBy(target - player.currentTime); // a method call: assigning player.currentTime breaks the React hooks lint rule
    setTime(target); // a paused video may not report its new position, so show it now
    progress.set(target / duration);
  };

  const togglePlay = () => {
    if (isPlaying) player.pause();
    else if (duration > 0 && player.currentTime >= duration - TICK) player.replay(); // at the end, start again
    else player.play();
  };

  // ---- swipe down to close ----
  const dragY = useSharedValue(0);
  const swipe = usePanGesture({
    activeOffsetY: 10, // only a downward drag of 10 points starts it, so taps still reach the close button
    failOffsetX: [-20, 20], // a sideways drag is not this gesture
    onUpdate: (e) => {
      dragY.set(Math.max(0, e.translationY));
    },
    onDeactivate: (e) => {
      if (!e.canceled && shouldDismiss(e.translationY, e.velocityY)) {
        dragY.set(
          withTiming(height, { duration: 200 }, (finished) => {
            if (finished) scheduleOnRN(goBack); // navigation lives on the JavaScript thread
          }),
        );
      } else {
        dragY.set(withSpring(0));
      }
    },
  });
  const sheetStyle = useAnimatedStyle(() => ({ transform: [{ translateY: dragY.get() }] }));
  const backdropStyle = useAnimatedStyle(() => ({ opacity: 0.55 * (1 - Math.min(1, dragY.get() / height)) }));

  const shownTime = scrubTime ?? time;

  return (
    <View style={{ flex: 1 }}>
      {/* dims the screen underneath, less and less as this one is pulled down */}
      <Animated.View style={[styles.backdrop, backdropStyle]} pointerEvents="none" />
      <Animated.View style={[styles.sheet, sheetStyle]}>
        <Dots />
        <View style={[styles.column, { paddingTop: Math.max(insets.top, 12), paddingBottom: insets.bottom + 16 }]}>
          {/* the swipe covers the header and the video only, so it never competes with the seek bar */}
          <GestureDetector gesture={swipe}>
            <Animated.View style={{ gap: 12 }}>
              <View style={styles.grabber} />
              <View style={styles.header}>
                <Text style={styles.title}>{t('video.title')}</Text>
                <Pressable onPress={goBack} hitSlop={12} accessibilityRole="button" accessibilityLabel={t('video.close')}>
                  <Ionicons name="close" size={26} color={colors.ink} />
                </Pressable>
              </View>
              <View style={styles.videoBox} pointerEvents="none">
                {/* textureView: on Android the default surface does not move cleanly with the views around it */}
                <VideoView player={player} style={styles.video} contentFit="contain" nativeControls={false} surfaceType="textureView" playsInline />
              </View>
              <Text style={styles.sub}>{t('video.hint')}</Text>
            </Animated.View>
          </GestureDetector>

          <Card style={{ gap: 8 }}>
            <SeekBar
              progress={progress}
              scrubbing={scrubbing}
              onScrub={(ratio) => setScrubTime(ratio * duration)}
              onSeek={(ratio) => seekTo(ratio * duration)}
              onStep={(direction) => seekTo(time + direction * SEEK_STEP_SECONDS)}
              label={t('video.seek')}
              valueText={`${formatTime(shownTime)} / ${formatTime(duration)}`}
            />
            <View style={styles.times}>
              <Text style={styles.time}>{formatTime(shownTime)}</Text>
              <Text style={styles.time}>{formatTime(duration)}</Text>
            </View>
            <View style={{ flexDirection: 'row' }}>
              <Button title={t(isPlaying ? 'video.pause' : 'video.play')} icon={isPlaying ? 'pause' : 'play'} onPress={togglePlay} disabled={failed} />
            </View>
            {failed && <Text style={styles.error}>{t('video.error')}</Text>}
          </Card>

          <View style={{ gap: 4 }}>
            <Text style={styles.sub} accessibilityRole="link" onPress={() => Linking.openURL(SOURCE_URL)}>{t('video.credit')}</Text>
            <Text style={[styles.sub, styles.link]} accessibilityRole="link" onPress={() => Linking.openURL(LICENCE_URL)}>{t('video.licence')}</Text>
          </View>
        </View>
      </Animated.View>
    </View>
  );
}

const makeStyles = (colors: Colors) => StyleSheet.create({
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: '#000' },
  sheet: { flex: 1, backgroundColor: colors.bg },
  column: { flex: 1, width: '100%', maxWidth: 720, alignSelf: 'center', paddingHorizontal: 18, gap: 16 },
  grabber: { alignSelf: 'center', width: 44, height: 5, borderRadius: 3, backgroundColor: colors.line },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { fontSize: 26, fontWeight: '800', color: colors.ink },
  videoBox: { width: '100%', aspectRatio: 16 / 9, borderRadius: radius.sm, borderWidth: 2, borderColor: colors.line, overflow: 'hidden', backgroundColor: '#000' },
  video: { width: '100%', height: '100%' },
  sub: { fontSize: 12, color: colors.inkSoft, lineHeight: 17 },
  link: { textDecorationLine: 'underline' },
  times: { flexDirection: 'row', justifyContent: 'space-between' },
  time: { fontSize: 12, fontWeight: '700', color: colors.ink, fontVariant: ['tabular-nums'] },
  error: { fontSize: 13, color: colors.danger, textAlign: 'center' },
});
