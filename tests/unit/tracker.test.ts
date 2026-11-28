import type * as Tracker from '@/analytics/tracker';

const mockStored = new Map<string, string>();
const mockFiles = new Map<string, string>();
const mockTracking = {
  url: 'app://ios',
  start: jest.fn(),
  disableAutoLifecycleEvents: jest.fn(),
  track: jest.fn(),
  screenView: jest.fn(),
  analytics: undefined as unknown as { createEvent(params: object): Promise<unknown> },
};

jest.mock('@/appwrite/client', () => ({ bundleId: 'io.appwrite.beep' }));
jest.mock('expo-application', () => ({ nativeApplicationVersion: '1.2.0' }));
jest.mock('expo-sqlite/kv-store', () => ({
  Storage: {
    getItemSync: (key: string) => mockStored.get(key) ?? null,
    setItemSync: (key: string, value: string) => mockStored.set(key, value),
  },
}));
jest.mock('expo-file-system', () => ({
  Paths: { document: 'documents', appleSharedContainers: { 'group.io.appwrite.beep': 'group' } },
  File: class {
    private readonly path: string;
    constructor(directory: string, name: string) {
      this.path = `${directory}/${name}`;
    }
    get exists() {
      return mockFiles.has(this.path);
    }
    delete() {
      mockFiles.delete(this.path);
    }
    writeSync(text: string) {
      mockFiles.set(this.path, text);
    }
  },
}));
jest.mock('react-native-appwrite', () => {
  class Client {
    headers: Record<string, string> = {};
    setEndpoint() {
      return this;
    }
    setProject() {
      return this;
    }
    setPlatform() {
      return this;
    }
  }
  class Analytics {
    client: Client;
    createEvent = mockCreateEvent;
    constructor(client: Client) {
      this.client = client;
    }
  }
  return { Client, Analytics, Tracking: jest.fn((analytics) => Object.assign(mockTracking, { analytics })) };
});

const mockCreateEvent = jest.fn((params: object) => Promise.resolve(params));

function load(env: Record<string, string> = {}): typeof Tracker {
  Object.assign(process.env, env);
  let tracker!: typeof Tracker;
  jest.isolateModules(() => {
    tracker = jest.requireActual('@/analytics/tracker');
  });
  return tracker;
}

const configured = {
  EXPO_PUBLIC_ANALYTICS_ENDPOINT: 'https://analytics.test/v1',
  EXPO_PUBLIC_ANALYTICS_PROJECT_ID: 'beep',
  EXPO_PUBLIC_ANALYTICS_PROPERTY_ID: 'app',
};

beforeEach(() => {
  jest.clearAllMocks();
  mockStored.clear();
  mockFiles.clear();
  for (const key of Object.keys(configured)) {
    delete process.env[key];
  }
});

describe('tracker', () => {
  it('sends nothing when the build names no analytics property', () => {
    const tracker = load();
    tracker.track('menu_action');
    expect(tracker.sharedTracking()).toBeNull();
    expect(mockFiles.size).toBe(0);
  });

  it('starts auto-tracking and reports events against the screen last viewed', () => {
    const tracker = load(configured);
    expect(mockTracking.start).toHaveBeenCalledTimes(1);
    expect(JSON.parse(mockFiles.get('group/analytics.json')!)).toMatchObject({
      url: 'https://analytics.test/v1/analytics/properties/app/events',
      base: 'app://ios',
      appVersion: '1.2.0',
    });

    tracker.trackScreen('/alerts/:id');
    tracker.track('alert_acknowledged', { props: { acknowledged: 'true' } });
    expect(mockTracking.screenView).toHaveBeenCalledWith('/alerts/:id');
    expect(mockTracking.track).toHaveBeenCalledWith('alert_acknowledged', {
      url: '/alerts/:id',
      props: { acknowledged: 'true' },
    });
  });

  it('stops tracking and receipts while sharing is off, and resumes when it is back on', () => {
    const tracker = load(configured);
    tracker.setSharing(false);
    expect(mockTracking.disableAutoLifecycleEvents).toHaveBeenCalledTimes(1);
    expect(mockFiles.size).toBe(0);
    tracker.track('menu_action');
    tracker.trackScreen('/settings');
    expect(mockTracking.track).not.toHaveBeenCalled();
    expect(mockTracking.screenView).not.toHaveBeenCalled();

    tracker.setSharing(true);
    expect(mockTracking.start).toHaveBeenCalledTimes(2);
    expect(mockFiles.has('group/analytics.json')).toBe(true);
  });

  it('stays off across launches once turned off', () => {
    mockStored.set('analytics-sharing', 'off');
    const tracker = load(configured);
    expect(mockTracking.start).not.toHaveBeenCalled();
    expect(tracker.sharedTracking()).toBeNull();
  });

  it('puts the app version on every event, the automatic ones included', async () => {
    load(configured);
    await mockTracking.analytics.createEvent({ name: 'app_backgrounded', props: ['previousVersion', '1.1.0'] });
    expect(mockCreateEvent).toHaveBeenCalledWith({
      name: 'app_backgrounded',
      props: ['appVersion', '1.2.0', 'previousVersion', '1.1.0'],
    });
  });
});
