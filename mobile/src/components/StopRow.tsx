import type { AgentStop } from '@/types/agent';
import { isFinished, stopStatuses } from '@/utils/agentStops';

import { NumberedRow } from './ListRow';
import { StatusLabel } from './StatusLabel';

/** One of the agent's visits, in Pickups and in the list that replaces the map. */
export function StopRow({ stop, onPress }: { stop: AgentStop; onPress: () => void }) {
  return (
    <NumberedRow
      number={stop.number}
      title={stop.area}
      caption={stop.deviceName}
      detail={stop.timeWindow}
      status={<StatusLabel {...stopStatuses[stop.status]} size="agent" />}
      muted={isFinished(stop)}
      onPress={onPress}
    />
  );
}
