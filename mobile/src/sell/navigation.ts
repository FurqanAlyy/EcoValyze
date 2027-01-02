import { router } from 'expo-router';

import type { Submission } from '@/types/submission';
import { getNextScreen } from '@/utils/submissions';

/** Closes the steps above the tabs, so Back cannot return to them. */
export function goHome(): void {
  router.dismissTo('/home');
}

/** Shown inside the Home tab. Back goes to Home. */
export function openReviewSent(id: string): void {
  goHome();
  router.push({ pathname: '/(consumer)/(tabs)/(home)/review-sent/[id]', params: { id } });
}

/** After accepting. Back goes to Home, because an accepted offer cannot be undone. */
export function openSchedule(id: string): void {
  goHome();
  router.push({ pathname: '/schedule/[id]', params: { id } });
}

/** After confirming. Back goes to Home, never to the form. */
export function openPickupConfirmed(id: string): void {
  goHome();
  router.push({ pathname: '/(consumer)/(tabs)/(home)/submissions/[id]', params: { id } });
}

/** Closes the form for a new time or new photos. The details below it load again. */
export function closeChange(): void {
  if (router.canGoBack()) router.back();
  else goHome();
}

/** After new photos, the old result must not be below the checking screen. */
export function openCheckingFromHome(id: string): void {
  goHome();
  router.push({ pathname: '/checking/[id]', params: { id } });
}

/**
 * Opens the screen for what a submission is now. An unfinished valuation continues where the
 * customer left it. Details open inside the given tab, so Back returns to where they came from.
 */
export function openSubmission(submission: Submission, tab: 'home' | 'submissions'): void {
  const params = { id: submission.id };
  switch (getNextScreen(submission)) {
    case 'checking':
      return router.push({ pathname: '/checking/[id]', params });
    case 'result':
      return router.push({ pathname: '/assessment/[id]', params });
    case 'offer':
      return router.push({ pathname: '/offer/[id]', params });
    case 'schedule':
      return router.push({ pathname: '/schedule/[id]', params });
    case 'revisedOffer':
      return openRevisedOffer(submission.id, tab);
    case 'details':
      return router.push({
        pathname:
          tab === 'home'
            ? '/(consumer)/(tabs)/(home)/submissions/[id]'
            : '/(consumer)/(tabs)/(submissions)/submissions/[id]',
        params,
      });
  }
}

export function openRevisedOffer(id: string, tab: 'home' | 'submissions'): void {
  router.push({
    pathname:
      tab === 'home'
        ? '/(consumer)/(tabs)/(home)/submissions/[id]/revised-offer'
        : '/(consumer)/(tabs)/(submissions)/submissions/[id]/revised-offer',
    params: { id },
  });
}

type ConsumerTab = 'home' | 'submissions' | 'profile';

/** With an ID, the assistant knows which device the user means. */
export function openAssistant(from: ConsumerTab | 'aboveTabs', id?: string): void {
  const params = id === undefined ? {} : { id };
  switch (from) {
    case 'aboveTabs':
      return router.push({ pathname: '/ask', params });
    case 'home':
      return router.push({ pathname: '/(consumer)/(tabs)/(home)/assistant', params });
    case 'submissions':
      return router.push({ pathname: '/(consumer)/(tabs)/(submissions)/assistant', params });
    case 'profile':
      return router.push({ pathname: '/(consumer)/(tabs)/(profile)/assistant', params });
  }
}
