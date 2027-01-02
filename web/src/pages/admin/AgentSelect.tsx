import { useId } from 'react';

import { Field } from '@/components/Field';
import fieldStyles from '@/components/Field.module.css';
import { Icon } from '@/components/Icon';
import type { Agent, PickupStop } from '@/types/adminPickup';
import { classNames } from '@/utils/classNames';

import styles from './PickupsPage.module.css';

type AgentSelectProps = {
  stop: PickupStop;
  agents: readonly Agent[];
  disabled: boolean;
  onAssign: (agentId: string | undefined) => void;
  /** In the table, where the header is the label. */
  isSmall?: boolean;
};

/** Agents who cannot get pickups are in the list, with the reason. */
export function AgentSelect({ stop, agents, disabled, onAssign, isSmall }: AgentSelectProps) {
  const id = useId();
  const select = (
    <div className={fieldStyles.box}>
      <select
        id={id}
        aria-label={isSmall ? `Agent for ${stop.reference}` : undefined}
        value={stop.agentId ?? ''}
        // Not `disabled`, which would lose the focus while it is saved.
        aria-disabled={disabled || undefined}
        onChange={(event) => {
          if (!disabled) onAssign(event.target.value || undefined);
        }}
        className={classNames(fieldStyles.control, fieldStyles.select, isSmall && styles.small)}
      >
        <option value="">No agent</option>
        {agents.map(({ id: agentId, name, status }) => (
          <option key={agentId} value={agentId} disabled={status !== 'active'}>
            {status === 'active' ? name : `${name}, ${status}`}
          </option>
        ))}
      </select>
      <span className={classNames(fieldStyles.chevron, isSmall && styles.smallChevron)}>
        <Icon name="chevronDown" />
      </span>
    </div>
  );
  return isSmall ? (
    select
  ) : (
    <Field id={id} label="Agent">
      {select}
    </Field>
  );
}
