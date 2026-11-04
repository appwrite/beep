import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { OAuthProvider } from 'react-native-appwrite';

import SignIn from '@/app/sign-in';
import { useSession } from '@/auth/session';

jest.mock('@/auth/session', () => ({ useSession: jest.fn() }));
jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);

const signIn = jest.fn(async () => undefined);
const signInWithOAuth = jest.fn(async () => undefined);

beforeEach(() => {
  jest.clearAllMocks();
  jest.mocked(useSession).mockReturnValue({ signIn, signInWithOAuth } as never);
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
