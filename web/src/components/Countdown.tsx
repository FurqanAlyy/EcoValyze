import { useServerTime } from '@/hooks/useServerTime';
import type { IsoDateTime } from '@/types/submission';
import type { ServerClock } from '@/utils/serverClock';

/** Such as "2:14". It is silent for screen readers, which hear the new price instead. */
export function Countdown({ clock, to }: { clock: ServerClock; to: IsoDateTime }) {
  const now = useServerTime(clock);
  const left = Math.max(0, Math.ceil((new Date(to).getTime() - now) / 1000));
  const minutes = Math.floor(left / 60);
  return (
    <span role="timer" aria-live="off">
      {minutes}:{String(left % 60).padStart(2, '0')}
    </span>
  );
}
