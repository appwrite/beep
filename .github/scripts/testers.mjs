import { Buffer } from 'node:buffer';
import { sign } from 'node:crypto';
import { appendFileSync, readFileSync } from 'node:fs';

const API = 'https://api.appstoreconnect.apple.com';
const { ascAppId, ascApiKeyId, ascApiKeyIssuerId } = JSON.parse(readFileSync('eas.json', 'utf8')).submit.testflight.ios;

const encode = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');

function createToken() {
  const issued = Math.floor(Date.now() / 1000);
  const unsigned = [
    encode({ alg: 'ES256', kid: ascApiKeyId, typ: 'JWT' }),
    encode({ iss: ascApiKeyIssuerId, iat: issued, exp: issued + 600, aud: 'appstoreconnect-v1' }),
  ].join('.');
  const signature = sign('sha256', Buffer.from(unsigned), { key: process.env.ASC_API_KEY, dsaEncoding: 'ieee-p1363' });
  return `${unsigned}.${signature.toString('base64url')}`;
}

const token = createToken();

async function request(method, path, body) {
  const response = await fetch(new URL(path, API), {
    method,
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: body && JSON.stringify(body),
  });
  if (!response.ok) {
    // App Store Connect can include the submitted address in an error detail.
    throw new Error(`App Store Connect returned HTTP ${response.status}.`);
  }
  const text = await response.text();
  return text ? JSON.parse(text) : {};
}

async function list(path) {
  const items = [];
  for (let next = path; next;) {
    const page = await request('GET', next);
    items.push(...page.data);
    next = page.links?.next;
  }
  return items;
}

const parseEmails = (value) => [
  ...new Set(
    (value ?? '')
      .toLowerCase()
      .split(/[\s,]+/)
      .filter(Boolean),
  ),
];
const listTesters = (group) => list(`/v1/betaGroups/${group.id}/betaTesters?limit=200`);

// Passing dispatch inputs through step.env would echo addresses in the Actions log.
const inputs = process.env.GITHUB_EVENT_PATH
  ? JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH, 'utf8')).inputs
  : { invite: process.env.INVITE, remove: process.env.REMOVE, group: process.env.GROUP };
const invite = parseEmails(inputs?.invite);
const remove = parseEmails(inputs?.remove);
const groups = await list(`/v1/apps/${ascAppId}/betaGroups?limit=200`);
const failures = [];
let invited = 0;
let removed = 0;

if (invite.length || remove.length) {
  const name = inputs?.group?.trim();
  const group = name ? groups.find((candidate) => candidate.attributes.name === name) : groups[0];
  if (!group || (!name && groups.length !== 1)) {
    throw new Error('Choose a valid TestFlight group in App Store Connect and dispatch again.');
  }

  const testers = new Map();
  for (const tester of await listTesters(group)) {
    testers.set(tester.attributes.email?.toLowerCase(), tester);
  }

  for (const [index, email] of invite.entries()) {
    if (testers.has(email)) {
      continue;
    }
    try {
      await request('POST', '/v1/betaTesters', {
        data: {
          type: 'betaTesters',
          attributes: { email },
          relationships: { betaGroups: { data: [{ type: 'betaGroups', id: group.id }] } },
        },
      });
      invited++;
    } catch {
      failures.push(`Invitation ${index + 1} failed.`);
    }
  }

  for (const [index, email] of remove.entries()) {
    const tester = testers.get(email);
    if (!tester) {
      continue;
    }
    try {
      await request('DELETE', `/v1/betaGroups/${group.id}/relationships/betaTesters`, {
        data: [{ type: 'betaTesters', id: tester.id }],
      });
      removed++;
    } catch {
      failures.push(`Removal ${index + 1} failed.`);
    }
  }
}

let memberships = 0;
for (const group of groups) {
  memberships += (await listTesters(group)).length;
}

const report = [
  `Invited: ${invited}. Removed: ${removed}.`,
  `TestFlight memberships: ${memberships} across ${groups.length} groups.`,
  ...failures,
].join('\n');
console.log(report);
if (process.env.GITHUB_STEP_SUMMARY) {
  appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${report}\n`);
}
if (failures.length) {
  process.exit(1);
}
