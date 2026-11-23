import { useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';

import { Button } from '@/components/button';
import { Row, Section } from '@/components/section';
import { labels } from '@/critical/labels';
import { type Critical, entitled, getCritical } from '@/critical/permission';
import { useOrganization } from '@/organizations/context';
import { getPermission, type Permission } from '@/push/device';
import { usePrefs } from '@/settings/use-prefs';
import { finish } from '@/setup/flow';
import { SetupScreen } from '@/setup/screen';
import { productUpdates } from '@/updates/push';

const permissionLabels: Record<Permission, string> = {
  granted: 'On',
  denied: 'Off',
  undetermined: 'Not now',
};

/** What Beep will do from here, then Home. Anything left undone waits on Home's checklist. */
export default function SetupDone() {
  const { organizations } = useOrganization();
  const { prefs } = usePrefs();
  const updates = useQuery({ queryKey: ['productUpdates'], queryFn: productUpdates });
  const [permission, setPermission] = useState<Permission | null>(null);
  const [critical, setCritical] = useState<Critical | null>(null);

  useEffect(() => {
    getPermission().then(setPermission);
    getCritical().then(setCritical);
  }, []);

  const muted = prefs?.mutedOrganizationIds ?? [];
  const watched = organizations.filter((entry) => !muted.includes(entry.$id)).length;

  return (
    <SetupScreen
      icon={{ ios: 'checkmark.circle.fill', android: 'check_circle' }}
      tone="success"
      title="You’re set"
      body="Here’s what Beep will do. Settings changes any of it."
      actions={<Button title="Open Beep" onPress={() => finish(false)} />}>
      <Section>
        <Row
          title="Watching"
          value={
            organizations.length === 0
              ? 'New projects, as they come'
              : `${watched} organization${watched === 1 ? '' : 's'}`
          }
        />
        <Row title="Notifications" value={permission === null ? '' : permissionLabels[permission]} />
        {entitled && <Row title="Critical alerts" value={critical === null ? '' : labels[critical]} />}
        <Row title="Product updates" value={updates.data === undefined ? '' : updates.data ? 'On' : 'Off'} />
      </Section>
    </SetupScreen>
  );
}
