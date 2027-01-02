// Mock implementation. Replace the function bodies with HTTP calls when the backend is ready.
import type { AdminError } from '@/types/admin';
import type { Heatmap, HeatmapQuery } from '@/types/heatmap';
import { lahoreAreas, type LahoreArea } from '@/types/pickup';
import type { Result } from '@/types/result';
import type { DeviceCategory, IsoDateTime } from '@/types/submission';
import { startOfPakistanDay } from '@/utils/pakistanTime';

import { readAsAdmin } from './mock/admin';
import type { Database } from './mock/database';
import { succeed } from './mock/server';
import { settings } from './mock/settings';
import { toTime } from './mock/submissions';

type Counted = { area: LahoreArea; category: DeviceCategory; at: IsoDateTime };

/** Today counts as the last of the days. */
export function getHeatmap({
  days,
  category,
}: HeatmapQuery): Promise<Result<Heatmap, AdminError>> {
  return readAsAdmin(({ database, now }) => {
    const from = startOfPakistanDay(new Date(now)).getTime() - (days - 1) * 24 * 60 * 60 * 1000;
    const counted = findCounted(database).filter(
      (item) => toTime(item.at) >= from && (!category || item.category === category),
    );
    const counts = lahoreAreas.map((area) => ({
      area,
      count: counted.filter((item) => item.area === area).length,
    }));
    const isShown = ({ count }: { count: number }) => count >= settings.smallestArea;
    return succeed({
      areas: counts
        .filter(isShown)
        .sort((a, b) => b.count - a.count || a.area.localeCompare(b.area)),
      // Only the names. Their numbers must never leave the server.
      hidden: counts.filter((item) => !isShown(item)).map(({ area }) => area),
      smallest: settings.smallestArea,
    });
  });
}

/**
 * Every submission once. The area comes from its pickup, or from the last visit when that was
 * closed. Without either it is not known, so the submission is left out.
 */
function findCounted({ submissions, visits, devices }: Database): Counted[] {
  return [
    ...submissions.flatMap(({ reference, pickup, device, createdAt }) => {
      const visited = visits.findLast((visit) => visit.reference === reference)?.pickup;
      const area = pickup?.area ?? visited?.area;
      return area ? [{ area, category: device.category, at: createdAt }] : [];
    }),
    // The older sample devices, which have no submission of their own.
    ...devices.flatMap(({ origin, category }) =>
      origin ? [{ area: origin.area, category, at: origin.submittedAt }] : [],
    ),
  ];
}
