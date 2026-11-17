import { handOff, takeHandOff } from '@/push/handoff';
import type { AlertPush } from '@/push/payload';

let mockStored: Record<string, string> = {};
jest.mock('expo-sqlite/kv-store', () => ({
  Storage: {
    getItemSync: (key: string) => mockStored[key] ?? null,
    setItemSync: (key: string, value: string) => {
      mockStored[key] = value;
    },
    removeItemSync: (key: string) => delete mockStored[key],
  },
}));

const push = { type: 'alert', alertId: 'alert-1', outcome: 'muted' } as AlertPush;

beforeEach(() => {
  mockStored = {};
});

describe('handing a tap to the app’s runtime', () => {
  it('opens a push a screenless runtime left, once', () => {
    handOff(push, 1_000);
    expect(takeHandOff(2_000)).toEqual(push);
    expect(takeHandOff(3_000)).toBeNull();
  });

  it('drops one left too long ago to be what the person tapped', () => {
    handOff(push, 0);
    expect(takeHandOff(5 * 60_000)).toBeNull();
  });
});
