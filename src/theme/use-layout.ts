import { useWindowDimensions, type ViewStyle } from 'react-native';

/** Wide enough for cards side by side: an iPad, or a foldable open. It changes as a window resizes or a phone unfolds. */
const wideWidth = 700;

/** Keeps reading lines and charts a comfortable size on a large screen, and leaves a phone edge to edge. */
export function useLayout() {
  const { width } = useWindowDimensions();
  const wide = width >= wideWidth;
  const column = (maxWidth: number): ViewStyle => (wide ? { width: '100%', maxWidth, alignSelf: 'center' } : {});
  return {
    wide,
    /** For text and single-column lists. */
    reading: column(680),
    /** For dashboards with cards side by side. */
    dashboard: column(1320),
  };
}
