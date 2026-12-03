import { useQuery } from '@tanstack/react-query';
import { NativeTabs } from 'expo-router/native-tabs';

import { isUnhandled } from '@/alerts/model';
import { alertsQuery } from '@/alerts/queries';
import { useOrganization } from '@/organizations/context';
import { useReviewPrompt } from '@/review/use-review-prompt';
import { isMac } from '@/theme/platform';
import { palettes, pink } from '@/theme/tokens';
import { usePalette } from '@/theme/use-palette';

/**
 * Firing alerts nobody has acknowledged are the only thing that badges the tab bar: anything noisier would teach
 * people to ignore it.
 */
export default function TabsLayout() {
  const palette = usePalette();
  const { organization } = useOrganization();
  const { data, isFetching, isError } = useQuery(alertsQuery(organization?.$id ?? null));
  const firing = (data ?? []).filter(isUnhandled).length;
  useReviewPrompt({ data, fetching: isFetching, failed: isError });
  return (
    <NativeTabs
      // A Mac window navigates from a sidebar, the way Mac apps do, instead of an iPad's floating tab bar.
      sidebarAdaptable={isMac}
      preferredPlacement={isMac ? 'sidebar' : undefined}
      labelVisibilityMode="labeled"
      tintColor={pink[500]}
      badgeBackgroundColor={palettes.light.background.error}
      backgroundColor={palette.background.primary}>
      <NativeTabs.Trigger name="(home)">
        <NativeTabs.Trigger.Label>Home</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'house', selected: 'house.fill' }} md="home" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="projects">
        <NativeTabs.Trigger.Label>Projects</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon
          sf={{ default: 'square.stack.3d.up', selected: 'square.stack.3d.up.fill' }}
          md="layers"
        />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="alerts">
        <NativeTabs.Trigger.Label>Alerts</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'bell', selected: 'bell.fill' }} md="notifications" />
        {firing > 0 && <NativeTabs.Trigger.Badge>{String(firing)}</NativeTabs.Trigger.Badge>}
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="monitors">
        <NativeTabs.Trigger.Label>Monitors</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="waveform.path.ecg" md="monitor_heart" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="updates">
        <NativeTabs.Trigger.Label>Updates</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'newspaper', selected: 'newspaper.fill' }} md="newspaper" />
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
