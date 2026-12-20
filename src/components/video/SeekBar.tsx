import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, type SharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { toRatio } from '../../lib/videoControls';
import { useThemedStyles, type Colors } from '../../theme';

const THUMB = 20;

/**
 * A draggable progress bar. `progress` (0 to 1) is a shared value, so the fill and the thumb follow the finger on the
 * UI thread without React drawing the screen again.
 */
export function SeekBar({ progress, scrubbing, onScrub, onSeek, label, valueText, onStep }: {
  progress: SharedValue<number>;
  /** true while a finger is on the bar, so the player's own time updates do not pull the thumb away */
  scrubbing: SharedValue<boolean>;
  /** the finger is here, but has not been lifted yet */
  onScrub: (ratio: number) => void;
  /** the finger was lifted: jump the video here */
  onSeek: (ratio: number) => void;
  label: string;
  valueText: string;
  /** a screen reader asked to move back (-1) or forward (1) */
  onStep: (direction: -1 | 1) => void;
}) {
  const styles = useThemedStyles(makeStyles);
  const [width, setWidth] = useState(0);

  // one gesture does both tapping and dragging: it starts as soon as the finger lands, and ends however it is lifted
  const pan = usePanGesture({
    minDistance: 0,
    onBegin: (e) => {
      scrubbing.set(true);
      progress.set(toRatio(e.x, width));
      scheduleOnRN(onScrub, progress.get());
    },
    onUpdate: (e) => {
      progress.set(toRatio(e.x, width));
      scheduleOnRN(onScrub, progress.get());
    },
    onFinalize: () => {
      scrubbing.set(false);
      scheduleOnRN(onSeek, progress.get());
    },
  });

  const fill = useAnimatedStyle(() => ({ width: progress.get() * width }));
  const thumb = useAnimatedStyle(() => ({ transform: [{ translateX: progress.get() * width - THUMB / 2 }] }));

  return (
    <GestureDetector gesture={pan}>
      {/* taller than the line it draws, so it is easy to hit */}
      <View
        style={styles.hit}
        onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={label}
        accessibilityValue={{ text: valueText }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={(e) => onStep(e.nativeEvent.actionName === 'increment' ? 1 : -1)}
      >
        {/* the children ignore touches, so the gesture's x is always measured from the bar's left edge */}
        <View style={styles.track} pointerEvents="none">
          <Animated.View style={[styles.fill, fill]} />
        </View>
        <Animated.View style={[styles.thumb, thumb]} pointerEvents="none" />
      </View>
    </GestureDetector>
  );
}

const makeStyles = (colors: Colors) => StyleSheet.create({
  hit: { height: 44, justifyContent: 'center' },
  track: { height: 8, borderRadius: 4, backgroundColor: colors.chip, overflow: 'hidden' },
  fill: { height: 8, backgroundColor: colors.primary },
  thumb: { position: 'absolute', left: 0, width: THUMB, height: THUMB, borderRadius: THUMB / 2, backgroundColor: colors.primary, borderWidth: 2, borderColor: colors.card },
});
