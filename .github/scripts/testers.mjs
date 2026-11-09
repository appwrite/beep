import { Buffer } from 'node:buffer';
import { appendFileSync, readFileSync } from 'node:fs';
import { sign } from 'node:crypto';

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
  const text = await response.text();
  const payload = text ? JSON.parse(text) : {};
  if (!response.ok) {
    const details = (payload.errors ?? []).map((error) => error.detail ?? error.title).join(' ');
    throw new Error(details || `${method} ${path} returned ${response.status}`);
  }
  return payload;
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

const invite = parseEmails(process.env.INVITE);
const remove = parseEmails(process.env.REMOVE);
const groups = await list(`/v1/apps/${ascAppId}/betaGroups?limit=200`);
const failures = [];

if (invite.length || remove.length) {
  const name = process.env.GROUP?.trim();
  const group = name ? groups.find((candidate) => candidate.attributes.name === name) : groups[0];
  if (!group || (!name && groups.length !== 1)) {
    const names = groups.map((candidate) => candidate.attributes.name).join(', ') || 'none';
    throw new Error(`Pick a TestFlight group. This app has: ${names}.`);
  }

  const testers = new Map();
  for (const tester of await listTesters(group)) {
    testers.set(tester.attributes.email?.toLowerCase(), tester);
  }

  for (const email of invite) {
    if (testers.has(email)) {
      console.log(`${email} is already in ${group.attributes.name}`);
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
      console.log(`Invited ${email} to ${group.attributes.name}`);
    } catch (error) {
      failures.push(`Could not invite ${email}: ${error.message}`);
    }
  }

  for (const email of remove) {
    const tester = testers.get(email);
    if (!tester) {
      console.log(`${email} is not in ${group.attributes.name}`);
      continue;
    }
    try {
      await request('DELETE', `/v1/betaGroups/${group.id}/relationships/betaTesters`, {
        data: [{ type: 'betaTesters', id: tester.id }],
      });
      console.log(`Removed ${email} from ${group.attributes.name}`);
    } catch (error) {
      failures.push(`Could not remove ${email}: ${error.message}`);
    }
  }
}

const rows = ['| Group | Email | Name | State |', '| --- | --- | --- | --- |'];
for (const group of groups) {
  const kind = group.attributes.isInternalGroup ? 'internal' : 'external';
  const testers = await listTesters(group);
  for (const { attributes } of testers) {
    const fullName = [attributes.firstName, attributes.lastName].filter(Boolean).join(' ');
    rows.push(
      `| ${group.attributes.name} (${kind}) | ${attributes.email ?? ''} | ${fullName} | ${attributes.state ?? ''} |`,
    );
  }
  if (!testers.length) {
    rows.push(`| ${group.attributes.name} (${kind}) | | | no testers |`);
  }
}

const report = [...failures.map((failure) => `- ${failure}`), '', ...rows].join('\n');
console.log(report);
if (process.env.GITHUB_STEP_SUMMARY) {
  appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${report}\n`);
}
if (failures.length) {
  process.exit(1);
}
