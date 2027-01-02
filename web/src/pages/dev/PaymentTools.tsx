import {
  confirmCard,
  makeOverdue,
  setHoldsCardConfirmations,
  type DemoInvoice,
} from '@/api/dev/demoPayments';
import { getInvoiceAddress } from '@/auth/access';
import { Button } from '@/components/Button';
import { Checkbox } from '@/components/Checkbox';
import { StatusLabel } from '@/components/StatusLabel';
import { TextLink } from '@/components/TextLink';
import { invoiceStatusLabels } from '@/types/invoice';
import { formatPkr } from '@/utils/formatPkr';
import { formatDeadline } from '@/utils/moments';
import { invoiceStatusTones } from '@/utils/statusTones';

import styles from './DemoDataPage.module.css';

type PaymentToolsProps = { invoices: readonly DemoInvoice[]; holdsConfirmations: boolean };

/** Shows only what the rules allow for each invoice. */
export function PaymentTools({ invoices, holdsConfirmations }: PaymentToolsProps) {
  return (
    <section className={styles.section}>
      <h2 className={styles.title}>Payments</h2>
      <Checkbox
        label="Hold the card provider’s confirmation, to see an invoice that waits for it"
        checked={holdsConfirmations}
        onChange={(holds) => void setHoldsCardConfirmations(holds)}
      />
      {invoices.length === 0 ? <p>There is nothing to do. Win a lot to get an invoice.</p> : null}
      {invoices.map(({ id, lot, buyer, amount, dueAt, status, actions }) => {
        const tools = [
          { label: 'Confirm card payment', shown: actions.confirmCard, run: () => confirmCard(id) },
          { label: 'Make overdue', shown: actions.makeOverdue, run: () => makeOverdue(id) },
        ];
        return (
          <div key={id} className={styles.row}>
            <span className={styles.fill}>
              <TextLink to={getInvoiceAddress(id)}>{id}</TextLink>, {lot}, {buyer},{' '}
              {formatPkr(amount)}, due {formatDeadline(dueAt)}
            </span>
            <StatusLabel label={invoiceStatusLabels[status]} tone={invoiceStatusTones[status]} />
            {tools
              .filter(({ shown }) => shown)
              .map(({ label, run }) => (
                <Button
                  key={label}
                  variant="secondary"
                  size="small"
                  aria-label={`${label}, ${id}`}
                  onClick={() => void run()}
                >
                  {label}
                </Button>
              ))}
          </div>
        );
      })}
    </section>
  );
}
