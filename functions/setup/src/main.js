import { randomBytes } from 'node:crypto';

const ENDPOINT = process.env.APPWRITE_FUNCTION_API_ENDPOINT;
const PROJECT = process.env.APPWRITE_FUNCTION_PROJECT_ID;
// How often and how many times to look for the push's delivery: about ten seconds, inside the timeout.
const INTERVAL = 500;
const ATTEMPTS = 20;

/**
 * Sends one push to the Beep install that runs it, the way an alert arrives, so Beep's setup can show the person that
 * alerts reach this device. It goes through the same APNs and FCM keys Cloud sends alert pushes with, to the push
 * target the install registered here for product updates, and only to a target of the signed-in user.
 *
 * The push goes out as soon as it runs. The app runs it asynchronously, and an asynchronous execution keeps only its
 * status code, so that carries the delivery: 200 delivered, 502 rejected by APNs or FCM, 504 still processing. The
 * message is then deleted: this project's messages are the changelog's, which its pruning and delivery monitor rely on.
 */
export default async ({ req, res, error }) => {
  if (req.method !== 'POST') {
    return res.json({ message: 'Use POST.' }, 405);
  }
  const userId = req.headers['x-appwrite-user-id'];
  if (typeof userId !== 'string' || userId === '') {
    return res.json({ message: 'Sign in to Beep first.' }, 401);
  }
  let body;
  try {
    body = JSON.parse(req.bodyText || '{}');
  } catch {
    body = null;
  }
  if (typeof body !== 'object' || body === null || Array.isArray(body)) {
    body = {};
  }
  const { targetId, critical = false } = body;
  if (typeof targetId !== 'string' || targetId === '' || typeof critical !== 'boolean') {
    return res.json({ message: 'Send {"targetId": "…", "critical": false}.' }, 400);
  }

  const api = request(req.headers['x-appwrite-key']);
  const targets = await api('GET', `/users/${encodeURIComponent(userId)}/targets`);
  if (targets.status !== 200) {
    error(`Listing the targets of ${userId} returned HTTP ${targets.status}`);
    return res.json({ message: 'Could not read this device.' }, 500);
  }
  const target = (targets.body.targets ?? []).find((entry) => entry.$id === targetId && entry.providerType === 'push');
  if (target === undefined) {
    return res.json({ message: 'This device isn’t registered for notifications.' }, 404);
  }

  const messageId = randomBytes(10).toString('hex');
  const sent = await api('POST', '/messaging/messages/push', {
    messageId,
    title: 'Beep is set up',
    body: critical
      ? 'This is how a critical monitor rings, even on silent.'
      : 'This is how an alert arrives when a monitor fires.',
    targets: [targetId],
    data: { type: 'setup' },
    // The channel decides the sound on Android; iOS needs a sound named, and its critical one by the critical flag.
    channelId: critical ? 'critical' : 'alerts',
    sound: critical ? 'siren.caf' : 'default',
    critical,
    priority: 'high',
  });
  if (sent.status !== 201) {
    error(`Sending the setup push to ${userId} returned HTTP ${sent.status}: ${sent.body.message}`);
    return res.json({ message: 'Could not send the notification.' }, 500);
  }

  let message = sent.body;
  for (let attempt = 0; attempt < ATTEMPTS && !finished(message); attempt++) {
    await wait(INTERVAL);
    const read = await api('GET', `/messaging/messages/${messageId}`);
    if (read.status === 200) {
      message = read.body;
    }
  }

  const deleted = await api('DELETE', `/messaging/messages/${messageId}`);
  if (deleted.status !== 204 && deleted.status !== 404) {
    error(`Deleting setup message ${messageId} returned HTTP ${deleted.status}`);
  }

  const status = finished(message) ? message.status : 'processing';
  if (status !== 'sent') {
    error(`Setup push ${messageId} to ${userId} is ${status}: ${JSON.stringify(message.deliveryErrors ?? [])}`);
  }
  return res.json(
    { status, delivered: message.deliveredTotal ?? 0, errors: message.deliveryErrors ?? [] },
    { sent: 200, failed: 502, processing: 504 }[status],
  );
};

function wait(milliseconds) {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

function finished(message) {
  return message.status === 'sent' || message.status === 'failed';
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
