/** Beep signs in to Appwrite Cloud's console project only; there is no server switcher. The variable is for testing against staging. */
const origin = process.env.EXPO_PUBLIC_CLOUD_ORIGIN ?? 'https://cloud.appwrite.io';

export const endpoint = `${origin}/v1`;
export const consoleUrl = `${origin}/console`;

/** Beep's own project, which sends product update pushes and runs the setup check. */
export const beepEndpoint = 'https://fra.cloud.appwrite.io/v1';

export const site = 'https://appwrite.io';
export const changelog = `${site}/changelog`;
export const privacyPolicy = `${site}/privacy`;

export const statusPage = 'https://appwrite.online';
