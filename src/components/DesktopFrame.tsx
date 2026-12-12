import React from 'react';
import { View } from 'react-native';
import { useLayout } from '../lib/useLayout';
import { BORDER, useColors } from '../theme';
import { Dots } from './Dots';

/** On a computer screen the app sits in the middle of the page at its own proportions instead of being stretched across it. */
export function DesktopFrame({ children }: { children: React.ReactNode }) {
  const colors = useColors();
  const { desktop, frame } = useLayout();
  return (
    // the same views on every screen size, so resizing the window never restarts the app
    <View style={{ flex: 1, alignItems: 'center', backgroundColor: desktop ? colors.bg : undefined }}>
      {desktop && <Dots />}
      <View style={[{ flex: 1, width: '100%' }, desktop && { maxWidth: frame + BORDER * 2, borderLeftWidth: BORDER, borderRightWidth: BORDER, borderColor: colors.line, overflow: 'hidden' }]}>{children}</View>
    </View>
  );
}
