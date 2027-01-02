import type { ReactNode } from 'react';

import { useApiData } from '@/hooks/useApiData';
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
  request: () => Promise<Result<Data, 'network' | 'notFound'>>;
  /** What one record is called, such as "submission". */
  noun: string;
  onClose: () => void;
  children: (data: Data, reload: () => void) => RecordContent;
};

/** Loads the record in the address and shows it. The address can also name one that is not there. */
export function RecordPanel<Data>({
  recordId,
  request,
  noun,
  onClose,
  children,
}: RecordPanelProps<Data>) {
  const { result, reload } = useApiData(request);
  const panel = { recordId, onClose };
  if (!result) {
    return (
      <SidePanel {...panel} title={recordId}>
        <LoadingState label={`Loading this ${noun}`} />
      </SidePanel>
    );
  }
  if (result.ok) {
    const { content, ...texts } = children(result.data, reload);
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
