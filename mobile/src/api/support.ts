// Mock implementation. Replace the function body with an HTTP call when the backend is ready.
import type { Result } from '@/types/result';

import { mockDelay, succeed } from './mock/server';
import { settings } from './mock/settings';

export async function getSupportPhone(): Promise<Result<string, 'network'>> {
  await mockDelay();
  return succeed(settings.supportPhone);
}
