import { Image } from 'expo-image';
import { useColorScheme } from 'react-native';

/** The Appwrite logo, as the console shows it. Its artwork is 160 by 29. */
export function Logo({ height = 29 }: { height?: number }) {
  const dark = useColorScheme() === 'dark';
  return (
    <Image
      source={dark ? require('@/assets/brand/logo-dark.svg') : require('@/assets/brand/logo-light.svg')}
      style={{ width: (height * 160) / 29, height }}
      contentFit="contain"
      accessibilityRole="header"
      accessibilityLabel="Appwrite"
    />
  );
}
