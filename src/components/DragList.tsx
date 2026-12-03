import React, { useContext, useState } from 'react';
import { Platform, StyleSheet, View, type GestureResponderEvent, type ViewStyle } from 'react-native';
import { dropIndex, move, shiftFor } from '../lib/reorder';
import { ScrollLock } from '../lib/scrollLock';
import { useColors, useThemedStyles, type Colors } from '../theme';
import { Ionicons } from './Ionicons';

const ROW = 50;
// in a browser the handle must not scroll the page or select text while it is dragged
const WEB_HANDLE = Platform.OS === 'web' ? ({ touchAction: 'none', userSelect: 'none', cursor: 'grab' } as unknown as ViewStyle) : null;

/** Equally tall rows that can be put in another order by dragging the handle at the left of each. */
export function DragList<T>({ items, keyOf, label, onReorder, children }: {
  items: T[];
  keyOf: (item: T) => string;
  /** what a screen reader says for a row's handle */
  label: (item: T) => string;
  onReorder: (items: T[]) => void;
  children: (item: T) => React.ReactNode;
}) {
  const colors = useColors();
  const styles = useThemedStyles(makeStyles);
  const lock = useContext(ScrollLock);
  const [drag, setDrag] = useState<{ from: number; startY: number; dy: number } | null>(null);
  const to = drag ? dropIndex(drag.from, drag.dy, ROW, items.length) : 0;

  const end = (e?: GestureResponderEvent) => {
    if (drag && e) onReorder(move(items, drag.from, dropIndex(drag.from, e.nativeEvent.pageY - drag.startY, ROW, items.length)));
    setDrag(null);
    lock(false);
  };

  return (
    <View>
      {items.map((item, i) => {
        const held = drag?.from === i;
        const y = !drag ? 0 : held ? Math.max(-i * ROW, Math.min((items.length - 1 - i) * ROW, drag.dy)) : shiftFor(i, drag.from, to, ROW);
        return (
          <View key={keyOf(item)} style={[styles.row, { transform: [{ translateY: y }] }, held && styles.held]}>
            <View
              style={[styles.handle, WEB_HANDLE]}
              accessibilityLabel={label(item)}
              onStartShouldSetResponder={() => true}
              onResponderTerminationRequest={() => false}
              onResponderGrant={(e) => {
                lock(true);
                setDrag({ from: i, startY: e.nativeEvent.pageY, dy: 0 });
                return true; // keeps the surrounding scroll view from taking the finger
              }}
              onResponderMove={(e) => {
                const pageY = e.nativeEvent.pageY;
                setDrag((d) => (d ? { ...d, dy: pageY - d.startY } : d));
              }}
              onResponderRelease={end}
              onResponderTerminate={() => end()}
            >
              <Ionicons name="reorder-three" size={24} color={colors.inkSoft} />
            </View>
            {children(item)}
          </View>
        );
      })}
    </View>
  );
}

const makeStyles = (colors: Colors) => StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 6, height: ROW, backgroundColor: colors.card },
  held: { zIndex: 2, elevation: 4, borderRadius: 10, backgroundColor: colors.primarySoft },
  handle: { width: 34, height: ROW, alignItems: 'center', justifyContent: 'center' },
});
