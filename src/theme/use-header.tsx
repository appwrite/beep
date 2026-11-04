import { Platform, Text } from 'react-native';

import { fonts } from '@/theme/tokens';
import { usePalette } from '@/theme/use-palette';

/** Native stack header options: Aeonik Pro titles in the foreground colour; controls take the theme's pink. */
export function useHeader() {
  const palette = usePalette();
  const title = { fontFamily: fonts.brand, fontWeight: '500' as const, color: palette.foreground.primary };
  return {
    headerTitleStyle: title,
    headerLargeTitleStyle: title,
    // Android's native header can't load the embedded fonts, so it renders the title as text.
    ...(Platform.OS === 'android'
      ? {
          headerTitle: ({ children }: { children: string }) => (
            <Text style={[title, { fontSize: 22 }]}>{children}</Text>
          ),
        }
      : {}),
    contentStyle: { backgroundColor: palette.background.default },
  };
}
