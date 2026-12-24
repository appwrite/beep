import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import { play } from '@/store-update/play';
import { StoreUpdateCard } from '@/store-update/store-update-card';

jest.mock('expo-router', () => ({ useFocusEffect: jest.requireActual('react').useEffect }));
jest.mock('@/setup/state', () => ({ isSetUp: () => mockSetUp }));
jest.mock('@/store-update/play', () => ({
  play: {
    getStatus: jest.fn(async () => mockStatus),
    start: jest.fn(async () => undefined),
    restart: jest.fn(async () => undefined),
    addListener: jest.fn((_: string, listener: () => void) => {
      mockDownloaded = listener;
      return { remove: jest.fn() };
    }),
  },
}));

let mockSetUp = true;
let mockStatus = 'none';
let mockDownloaded = () => {};
let mockStored: Record<string, string> = {};
jest.mock('expo-sqlite/kv-store', () => ({
  Storage: {
    getItemSync: (key: string) => mockStored[key] ?? null,
    setItemSync: (key: string, value: string) => {
      mockStored[key] = value;
    },
  },
}));

beforeEach(() => {
  jest.clearAllMocks();
  mockSetUp = true;
  mockStored = {};
});

it('offers the restart once the download is done, and restarts only on a tap', async () => {
  mockStatus = 'available';
  await render(<StoreUpdateCard />);
  await waitFor(() => expect(play!.start).toHaveBeenCalledTimes(1));
  expect(screen.queryByText('Update ready')).toBeNull();

  mockStatus = 'downloaded';
  mockDownloaded();
  await screen.findByText('Update ready');
  expect(play!.restart).not.toHaveBeenCalled();
  await fireEvent.press(screen.getByLabelText('Restart'));
  expect(play!.restart).toHaveBeenCalledTimes(1);
});

it('goes away on "Not now" without restarting', async () => {
  mockStatus = 'downloaded';
  await render(<StoreUpdateCard />);
  await fireEvent.press(await screen.findByLabelText('Not now'));
  await waitFor(() => expect(screen.queryByText('Update ready')).toBeNull());
  expect(play!.restart).not.toHaveBeenCalled();
});

it('leaves Google Play alone until setup is done', async () => {
  mockSetUp = false;
  mockStatus = 'available';
  await render(<StoreUpdateCard />);
  expect(play!.getStatus).not.toHaveBeenCalled();
});
