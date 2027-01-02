import { useCallback } from 'react';
import { Outlet, useNavigate } from 'react-router';

import { getCurrentUser, logOut } from '@/api/session';
import { AppLayout } from '@/components/AppLayout';
import { ErrorState, LoadingState } from '@/components/States';
import { useApiData } from '@/hooks/useApiData';
import type { UserRole } from '@/types/auth';

/** The layout of every page of one role. */
export function RoleLayout({ role }: { role: UserRole }) {
  const navigate = useNavigate();
  const { result, reload } = useApiData(useCallback(() => getCurrentUser(role), [role]));
  if (!result) return <LoadingState label="Loading your account" />;
  if (!result.ok) return <ErrorState onRetry={reload} />;
  return (
    <AppLayout
      user={result.data}
      onLogOut={() => void logOut().then(() => navigate('/', { replace: true }))}
    >
      <Outlet />
    </AppLayout>
  );
}
