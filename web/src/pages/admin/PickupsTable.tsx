import { Fragment } from 'react';

import { getOpenerId } from '@/components/pageElements';
import { StatusLabel } from '@/components/StatusLabel';
import { TextButton } from '@/components/TextLink';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { panelBesideWidth } from '@/theme/breakpoints';
import type { PickupDay, PickupGroup, PickupStop } from '@/types/adminPickup';
import { submissionStatusLabels } from '@/types/submission';
import { classNames } from '@/utils/classNames';
import { getPickupTone } from '@/utils/statusTones';

import { AgentSelect } from './AgentSelect';
import styles from './PickupsPage.module.css';

type PickupsTableProps = {
  day: PickupDay;
  openId: string | null;
  /** The panel is beside it, so there is room for four columns. */
  isBeside: boolean;
  isAssigning: boolean;
  onAssign: (stop: PickupStop, agentId: string | undefined) => void;
  onOpen: (id: string) => void;
};

/** The pickups without an agent first, then those of each agent in the order of the route. */
export function PickupsTable({
  day,
  openId,
  isBeside,
  isAssigning,
  onAssign,
  onOpen,
}: PickupsTableProps) {
  // On a narrow screen the device and the customer are only in the panel.
  const isWide = useMediaQuery(`(min-width: ${panelBesideWidth}px)`);
  const columns = isBeside
    ? [
        ['Time', '17%'],
        ['Reference', '16%'],
        ['Area', '38%'],
        ['Agent', '29%'],
      ]
    : !isWide
      ? [
          ['Time', '16%'],
          ['Reference', '14%'],
          ['Area', '28%'],
          ['Status', '19%'],
          ['Agent', '23%'],
        ]
      : [
        ['Time', '10%'],
        ['Reference', '10%'],
        ['Area', '21%'],
        ['Device', '18%'],
        ['Customer', '13%'],
        ['Status', '13%'],
        ['Agent', '15%'],
      ];
  return (
    <table aria-label="Pickups" className={styles.table}>
      <thead>
        <tr>
          {columns.map(([header, width]) => (
            <th key={header} scope="col" style={{ width }}>
              {header}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {day.groups.map((group) => (
          <Fragment key={group.agentId ?? 'none'}>
            <tr>
              <th scope="colgroup" colSpan={columns.length} className={styles.group}>
                <GroupHeader group={group} onOpen={onOpen} />
              </th>
            </tr>
            {group.stops.map((stop) => (
              <tr key={stop.reference}>
                <td>{stop.timeWindow}</td>
                <td className={styles.visible}>
                  <button
                    type="button"
                    id={getOpenerId(stop.reference)}
                    aria-label={`Open ${stop.reference}`}
                    aria-expanded={stop.reference === openId}
                    onClick={() => onOpen(stop.reference)}
                    className={styles.open}
                  >
                    {stop.reference}
                  </button>
                </td>
                <td>
                  {stop.area}
                  {stop.location ? null : (
                    <>
                      , <span className={styles.missing}>location missing</span>
                    </>
                  )}
                </td>
                {isWide && !isBeside ? (
                  <>
                    <td>{stop.deviceName}</td>
                    <td>{stop.customerName}</td>
                  </>
                ) : null}
                {isBeside ? null : (
                  <td>
                    <StatusLabel
                      label={submissionStatusLabels[stop.status]}
                      tone={getPickupTone(stop.status)}
                    />
                  </td>
                )}
                <td className={styles.visible}>
                  {stop.locked ? (
                    (stop.agentName ?? 'No agent')
                  ) : (
                    <AgentSelect
                      stop={stop}
                      agents={day.agents}
                      disabled={isAssigning}
                      onAssign={(agentId) => onAssign(stop, agentId)}
                      isSmall
                    />
                  )}
                </td>
              </tr>
            ))}
          </Fragment>
        ))}
      </tbody>
    </table>
  );
}

function GroupHeader({ group, onOpen }: { group: PickupGroup; onOpen: (id: string) => void }) {
  const { agentId, agentName, stops } = group;
  if (!agentId) {
    const isEmpty = stops.length === 0;
    return (
      <div className={styles.groupRow}>
        <span className={classNames(styles.groupName, isEmpty ? styles.quiet : styles.warning)}>
          {stops.length} without an agent
        </span>
        {isEmpty ? <span className={styles.groupInfo}>Every pickup has an agent.</span> : null}
      </div>
    );
  }
  return (
    <div className={styles.groupRow}>
      <span className={styles.groupName}>{agentName}</span>
      <span className={styles.groupInfo}>{describeRoute(group, 'pickup')}</span>
      <TextButton
        look="accent"
        id={getOpenerId(agentId)}
        aria-label={`View route for ${agentName}`}
        onClick={() => onOpen(agentId)}
      >
        View route
      </TextButton>
    </div>
  );
}

/** Such as "6 pickups, 24.6 km, 1 not on the route". */
export function describeRoute(
  { stops, kilometres, notOnRoute }: PickupGroup,
  noun: 'pickup' | 'stop',
): string {
  const count = `${stops.length} ${noun}${stops.length === 1 ? '' : 's'}, ${kilometres} km`;
  return notOnRoute > 0 ? `${count}, ${notOnRoute} not on the route` : count;
}
