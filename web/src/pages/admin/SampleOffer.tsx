import type { ReactNode } from 'react';

import { Notice } from '@/components/Notice';
import { SimpleTable } from '@/components/SimpleTable';
import type { RateId, RateValues } from '@/types/rates';
import { formatPkr } from '@/utils/formatPkr';
import { addParts, getPriceParts, getRateName, isLargeChange } from '@/utils/rates';

import styles from './RatesPage.module.css';

const damage = ['crackedScreen', 'scratchedFrame'] as const;
const steps = [
  ['materials', 'Recoverable materials'],
  ['condition', 'Condition'],
  ['collection', 'Collection and processing'],
  ['margin', 'Platform margin'],
] as const;

type SampleOfferProps = {
  values: RateValues;
  /** With what was typed, while the rates are edited. */
  next?: RateValues;
  changed: readonly RateId[];
  problem: ReactNode;
};

/** What the same phone would get today and with the new rates. */
export function SampleOffer({ values, next, changed, problem }: SampleOfferProps) {
  const today = getPriceParts(values, 'smartphone', damage);
  const planned = next && getPriceParts(next, 'smartphone', damage);
  const oldOffer = addParts(today);
  const newOffer = planned && addParts(planned);
  const jumps = next ? changed.filter((id) => isLargeChange(values[id], next[id])) : [];
  return (
    <div className={styles.side}>
      <section className={styles.section}>
        <div>
          <h2 className={styles.title}>Sample offer</h2>
          <p>Samsung Galaxy A12</p>
          <p className={styles.caption}>Cracked screen, scratched frame</p>
        </div>
        <SimpleTable
          label="Sample offer"
          rowHeight={40}
          columns={[
            { header: 'Step', width: planned ? '52%' : '70%' },
            { header: 'Today', width: planned ? '24%' : '30%', align: 'right' },
            ...(planned ? [{ header: 'New', width: '24%', align: 'right' as const }] : []),
          ]}
          rows={steps.map(([part, name]) => [
            name,
            formatNumber(today[part]),
            ...(planned
              ? [
                  <span key="new" className={planned[part] === today[part] ? undefined : styles.strong}>
                    {formatNumber(planned[part])}
                  </span>,
                ]
              : []),
          ])}
        />
        <div>
          <span className={styles.quiet}>{newOffer === undefined ? 'Offer' : 'New offer'}</span>
          <p role="status" className={styles.price}>
            {describeOffer(newOffer ?? oldOffer)}
          </p>
          {newOffer === undefined ? null : (
            <p>
              Today {formatPkr(oldOffer)}. {describeChange(newOffer - oldOffer, changed.length)}
            </p>
          )}
        </div>
        {problem}
        {jumps.map((id) => (
          <Notice key={id} tone="warning">
            {getRateName(id)} changes by{' '}
            {Math.round((Math.abs((next ?? values)[id] - values[id]) / values[id]) * 100)}%. Check it
            for typing errors.
          </Notice>
        ))}
      </section>
      <section className={styles.box}>
        <h3 className={styles.strong}>Accepted offers do not change</h3>
        <p>
          New rates apply only to offers made after you publish. Material totals are rounded to the
          nearest PKR 10, before the model is taken into account.
        </p>
      </section>
    </div>
  );
}

const describeOffer = (amount: number) => (amount > 0 ? formatPkr(amount) : 'No offer');

function describeChange(difference: number, changeCount: number): string {
  if (changeCount === 0) return 'Change a rate to see the effect.';
  if (difference === 0) return 'The offer stays the same.';
  return `${formatPkr(Math.abs(difference))} ${difference > 0 ? 'more' : 'less'} than today.`;
}

function formatNumber(amount: number): string {
  return `${amount < 0 ? '−' : ''}${Math.abs(amount).toLocaleString('en-US')}`;
}
