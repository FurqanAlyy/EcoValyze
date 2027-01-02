import { useCallback, useState } from 'react';
import { useParams } from 'react-router';

import { finishCheckout, getCheckout, type CheckoutOutcome } from '@/api/sampleProvider';
import { Button, ButtonLink } from '@/components/Button';
import { DetailList } from '@/components/DetailList';
import { Notice } from '@/components/Notice';
import { EmptyState, ErrorState, LoadingState } from '@/components/States';
import { useApiData } from '@/hooks/useApiData';
import { useRequest } from '@/hooks/useRequest';
import { formatPkr } from '@/utils/formatPkr';
import { messages } from '@/utils/messages';

import styles from './SampleProviderPage.module.css';

const results: Record<CheckoutOutcome, string> = {
  success: 'The sample payment was sent. EcoValyze shows it as paid when it is confirmed.',
  declined: 'The sample card was declined. Nothing was charged.',
  cancelled: 'The sample payment was cancelled. Nothing was charged.',
};

/** Mock only. Stands in for the page of a real card provider. It never asks for card details. */
export function SampleProviderPage() {
  const { sessionId = '' } = useParams();
  const { result, reload } = useApiData(useCallback(() => getCheckout(sessionId), [sessionId]));
  const { loading, run } = useRequest();
  const [outcome, setOutcome] = useState<CheckoutOutcome>();
  const [error, setError] = useState<string>();

  const finish = (chosen: CheckoutOutcome) => {
    setError(undefined);
    void run(
      () => finishCheckout(sessionId, chosen),
      (answer) => {
        if (answer.ok) setOutcome(chosen);
        else if (answer.error === 'network') setError(messages.noConnection);
        else reload();
      },
    );
  };

  function renderContent() {
    if (!result) return <LoadingState label="Loading the sample page" />;
    if (!result.ok) {
      return result.error === 'network' ? (
        <ErrorState onRetry={reload} />
      ) : (
        <EmptyState title="This payment was not found" text="The link may be wrong." />
      );
    }
    const { amount, reference, isOpen, returnAddress } = result.data;
    const goBack = <ButtonLink to={returnAddress}>Return to EcoValyze</ButtonLink>;
    if (outcome) {
      return (
        <>
          <p role="status">{results[outcome]}</p>
          {goBack}
        </>
      );
    }
    if (!isOpen) {
      return (
        <>
          <p role="status">This payment page is closed. Nothing was charged now.</p>
          {goBack}
        </>
      );
    }
    return (
      <>
        <DetailList
          roomy
          items={[
            { label: 'Amount', value: formatPkr(amount), strong: true },
            { label: 'Recipient', value: 'EcoValyze' },
            { label: 'Reference', value: reference },
          ]}
        />
        <p>Choose what the real provider would answer:</p>
        {error ? <Notice tone="error">{error}</Notice> : null}
        <div className={styles.buttons}>
          <Button fullWidth loading={loading} onClick={() => finish('success')}>
            Success
          </Button>
          <Button
            fullWidth
            variant="secondary"
            aria-disabled={loading}
            onClick={() => finish('declined')}
          >
            Declined
          </Button>
          <Button
            fullWidth
            variant="secondary"
            aria-disabled={loading}
            onClick={() => finish('cancelled')}
          >
            Cancelled
          </Button>
        </div>
      </>
    );
  }

  return (
    <main className={styles.page}>
      <div className={styles.box}>
        <div>
          <h1 className={styles.title}>Sample payment provider</h1>
          <p className={styles.text}>
            This is a sample page, not a real one. It takes no money and asks for no card details.
          </p>
        </div>
        {renderContent()}
      </div>
    </main>
  );
}
