const ENDPOINT = process.env.APPWRITE_FUNCTION_API_ENDPOINT;
const PROJECT = process.env.APPWRITE_FUNCTION_PROJECT_ID;
const CONSOLE = process.env.CONSOLE_ENDPOINT;

/**
 * Signs a Beep install in to this project as the console user it is signed in as. The app sends a console JWT; the
 * console confirms whose it is, and this project's user with the same ID, name and email gets a one-time login token
 * the app turns into a session. The JWT is used for that one check and never stored or logged.
 */
export default async ({ req, res, error }) => {
  if (req.method !== 'POST') {
    return res.json({ message: 'Use POST.' }, 405);
  }
  let jwt;
  try {
    jwt = JSON.parse(req.bodyText || '{}').jwt;
  } catch {
    jwt = undefined;
  }
  if (typeof jwt !== 'string' || jwt === '') {
    return res.json({ message: 'Send the console JWT as {"jwt": "…"}.' }, 400);
  }

  const verified = await fetch(`${CONSOLE}/account`, {
    headers: { 'X-Appwrite-Project': 'console', 'X-Appwrite-JWT': jwt },
  });
  if (!verified.ok) {
    return res.json({ message: 'The console JWT is not valid.' }, 401);
  }
  const person = await verified.json();

  const api = request(req.headers['x-appwrite-key']);
  const existing = await api('GET', `/users/${person.$id}`);
  if (existing.status === 404) {
    let created = await api('POST', '/users', {
      userId: person.$id,
      name: person.name,
      ...(person.email ? { email: person.email } : {}),
    });
    if (created.status === 400) {
      // This project turned down the console's name or email. Like a profile that fails to sync, that is reported
      // but doesn't block sign-in: the user is created by ID alone.
      error(`Creating user ${person.$id} with a profile returned HTTP 400 (${created.body.type})`);
      created = await api('POST', '/users', { userId: person.$id });
    }
    if (created.status !== 201 && created.status !== 409) {
      error(`Creating user ${person.$id} returned HTTP ${created.status} (${created.body.type})`);
      return res.json({ message: 'Could not create the user.' }, 500);
    }
  } else if (existing.status === 200) {
    // A profile that fails to sync is reported but doesn't block sign-in; the next sign-in tries again.
    if (existing.body.name !== person.name) {
      const updated = await api('PATCH', `/users/${person.$id}/name`, { name: person.name });
      if (updated.status !== 200) {
        error(`Updating the name of ${person.$id} returned HTTP ${updated.status}`);
      }
    }
    if (person.email && existing.body.email !== person.email) {
      const updated = await api('PATCH', `/users/${person.$id}/email`, { email: person.email });
      if (updated.status !== 200) {
        error(`Updating the email of ${person.$id} returned HTTP ${updated.status}`);
      }
    }
  } else {
    error(`Reading user ${person.$id} returned HTTP ${existing.status}`);
    return res.json({ message: 'Could not read the user.' }, 500);
  }

  // Long enough to guess at no realistic rate, and valid only for the moment the app needs to redeem it.
  const token = await api('POST', `/users/${person.$id}/tokens`, { length: 64, expire: 60 });
  if (token.status !== 201) {
    error(`Creating a token for ${person.$id} returned HTTP ${token.status}`);
    return res.json({ message: 'Could not create a login token.' }, 500);
  }

  return res.json({ userId: person.$id, secret: token.body.secret });
};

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
