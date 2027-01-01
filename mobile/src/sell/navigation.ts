import { router } from 'expo-router';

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

/** After new photos, the old result must not be below the checking screen. */
export function openCheckingFromHome(id: string): void {
  goHome();
  router.push({ pathname: '/checking/[id]', params: { id } });
}
