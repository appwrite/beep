import { Image } from 'expo-image';
import { useColorScheme, View } from 'react-native';

/** The Appwrite logo, as the console shows it. Its artwork is 160 by 29. */
export function Logo({ height = 29 }: { height?: number }) {
  const dark = useColorScheme() === 'dark';
  // Screen readers read the wrapper once; the artwork itself is hidden so it isn't announced again.
  return (
    <View accessible accessibilityRole="header" accessibilityLabel="Appwrite">
      <Image
        source={dark ? require('@/assets/brand/logo-dark.svg') : require('@/assets/brand/logo-light.svg')}
        style={{ width: (height * 160) / 29, height }}
        contentFit="contain"
        accessible={false}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      />
    </View>
  );
}
