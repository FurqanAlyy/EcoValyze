import { router } from 'expo-router';

import type { AgentStop } from '@/types/agent';

/** Back from the details always goes to today's list. */
export function openPickup(id: string): void {
  router.push({ pathname: '/agent/pickups/[id]', params: { id } }, { withAnchor: true });
}

/** A stop without a location opens on the route, where the agent can call and add the address. */
export function openStop({ id, status }: AgentStop): void {
  if (status === 'locationMissing') {
    router.navigate({ pathname: '/agent/route', params: { stop: id } });
  } else {
    openPickup(id);
  }
}
