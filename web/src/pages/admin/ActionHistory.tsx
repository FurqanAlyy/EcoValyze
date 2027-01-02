import { Timeline } from '@/components/Timeline';
import type { RecordedAction } from '@/types/adminAuction';
import { formatMoment } from '@/utils/moments';

import styles from './AuctionPage.module.css';

/** Who did it, and when. Nothing when no admin did anything. */
export function ActionHistory({ items }: { items: readonly RecordedAction[] }) {
  if (items.length === 0) return null;
  return (
    <section className={styles.lot}>
      <h2 className={styles.title}>History</h2>
      <Timeline
        items={items.map(({ title, caption, by, at }) => ({
          title,
          caption: [`${by}, ${formatMoment(at)}`, caption].filter(Boolean).join('. '),
          done: true,
        }))}
      />
    </section>
  );
}
