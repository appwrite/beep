import { createHash } from 'node:crypto';

const FEED = 'https://appwrite.io/changelog.json';
const WEBSITE = 'https://appwrite.io';
const TOPIC = 'changelog';
const BUCKET = 'changelog';
const ENDPOINT = process.env.APPWRITE_FUNCTION_API_ENDPOINT;
const PROJECT = process.env.APPWRITE_FUNCTION_PROJECT_ID;
// Entries older than this are history, so a feed edit or a redeploy never announces them.
const WINDOW = 2 * 24 * 60 * 60 * 1000;
// Messages and covers older than this are deleted; the push is long delivered and the entry long out of the window.
const RETENTION = 30 * 24 * 60 * 60 * 1000;
// A website deploy rolls out over a few minutes, so the feed can list an entry before every visitor is served it.
// Each push waits this long, or a tap could open an entry the app's copy of the feed doesn't have yet.
const DELAY = 10 * 60 * 1000;

/**
 * Pushes each new Appwrite changelog entry to the Beep devices subscribed to the `changelog` topic. A push's
 * message ID comes from the entry's slug, so a repeated run gets a 409 instead of sending it twice. The first run
 * only records what is already published, as drafts.
 */
export default async ({ req, res, log, error }) => {
  const key = req.headers['x-appwrite-key'];
  const api = request(key);
  const response = await fetch(FEED);
  if (!response.ok) {
    throw new Error(`Changelog feed returned HTTP ${response.status}`);
  }
  const { entries } = await response.json();
  // An empty or malformed feed is a failed fetch: recording nothing keeps the next run a first run.
  if (!Array.isArray(entries) || entries.length === 0) {
    throw new Error('Changelog feed has no entries');
  }
  const since = new Date(Date.now() - WINDOW).toISOString().slice(0, 10);
  const recent = entries.filter((entry) => typeof entry.date === 'string' && entry.date >= since).reverse();

  const history = await api(
    'GET',
    `/messaging/messages?queries[]=${encodeURIComponent(JSON.stringify({ method: 'limit', values: [1] }))}`,
  );
  const first = history.body.total === 0;

  // The first run records at least the newest entry, so the run after it is never mistaken for a first run.
  const pending = first && recent.length === 0 ? [entries[0]] : recent;

  for (const entry of pending) {
    const id = createHash('md5').update(entry.slug).digest('hex');
    if ((await api('GET', `/messaging/messages/${id}`)).status === 200) {
      continue;
    }
    const cover = first ? '' : await upload(key, id, entry.cover);
    const sent = await api('POST', '/messaging/messages/push', {
      messageId: id,
      title: clip(entry.title, 160),
      body: clip(entry.description || 'Read the update in Beep.', 180),
      topics: [TOPIC],
      data: { type: 'changelog', slug: entry.slug, ...(cover === '' ? {} : { image: image(entry.cover) }) },
      ...(cover === '' ? {} : { image: `${BUCKET}:${cover}` }),
      tag: id,
      channelId: 'updates',
      priority: 'normal',
      draft: first,
      ...(first ? {} : { scheduledAt: new Date(Date.now() + DELAY).toISOString() }),
    });
    if (sent.status !== 201 && sent.status !== 409) {
      throw new Error(`Push for ${entry.slug} returned HTTP ${sent.status}: ${sent.body.message}`);
    }
    log(`${first ? 'Recorded' : 'Scheduled'} ${entry.slug}`);
  }

  const pruned = await prune(api, error);
  if (pruned > 0) {
    log(`Pruned ${pruned} old messages`);
  }
  // Better Stack alerts when these stop, so a run that throws or never runs is noticed.
  if (process.env.HEARTBEAT_URL) {
    await fetch(process.env.HEARTBEAT_URL);
  }

  return res.json({ entries: pending.length, first });
};

/**
 * Deletes messages older than the retention, with their covers. The newest message is always kept: with none left,
 * the next run would take itself for the first and record a new entry as a draft instead of pushing it.
 */
async function prune(api, error) {
  const messages = [];
  let cursor = null;
  do {
    const queries = [
      { method: 'limit', values: [100] },
      ...(cursor ? [{ method: 'cursorAfter', values: [cursor] }] : []),
    ];
    const page = await api(
      'GET',
      `/messaging/messages?${queries.map((query) => `queries[]=${encodeURIComponent(JSON.stringify(query))}`).join('&')}`,
    );
    messages.push(...(page.body.messages ?? []));
    cursor = page.body.messages?.length === 100 ? page.body.messages.at(-1).$id : null;
  } while (cursor);

  const cutoff = Date.now() - RETENTION;
  const old = messages
    .sort((left, right) => Date.parse(right.$createdAt) - Date.parse(left.$createdAt))
    .slice(1)
    .filter((message) => Date.parse(message.$createdAt) < cutoff);
  // The cover goes first: a message is only deleted once its cover is, so a failure is retried on the next run.
  let pruned = 0;
  for (const message of old) {
    const file = await api('DELETE', `/storage/buckets/${BUCKET}/files/${message.$id}`);
    if (file.status !== 204 && file.status !== 404) {
      error(`Deleting the cover of ${message.$id} returned HTTP ${file.status}`);
      continue;
    }
    const deleted = await api('DELETE', `/messaging/messages/${message.$id}`);
    if (deleted.status !== 204 && deleted.status !== 404) {
      error(`Deleting message ${message.$id} returned HTTP ${deleted.status}`);
      continue;
    }
    pruned++;
  }
  return pruned;
}

function request(key) {
  return async (method, path, body) => {
    const response = await fetch(`${ENDPOINT}${path}`, {
      method,
      headers: { 'Content-Type': 'application/json', 'X-Appwrite-Project': PROJECT, 'X-Appwrite-Key': key },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    return { status: response.status, body: await response.json().catch(() => ({})) };
  };
}

/** The website serves each cover as JPEG for push services, which can't decode AVIF. */
function image(cover) {
  return `${WEBSITE}/og/cover.jpg?path=${encodeURIComponent(cover.slice(WEBSITE.length))}`;
}

/**
 * Stores the entry's cover in the bucket the push image must come from and returns its file ID. Entries without
 * cover art get none: a generated headline card would only repeat the title.
 */
async function upload(key, id, cover) {
  if (typeof cover !== 'string' || !cover.startsWith(`${WEBSITE}/images/`)) {
    return '';
  }
  const response = await fetch(image(cover));
  if (!response.ok) {
    return '';
  }
  const form = new FormData();
  form.append('fileId', id);
  form.append('file', new Blob([await response.arrayBuffer()], { type: 'image/jpeg' }), `${id}.jpg`);
  const uploaded = await fetch(`${ENDPOINT}/storage/buckets/${BUCKET}/files`, {
    method: 'POST',
    headers: { 'X-Appwrite-Project': PROJECT, 'X-Appwrite-Key': key },
    body: form,
  });
  return uploaded.status === 201 || uploaded.status === 409 ? id : '';
}

function clip(text, length) {
  return text.length <= length ? text : `${text.slice(0, length - 1)}…`;
}
