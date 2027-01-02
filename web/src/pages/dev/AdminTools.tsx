import {
  actAsOther,
  addReview,
  changeBankAccount,
  clearAttention,
  findOtherModel,
  makeTransferOverdue,
  setRates,
  startVisit,
  verifyDevice,
  type DemoAdmin,
} from '@/api/dev/demoAdmin';
import { Button } from '@/components/Button';
import { SelectField } from '@/components/SelectField';

import styles from './DemoDataPage.module.css';

const ratesOptions = [
  { value: 'normal', label: 'Updated today' },
  { value: 'outdated', label: 'Older than 7 days' },
  { value: 'missing', label: 'No rate for smartphones' },
  { value: 'low', label: 'Too low for a price' },
] as const;

/** What customers, agents and another admin do. Each button names the record it changes. */
export function AdminTools({ state }: { state: DemoAdmin }) {
  const groups: { title: string; tools: [string, string | undefined, () => Promise<void>][] }[] = [
    {
      title: 'Customers and agents',
      tools: [
        ['New submission that needs review', '', addReview],
        ['Agent starts checking', state.nextStart, startVisit],
        ['Agent verifies', state.nextVisit, verifyDevice],
        ['Agent finds a different model', state.nextPhone, findOtherModel],
        ['Customer changes their bank account', state.nextPayout, changeBankAccount],
      ],
    },
    {
      title: 'Asad Mehdi, another admin, acts first',
      tools: [
        ['Sends an offer', state.nextReview, () => actAsOther('offer')],
        ['Assigns an agent', state.withoutAgent, () => actAsOther('assign')],
        ['Records a payout', state.nextPayout, () => actAsOther('pay')],
      ],
    },
    {
      title: 'Overview',
      tools: [
        ['Make a transfer overdue', state.transfer, makeTransferOverdue],
        ['Clear everything that needs attention', '', clearAttention],
      ],
    },
  ];
  return (
    <section className={styles.section}>
      <h2 className={styles.title}>Admin pages</h2>
      {groups.map(({ title, tools }) => (
        <div key={title} className={styles.item}>
          <h3>{title}</h3>
          <div className={styles.row}>
            {tools.map(([label, record, run]) => (
              <Button
                key={label}
                variant="secondary"
                size="small"
                disabled={record === undefined}
                onClick={() => void run()}
              >
                {record ? `${label}, ${record}` : label}
              </Button>
            ))}
          </div>
        </div>
      ))}
      <SelectField
        label="Material rates, to see why there is no price"
        value={state.rates}
        options={ratesOptions}
        onChange={(value) => {
          const option = ratesOptions.find((item) => item.value === value);
          if (option) void setRates(option.value);
        }}
      />
    </section>
  );
}
