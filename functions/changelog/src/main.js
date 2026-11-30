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

/**
 * Pushes each new Appwrite changelog entry to the Beep devices subscribed to the `changelog` topic, as one push per
 * platform: iOS gets a push it shows, Android one with data only, so Beep's code runs and counts it as received on both.
 * A run that finds a new entry holds its pushes as drafts; a later run sends them once the entry is still in the feed
 * and its page is live, so a push never names an entry the website isn't serving yet. A push's message ID comes from
 * the entry's slug, so a repeated run gets a 409 instead of sending it twice. The first run only records what is already published, as
 * drafts that are never sent.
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
    const ids = { apns: hash(entry.slug), fcm: hash(`${entry.slug}:fcm`) };
    const existing = await api('GET', `/messaging/messages/${ids.apns}`);
    if (existing.status === 200) {
      // Only a held draft goes out, and only once a later run still finds the entry in the feed and on its page.
      if (existing.body.status !== 'draft' || existing.body.data?.data?.held !== true) {
        continue;
      }
      if (!(await live(entry))) {
        log(`Holding ${entry.slug}: not live on the website yet`);
        continue;
      }
      const targets = await subscribers(api);
      // Android first: the iOS draft stays held until then, so a run that fails retries the whole entry.
      await send(api, ids.fcm, targets.fcm, () => android(entry, ids));
      await send(api, ids.apns, targets.apns);
      log(`Pushed ${entry.slug}`);
      continue;
    }
    // A new entry is held as a draft: the feed can list it while a website deploy is still rolling out, before every
    // visitor is served it, so a push sent now could open an entry the app can't load yet.
    const cover = first ? '' : await upload(key, ids.apns, entry.cover);
    const held = first ? {} : { held: true };
    for (const message of [ios(entry, ids, cover, held), android(entry, ids, held)]) {
      const created = await api('POST', '/messaging/messages/push', { ...message, draft: true });
      if (created.status !== 201 && created.status !== 409) {
        throw new Error(`Push for ${entry.slug} returned HTTP ${created.status}: ${created.body.message}`);
      }
    }
    log(`${first ? 'Recorded' : 'Held'} ${entry.slug}`);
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
 * The push iOS shows itself. Mutable content runs the notification service extension, which counts the push as
 * received, even without a cover.
 */
function ios(entry, ids, cover, held) {
  return {
    messageId: ids.apns,
    title: clip(entry.title, 160),
    body: clip(entry.description || 'Read the update in Beep.', 180),
    data: {
      type: 'changelog',
      slug: entry.slug,
      // Push events report it, so analytics can tie a receipt or an open to this message.
      messageId: ids.apns,
      ...(cover === '' ? {} : { image: image(entry.cover) }),
      ...held,
    },
    ...(cover === '' ? {} : { image: `${BUCKET}:${cover}` }),
    tag: ids.apns,
    priority: 'normal',
    mutableContent: true,
  };
}

/**
 * The push Android gets as data only. A title, body, tag, channel or image would make FCM show it without starting
 * Beep, whose code then never counts it as received, so they travel in the data, where expo-notifications reads the
 * title, message and channel and Beep downloads the cover itself.
 */
function android(entry, ids, held = {}) {
  return {
    messageId: ids.fcm,
    data: {
      type: 'changelog',
      slug: entry.slug,
      messageId: ids.fcm,
      title: clip(entry.title, 160),
      message: clip(entry.description || 'Read the update in Beep.', 180),
      channelId: 'updates',
      tag: ids.apns,
      ...(covered(entry) ? { image: image(entry.cover) } : {}),
      ...held,
    },
    priority: 'normal',
  };
}

/**
 * Sends a draft to the devices of its platform, or creates the push for an entry held before it had one. A push that
 * already went out is left alone, so a retried run sends nothing twice. With no devices, the draft only stops being
 * held.
 */
async function send(api, id, targets, create = null) {
  const message = await api('GET', `/messaging/messages/${id}`);
  if (message.status === 200 && message.body.status !== 'draft') {
    return;
  }
  if (message.status !== 200 && (create === null || targets.length === 0)) {
    return;
  }
  const sent =
    message.status === 200
      ? await api('PATCH', `/messaging/messages/push/${id}`, {
          data: unheld(message.body.data.data),
          topics: [],
          targets,
          draft: targets.length === 0,
        })
      : await api('POST', '/messaging/messages/push', { ...create(), targets, draft: false });
  if (sent.status !== 200 && sent.status !== 201) {
    throw new Error(`Sending ${id} returned HTTP ${sent.status}: ${sent.body.message}`);
  }
}

function unheld({ held, ...data }) {
  return data;
}

/** The topic's devices by push provider, `apns` or `fcm`. */
async function subscribers(api) {
  const targets = { apns: [], fcm: [] };
  let cursor = null;
  do {
    const queries = [
      { method: 'limit', values: [100] },
      ...(cursor ? [{ method: 'cursorAfter', values: [cursor] }] : []),
    ];
    const page = await api(
      'GET',
      `/messaging/topics/${TOPIC}/subscribers?${queries.map((query) => `queries[]=${encodeURIComponent(JSON.stringify(query))}`).join('&')}`,
    );
    if (page.status !== 200) {
      throw new Error(`Listing the ${TOPIC} subscribers returned HTTP ${page.status}: ${page.body.message}`);
    }
    for (const subscriber of page.body.subscribers) {
      const target = subscriber.target;
      if (target && !target.expired && target.providerId in targets) {
        targets[target.providerId].push(target.$id);
      }
    }
    cursor = page.body.subscribers.length === 100 ? page.body.subscribers.at(-1).$id : null;
  } while (cursor);
  return targets;
}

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

/** Whether the entry's own page is published, fetched past any cache. */
async function live(entry) {
  const response = await fetch(`${WEBSITE}/changelog/entry/${encodeURIComponent(entry.slug)}?_=${Date.now()}`, {
    cache: 'no-store',
  });
  return response.ok;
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

function hash(text) {
  return createHash('md5').update(text).digest('hex');
}

function covered(entry) {
  return typeof entry.cover === 'string' && entry.cover.startsWith(`${WEBSITE}/images/`);
}

/**
 * Stores the entry's cover in the bucket the push image must come from and returns its file ID. Entries without
 * cover art get none: a generated headline card would only repeat the title.
 */
async function upload(key, id, cover) {
  if (!covered({ cover })) {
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
