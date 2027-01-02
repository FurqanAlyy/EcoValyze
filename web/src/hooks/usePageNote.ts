import { useLocation } from 'react-router';

/** Left by the page before, such as "LOT-0018 is scheduled for Tue 5 Jan, 11:00 am." */
export type PageNote = { note: string } | null;

export function usePageNote(): string | undefined {
  return (useLocation().state as Partial<NonNullable<PageNote>> | null)?.note;
}
