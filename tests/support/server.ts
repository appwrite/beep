type Call = { method: string; path: string; search: string; body: unknown };
type Reply = { status?: number; body: unknown };
type Route = (call: Call) => Reply | undefined;

/** Stands in for Appwrite Cloud behind the real SDK, recording what the app sends. */
export function fakeServer(route: Route) {
  const calls: Call[] = [];
  global.fetch = jest.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(String(input));
    const call: Call = {
      method: init?.method ?? 'GET',
      path: url.pathname.replace('/v1', ''),
      search: url.search,
      body: typeof init?.body === 'string' ? JSON.parse(init.body) : undefined,
    };
    calls.push(call);
    const reply = route(call) ?? { status: 404, body: { message: 'Not found', code: 404, type: 'not_found' } };
    const text = JSON.stringify(reply.body);
    return {
      status: reply.status ?? 200,
      ok: (reply.status ?? 200) < 400,
      headers: new Headers({ 'content-type': 'application/json' }),
      json: async () => JSON.parse(text),
      text: async () => text,
    } as unknown as Response;
  }) as typeof fetch;
  return calls;
}
