import { Platform, Switch, type SwitchProps } from 'react-native';

import { pink } from '@/theme/tokens';

/** A switch in the brand pink; Android's thumb stays white instead of the system accent. */
export function Toggle(props: SwitchProps) {
  return (
    <Switch
      trackColor={{ true: pink[500] }}
      thumbColor={Platform.OS === 'android' ? '#FFFFFF' : undefined}
      {...props}
    />
  );
}
