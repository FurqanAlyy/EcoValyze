import { addresses } from '@/auth/access';
import { DetailList } from '@/components/DetailList';
import { getOpenerId } from '@/components/pageElements';
import { SidePanel } from '@/components/SidePanel';
import { SimpleTable } from '@/components/SimpleTable';
import { SubmissionStatusLabel } from '@/components/StatusLabel';
import { TextLink } from '@/components/TextLink';
import { visitOutcomeLabels, type ClosedVisit } from '@/types/adminPickup';
import { formatPkr } from '@/utils/formatPkr';
import { formatMoment } from '@/utils/moments';
import { formatTime } from '@/utils/pakistanTime';

import styles from './PickupsPage.module.css';

type ClosedVisitsProps = {
  visits: readonly ClosedVisit[];
  openId: string | null;
  isBeside: boolean;
  onOpen: (id: string) => void;
};

/** Visits that ended without the device. They are not in the counts of the day. */
export function ClosedVisits({ visits, openId, isBeside, onOpen }: ClosedVisitsProps) {
  if (visits.length === 0) return null;
  return (
    <section>
      <h2 className={styles.title}>Closed visits ({visits.length})</h2>
      <SimpleTable
        label="Closed visits"
        columns={
          isBeside
            ? [
                { header: 'Reference', width: '20%' },
                { header: 'Why it closed', width: '48%' },
                { header: 'Closed by', width: '32%' },
              ]
            : [
                { header: 'Reference', width: '12%' },
                { header: 'Why it closed', width: '28%' },
                { header: 'Closed by', width: '23%' },
                { header: 'Device', width: '22%' },
                { header: 'Customer', width: '15%' },
              ]
        }
        rowKeys={visits.map(({ id }) => id)}
        renderFirst={(reference) => {
          const visit = visits.find((item) => item.reference === reference);
          return visit ? (
            <button
              type="button"
              id={getOpenerId(visit.id)}
              aria-label={`Open closed visit ${reference}`}
              aria-expanded={visit.id === openId}
              onClick={() => onOpen(visit.id)}
              className={styles.open}
            >
              {reference}
            </button>
          ) : (
            reference
          );
        }}
        rows={visits.map((visit) => [
          visit.reference,
          visitOutcomeLabels[visit.outcome],
          `${visit.agentName}, ${formatTime(visit.closedAt)}`,
          ...(isBeside ? [] : [visit.deviceName, visit.customerName]),
        ])}
      />
    </section>
  );
}

export function ClosedVisitRecord({ visit, onClose }: { visit: ClosedVisit; onClose: () => void }) {
  const { id, reference, outcome, note, agreedAmount } = visit;
  return (
    <SidePanel
      recordId={id}
      title={reference}
      subtitle={`${visit.deviceName}, ${visit.timeWindow}`}
      onClose={onClose}
    >
      <section>
        <h3 className={styles.title}>{visitOutcomeLabels[outcome]}</h3>
        {note ? <p>{note}</p> : null}
        {outcome === 'differentModel' ? <p>The device is still with the customer.</p> : null}
      </section>
      <DetailList
        items={[
          { label: 'Closed by', value: visit.agentName },
          { label: 'Closed', value: formatMoment(visit.closedAt) },
          { label: 'Customer', value: visit.customerName },
          { label: 'Address', value: `${visit.address}, ${visit.area}` },
          ...(agreedAmount === undefined
            ? []
            : [{ label: 'Agreed offer', value: formatPkr(agreedAmount) }]),
          { label: 'Submission now', value: <SubmissionStatusLabel status={visit.status} /> },
        ]}
      />
      <p>
        <TextLink to={`${addresses.submissions}?open=${reference}`}>Open the submission</TextLink>
      </p>
    </SidePanel>
  );
}
