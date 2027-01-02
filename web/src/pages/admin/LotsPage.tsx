import type { ReactNode } from 'react';

import { getLots } from '@/api/lots';
import { addresses, getAdminAuctionAddress, getLotAddress, getNewAuctionAddress } from '@/auth/access';
import { PageLayout } from '@/components/AppLayout';
import { ButtonLink } from '@/components/Button';
import { Notice } from '@/components/Notice';
import { PageHeader } from '@/components/PageHeader';
import { ProgressBar } from '@/components/ProgressBar';
import { SimpleTable } from '@/components/SimpleTable';
import { ErrorState, LoadingState } from '@/components/States';
import { TextLink } from '@/components/TextLink';
import { useLivePage } from '@/hooks/useLivePage';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { panelBesideWidth } from '@/theme/breakpoints';
import type { LotRow, LotRules } from '@/types/lot';
import { categoryLabels } from '@/utils/categories';
import { formatPkr } from '@/utils/formatPkr';
import { messages } from '@/utils/messages';
import { formatRoundedWeight } from '@/utils/weights';

import styles from './LotsPage.module.css';
import { countDevices, describeDays, describeReadyDay } from './lotTexts';

export function LotsPage() {
  const { data, isConnected, error, reload } = useLivePage(getLots);
  if (!data) {
    return (
      <PageLayout>
        <PageHeader title="Bulk lots" />
        {error ? <ErrorState onRetry={reload} /> : <LoadingState label="Loading the lots" />}
      </PageLayout>
    );
  }
  const { ready, sealed, open, lotSize, lotDays, serverTime } = data;
  const rules = { lotSize, lotDays };
  return (
    <PageLayout>
      <PageHeader
        title="Bulk lots"
        description={`A lot is ready at ${lotSize} devices or after ${lotDays} days, whichever comes first.`}
        actions={
          sealed.length > 0 ? (
            <ButtonLink to={addresses.newAuction}>Create auction</ButtonLink>
          ) : null
        }
      />
      {isConnected ? null : <Notice tone="warning">{messages.noConnection}</Notice>}
      {ready.length > 0 ? (
        <LotsSection
          title="Ready to weigh and seal"
          lots={ready}
          rules={rules}
          last="Next step"
          renderLast={({ lot }) => (
            <TextLink to={getLotAddress(lot)} aria-label={`Weigh and seal ${lot}`}>
              Weigh and seal
            </TextLink>
          )}
        />
      ) : null}
      <LotsSection
        title="Ready for auction"
        empty="No sealed lot is waiting for an auction."
        lots={sealed}
        rules={rules}
        last="Next step"
        renderLast={({ lot, auctionId }) =>
          auctionId ? (
            <TextLink to={getAdminAuctionAddress(auctionId)} aria-label={`Open draft, ${lot}`}>
              Open draft
            </TextLink>
          ) : (
            <TextLink to={getNewAuctionAddress(lot)} aria-label={`Create auction, ${lot}`}>
              Create auction
            </TextLink>
          )
        }
      />
      <LotsSection
        title="Open lots"
        empty="No lot is open. The next device that is received starts one."
        lots={open}
        rules={rules}
        last="Ready at"
        renderLast={(row) =>
          `${countDevices(lotSize - row.deviceCount)}, or ${describeReadyDay(row, serverTime)}`
        }
      />
    </PageLayout>
  );
}

type LotsSectionProps = {
  title: string;
  empty?: string;
  lots: readonly LotRow[];
  rules: LotRules;
  last: string;
  renderLast: (row: LotRow) => ReactNode;
};

/** As in the design, and with more room for the words in a small window. */
const widths = [10, 13, 17, 17, 9, 14, 20];
const smallWidths = [11, 15, 13, 13, 9, 15, 24];

function LotsSection({ title, empty, lots, rules, last, renderLast }: LotsSectionProps) {
  const isWide = useMediaQuery(`(min-width: ${panelBesideWidth}px)`);
  const getWidth = (index: number) => `${(isWide ? widths : smallWidths)[index]}%`;
  return (
    <section className={styles.section}>
      <h2 className={styles.title}>{title}</h2>
      {lots.length === 0 ? (
        <p className={styles.empty}>{empty}</p>
      ) : (
        <SimpleTable
          label={title}
          columns={[
            { header: 'Lot', width: getWidth(0) },
            { header: 'Category', width: getWidth(1) },
            { header: 'Devices', width: getWidth(2) },
            { header: 'Time', width: getWidth(3) },
            { header: 'Weight', width: getWidth(4), align: 'right' },
            { header: 'Paid to customers', width: getWidth(5), align: 'right' },
            { header: last, width: getWidth(6), spaced: true },
          ]}
          renderFirst={(lot) => <TextLink to={getLotAddress(lot)}>{lot}</TextLink>}
          rows={lots.map((row) => [
            row.lot,
            categoryLabels[row.category],
            <Measure
              key="devices"
              text={`${row.deviceCount} of ${rules.lotSize}`}
              value={row.deviceCount}
              max={rules.lotSize}
            />,
            <Measure
              key="days"
              text={describeDays(row, rules)}
              value={row.days}
              max={rules.lotDays}
            />,
            formatRoundedWeight(row.weightGrams),
            formatPkr(row.paid),
            renderLast(row),
          ])}
        />
      )}
    </section>
  );
}

/** A number with its bar below it. */
function Measure({ text, value, max }: { text: string; value: number; max: number }) {
  return (
    <span className={styles.measure}>
      <span>{text}</span>
      <ProgressBar label={text} value={value} max={max} />
    </span>
  );
}
