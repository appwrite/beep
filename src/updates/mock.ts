import type { Update } from '@/updates/api';

const days = (count: number) => new Date(Date.now() - count * 86_400_000).toISOString().slice(0, 10);

const site = 'https://appwrite.io';

export const mockUpdates: Update[] = [
  {
    slug: 'apns',
    title: 'Set up APNs for an iOS app with one CLI command',
    date: days(0),
    description: 'Run appwrite init apns in your iOS project and the CLI sets up push notifications in one command.',
    tags: ['messaging', 'cli'],
    cover: `${site}/images/blog/announcing-apns-one-click-setup/cover.avif`,
    url: `${site}/changelog/entry/2026-11-05`,
    body: `Run \`appwrite init apns\` in your iOS project and the [Appwrite CLI](${site}/docs/tooling/command-line/installation) sets up push notifications in one command. It:

- Creates the production and sandbox APNs providers.
- Adds the push entitlement and background mode to your Xcode target.
- Adds an Apple platform for your bundle ID.
- Checks with Apple that your App ID has Push Notifications on.

The CLI reads the bundle ID, team ID, and key ID from your project, so there's **nothing to copy by hand**, and you can safely run the command again at any time.

## Try it

\`\`\`bash
appwrite init apns --create-key
\`\`\`

[Read the announcement](${site}/blog/post/announcing-apns-one-click-setup)`,
  },
  {
    slug: 'usage-alerts',
    title: 'Usage monitors for every project',
    date: days(2),
    description: 'Get notified when a project crosses a usage threshold, by email or on your phone.',
    tags: ['console'],
    cover: null,
    url: `${site}/changelog`,
    body: 'Set a threshold on any usage metric and choose who hears about it. Give it a severity from **info** to **critical**; critical ones ring through silent mode.',
  },
  {
    slug: 'postgres-18',
    title: 'PostgreSQL 18 on dedicated databases',
    date: days(6),
    description: 'New dedicated databases now start on PostgreSQL 18, with in-place upgrades from 17.',
    tags: ['databases'],
    cover: null,
    url: `${site}/changelog`,
    body: 'New dedicated databases now start on PostgreSQL 18. Upgrade an existing database in place from its settings.',
  },
];
