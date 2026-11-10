import { useNavigation } from 'expo-router';
import { useEffect, useRef } from 'react';

/** A project belongs to one organization, so switching to another goes back to that one's list. */
export function useLeaveOnSwitch(organizationId: string | null) {
  const navigation = useNavigation();
  const opened = useRef(organizationId);
  useEffect(() => {
    if (opened.current === null) {
      opened.current = organizationId;
    } else if (organizationId !== opened.current) {
      navigation.dispatch({ type: 'POP_TO_TOP' });
    }
  }, [organizationId, navigation]);
}
