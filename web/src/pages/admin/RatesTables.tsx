import { Fragment, type ReactNode } from 'react';

import { SimpleTable } from '@/components/SimpleTable';
import {
  deductionIds,
  materialIds,
  type RateChange,
  type RateId,
  type RatesRecord,
  type RuleId,
} from '@/types/rates';
import { formatDate, formatDateTime } from '@/utils/pakistanTime';
import { categories, costIds, deductionNames, getRateName, hasDeduction, marginIds, materials } from '@/utils/rates';

import { RateInput, type RatesForm } from './RateInput';
import styles from './RatesPage.module.css';

type TableProps = { rates: RatesRecord; form: RatesForm | undefined };

export function MaterialsTable({ rates, form }: TableProps) {
  const groups: { title: string; ids: readonly RateId[] }[] = [
    { title: 'Material rates', ids: materialIds },
    { title: 'Costs', ids: [...costIds, ...marginIds] },
  ];
  const getUnit = (id: RateId) =>
    id in materials ? materials[id as keyof typeof materials].unit : 'per device';
  return (
    <table aria-label="Materials and costs" className={styles.table}>
      <thead>
        <tr>
          <th scope="col" className={styles.nameColumn}>Rate</th>
          <th scope="col" className={styles.unitColumn}>Unit</th>
          <th scope="col" className={styles.right}>PKR</th>
          <th scope="col" className={styles.dateColumn}>Last changed</th>
          <th scope="col" className={styles.byColumn}>By</th>
        </tr>
      </thead>
      {groups.map(({ title, ids }) => (
        <tbody key={title}>
          <tr>
            <th scope="colgroup" colSpan={5} className={styles.group}>
              {title}
            </th>
          </tr>
          {ids.map((id) => (
            <tr key={id}>
              <td>
                {getRateName(id)}
                {rates.isOutdated && id in materials ? (
                  <span className={styles.old}>Out of date</span>
                ) : null}
              </td>
              <td className={styles.unit}>{getUnit(id)}</td>
              <td className={styles.right}>
                <RateInput id={id} value={rates.values[id]} form={form} isWide />
              </td>
              <td className={styles.date}>{formatDate(rates.changed[id].at)}</td>
              <td>{rates.changed[id].by}</td>
            </tr>
          ))}
        </tbody>
      ))}
    </table>
  );
}

export function DeductionsTable({ rates, form }: TableProps) {
  return (
    <table aria-label="Condition deductions" className={styles.table}>
      <thead>
        <tr>
          <th scope="col" className={styles.nameColumn}>Deduction, PKR a device</th>
          <th scope="col" className={styles.right}>Smartphones</th>
          <th scope="col" className={styles.right}>Laptops</th>
          <th scope="col" className={styles.right}>Tablets</th>
          <th scope="col" className={styles.dateColumn}>Last changed</th>
          <th scope="col" className={styles.byColumn}>By</th>
        </tr>
      </thead>
      <tbody>
        {deductionIds.map((deduction) => {
          const last = categories
            .filter((category) => hasDeduction(deduction, category))
            .map((category) => rates.changed[`${deduction}.${category}`])
            .reduce((a, b) => (new Date(b.at) > new Date(a.at) ? b : a));
          return (
            <tr key={deduction}>
              <td>{deductionNames[deduction]}</td>
              {categories.map((category) => {
                const id = `${deduction}.${category}` as const;
                return (
                  <td key={category} className={styles.right}>
                    {hasDeduction(deduction, category) ? (
                      <RateInput id={id} value={rates.values[id]} form={form} />
                    ) : (
                      <span className={styles.quiet}>None</span>
                    )}
                  </td>
                );
              })}
              <td className={styles.date}>{formatDate(last.at)}</td>
              <td>{last.by}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

const rules: { id: RuleId; name: string; unit: string; text: string }[] = [
  {
    id: 'offerHours',
    name: 'Offer valid for',
    unit: 'hours',
    text: 'An offer the customer has not accepted by then expires.',
  },
  {
    id: 'ratesMaxAgeDays',
    name: 'Rates out of date after',
    unit: 'days',
    text: 'No offer can be made from material rates that were confirmed longer ago.',
  },
  {
    id: 'pickupNoticeHours',
    name: 'Pickup notice',
    unit: 'hours',
    text: 'The earliest pickup a customer can choose, counted from now.',
  },
];

export function RulesTable({ rates, form }: TableProps) {
  return (
    <SimpleTable
      label="Rules"
      columns={[
        { header: 'Rule', width: '54%', spaced: false },
        { header: 'Value', width: '16%' },
        { header: 'Last changed', width: '15%' },
        { header: 'By', width: '15%' },
      ]}
      renderFirst={(id) => {
        const rule = rules.find((item) => item.id === id);
        return (
          <span className={styles.rule}>
            <span className={styles.strong}>{rule?.name}</span>
            <span className={styles.quiet}>{rule?.text}</span>
          </span>
        );
      }}
      rows={rules.map(({ id, unit }): readonly [string, ...ReactNode[]] => [
        id,
        <Fragment key="value">
          {form ? (
            <span className={styles.ruleValue}>
              <RateInput id={id} value={rates.values[id]} form={form} /> {unit}
            </span>
          ) : (
            `${rates.values[id].toLocaleString('en-US')} ${unit}`
          )}
        </Fragment>,
        formatDate(rates.changed[id].at),
        rates.changed[id].by,
      ])}
    />
  );
}

export function HistoryTable({ history }: { history: readonly RateChange[] }) {
  return (
    <SimpleTable
      label="Change history"
      columns={[
        { header: 'Published', width: '25%' },
        { header: 'Rate', width: '40%' },
        { header: 'From', width: '9%', align: 'right' },
        { header: 'To', width: '9%', align: 'right' },
        { header: 'Changed by', width: '17%', spaced: true },
      ]}
      rowKeys={history.map(({ at, rateId }) => `${at} ${rateId}`)}
      rows={history.map(({ at, rateId, from, to, by }) => [
        formatDateTime(at),
        getRateName(rateId),
        from.toLocaleString('en-US'),
        <strong key="to" className={styles.strong}>
          {to.toLocaleString('en-US')}
        </strong>,
        by,
      ])}
    />
  );
}
