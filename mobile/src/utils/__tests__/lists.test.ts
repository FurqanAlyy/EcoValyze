import { resetMockSubmissions, findSubmissionsOf } from '@/api/mock/submissions';
import type { ListedSubmission, RevisedOffer } from '@/types/submission';

import { groupByDay } from '../notifications';
import { revisedAddsUp } from '../offers';
import {
  describeDevice,
  findInList,
  getListStatus,
  getNextScreen,
  type SubmissionFilter,
} from '../submissions';
import { getTimeline } from '../timeline';

const now = new Date('2027-01-04T05:00:00Z');
const account = { accountTitle: 'Ayesha Khan', bankName: 'Meezan Bank', last4: '3316' };
const find = (name: string): ListedSubmission[] =>
  findSubmissionsOf(`mock-${name}`, now).map((item) => ({ ...item, offerExpired: false }));
const get = (number: number, name = 'statuses') => {
  const found = find(name).find(({ reference }) => reference === `EV-${number}`);
  if (!found) throw new Error(`No ${number}`);
  return found;
};
const captions = (number: number, name?: string) =>
  getTimeline(get(number, name), account).map(({ title, caption, state }) => [
    title,
    caption,
    state,
  ]);

beforeEach(resetMockSubmissions);

describe('the list', () => {
  test.each<[SubmissionFilter, number[]]>([
    ['All', [20418, 20377, 20341, 20298, 20219, 20106, 20088]],
    ['Active', [20418]],
    ['Completed', [20377, 20341, 20219, 20106]],
    ['Declined', [20298, 20088]],
  ])('%s, newest first', (filter, numbers) => {
    expect(findInList(find('consumer'), filter, '').map(({ reference }) => reference)).toEqual(
      numbers.map((number) => `EV-${number}`),
    );
  });

  test('cancelled devices are under Declined', () => {
    const declined = findInList(find('statuses'), 'Declined', '').map(({ status }) => status);
    expect(declined).toEqual(['declined', 'declined', 'cancelled']);
  });

  test('search ignores capitals and extra spaces, and works with a filter', () => {
    const names = (filter: SubmissionFilter, search: string) =>
      findInList(find('consumer'), filter, search).map(({ reference }) => reference);
    expect(names('All', '  galaxy   A12 ')).toEqual(['EV-20418']);
    expect(names('All', 'samsung')).toEqual(['EV-20418', 'EV-20219']);
    expect(names('Completed', 'samsung')).toEqual(['EV-20219']);
    expect(names('All', 'nokia')).toEqual([]);
  });

  test('every status has its own label and screen', () => {
    expect(find('statuses').map((item) => [getListStatus(item), getNextScreen(item)])).toEqual([
      ['Under review', 'details'],
      ['Pickup scheduled', 'details'],
      ['Pickup scheduled', 'details'],
      ['Pickup scheduled', 'details'],
      ['Revised offer approved', 'details'],
      ['Device verified', 'details'],
      ['Paid', 'details'],
      ['Declined', 'details'],
      ['Declined', 'details'],
      ['Cancelled', 'details'],
    ]);
    const galaxy = get(20418, 'consumer');
    expect([getListStatus(galaxy), getNextScreen(galaxy)]).toEqual([
      'Approval needed',
      'revisedOffer',
    ]);
    expect(getNextScreen({ ...galaxy, status: 'offerAccepted', revisedOffer: undefined })).toBe(
      'schedule',
    );
    expect(getNextScreen(get(20421, 'several'))).toBe('offer');
  });
});

test('the device line leaves out what is not known', () => {
  expect(describeDevice(get(20418, 'consumer'))).toBe('64 GB, powers on, cracked screen');
  expect(describeDevice(get(20341, 'consumer'))).toBe('64 GB, does not power on');
  const device = { category: 'laptop', storage: 'notSure', powersOn: 'notSure' } as const;
  expect(describeDevice({ ...get(20341, 'consumer'), device })).toBe('');
});

describe('the timeline', () => {
  const upcoming = [
    ['Device verified', 'The agent checks the device in front of you', 'upcoming'],
    ['Paid', 'Bank transfer to account ending 3316', 'upcoming'],
  ];

  test('under review', () => {
    expect(captions(20401)).toEqual([
      ['Submitted', '4 Jan, 7:00 am', 'done'],
      ['Under review', 'A person is checking your photos', 'current'],
      ['Offer accepted', undefined, 'upcoming'],
      ['Pickup scheduled', undefined, 'upcoming'],
      ...upcoming,
    ]);
  });

  test('pickup scheduled, with and without an agent', () => {
    expect(captions(20399)).toEqual([
      ['Submitted', '2 Jan, 8:00 am', 'done'],
      ['Offer accepted', '2 Jan, 9:00 am, PKR 9,400', 'done'],
      ['Pickup scheduled', 'Wed 6 Jan, 2–4 pm. Agent: Kamran Ali', 'current'],
      ...upcoming,
    ]);
    expect(captions(20400)[2]).toEqual(['Pickup scheduled', 'Thu 7 Jan, 2–4 pm', 'current']);
  });

  test('while the agent checks, waits for an answer, or has one', () => {
    expect(captions(20398)[3]).toEqual([
      'Device verified',
      'The agent is checking your device',
      'current',
    ]);
    expect(captions(20418, 'consumer')[3]).toEqual([
      'Device verified',
      'Waiting for your decision',
      'current',
    ]);
    expect(captions(20397)[3]).toEqual([
      'Device verified',
      'Revised offer approved. The agent collects your device next.',
      'current',
    ]);
  });

  test('device verified', () => {
    expect(captions(20396).slice(-2)).toEqual([
      ['Device verified', '4 Jan, 9:00 am, PKR 2,300', 'done'],
      ['Paid', 'Bank transfer to account ending 3316', 'current'],
    ]);
  });

  test('finished ones show the saved dates', () => {
    expect(captions(20377, 'consumer')).toEqual([
      ['Submitted', '10 Dec', 'done'],
      ['Offer accepted', '10 Dec', 'done'],
      ['Pickup scheduled', '11 Dec', 'done'],
      ['Device verified', '14 Dec', 'done'],
      ['Paid', '14 Dec', 'done'],
    ]);
    const titles = (number: number, name?: string) => captions(number, name).map(([title]) => title);
    expect(titles(20298, 'consumer')).toEqual(['Submitted', 'Offer made', 'Offer declined']);
    expect(titles(20393).slice(-2)).toEqual(['Pickup scheduled', 'Revised offer declined']);
    expect(titles(20392).slice(-2)).toEqual(['Pickup scheduled', 'Pickup cancelled']);
  });
});

test('a revised offer must add up exactly', () => {
  const { offer, revisedOffer } = get(20418, 'consumer');
  const revised = revisedOffer as RevisedOffer;
  const [cut] = revised.deductions;
  expect(revisedAddsUp(offer, revised)).toBe(true);
  expect(revisedAddsUp(undefined, revised)).toBe(false);
  expect(revisedAddsUp(offer, { ...revised, amount: 1051 })).toBe(false);
  for (const [amount, deduction] of [
    [1049.5, -200.5],
    [1450, 200],
    [0, -1250],
  ]) {
    const deductions = [{ ...cut, amount: deduction }];
    expect(revisedAddsUp(offer, { ...revised, amount, deductions })).toBe(false);
  }
  expect(revisedAddsUp(offer, { ...revised, amount: 1250, deductions: [] })).toBe(false);
  const two = [cut, { ...cut, label: 'Bent frame', amount: -150 }];
  expect(revisedAddsUp(offer, { ...revised, amount: 900, deductions: two })).toBe(true);
});

test('notifications are grouped by the day in Pakistan', () => {
  const make = (id: string, at: string) => ({
    id,
    submissionId: '',
    title: '',
    text: '',
    at,
    read: true,
  });
  const items = [
    make('a', '2027-01-02T06:42:00Z'),
    make('b', '2027-01-01T19:30:00Z'),
    make('c', '2027-01-01T18:30:00Z'),
  ];
  const groups = groupByDay({ items, today: '2027-01-02' });
  expect(groups.map(({ label, items: day }) => [label, day.map(({ id }) => id)])).toEqual([
    ['Today', ['a', 'b']],
    ['Fri 1 Jan', ['c']],
  ]);
});
