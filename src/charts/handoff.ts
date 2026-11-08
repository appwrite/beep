import { useEffect, useState } from 'react';
import { cancelAnimation, Easing, useSharedValue, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

/**
 * Once the data arrives, `sweep` runs from 0 to 1 so the chart can reveal it from the left while the heartbeat
 * fades, handing loading off to the data instead of swapping for it. `settled` turns true when the sweep ends,
 * and a chart that never loaded starts settled.
 */
export function useHandoff(loading: boolean) {
  const [settled, setSettled] = useState(!loading);
  if (loading && settled) {
    setSettled(false);
  }
  const sweep = useSharedValue(loading ? 0 : 1);

  useEffect(() => {
    if (loading) {
      cancelAnimation(sweep);
      sweep.value = 0;
    } else if (!settled) {
      // Reduced motion makes this instant.
      sweep.value = withTiming(1, { duration: 900, easing: Easing.out(Easing.cubic) }, (finished) => {
        if (finished) {
          scheduleOnRN(setSettled, true);
        }
      });
    }
  }, [loading, settled, sweep]);

  return { settled, sweep };
}
