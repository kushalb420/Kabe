import { Platform, useWindowDimensions } from 'react-native';
import { Layout, layoutFor } from './desktop';

export function useLayout(): Layout {
  const { width } = useWindowDimensions();
  return layoutFor(width, Platform.OS === 'web');
}
