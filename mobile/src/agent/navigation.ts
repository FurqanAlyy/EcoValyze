import { router } from 'expo-router';

import type { AgentStop } from '@/types/agent';
import { isAnswerStep } from '@/utils/agentStops';

/** Back from the details always goes to today's list. */
export function openPickup(id: string): void {
  router.push({ pathname: '/agent/pickups/[id]', params: { id } }, { withAnchor: true });
}

/** The visit itself: the checks, the customer's answer and the handover. */
export function openVisit(id: string): void {
  router.push({ pathname: '/agent/pickups/[id]/verify', params: { id } }, { withAnchor: true });
}

export function backToPickups(): void {
  router.dismissTo('/agent/pickups');
}

/**
 * A stop without a location opens on the route, where the agent can call and add the address. A
 * visit with a revised offer opens on the customer's answer.
 */
export function openStop({ id, status }: AgentStop): void {
  if (status === 'locationMissing') {
    router.navigate({ pathname: '/agent/route', params: { stop: id } });
  } else if (isAnswerStep(status)) {
    openVisit(id);
  } else {
    openPickup(id);
  }
}
