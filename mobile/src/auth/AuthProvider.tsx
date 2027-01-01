import {
  createContext,
  use,
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

import * as authApi from '@/api/auth';
import type { Session, User } from '@/types/auth';

import { clearTemporaryPhotos } from './temporaryPhotos';
import { tokenStore } from './tokenStore';

export type AuthState =
  | { status: 'loading' }
  /** The saved token could not be checked. It is kept for another try. */
  | { status: 'offline' }
  | { status: 'loggedOut' }
  | { status: 'loggedIn'; user: User };

type AuthContextValue = {
  state: AuthState;
  startSession: (session: Session) => Promise<void>;
  logOut: () => Promise<void>;
  /** After the user changes their details. */
  updateUser: (user: User) => void;
  /** Checks the saved token again after a connection failure. */
  retry: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({ status: 'loading' });

  const retry = useCallback(async () => setState(await checkSavedToken()), []);

  useEffect(() => {
    let active = true;
    checkSavedToken().then((next) => {
      if (active) setState(next);
    });
    return () => {
      active = false;
    };
  }, []);

  const startSession = useCallback(async ({ token, user }: Session) => {
    try {
      await tokenStore.save(token);
    } catch {
      // The user stays logged in until the app closes, then logs in again.
    }
    setState({ status: 'loggedIn', user });
  }, []);

  const logOut = useCallback(async () => {
    const token = await readToken();
    await clearToken();
    setState({ status: 'loggedOut' });
    // The next person who uses the phone must not find the photos.
    clearTemporaryPhotos();
    // The phone is already logged out, so a failure here does not hold the user back.
    if (token) await authApi.logOut(token);
  }, []);

  const updateUser = useCallback(
    (user: User) =>
      setState((current) => (current.status === 'loggedIn' ? { status: 'loggedIn', user } : current)),
    [],
  );

  const value = useMemo(
    () => ({ state, startSession, logOut, updateUser, retry }),
    [state, startSession, logOut, updateUser, retry],
  );
  return <AuthContext value={value}>{children}</AuthContext>;
}

export function useAuth(): AuthContextValue {
  const value = use(AuthContext);
  if (!value) throw new Error('useAuth must be used inside AuthProvider');
  return value;
}

async function checkSavedToken(): Promise<AuthState> {
  const token = await readToken();
  if (!token) return { status: 'loggedOut' };
  const result = await authApi.restoreSession(token);
  if (result.ok) return { status: 'loggedIn', user: result.data };
  if (result.error === 'network') return { status: 'offline' };
  await clearToken();
  clearTemporaryPhotos();
  return { status: 'loggedOut' };
}

/** A token that cannot be read is treated as missing, so the user can log in again. */
async function readToken(): Promise<string | null> {
  try {
    return await tokenStore.read();
  } catch {
    return null;
  }
}

async function clearToken(): Promise<void> {
  try {
    await tokenStore.clear();
  } catch {
    // Nothing more can be done here. The server also ends the session on log out.
  }
}
