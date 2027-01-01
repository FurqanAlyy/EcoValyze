import { router } from 'expo-router';

import { createMockResetToken } from '@/api/auth';
import { isMockApi } from '@/api/config';

/**
 * TODO(backend): remove this shortcut when the backend is connected.
 * No real email is sent yet, so this opens the screen that the emailed link would open.
 * With the real API it must open the phone's email app instead.
 */
export function openEmailApp(email: string): void {
  if (!isMockApi) throw new Error('Opening the email app is not built yet.');
  router.push({ pathname: '/new-password', params: { token: createMockResetToken(email) } });
}
