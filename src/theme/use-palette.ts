import { useColorScheme } from 'react-native';

import { type Palette, palettes } from '@/theme/tokens';

export function usePalette(): Palette {
  return useColorScheme() === 'dark' ? palettes.dark : palettes.light;
}
