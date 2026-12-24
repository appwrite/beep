import { checkForUpdate, postponeRestart } from '@/store-update/prompt';

let mockStored: Record<string, string> = {};
jest.mock('expo-sqlite/kv-store', () => ({
  Storage: {
    getItemSync: (key: string) => mockStored[key] ?? null,
    setItemSync: (key: string, value: string) => {
      mockStored[key] = value;
    },
  },
}));

const day = 24 * 60 * 60 * 1000;
const now = 100 * day;

function playWith(status: 'none' | 'available' | 'downloaded') {
  return { getStatus: jest.fn(async () => status), start: jest.fn(async () => undefined), restart: jest.fn() };
}

beforeEach(() => {
  mockStored = {};
});

describe('offering a Google Play update', () => {
  it('asks once, then stays quiet for three days', async () => {
    const play = playWith('available');
    await checkForUpdate(play, now);
    await checkForUpdate(play, now + 3 * day - 1);
    expect(play.start).toHaveBeenCalledTimes(1);
    await checkForUpdate(play, now + 3 * day);
    expect(play.start).toHaveBeenCalledTimes(2);
  });

  it('asks once when two checks overlap', async () => {
    const play = playWith('available');
    await Promise.all([checkForUpdate(play, now), checkForUpdate(play, now)]);
    expect(play.start).toHaveBeenCalledTimes(1);
  });

  it('does nothing without an update', async () => {
    const play = playWith('none');
    expect(await checkForUpdate(play, now)).toBe(false);
    expect(play.start).not.toHaveBeenCalled();
  });

  it('offers a restart as soon as the download is done, and never restarts by itself', async () => {
    await checkForUpdate(playWith('available'), now);
    const play = playWith('downloaded');
    expect(await checkForUpdate(play, now + 1)).toBe(true);
    expect(play.restart).not.toHaveBeenCalled();
  });

  it('puts the restart off for three days after "Not now"', async () => {
    postponeRestart(now);
    const play = playWith('downloaded');
    expect(await checkForUpdate(play, now + 3 * day - 1)).toBe(false);
    expect(await checkForUpdate(play, now + 3 * day)).toBe(true);
  });
});
