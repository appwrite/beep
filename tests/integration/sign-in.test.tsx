import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { AuthenticationFactor, OAuthProvider } from 'react-native-appwrite';

import Mfa from '@/app/mfa';
import SignIn from '@/app/sign-in';
import { useSession } from '@/auth/session';

import { fakeServer } from '../support/server';

jest.mock('@/auth/session', () => ({ useSession: jest.fn() }));
jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);

const signIn = jest.fn(async () => undefined);
const signInWithOAuth = jest.fn(async () => undefined);
const challenge = jest.fn<Promise<string>, [AuthenticationFactor]>();
const verify = jest.fn(async () => undefined);
const signOut = jest.fn(async () => undefined);

beforeEach(() => {
  jest.clearAllMocks();
  jest.mocked(useSession).mockReturnValue({ signIn, signInWithOAuth, challenge, verify, signOut } as never);
});

describe('sign in', () => {
  it('puts OAuth above the email form', async () => {
    await render(<SignIn />);

    const all = JSON.stringify(screen.toJSON());
    expect(all.indexOf('Continue with GitHub')).toBeLessThan(all.indexOf('Continue with Google'));
    expect(all.indexOf('Continue with Google')).toBeLessThan(all.indexOf('Your console password'));
  });

  it('starts each OAuth provider', async () => {
    await render(<SignIn />);

    await fireEvent.press(screen.getByText('Continue with GitHub'));
    await waitFor(() => expect(signInWithOAuth).toHaveBeenCalledWith(OAuthProvider.Github));

    await fireEvent.press(screen.getByText('Continue with Google'));
    await waitFor(() => expect(signInWithOAuth).toHaveBeenCalledWith(OAuthProvider.Google));
  });

  it('keeps email sign-in disabled until both fields are filled, then trims the email', async () => {
    await render(<SignIn />);

    await fireEvent.press(screen.getByText('Sign in'));
    expect(signIn).not.toHaveBeenCalled();

    await fireEvent.changeText(screen.getByPlaceholderText('you@company.com'), ' walter@acme.dev ');
    await fireEvent.changeText(screen.getByPlaceholderText('Your console password'), 'secret');
    await fireEvent.press(screen.getByText('Sign in'));

    await waitFor(() => expect(signIn).toHaveBeenCalledWith('walter@acme.dev', 'secret'));
  });
});

describe('second factor', () => {
  it('says why it couldn’t load the methods or send a code, and tries again', async () => {
    let reachable = false;
    fakeServer((call) =>
      call.path !== '/account/mfa/factors'
        ? undefined
        : reachable
          ? { body: { totp: true, email: false, phone: false, recoveryCode: true } }
          : { status: 503, body: { message: 'Appwrite is unreachable', code: 503, type: 'general_unknown' } },
    );
    challenge.mockRejectedValueOnce(new Error('No connection')).mockResolvedValueOnce('challenge-1');

    await render(<Mfa />);

    expect(await screen.findByText('Couldn’t load your sign-in methods. Appwrite is unreachable')).toBeTruthy();
    expect(screen.queryByText('Loading…')).toBeNull();

    reachable = true;
    await fireEvent.press(screen.getByText('Try again'));
    expect(await screen.findByText('Couldn’t start verification. No connection')).toBeTruthy();

    await fireEvent.press(screen.getByText('Try again'));
    await waitFor(() => expect(screen.queryByText('Try again')).toBeNull());
    expect(challenge).toHaveBeenLastCalledWith(AuthenticationFactor.Totp);

    await fireEvent.changeText(screen.getByDisplayValue(''), '123456');
    await waitFor(() => expect(verify).toHaveBeenCalledWith('challenge-1', '123456'));
  });
});
