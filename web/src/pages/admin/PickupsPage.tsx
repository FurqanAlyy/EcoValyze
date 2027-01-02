import { useCallback, useState, type ReactNode } from 'react';
import { useSearchParams } from 'react-router';

import { assignAgent, getPickupDay } from '@/api/pickups';
import { PageLayout } from '@/components/AppLayout';
import { Button } from '@/components/Button';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { Notice } from '@/components/Notice';
import { PageHeader } from '@/components/PageHeader';
import { SidePanel } from '@/components/SidePanel';
import { EmptyState, ErrorState, LoadingState } from '@/components/States';
import { TextField } from '@/components/TextField';
import { useReloadOnReturn } from '@/hooks/useConnection';
import { useListParams } from '@/hooks/useListParams';
import { useLiveData } from '@/hooks/useLiveData';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { useRequest } from '@/hooks/useRequest';
import { panelBesideWidth } from '@/theme/breakpoints';
import type { PickupDay, PickupStop } from '@/types/adminPickup';
import type { IsoDate } from '@/types/submission';
import { describeHandled, messages } from '@/utils/messages';
import { formatWeekday, toIsoDate } from '@/utils/pakistanTime';

import { ClosedVisitRecord, ClosedVisits } from './ClosedVisits';
import { PickupRecord } from './PickupRecord';
import styles from './PickupsPage.module.css';
import { PickupsTable } from './PickupsTable';
import { RoutePanel } from './RoutePanel';

const listOptions = {};
type Note = { tone: 'success' | 'warning' | 'error'; text: string };
/** Too many stops in the time window. The admin decides. */
type Question = { stop: PickupStop; agentId: string; stopCount: number };

export function PickupsPage() {
  const list = useListParams(listOptions);
  const [params, setParams] = useSearchParams();
  const date = readDate(params.get('day'));
  const response = useLiveData(useCallback(() => getPickupDay(date), [date]));
  const { result, lastResult, loading, reload } = response;
  useReloadOnReturn(reload);
  const day = lastResult?.ok ? lastResult.data : undefined;
  const isWide = useMediaQuery(`(min-width: ${panelBesideWidth}px)`);
  const isBeside = list.openId !== null && isWide;
  const [note, setNote] = useState<Note>();
  const [question, setQuestion] = useState<Question>();
  const assigning = useRequest();

  function assign(stop: PickupStop, agentId: string | undefined, evenIfBusy = false) {
    setNote(undefined);
    const { reference, version } = stop;
    void assigning.run(
      () => assignAgent(reference, { version, agentId, evenIfBusy }),
      (answer) => {
        if (!answer.ok && answer.error === 'tooManyStops' && agentId) {
          return setQuestion({ stop, agentId, stopCount: answer.stopCount });
        }
        setQuestion(undefined);
        if (answer.ok) return;
        setNote(
          answer.error === 'handled'
            ? { tone: 'warning', text: describeHandled(answer.by) }
            : { tone: 'error', text: assignProblems[answer.error] ?? messages.tryAgain },
        );
        reload();
      },
    );
  }

  function choose(next: string) {
    setNote(undefined);
    setParams(next && next !== day?.today ? { day: next } : {}, { replace: true });
  }

  const shownNote = note ? <Notice tone={note.tone}>{note.text}</Notice> : null;
  const agentName = day?.agents.find(({ id }) => id === question?.agentId)?.name;
  return (
    <PageLayout
      panel={
        list.openId === null || !day || day.date !== (date ?? day.today) ? null : (
          <OpenPanel
            key={list.openId}
            day={day}
            openId={list.openId}
            note={shownNote}
            isAssigning={assigning.loading}
            onAssign={assign}
            onOpen={list.open}
            onClose={() => {
              setNote(undefined);
              list.close();
            }}
            onChanged={reload}
          />
        )
      }
    >
      <PageHeader
        title="Pickups"
        description={
          day
            ? `${formatWeekday(day.date)}, ${day.total} ${day.total === 1 ? 'pickup' : 'pickups'}, ${day.collected} collected`
            : undefined
        }
      />
      <DayPicker
        date={date ?? day?.today ?? ''}
        today={day?.today}
        onChoose={choose}
      />
      {list.openId === null ? shownNote : null}
      {result && !result.ok ? (
        <ErrorState onRetry={reload} />
      ) : !day ? (
        <LoadingState label="Loading pickups" />
      ) : (
        <div aria-busy={loading && !response.refreshing ? true : undefined} className={styles.day}>
          {day.total === 0 ? (
            <EmptyState title="No pickups on this day" text="Choose another day." />
          ) : (
            <PickupsTable
              day={day}
              openId={list.openId}
              isBeside={isBeside}
              isAssigning={assigning.loading}
              onAssign={assign}
              onOpen={(id) => {
                setNote(undefined);
                list.open(id);
              }}
            />
          )}
          <ClosedVisits
            visits={day.closed}
            openId={list.openId}
            isBeside={isBeside}
            onOpen={list.open}
          />
        </div>
      )}
      {question ? (
        <ConfirmDialog
          title="Assign this pickup anyway?"
          text={`${agentName} already has ${question.stopCount} stops left for ${question.stop.timeWindow} that day, so they may be late.`}
          details={[
            { label: 'Agent', value: agentName },
            { label: 'Reference', value: question.stop.reference },
            { label: 'Time', value: question.stop.timeWindow },
            { label: 'Area', value: question.stop.area },
          ]}
          confirmLabel="Assign anyway"
          loading={assigning.loading}
          onClose={() => setQuestion(undefined)}
          onConfirm={() => assign(question.stop, question.agentId, true)}
        />
      ) : null}
    </PageLayout>
  );
}

const assignProblems: Record<string, string> = {
  network: messages.noConnection,
  agentNotActive: 'This agent is not active, so they cannot get pickups.',
  started: 'The agent has started to check this device, so nothing can be changed.',
};

type OpenPanelProps = {
  day: PickupDay;
  openId: string;
  note: ReactNode;
  isAssigning: boolean;
  onAssign: (stop: PickupStop, agentId: string | undefined) => void;
  onOpen: (id: string) => void;
  onClose: () => void;
  onChanged: () => void;
};

/** A pickup, the route of an agent or a closed visit, whichever is in the address. */
function OpenPanel({ day, openId, onClose, onOpen, ...rest }: OpenPanelProps) {
  const route = day.groups.find(({ agentId }) => agentId === openId);
  const group = day.groups.find(({ stops }) => stops.some(({ reference }) => reference === openId));
  const stop = group?.stops.find(({ reference }) => reference === openId);
  const visit = day.closed.find(({ id }) => id === openId);
  if (route) return <RoutePanel group={route} onOpen={onOpen} onClose={onClose} />;
  if (group && stop) {
    return <PickupRecord stop={stop} group={group} day={day} onClose={onClose} {...rest} />;
  }
  if (visit) return <ClosedVisitRecord visit={visit} onClose={onClose} />;
  return (
    <SidePanel recordId={openId} title={openId} onClose={onClose}>
      <EmptyState
        title="This pickup was not found"
        text={`There is no pickup with the reference ${openId} on ${formatWeekday(day.date)}. It may be on another day, or the visit was closed.`}
        action={
          <Button variant="secondary" onClick={onClose}>
            Back to the list
          </Button>
        }
      />
    </SidePanel>
  );
}

type DayPickerProps = {
  date: IsoDate;
  today: IsoDate | undefined;
  onChoose: (date: IsoDate) => void;
};

function DayPicker({ date, today, onChoose }: DayPickerProps) {
  const move = (days: number) => onChoose(addDays(date, days));
  return (
    <div className={styles.picker}>
      <div className={styles.date}>
        <TextField
          label="Day"
          type="date"
          value={date}
          required
          // An incomplete date is empty.
          onChange={(value) => {
            if (value) onChoose(value);
          }}
        />
      </div>
      <Button variant="secondary" disabled={!date} onClick={() => move(-1)}>
        Previous day
      </Button>
      <Button variant="secondary" disabled={!date} onClick={() => move(1)}>
        Next day
      </Button>
      {today && date !== today ? (
        <Button variant="secondary" onClick={() => onChoose(today)}>
          Today
        </Button>
      ) : null}
    </div>
  );
}

function addDays(date: IsoDate, days: number): IsoDate {
  const noon = new Date(`${date}T12:00:00+05:00`).getTime();
  return toIsoDate(new Date(noon + days * 24 * 60 * 60 * 1000));
}

/** Undefined for today, and for anything in the address that is not a date. */
function readDate(value: string | null): IsoDate | undefined {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return undefined;
  const time = new Date(`${value}T12:00:00+05:00`);
  return !Number.isNaN(time.getTime()) && toIsoDate(time) === value ? value : undefined;
}
