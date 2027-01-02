import { useState } from 'react';

import {
  closeNow,
  jumpToNextDrop,
  letOtherCompanyWin,
  restartLiveAuctions,
  stopAuction,
  type LiveAuction,
} from '@/api/dev/demoAuctions';
import { getAuctionAddress } from '@/auth/access';
import { Button } from '@/components/Button';
import { TextField } from '@/components/TextField';
import { TextLink } from '@/components/TextLink';
import { formatPkr } from '@/utils/formatPkr';

import styles from './DemoDataPage.module.css';

export function AuctionTools({ auctions }: { auctions: readonly LiveAuction[] }) {
  const [reason, setReason] = useState('The lot weight needs checking.');
  const canStop = reason.trim().length >= 10;
  return (
    <section className={styles.section}>
      <div className={styles.row}>
        <h2 className={`${styles.title} ${styles.fill}`}>Live auctions</h2>
        <Button variant="secondary" size="small" onClick={() => void restartLiveAuctions()}>
          Restart live auctions
        </Button>
      </div>
      <TextField
        label="Reason to stop, at least 10 characters"
        value={reason}
        onChange={setReason}
      />
      {auctions.map(({ lot, price, hasNextDrop }) => {
        const tools = [
          { label: 'Next price drop', run: () => jumpToNextDrop(lot), disabled: !hasNextDrop },
          { label: 'Another company wins', run: () => letOtherCompanyWin(lot) },
          {
            label: 'Stop',
            run: () => stopAuction(lot, reason.trim()),
            disabled: !canStop,
          },
          { label: 'Close without a sale', run: () => closeNow(lot) },
        ];
        return (
          <div key={lot} className={styles.row}>
            <span className={styles.fill}>
              <TextLink to={getAuctionAddress(lot)}>{lot}</TextLink>, {formatPkr(price)}
            </span>
            {tools.map(({ label, run, disabled }) => (
              <Button
                key={label}
                variant="secondary"
                size="small"
                disabled={disabled}
                aria-label={`${label}, ${lot}`}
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
