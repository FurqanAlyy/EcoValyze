import {
  closeNow,
  jumpToNextDrop,
  letOtherCompanyWin,
  startSampleAuctions,
  startScheduled,
  type LiveAuction,
  type ScheduledAuction,
} from '@/api/dev/demoAuctions';
import { getAdminAuctionAddress, getAuctionAddress } from '@/auth/access';
import { Button } from '@/components/Button';
import { TextLink } from '@/components/TextLink';
import { formatPkr } from '@/utils/formatPkr';
import { formatMoment } from '@/utils/moments';

import styles from './DemoDataPage.module.css';

type AuctionToolsProps = {
  auctions: readonly LiveAuction[];
  scheduled: readonly ScheduledAuction[];
};

export function AuctionTools({ auctions, scheduled }: AuctionToolsProps) {
  return (
    <section className={styles.section}>
      <div className={styles.row}>
        <h2 className={`${styles.title} ${styles.fill}`}>Auctions</h2>
        <Button variant="secondary" size="small" onClick={() => void startSampleAuctions()}>
          Start the three sample auctions
        </Button>
      </div>
      <p>
        This removes every sale, transfer and handover of LOT-0012 to LOT-0014. Auctions do not start
        by themselves.
      </p>
      {auctions.map(({ lot, price, hasNextDrop }) => {
        const tools = [
          { label: 'Next price drop', run: () => jumpToNextDrop(lot), disabled: !hasNextDrop },
          { label: 'Another company wins', run: () => letOtherCompanyWin(lot) },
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
      {scheduled.map(({ id, lot, startsAt }) => (
        <div key={id} className={styles.row}>
          <span className={styles.fill}>
            <TextLink to={getAdminAuctionAddress(id)}>{lot}</TextLink>, starts {formatMoment(startsAt)}
          </span>
          <Button
            variant="secondary"
            size="small"
            aria-label={`Start now, ${lot}`}
            onClick={() => void startScheduled(id)}
          >
            Start now
          </Button>
        </div>
      ))}
    </section>
  );
}
