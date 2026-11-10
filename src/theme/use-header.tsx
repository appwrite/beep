import { Platform, Text } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { fonts } from '@/theme/tokens';
import { usePalette } from '@/theme/use-palette';

/** Native stack header options: Aeonik Pro titles in the foreground colour; controls take the theme's pink. */
export function useHeader({ sides = false }: { sides?: boolean } = {}) {
  const palette = usePalette();
  const insets = useSafeAreaInsets();
  const title = { fontFamily: fonts.brand, fontWeight: '500' as const, color: palette.foreground.primary };
  return {
    headerShadowVisible: false,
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
    contentStyle: {
      backgroundColor: palette.background.default,
      // A scroll view only insets itself vertically, and an open foldable keeps its status and tab bars on one side.
      // Only the innermost stack sets this, as nested stacks would add it up.
      ...(sides ? { paddingLeft: insets.left, paddingRight: insets.right } : {}),
    },
  };
}
