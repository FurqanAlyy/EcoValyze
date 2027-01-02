import { useState } from 'react';

import {
  cancelSale,
  confirmCard,
  decideTransfer,
  extendDeadline,
  makeOverdue,
  releaseLot,
  setHoldsCardConfirmations,
  type DemoInvoice,
} from '@/api/dev/demoPayments';
import { getInvoiceAddress } from '@/auth/access';
import { Button } from '@/components/Button';
import { Checkbox } from '@/components/Checkbox';
import { StatusLabel } from '@/components/StatusLabel';
import { TextField } from '@/components/TextField';
import { TextLink } from '@/components/TextLink';
import { invoiceStatusLabels } from '@/types/invoice';
import { formatPkr } from '@/utils/formatPkr';
import { formatDeadline } from '@/utils/moments';
import { invoiceStatusTones } from '@/utils/statusTones';

import styles from './DemoDataPage.module.css';

type PaymentToolsProps = { invoices: readonly DemoInvoice[]; holdsConfirmations: boolean };

/** Shows only what the rules allow for each invoice. */
export function PaymentTools({ invoices, holdsConfirmations }: PaymentToolsProps) {
  const [reason, setReason] = useState('The receipt is for another amount.');
  const canRefuse = reason.trim().length >= 10;
  return (
    <section className={styles.section}>
      <h2 className={styles.title}>Payments and handover</h2>
      <Checkbox
        label="Hold the card provider’s confirmation, to see an invoice that waits for it"
        checked={holdsConfirmations}
        onChange={(holds) => void setHoldsCardConfirmations(holds)}
      />
      <TextField
        label="Reason to refuse a transfer, at least 10 characters"
        value={reason}
        onChange={setReason}
      />
      {invoices.length === 0 ? <p>There is nothing to do. Win a lot to get an invoice.</p> : null}
      {invoices.map(({ id, lot, buyer, amount, dueAt, status, actions }) => {
        const tools = [
          { label: 'Verify transfer', shown: actions.decideTransfer, run: () => decideTransfer(id) },
          {
            label: 'Refuse transfer',
            shown: actions.decideTransfer,
            disabled: !canRefuse,
            run: () => decideTransfer(id, reason.trim()),
          },
          { label: 'Confirm card payment', shown: actions.confirmCard, run: () => confirmCard(id) },
          { label: 'Release lot', shown: actions.release, run: () => releaseLot(id) },
          { label: 'Make overdue', shown: actions.makeOverdue, run: () => makeOverdue(id) },
          { label: 'Extend deadline', shown: actions.extend, run: () => extendDeadline(id) },
          { label: 'Cancel sale', shown: actions.cancel, run: () => cancelSale(id) },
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
              .map(({ label, disabled, run }) => (
                <Button
                  key={label}
                  variant="secondary"
                  size="small"
                  disabled={disabled}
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
