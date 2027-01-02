import type { IsoDateTime, Pkr } from '@/types/submission';
import { classNames } from '@/utils/classNames';
import { formatAmount, formatPkr } from '@/utils/formatPkr';
import { formatTime } from '@/utils/pakistanTime';

import styles from './PriceStepChart.module.css';

export type PriceStep = { price: Pkr; at: IsoDateTime };

type PriceStepChartProps = {
  /** The starting price, then each drop. For a recycler, no step after the next price. */
  steps: readonly [PriceStep, ...PriceStep[]];
  /** The right edge of the chart. */
  endsAt: IsoDateTime;
  /** The moment the chart shows. Leave it out for an auction that is being planned. */
  now?: IsoDateTime;
  /** The auction is over, so no price is ahead. */
  ended?: boolean;
  /** Only for admins. An API for recyclers must never send these. */
  adminLines?: { minimum: Pkr; paidToCustomers: Pkr };
};

/** The price of a Dutch auction: what it was, what it is and what comes next. */
export function PriceStepChart({ steps, endsAt, now, ended = false, adminLines }: PriceStepChartProps) {
  const isTall = adminLines !== undefined;
  const plotHeight = isTall ? 240 : 168;
  const first = steps[0];
  const startsAt = toTime(first.at);
  const duration = Math.max(1, toTime(endsAt) - startsAt);
  const x = (time: number) => Math.min(100, Math.max(0, ((time - startsAt) / duration) * 100));

  const prices = steps.map(({ price }) => price);
  const highest = Math.max(...prices, adminLines?.paidToCustomers ?? 0);
  const lowest = Math.min(
    ...prices,
    adminLines?.minimum ?? Infinity,
    adminLines?.paidToCustomers ?? Infinity,
  );
  const range = Math.max(1, highest - lowest);
  // As in the designs: room for a label above the line, and below it for the admin lines.
  const top = isTall ? 28 : 36;
  const drop = isTall ? 190 : 116;
  const y = (price: Pkr) => top + ((highest - price) / range) * drop;

  const nowTime = now === undefined ? undefined : toTime(now);
  const last = steps.length - 1;
  const currentIndex =
    nowTime === undefined ? last : Math.max(0, steps.findLastIndex(({ at }) => toTime(at) <= nowTime));
  const current = steps[currentIndex] ?? first;

  const follow = (path: string, list: readonly PriceStep[]) =>
    list.reduce((line, { at, price }) => `${line} H${x(toTime(at))} V${y(price)}`, path);
  const past = follow(`M0 ${y(first.price)}`, steps.slice(1, currentIndex + 1));
  const here = `M${x(toTime(current.at))} ${y(current.price)}`;

  return (
    <div
      role="img"
      aria-label={describe()}
      className={classNames(styles.chart, isTall && styles.tall)}
    >
      {adminLines ? renderAdminLines(adminLines) : null}
      <svg
        aria-hidden="true"
        height={plotHeight}
        viewBox={`0 0 100 ${plotHeight}`}
        preserveAspectRatio="none"
        className={styles.lines}
      >
        <path d={`M0 ${plotHeight - 0.5}H100`} className={styles.base} />
        {nowTime !== undefined && !ended ? (
          <path
            d={`${follow(`M${x(nowTime)} ${y(current.price)}`, steps.slice(currentIndex + 1))} H100`}
            className={styles.ahead}
          />
        ) : null}
        <path d={past} className={styles.past} />
        {nowTime === undefined ? (
          <path d={`${here} H100`} className={styles.hold} />
        ) : (
          <path d={`${here} H${x(nowTime)}`} className={styles.current} />
        )}
      </svg>
      {isTall ? renderTimes() : renderSteps()}
    </div>
  );

  function renderAdminLines({ minimum, paidToCustomers }: { minimum: Pkr; paidToCustomers: Pkr }) {
    const lines = [
      { label: 'Minimum', price: minimum },
      { label: 'Paid to customers', price: paidToCustomers },
    ].sort((a, b) => b.price - a.price);
    const areClose = Math.abs(y(minimum) - y(paidToCustomers)) < 22;
    return lines.map(({ label, price }, index) => (
      <div key={label}>
        <span className={styles.adminLine} style={{ top: y(price) }} />
        <span
          className={classNames(styles.label, styles.muted)}
          style={{ top: areClose && index === 0 ? y(price) - 22 : y(price) + 2 }}
        >
          {label} {formatAmount(price)}
        </span>
      </div>
    ));
  }

  /** The starting price, and four times spread over the auction. */
  function renderTimes() {
    return (
      <>
        <span
          className={classNames(styles.label, styles.strong)}
          style={{ top: y(first.price) - 26 }}
        >
          {formatAmount(first.price)}
        </span>
        {[0, 1, 2, 3].map((part) => (
          <span
            key={part}
            className={styles.label}
            style={{
              top: 246,
              left: `${(part / 3) * 100}%`,
              transform: `translateX(${[0, -50, -50, -100][part] ?? 0}%)`,
            }}
          >
            {formatTime(new Date(startsAt + (duration * part) / 3).toISOString())}
          </span>
        ))}
      </>
    );
  }

  /** The price and time of each step. With many steps some are left out, never the current one. */
  function renderSteps() {
    const every = Math.ceil(steps.length / 9);
    return steps.map(({ price, at }, index) => {
      const isNext = index > currentIndex;
      if (isNext && (ended || every > 1)) return null;
      if ((currentIndex - index) % every !== 0) return null;
      const left = `${x(toTime(at))}%`;
      return (
        <div key={at}>
          <span
            className={classNames(
              styles.label,
              styles.inset,
              isNext && styles.muted,
              index === currentIndex && styles.strong,
            )}
            style={{ left, top: y(price) - 26 }}
          >
            {formatAmount(price)}
          </span>
          <span
            className={classNames(styles.label, styles.inset, styles.muted)}
            style={{ left, top: 174 }}
          >
            {formatTime(at).replace(/ [ap]m$/, '')}
          </span>
        </div>
      );
    });
  }

  function describe(): string {
    const start = `The price starts at ${formatPkr(first.price)} at ${formatTime(first.at)}`;
    const next = steps[currentIndex + 1];
    const sentences =
      nowTime === undefined
        ? [
            `${start} and reaches ${formatPkr(current.price)} at ${formatTime(current.at)}`,
            `It closes at ${formatTime(endsAt)}`,
          ]
        : [
            start,
            `${ended ? 'It ended at' : 'It is now'} ${formatPkr(current.price)}`,
            next && !ended ? `The next price is ${formatPkr(next.price)} at ${formatTime(next.at)}` : '',
          ];
    if (adminLines) {
      sentences.push(
        `The minimum is ${formatPkr(adminLines.minimum)}`,
        `${formatPkr(adminLines.paidToCustomers)} was paid to customers`,
      );
    }
    return sentences.filter(Boolean).join('. ') + '.';
  }
}

function toTime(value: IsoDateTime): number {
  return new Date(value).getTime();
}
