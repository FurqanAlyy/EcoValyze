import { useState } from 'react';

import type { LastAction } from '@/types/admin';
import { describeHandled } from '@/utils/messages';

/**
 * Says it when another person changed the open record, such as "This was already handled by Asad
 * Mehdi." The record on the page is then already the newest one. Give the form `key={version}`, so
 * nothing that was chosen for the old one can be sent.
 */
export function useHandled(
  { version, lastAction }: { version: number; lastAction?: LastAction },
  /** Who else can change it, such as "The recycler". */
  others?: string,
) {
  const [seen, setSeen] = useState(version);
  const [notice, setNotice] = useState<string>();
  if (version !== seen) {
    setSeen(version);
    setNotice(lastAction?.isMe ? undefined : describeHandled(lastAction?.by, others));
  }
  return { notice, setNotice };
}
