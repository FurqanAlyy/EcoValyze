import type { ServerMoment } from '@/types/auction';
import type { Result } from '@/types/result';

/** What the server's clock said, and when it said it. */
export type ServerClock = { serverTime: number; receivedAt: number };

/** Keeps the moment an answer arrived, so the page can count on from the server's time. */
export async function withClock<Data extends ServerMoment, Failure extends string>(
  answer: Promise<Result<Data, Failure>>,
): Promise<Result<Data & { clock: ServerClock }, Failure>> {
  const result = await answer;
  if (!result.ok) return result;
  const clock = {
    serverTime: new Date(result.data.serverTime).getTime(),
    receivedAt: performance.now(),
  };
  return { ok: true, data: { ...result.data, clock } };
}

/** The time on the server now. `performance.now()` ignores changes to the computer's clock. */
export function getServerNow({ serverTime, receivedAt }: ServerClock): number {
  return serverTime + performance.now() - receivedAt;
}
