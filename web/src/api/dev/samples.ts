// Development only. Only the components page imports this, so it is not in the production build.
import { getDay, atTime } from '@/api/mock/dates';
import { queryList } from '@/api/mock/queryList';
import { fail, mockDelay, succeed } from '@/api/mock/server';
import type { ListPage, ListQuery } from '@/types/list';
import type { Result } from '@/types/result';
import {
  submissionStatusLabels,
  type DeviceCategory,
  type IsoDateTime,
  type Pkr,
  type SubmissionStatus,
} from '@/types/submission';

/** Enough of a submission to show the table and the panel. The real type comes with the real page. */
export type Sample = {
  reference: string;
  device: string;
  category: DeviceCategory;
  customer: string;
  offer: Pkr | null;
  status: SubmissionStatus;
  submittedAt: IsoDateTime;
};

/** How the mock API answers, to try every state by hand. */
export type AnswerMode = 'normal' | 'late' | 'noConnection' | 'nothingYet';

const devices: [string, DeviceCategory, Pkr][] = [
  ['Samsung Galaxy A12', 'smartphone', 1250],
  ['Dell Latitude E5470', 'laptop', 6400],
  ['Infinix Hot 10', 'smartphone', 980],
  ['Apple iPad Air 2', 'tablet', 3100],
  ['Oppo A5s', 'smartphone', 870],
  ['HP ProBook 450 G3', 'laptop', 5900],
  ['Tecno Spark 7', 'smartphone', 760],
];
const customers = ['Ayesha Khan', 'Bilal Ahmed', 'Sana Malik', 'Usman Raza', 'Maryam Iqbal'];
const statuses = Object.keys(submissionStatusLabels) as SubmissionStatus[];

function createSamples(now: Date): Sample[] {
  return Array.from({ length: 34 }, (_, index) => {
    const [device, category, offer] = devices[index % devices.length]!;
    const status = statuses[(index + 1) % statuses.length]!;
    const hour = String(18 - (index % 9)).padStart(2, '0');
    return {
      reference: `EV-${20434 - index}`,
      device,
      category,
      customer: customers[index % customers.length]!,
      offer: status === 'submitted' || status === 'underReview' ? null : offer,
      status,
      submittedAt: atTime(getDay(now, -1 - Math.floor(index / 3)), `${hour}:10`),
    };
  });
}

const isOpen = ({ status }: Sample) => !['paid', 'declined', 'cancelled'].includes(status);
let calls = 0;

export async function getSamples(
  query: ListQuery,
  mode: AnswerMode,
): Promise<Result<ListPage<Sample>, 'network'>> {
  calls += 1;
  // Every second answer is slow, so an older one arrives after a newer one.
  await mockDelay(mode === 'late' && calls % 2 === 1 ? 3000 : undefined);
  if (mode === 'noConnection') return fail('network');
  return succeed(
    queryList(mode === 'nothingYet' ? [] : createSamples(new Date()), query, {
      searchIn: ({ reference, device, customer }) => [reference, device, customer],
      tabs: { all: () => true, open: isOpen, closed: (sample) => !isOpen(sample) },
      filters: { category: ({ category }, value) => category === value },
      sorts: {
        reference: ({ reference }) => reference,
        offer: ({ offer }) => offer ?? 0,
        date: ({ submittedAt }) => submittedAt,
      },
    }),
  );
}

export async function getSample(
  reference: string,
  mode: AnswerMode,
): Promise<Result<Sample, 'network' | 'notFound'>> {
  await mockDelay();
  if (mode === 'noConnection') return fail('network');
  const sample = createSamples(new Date()).find((item) => item.reference === reference);
  return sample ? succeed(sample) : fail('notFound');
}
