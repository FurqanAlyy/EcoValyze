import { useState, type ReactNode } from 'react';

import { askForLocation, saveLocation } from '@/api/pickups';
import { Button } from '@/components/Button';
import { DetailList } from '@/components/DetailList';
import { Notice, NoticeBox } from '@/components/Notice';
import { RouteMap } from '@/components/RouteMap';
import { SelectField } from '@/components/SelectField';
import { SidePanel } from '@/components/SidePanel';
import { StatusLabel } from '@/components/StatusLabel';
import { TextField } from '@/components/TextField';
import { useForm } from '@/hooks/useForm';
import { useHandled } from '@/hooks/useHandled';
import { useRequest } from '@/hooks/useRequest';
import type { PickupDay, PickupGroup, PickupStop } from '@/types/adminPickup';
import { isLahoreArea, lahoreAreas } from '@/types/pickup';
import { submissionStatusLabels } from '@/types/submission';
import { formatPhone } from '@/utils/formatPhone';
import { describeHandled, messages } from '@/utils/messages';
import { formatTime } from '@/utils/pakistanTime';
import { getPickupTone } from '@/utils/statusTones';

import { AgentSelect } from './AgentSelect';
import styles from './PickupsPage.module.css';
import { describeRoute } from './PickupsTable';

type PickupRecordProps = {
  stop: PickupStop;
  /** All stops of the same agent, for the map. */
  group: PickupGroup;
  day: PickupDay;
  note: ReactNode;
  isAssigning: boolean;
  onAssign: (stop: PickupStop, agentId: string | undefined) => void;
  onClose: () => void;
  onChanged: () => void;
};

export function PickupRecord({
  stop,
  group,
  day,
  note,
  isAssigning,
  onAssign,
  onClose,
  onChanged,
}: PickupRecordProps) {
  const { reference, area, address, locked, location, status } = stop;
  const { notice, setNotice } = useHandled(stop);
  const [notFound, setNotFound] = useState(false);
  const isRoute = group.agentId !== undefined;
  return (
    <SidePanel
      recordId={reference}
      title={reference}
      subtitle={`${stop.deviceName}, ${stop.timeWindow}`}
      onClose={onClose}
    >
      {note ?? (notice ? <Notice tone="warning">{notice}</Notice> : null)}
      {locked === 'started' ? (
        <Notice tone="warning">
          The agent has started to check this device, so nothing can be changed.
        </Notice>
      ) : null}
      {!location && !locked ? (
        <MissingLocation
          key={stop.version}
          stop={stop}
          stillMissing={notFound}
          onSaved={(isFound) => {
            setNotFound(!isFound);
            onChanged();
          }}
          onRefused={(text) => {
            setNotice(text);
            onChanged();
          }}
        />
      ) : null}
      {locked ? null : (
        <AgentSelect
          stop={stop}
          agents={day.agents}
          disabled={isAssigning}
          onAssign={(agentId) => onAssign(stop, agentId)}
        />
      )}
      <div className={styles.map}>
        <RouteMap
          label={isRoute ? `Map of the route for ${group.agentName}` : `Map of ${area}`}
          stops={isRoute ? group.stops : [stop]}
          selected={reference}
          isRoute={isRoute}
        />
        <span className={styles.quiet}>
          {isRoute
            ? `${group.agentName}, ${describeRoute(group, 'stop')}`
            : 'Choose an agent to see this stop on a route.'}
        </span>
      </div>
      <DetailList
        items={[
          { label: 'Customer', value: stop.customerName },
          { label: 'Phone', value: formatPhone(stop.phone) },
          { label: 'Address', value: `${address}, ${area}` },
          ...(locked ? [{ label: 'Agent', value: stop.agentName ?? 'No agent' }] : []),
          {
            label: 'Status',
            value: (
              <StatusLabel label={submissionStatusLabels[status]} tone={getPickupTone(status)} />
            ),
          },
        ]}
      />
    </SidePanel>
  );
}

type MissingLocationProps = {
  stop: PickupStop;
  /** The last address that was entered is not on the map either. */
  stillMissing: boolean;
  onSaved: (isFound: boolean) => void;
  onRefused: (text: string) => void;
};

/** Ask the customer, or enter what they said on the phone. */
function MissingLocation({ stop, stillMissing, onSaved, onRefused }: MissingLocationProps) {
  const { reference, version, address, area, customerName, locationAskedAt } = stop;
  const [isWriting, setIsWriting] = useState(false);
  const asking = useRequest();
  const [error, setError] = useState<string>();
  const { field, submit, loading, formError, setFormError } = useForm({
    initialValues: { address, area: area as string },
    validate: (values) => ({
      address: values.address.trim() ? undefined : 'Enter the address the customer gave you.',
      area: isLahoreArea(values.area) ? undefined : 'Choose the area.',
    }),
  });

  function refuse(answer: { error: string; by?: string }, show: (text: string) => void) {
    if (answer.error === 'network') show(messages.noConnection);
    else onRefused(answer.error === 'handled' ? describeHandled(answer.by) : messages.tryAgain);
  }
  function ask() {
    setError(undefined);
    void asking.run(
      () => askForLocation(reference, { version }),
      (answer) => (answer.ok ? onSaved(true) : refuse(answer, setError)),
    );
  }
  function save() {
    void submit(
      async (values) =>
        isLahoreArea(values.area)
          ? saveLocation(reference, { version, address: values.address, area: values.area })
          : ({ ok: false, error: 'addressMissing' } as const),
      (answer) => (answer.ok ? onSaved(answer.data.isFound) : refuse(answer, setFormError)),
    );
  }

  return (
    <NoticeBox title="Location missing">
      <div className={styles.location}>
        <p>
          {stillMissing ? 'The new address is saved, but it has no house number either. ' : null}
          The customer wrote “{address}”. Agents cannot navigate to this stop until there is a house
          number.
        </p>
        {locationAskedAt ? (
          <StatusLabel
            label={`Request sent to ${customerName}, ${formatTime(locationAskedAt)}`}
            tone="success"
            icon="check"
          />
        ) : null}
        {error ? <Notice tone="error">{error}</Notice> : null}
        {isWriting ? (
          <form
            noValidate
            className={styles.location}
            onSubmit={(event) => {
              event.preventDefault();
              save();
            }}
          >
            <TextField
              label="Address from the customer"
              autoComplete="off"
              {...field('address')}
            />
            <SelectField
              label="Area"
              {...field('area')}
              options={lahoreAreas.map((value) => ({ value, label: value }))}
            />
            {formError ? <Notice tone="error">{formError}</Notice> : null}
            <div className={styles.buttons}>
              <Button type="submit" loading={loading}>
                Save address
              </Button>
              <Button variant="secondary" onClick={() => setIsWriting(false)}>
                Go back
              </Button>
            </div>
          </form>
        ) : (
          <div className={styles.buttons}>
            {locationAskedAt ? null : (
              <Button loading={asking.loading} onClick={ask}>
                Ask customer for location
              </Button>
            )}
            <Button variant="secondary" onClick={() => setIsWriting(true)}>
              Enter address
            </Button>
          </div>
        )}
      </div>
    </NoticeBox>
  );
}
