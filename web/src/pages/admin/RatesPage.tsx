import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useSearchParams } from 'react-router';

import { getRates, publishRates } from '@/api/rates';
import { PageLayout } from '@/components/AppLayout';
import { Button } from '@/components/Button';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { Notice } from '@/components/Notice';
import { PageHeader } from '@/components/PageHeader';
import { ErrorState, LoadingState } from '@/components/States';
import { Tabs } from '@/components/Tabs';
import { useAuth } from '@/auth/AuthProvider';
import { useReloadOnReturn } from '@/hooks/useConnection';
import { useHandled } from '@/hooks/useHandled';
import { useLiveData } from '@/hooks/useLiveData';
import { useRequest } from '@/hooks/useRequest';
import { useUnsavedWarning } from '@/hooks/useUnsavedWarning';
import type { RateId, RatesRecord, RateValues } from '@/types/rates';
import { addParts, getPriceParts, getRateName, isAllowedRate, rateIds } from '@/utils/rates';
import { formatPkr } from '@/utils/formatPkr';
import { describeHandled, messages } from '@/utils/messages';
import { formatMomentDay } from '@/utils/moments';
import { parseAmount } from '@/utils/parseAmount';

import styles from './RatesPage.module.css';
import { errorId, getInputId, type RatesForm } from './RateInput';
import { DeductionsTable, HistoryTable, MaterialsTable, RulesTable } from './RatesTables';
import { SampleOffer } from './SampleOffer';

const tabs = [
  { id: 'materials', label: 'Materials and costs' },
  { id: 'deductions', label: 'Condition deductions' },
  { id: 'rules', label: 'Rules' },
  { id: 'history', label: 'Change history' },
];
const contentId = 'rates-content';

/** The tab where a rate is. */
function getTab(id: RateId): string {
  if (id === 'offerHours' || id === 'ratesMaxAgeDays' || id === 'pickupNoticeHours') return 'rules';
  const isDeduction = id.includes('.') && !id.startsWith('collection.') && !id.startsWith('margin.');
  return isDeduction ? 'deductions' : 'materials';
}

export function RatesPage() {
  const { lastResult, reload } = useLiveData(getRates);
  useReloadOnReturn(reload);
  if (lastResult?.ok) return <LoadedRates rates={lastResult.data} reload={reload} />;
  return (
    <PageLayout>
      <PageHeader title="Rates" />
      {lastResult ? <ErrorState onRetry={reload} /> : <LoadingState label="Loading the rates" />}
    </PageLayout>
  );
}

type LoadedRatesProps = { rates: RatesRecord; reload: () => void };

function LoadedRates({ rates, reload }: LoadedRatesProps) {
  const { notice, setNotice } = useHandled(rates);
  const [note, setNote] = useState<string>();
  return (
    <RatesView
      // With newer rates, nothing that was typed for the old ones can be published.
      key={rates.version}
      rates={rates}
      messages={
        <>
          {note ? <Notice tone="success">{note}</Notice> : null}
          {notice ? <Notice tone="warning">{notice}</Notice> : null}
          {rates.isOutdated ? (
            <Notice tone="warning" title="The material rates are out of date.">
              No offer can be made from them. Choose Edit rates, check every material and publish.
            </Notice>
          ) : null}
        </>
      }
      onEdit={() => {
        setNote(undefined);
        setNotice(undefined);
      }}
      onDone={setNote}
      onRefused={(text) => {
        setNotice(text);
        reload();
      }}
    />
  );
}

type RatesViewProps = {
  rates: RatesRecord;
  messages: ReactNode;
  onEdit: () => void;
  onDone: (text: string) => void;
  onRefused: (text: string) => void;
};

function RatesView({ rates, messages: notices, onEdit, onDone, onRefused }: RatesViewProps) {
  const { version, values, confirmedAt, isOutdated } = rates;
  const { state } = useAuth();
  const [params, setParams] = useSearchParams();
  const tab = tabs.find(({ id }) => id === params.get('tab'))?.id ?? 'materials';
  const showTab = (id: string) => setParams(id === 'materials' ? {} : { tab: id }, { replace: true });
  const [isEditing, setIsEditing] = useState(false);
  const [drafts, setDrafts] = useState<Partial<Record<RateId, string>>>({});
  const [wasTried, setWasTried] = useState(false);
  const [isConfirming, setIsConfirming] = useState(false);
  const [error, setError] = useState<string>();
  const request = useRequest();

  const typed = (id: RateId) => {
    const draft = drafts[id];
    return draft === undefined ? values[id] : parseAmount(draft);
  };
  const invalid = rateIds.filter((id) => !isAllowedRate(id, typed(id)));
  const changed = rateIds.filter((id) => typed(id) !== values[id]);
  // What is not a valid amount yet does not change the sample offer.
  const next = Object.fromEntries(
    rateIds.map((id) => [id, invalid.includes(id) ? values[id] : typed(id)]),
  ) as RateValues;
  const canPublish = changed.length > 0 || isOutdated;
  const [oldOffer, newOffer] = [getSampleOffer(values), getSampleOffer(next)];

  const toFocus = useRef<RateId>(undefined);
  const [tries, setTries] = useState(0);
  // The wrong amount can be on another tab, which is shown a moment later.
  useEffect(() => {
    const input = toFocus.current && document.getElementById(getInputId(toFocus.current));
    if (!input) return;
    input.focus();
    toFocus.current = undefined;
  }, [tries, tab]);

  const blocker = useUnsavedWarning(
    isEditing && changed.length > 0,
    (pathname) => pathname === '/admin/rates',
  );

  const form: RatesForm | undefined = isEditing
    ? {
        drafts,
        invalid: wasTried ? invalid : [],
        changed,
        setDraft: (id, text) => setDrafts({ ...drafts, [id]: text }),
      }
    : undefined;

  function stopEditing() {
    setIsEditing(false);
    setDrafts({});
    setWasTried(false);
  }
  function ask() {
    setError(undefined);
    setWasTried(true);
    const [first] = invalid;
    if (!first) return setIsConfirming(true);
    showTab(getTab(first));
    toFocus.current = first;
    setTries(tries + 1);
  }
  function publish() {
    setError(undefined);
    void request.run(
      () =>
        publishRates({ version, changes: Object.fromEntries(changed.map((id) => [id, next[id]])) }),
      (answer) => {
        if (!answer.ok && answer.error === 'network') return setError(messages.noConnection);
        setIsConfirming(false);
        if (answer.ok) return onDone('New rates are live. Accepted offers did not change.');
        onRefused(answer.error === 'handled' ? describeHandled(answer.by) : messages.tryAgain);
      },
    );
  }

  const problem =
    form && form.invalid.length > 0 ? (
      <Notice tone="error">
        <span id={errorId}>Enter a whole amount for {form.invalid.map(getRateName).join('; ')}.</span>
      </Notice>
    ) : null;
  const tables: Record<string, ReactNode> = {
    materials: <MaterialsTable rates={rates} form={form} />,
    deductions: <DeductionsTable rates={rates} form={form} />,
    rules: (
      <div className={styles.section}>
        <RulesTable rates={rates} form={form} />
        {problem}
        <p className={styles.quiet}>
          Rules apply to offers and pickups made after you publish. Accepted offers do not change.
          The pickup notice is for the mobile app, which has its own sample data until there is a
          server.
        </p>
      </div>
    ),
    history: (
      <div className={styles.section}>
        <HistoryTable history={rates.history} />
        <p className={styles.quiet}>
          Each offer keeps the rates that were live when it was made. Accepted offers do not change.
        </p>
      </div>
    ),
  };
  const hasSample = tab === 'materials' || tab === 'deductions';
  return (
    <PageLayout>
      <PageHeader
        title="Rates"
        description={`Used for every new offer. All amounts in PKR, sample data. Materials confirmed ${formatMomentDay(confirmedAt)}.`}
        actions={
          isEditing ? (
            <>
              <Button variant="secondary" onClick={stopEditing}>
                Cancel
              </Button>
              <Button aria-disabled={!canPublish} onClick={ask}>
                Publish rates
              </Button>
            </>
          ) : tab === 'history' ? null : (
            <Button
              onClick={() => {
                onEdit();
                setIsEditing(true);
              }}
            >
              Edit rates
            </Button>
          )
        }
      />
      {notices}
      <div>
        <Tabs label="Rates view" tabs={tabs} value={tab} onChange={showTab} controls={contentId} />
        <div
          id={contentId}
          role="tabpanel"
          aria-label={tabs.find(({ id }) => id === tab)?.label}
          className={hasSample ? styles.columns : undefined}
        >
          {tables[tab]}
          {hasSample ? (
            <SampleOffer
              values={values}
              next={isEditing ? next : undefined}
              changed={changed.filter((id) => !invalid.includes(id))}
              problem={problem}
            />
          ) : null}
        </div>
      </div>
      {isConfirming ? (
        <ConfirmDialog
          title="Publish these rates?"
          text="They apply to every new offer from now on. Accepted offers do not change. Publishing also confirms the material rates that you did not change."
          details={[
            { label: 'Number of changes', value: String(changed.length) },
            ...changed.map((id) => ({
              label: getRateName(id),
              value: `${values[id].toLocaleString('en-US')} to ${next[id].toLocaleString('en-US')}`,
            })),
            { label: 'Sample A12 offer', value: `${formatPkr(oldOffer)} to ${formatPkr(newOffer)}` },
            {
              label: 'Published by',
              value: state.status === 'loggedIn' ? state.user.fullName : '',
            },
          ]}
          confirmLabel="Publish rates"
          error={error}
          loading={request.loading}
          onConfirm={publish}
          onClose={() => setIsConfirming(false)}
        />
      ) : null}
      {blocker.state === 'blocked' ? (
        <ConfirmDialog
          title="Leave without publishing?"
          text="The rates that you changed are not saved."
          confirmLabel="Leave"
          cancelLabel="Keep editing"
          onConfirm={() => blocker.proceed()}
          onClose={() => blocker.reset()}
        />
      ) : null}
    </PageLayout>
  );
}

const getSampleOffer = (values: RateValues) =>
  addParts(getPriceParts(values, 'smartphone', ['crackedScreen', 'scratchedFrame']));
