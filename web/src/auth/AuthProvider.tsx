import {
  createContext,
  use,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';

import * as authApi from '@/api/auth';
import { subscribeToUpdates } from '@/api/updates';
import type { Session, User } from '@/types/auth';

import { tokenStore } from './tokenStore';

export type AuthState =
  | { status: 'checking' }
  /** The session could not be checked. It is kept for another try. */
  | { status: 'offline' }
  /** `ended`: the server ended the session, such as after a new password or a suspension. */
  | { status: 'loggedOut'; reason?: 'logOut' | 'ended' }
  | { status: 'loggedIn'; user: User };

type AuthContextValue = {
  state: AuthState;
  startSession: (session: Session) => void;
  logOut: () => void;
  retry: () => void;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>(() =>
    tokenStore.read() ? { status: 'checking' } : { status: 'loggedOut' },
  );
  const latestCheck = useRef(0);

  /** Asks the server who is logged in. An older answer never replaces a newer one. */
  const check = useCallback(() => {
    const number = (latestCheck.current += 1);
    if (!tokenStore.read()) return;
    void authApi.restoreSession().then((result) => {
      if (number !== latestCheck.current) return;
      if (result.ok) {
        setState((current) =>
          current.status === 'loggedIn' && isSame(current.user, result.data)
            ? current
            : { status: 'loggedIn', user: result.data },
        );
      } else if (result.error === 'invalidSession') {
        tokenStore.clear();
        setState({ status: 'loggedOut', reason: 'ended' });
      } else {
        // A lost connection does not take away the page that is open.
        setState((current) => (current.status === 'loggedIn' ? current : { status: 'offline' }));
      }
    });
  }, []);

  useEffect(() => {
    check();
    return subscribeToUpdates(check);
  }, [check]);

  const startSession = useCallback(({ token, user }: Session) => {
    latestCheck.current += 1;
    tokenStore.save(token);
    setState({ status: 'loggedIn', user });
  }, []);

  const logOut = useCallback(() => {
    latestCheck.current += 1;
    const token = tokenStore.read();
    // Cleared first. Otherwise the server's answer looks like a session that it ended itself.
    tokenStore.clear();
    if (token) void authApi.logOut(token);
    setState({ status: 'loggedOut', reason: 'logOut' });
  }, []);

  const retry = useCallback(() => {
    setState({ status: 'checking' });
    check();
  }, [check]);

  const value = useMemo(
    () => ({ state, startSession, logOut, retry }),
    [state, startSession, logOut, retry],
  );
  return <AuthContext value={value}>{children}</AuthContext>;
}

export function useAuth(): AuthContextValue {
  const value = use(AuthContext);
  if (!value) throw new Error('useAuth must be used inside AuthProvider');
  return value;
}

function isSame(a: User, b: User): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}
