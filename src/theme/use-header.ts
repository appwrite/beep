import { fonts } from '@/theme/tokens';
import { usePalette } from '@/theme/use-palette';

/** Native stack header options: Aeonik Pro titles in the foreground colour; controls take the theme's pink. */
export function useHeader() {
  const palette = usePalette();
  return {
    headerTitleStyle: { fontFamily: fonts.brand, fontWeight: '500' as const, color: palette.foreground.primary },
    headerLargeTitleStyle: { fontFamily: fonts.brand, fontWeight: '500' as const, color: palette.foreground.primary },
    contentStyle: { backgroundColor: palette.background.default },
  };
}
