import { isValidElement, type ReactElement, type ReactNode } from 'react';

import { useLiveData } from '@/hooks/useLiveData';
import type { Result } from '@/types/result';

import { Button } from './Button';
import { SidePanel } from './SidePanel';
import { EmptyState, ErrorState, LoadingState } from './States';

export type RecordContent = {
  title: string;
  subtitle?: string;
  content: ReactNode;
  footer?: ReactNode;
};

type RecordPanelProps<Data> = {
  recordId: string;
  /** From `useCallback`. It loads again when this changes. */
  request: () => Promise<Result<Data, 'network' | 'notFound' | 'notAllowed'>>;
  /** What one record is called, such as "submission". */
  noun: string;
  onClose: () => void;
  /** What the panel shows. A form with buttons in the footer returns its own `SidePanel`. */
  children: (data: Data, reload: () => void) => RecordContent | ReactElement;
};

/**
 * Loads the record in the address and shows it, and again when something changed. The address can
 * also name one that is not there.
 */
export function RecordPanel<Data>({
  recordId,
  request,
  noun,
  onClose,
  children,
}: RecordPanelProps<Data>) {
  const { result: newest, lastResult, refreshing, reload } = useLiveData(request);
  // It stays while it loads again, so nothing that was typed or uploaded in it is lost.
  const result = newest ?? (refreshing ? lastResult : undefined);
  const panel = { recordId, onClose };
  if (!result) {
    return (
      <SidePanel {...panel} title={recordId}>
        <LoadingState label={`Loading this ${noun}`} />
      </SidePanel>
    );
  }
  if (result.ok) {
    const shown = children(result.data, reload);
    if (isValidElement(shown)) return shown;
    const { content, ...texts } = shown;
    return (
      <SidePanel {...panel} {...texts}>
        {content}
      </SidePanel>
    );
  }
  if (result.error === 'network') {
    return (
      <SidePanel {...panel} title={recordId}>
        <ErrorState onRetry={reload} />
      </SidePanel>
    );
  }
  return (
    <SidePanel {...panel} title={recordId}>
      <EmptyState
        title={`This ${noun} was not found`}
        text={`There is no ${noun} with the reference ${recordId}. The link may be wrong, or it was removed.`}
        action={
          <Button variant="secondary" onClick={onClose}>
            Back to the list
          </Button>
        }
      />
    </SidePanel>
  );
}
