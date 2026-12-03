import { Button } from '@/components/button';
import { Row, Section } from '@/components/section';
import { useOrganization } from '@/organizations/context';
import { usePrefs } from '@/settings/use-prefs';
import { next, show } from '@/setup/flow';
import { SetupScreen } from '@/setup/screen';
import { deviceName } from '@/theme/platform';

/**
 * Setup on a second device: the account's choices are already made, so it says what they are, offers to review them,
 * and goes on to this device's steps.
 */
export function WelcomeBack() {
  const { organizations } = useOrganization();
  const { prefs } = usePrefs();
  const muted = prefs?.mutedOrganizationIds ?? [];
  const watched = organizations.filter((entry) => !muted.includes(entry.$id)).length;

  return (
    <SetupScreen
      title="Welcome back"
      body={`Your alert choices follow your console account, so this ${deviceName} already knows what to watch. What’s left is this ${deviceName}.`}
      actions={
        <>
          <Button title={`Set up this ${deviceName}`} onPress={() => void next('alerts')} />
          <Button title="Review choices" variant="secondary" onPress={() => show('watch')} />
        </>
      }>
      <Section footer="Change these any time in Settings.">
        <Row title="Organizations" value={prefs === null ? '' : `${watched} of ${organizations.length} watched`} />
        <Row title="Muted projects" value={prefs === null ? '' : String(prefs.mutedProjectIds.length)} />
        <Row title="Resolved alerts" value={prefs === null ? '' : prefs.resolved ? 'On' : 'Off'} />
      </Section>
    </SetupScreen>
  );
}
