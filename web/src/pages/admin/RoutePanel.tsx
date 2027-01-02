import { Button } from '@/components/Button';
import { NoticeBox } from '@/components/Notice';
import { RouteMap } from '@/components/RouteMap';
import { SidePanel } from '@/components/SidePanel';
import type { PickupGroup } from '@/types/adminPickup';

import styles from './PickupsPage.module.css';

type RoutePanelProps = { group: PickupGroup; onOpen: (id: string) => void; onClose: () => void };

/** The day of one agent. The order and the distance come from the API. */
export function RoutePanel({ group, onOpen, onClose }: RoutePanelProps) {
  const { agentId = '', agentName, stops, kilometres, left } = group;
  return (
    <SidePanel
      recordId={agentId}
      title={`Route, ${agentName}`}
      subtitle={`${kilometres} km, ${left} ${left === 1 ? 'pickup' : 'pickups'} left`}
      onClose={onClose}
    >
      <RouteMap label={`Map of the route for ${agentName}`} stops={stops} isRoute />
      {stops
        .filter(({ location }) => !location)
        .map(({ reference, number, area }) => (
          <NoticeBox key={reference} title="Location missing">
            <div className={styles.fix}>
              <span>
                Stop {number}, {area}, is not on the route.
              </span>
              <Button
                variant="secondary"
                aria-label={`Fix location of ${reference}`}
                onClick={() => onOpen(reference)}
              >
                Fix location
              </Button>
            </div>
          </NoticeBox>
        ))}
      <ol className={styles.stops}>
        {stops.map(({ reference, number, area, customerName, isCollected, timeWindow }) => (
          <li key={reference} className={styles.stop}>
            <span className={styles.stopNumber}>{number}</span>
            <span className={styles.stopName}>
              {area}, {customerName}
            </span>
            <span className={styles.quiet}>{isCollected ? 'Collected' : timeWindow}</span>
          </li>
        ))}
      </ol>
      <p className={styles.caption}>The distance is an estimate, not the length of the roads.</p>
    </SidePanel>
  );
}
