import { PriceStepChart } from '@/components/PriceStepChart';
import { useServerTime } from '@/hooks/useServerTime';
import type { AuctionDetails, PriceStep } from '@/types/auction';
import type { IsoDateTime } from '@/types/submission';
import type { ServerClock } from '@/utils/serverClock';

import styles from './AuctionPage.module.css';

type AuctionChartProps = {
  auction: AuctionDetails;
  steps: [PriceStep, ...PriceStep[]];
  next?: PriceStep;
  clock: ServerClock;
  /** When the lot was sold. */
  endedAt?: IsoDateTime;
};

export function AuctionChart({ auction, steps, next, clock, endedAt }: AuctionChartProps) {
  const now = useServerTime(clock, 1000);
  return (
    <section className={styles.section}>
      <h2 className={styles.sectionTitle}>Price drops so far</h2>
      <PriceStepChart
        steps={next ? [...steps, next] : steps}
        now={endedAt ?? new Date(now).toISOString()}
        ended={endedAt !== undefined}
        endsAt={getRightEdge(auction, steps, next, endedAt)}
      />
    </section>
  );
}

/** As in the designs, the chart ends two steps after the last drop, and not at the closing time. */
function getRightEdge(
  { closesAt }: AuctionDetails,
  steps: [PriceStep, ...PriceStep[]],
  next: PriceStep | undefined,
  endedAt: IsoDateTime | undefined,
): IsoDateTime {
  const [first, second] = next ? [...steps, next] : steps;
  const last = steps.at(-1) ?? first;
  if (!first || !second || !last || (!next && !endedAt)) return closesAt;
  const interval = toTime(second.at) - toTime(first.at);
  return new Date(toTime(last.at) + 2 * interval).toISOString();
}

function toTime(value: IsoDateTime): number {
  return new Date(value).getTime();
}
