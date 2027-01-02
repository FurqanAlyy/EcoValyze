import { Navigate, Outlet, useLocation, useSearchParams } from 'react-router';

import { AppLayout } from '@/components/AppLayout';
import { ErrorState, LoadingState } from '@/components/States';
import type { UserRole } from '@/types/auth';

import { addresses, canOpen, getLogInAddress, getReturnAddress, getStartPage } from './access';
import { useAuth } from './AuthProvider';
import styles from './guards.module.css';

/** Shows the pages of one role. Nothing of them is visible before the session is checked. */
export function ProtectedLayout({ role, bare = false }: { role: UserRole; bare?: boolean }) {
  const { state, logOut } = useAuth();
  const { pathname, search } = useLocation();
  if (state.status === 'checking' || state.status === 'offline') return <SessionCheck />;
  if (state.status === 'loggedOut') {
    const wasAsked = state.reason !== 'logOut';
    return <Navigate to={wasAsked ? getLogInAddress(pathname + search) : addresses.logIn} replace />;
  }
  const { user } = state;
  if (user.role !== role || !canOpen(user, pathname)) {
    return <Navigate to={getStartPage(user)} replace />;
  }
  if (bare) return <Outlet />;
  return (
    <AppLayout user={user} onLogOut={logOut}>
      <Outlet />
    </AppLayout>
  );
}

/** For log in and registration. A user who is logged in goes on to the page that was asked for. */
export function LoggedOutOnly() {
  const { state } = useAuth();
  const [params] = useSearchParams();
  if (state.status === 'checking' || state.status === 'offline') return <SessionCheck />;
  if (state.status === 'loggedIn') {
    return <Navigate to={getReturnAddress(params.get('next'), state.user)} replace />;
  }
  return <Outlet />;
}

export function StartPage() {
  const { state } = useAuth();
  if (state.status === 'checking' || state.status === 'offline') return <SessionCheck />;
  const isLoggedIn = state.status === 'loggedIn';
  return <Navigate to={isLoggedIn ? getStartPage(state.user) : addresses.logIn} replace />;
}

function SessionCheck() {
  const { state, retry } = useAuth();
  return (
    <main className={styles.check}>
      {state.status === 'offline' ? (
        <ErrorState onRetry={retry} />
      ) : (
        <LoadingState label="Loading" />
      )}
    </main>
  );
}
