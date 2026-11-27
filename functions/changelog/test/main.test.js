import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import test from 'node:test';

process.env.APPWRITE_FUNCTION_API_ENDPOINT = 'https://appwrite.test/v1';
process.env.APPWRITE_FUNCTION_PROJECT_ID = 'beep';
const { default: handler } = await import('../src/main.js');

const day = 24 * 60 * 60 * 1000;
const date = (offset) => new Date(Date.now() - offset).toISOString().slice(0, 10);
const id = (slug) => createHash('md5').update(slug).digest('hex');
const cover = 'https://appwrite.io/images/blog/sample/cover.avif';

/** A fake feed and Appwrite project behind the real handler. */
function fixture(t, { entries, messages = [], failing = new Set(), unpublished = new Set() }) {
  const stored = new Map(messages.map((message) => [message.$id, message]));
  const calls = [];
  delete process.env.HEARTBEAT_URL;
  const json = (value, status = 200) => new Response(JSON.stringify(value), { status });
  t.mock.method(globalThis, 'fetch', async (input, options = {}) => {
    const url = new URL(input);
    const method = options.method ?? 'GET';
    calls.push({ method, url });
    if (url.href === 'https://appwrite.io/changelog.json') {
      return entries === null ? new Response('down', { status: 503 }) : json({ entries });
    }
    if (url.hostname === 'appwrite.io' && url.pathname.startsWith('/changelog/entry/')) {
      return new Response('', { status: unpublished.has(url.pathname.split('/').at(-1)) ? 404 : 200 });
    }
    if (url.hostname === 'appwrite.io' && url.pathname === '/og/cover.jpg') {
      return new Response(new Uint8Array([0xff, 0xd8, 0xff]), { status: 200 });
    }
    if (url.hostname === 'heartbeat.test') {
      return new Response('ok');
    }
    const path = url.pathname.replace('/v1', '');
    if (method === 'GET' && path === '/messaging/messages') {
      return json({ total: stored.size, messages: [...stored.values()] });
    }
    if (method === 'GET' && path.startsWith('/messaging/messages/')) {
      const message = stored.get(path.split('/').at(-1));
      return message ? json(message) : json({ message: 'Not found' }, 404);
    }
    if (method === 'POST' && path === '/messaging/messages/push') {
      const body = JSON.parse(options.body);
      stored.set(body.messageId, {
        $id: body.messageId,
        $createdAt: new Date().toISOString(),
        status: body.draft ? 'draft' : 'processing',
        topics: body.topics,
        data: { title: body.title, body: body.body, data: body.data, image: body.image },
      });
      return json(body, 201);
    }
    if (method === 'PATCH' && path.startsWith('/messaging/messages/push/')) {
      const body = JSON.parse(options.body);
      const message = stored.get(path.split('/').at(-1));
      message.status = body.draft ? 'draft' : 'processing';
      message.data.data = body.data;
      return json(message);
    }
    if (method === 'POST' && path === '/storage/buckets/changelog/files') {
      return json({}, 201);
    }
    if (method === 'DELETE') {
      const key = path.split('/').at(-1);
      if (path.includes('/files/') && failing.has(key)) {
        return json({ message: 'Server error' }, 500);
      }
      if (!path.includes('/files/')) {
        stored.delete(key);
      }
      return new Response(null, { status: 204 });
    }
    throw new Error(`Unexpected ${method} ${url}`);
  });
  const run = () =>
    handler({
      req: { headers: { 'x-appwrite-key': 'key' } },
      res: { json: (value) => value },
      log: () => {},
      error: () => {},
    });
  const pushes = () => calls.filter((call) => call.method === 'PATCH' && call.url.pathname.includes('/messages/push/'));
  return { run, calls, stored, pushes };
}

test('the first run records recent entries as drafts without uploading covers', async (t) => {
  const { run, calls, stored } = fixture(t, {
    entries: [
      { slug: 'new', title: 'New', date: date(0), cover },
      { slug: 'old', title: 'Old', date: date(10 * day), cover },
    ],
  });

  assert.deepEqual(await run(), { entries: 1, first: true });
  assert.equal(stored.get(id('new')).status, 'draft');
  assert.equal(stored.has(id('old')), false);
  assert.equal(calls.filter((call) => call.url.pathname.endsWith('/files')).length, 0);
});

test('a first run with nothing recent still records the newest entry', async (t) => {
  const { run, stored } = fixture(t, { entries: [{ slug: 'last-week', title: 'Last week', date: date(7 * day) }] });

  await run();
  assert.equal(stored.get(id('last-week')).status, 'draft');
});

test('a new entry is held as a draft, then pushed once with its cover when a later run finds it live', async (t) => {
  const { run, stored, pushes } = fixture(t, {
    entries: [{ slug: 'ldap', title: 'LDAP', description: 'Sign in with LDAP.', date: date(0), cover }],
    messages: [{ $id: 'earlier', $createdAt: new Date().toISOString(), status: 'sent' }],
  });

  await run();
  const push = stored.get(id('ldap'));
  assert.equal(push.status, 'draft');
  assert.equal(push.data.data.held, true);
  assert.equal(pushes().length, 0);

  await run();
  assert.equal(push.status, 'processing');
  assert.deepEqual(push.topics, ['changelog']);
  assert.equal(push.data.image, `changelog:${id('ldap')}`);
  assert.equal(push.data.data.slug, 'ldap');
  assert.equal(push.data.data.messageId, id('ldap'));
  assert.equal(push.data.data.held, undefined);
  assert.match(push.data.data.image, /^https:\/\/appwrite\.io\/og\/cover\.jpg\?path=/);

  await run();
  assert.equal(pushes().length, 1);
});

test('a held entry waits while its page is not live', async (t) => {
  const { run, stored, pushes } = fixture(t, {
    entries: [{ slug: 'soon', title: 'Soon', date: date(0) }],
    messages: [{ $id: 'earlier', $createdAt: new Date().toISOString(), status: 'sent' }],
    unpublished: new Set(['soon']),
  });

  await run();
  await run();
  assert.equal(stored.get(id('soon')).status, 'draft');
  assert.equal(pushes().length, 0);
});

test('a draft the first run recorded is never sent', async (t) => {
  const { run, stored, pushes } = fixture(t, { entries: [{ slug: 'new', title: 'New', date: date(0) }] });

  await run();
  await run();
  assert.equal(stored.get(id('new')).status, 'draft');
  assert.equal(pushes().length, 0);
});

test('an empty feed fails before anything is recorded', async (t) => {
  const { run, stored } = fixture(t, { entries: [] });

  await assert.rejects(run(), /no entries/);
  assert.equal(stored.size, 0);
});

test('old messages and covers are pruned, but the newest message is always kept', async (t) => {
  const old = (key, age) => ({ $id: key, $createdAt: new Date(Date.now() - age).toISOString() });
  const { run, calls, stored } = fixture(t, {
    entries: [{ slug: 'quiet', title: 'Quiet', date: date(90 * day) }],
    messages: [old('newest', 60 * day), old('older', 70 * day), old('oldest', 80 * day)],
  });

  await run();
  assert.deepEqual([...stored.keys()], ['newest']);
  assert.ok(calls.some((call) => call.method === 'DELETE' && call.url.pathname.endsWith('/files/older')));
});

test('a message whose cover could not be deleted is kept for the next run', async (t) => {
  const old = (key, age) => ({ $id: key, $createdAt: new Date(Date.now() - age).toISOString() });
  const { run, stored } = fixture(t, {
    entries: [{ slug: 'quiet', title: 'Quiet', date: date(90 * day) }],
    messages: [old('newest', 60 * day), old('stuck', 70 * day)],
    failing: new Set(['stuck']),
  });

  await run();
  assert.deepEqual([...stored.keys()].sort(), ['newest', 'stuck']);
});

test('the heartbeat is pinged only after a successful run', async (t) => {
  const ok = fixture(t, {
    entries: [{ slug: 'a', title: 'A', date: date(0) }],
    messages: [{ $id: 'x', $createdAt: new Date().toISOString() }],
  });
  process.env.HEARTBEAT_URL = 'https://heartbeat.test/ping';
  await ok.run();
  assert.ok(ok.calls.some((call) => call.url.hostname === 'heartbeat.test'));

  t.mock.restoreAll();
  const failed = fixture(t, { entries: null });
  process.env.HEARTBEAT_URL = 'https://heartbeat.test/ping';
  await assert.rejects(failed.run(), /HTTP 503/);
  assert.ok(!failed.calls.some((call) => call.url.hostname === 'heartbeat.test'));
});
