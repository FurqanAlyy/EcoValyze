import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';

import * as samples from '@/api/dev/samples';
import { devRoutes } from '@/pages/dev/devRoutes';
import type { ListQuery } from '@/types/list';

import { setScreenWidth } from '../../../test/screenWidth';

jest.mock('@/api/mock/server', () => ({
  ...jest.requireActual<object>('@/api/mock/server'),
  mockDelay: () => Promise.resolve(),
}));
jest.mock('@/api/dev/samples', () => {
  const actual = jest.requireActual<typeof samples>('@/api/dev/samples');
  return { ...actual, getSamples: jest.fn(actual.getSamples) };
});
const getSamples = jest.mocked(samples.getSamples);
const actualGetSamples = jest.requireActual<typeof samples>('@/api/dev/samples').getSamples;

beforeEach(() => {
  getSamples.mockReset();
  getSamples.mockImplementation(actualGetSamples);
});

async function openPage(search = '') {
  const router = createMemoryRouter(devRoutes, { initialEntries: [`/dev/components${search}`] });
  const view = render(<RouterProvider router={router} />);
  await waitFor(() => expect(screen.queryByText('Loading submissions', { selector: '[role=tabpanel] *' })).toBeNull());
  return { router, view, user: userEvent.setup() };
}

const getTable = () => screen.getByRole('table', { name: 'submissions' });
const findRow = (reference: string) => screen.findByRole('button', { name: `Open ${reference}` });
const getAddress = (router: ReturnType<typeof createMemoryRouter>) => router.state.location.search;
const getQuery = () => getSamples.mock.lastCall?.[0];

describe('the address', () => {
  test('keeps the search, tab, filter, sort, page and record', async () => {
    const { router, user } = await openPage();
    await user.click(await screen.findByRole('tab', { name: 'Open (22)' }));
    await user.selectOptions(screen.getByLabelText('Category'), 'smartphone');
    await user.click(screen.getByRole('button', { name: 'Offer' }));
    await user.click(await screen.findByRole('button', { name: 'Next' }));
    await waitFor(() => expect(getAddress(router)).toContain('page=2'));
    await user.type(screen.getByLabelText('Search'), 'a');
    await waitFor(() => expect(getAddress(router)).toContain('q=a'));
    // A new search starts at the first page.
    expect(getAddress(router)).toBe('?tab=open&category=smartphone&sort=offer&q=a');
    const [opener] = within(getTable()).getAllByRole('button', { name: /^Open EV/ });
    await user.click(opener!);
    expect(getAddress(router)).toMatch(/&open=EV-\d+$/);
  });

  test('a refresh shows the same list and record', async () => {
    const address = '?tab=open&category=smartphone&sort=-date&q=a&page=1&open=EV-20434';
    const { view } = await openPage(address);
    await screen.findByRole('complementary', { name: 'EV-20434' });
    const rows = getTable().textContent;
    view.unmount();
    await openPage(address);
    await screen.findByRole('complementary', { name: 'EV-20434' });
    expect(getTable()).toHaveTextContent(rows ?? 'missing');
    expect(screen.getByLabelText('Search')).toHaveValue('a');
    expect(screen.getByLabelText('Category')).toHaveValue('smartphone');
    expect(screen.getByRole('tab', { selected: true, name: /^Open/ })).toBeVisible();
    expect(getQuery()).toEqual<ListQuery>({
      search: 'a',
      tab: 'open',
      filters: { category: 'smartphone' },
      sort: { column: 'date', direction: 'desc' },
      page: 1,
    });
  });

  test('a link opens one record, and closing it stays on the list', async () => {
    const { router, user } = await openPage('?page=2&open=EV-20420');
    const panel = await screen.findByRole('complementary', { name: 'EV-20420' });
    expect(panel).toHaveFocus();
    await user.click(within(panel).getByRole('button', { name: 'Close record' }));
    await waitFor(() => expect(screen.queryByRole('complementary')).toBeNull());
    expect(getAddress(router)).toBe('?page=2');
    expect(await findRow('EV-20420')).toHaveFocus();
  });

  test('Back closes the panel once, also after looking at a second record', async () => {
    const { router, user } = await openPage('?tab=all&page=2');
    await user.click(await findRow('EV-20424'));
    await screen.findByRole('complementary', { name: 'EV-20424' });
    await user.click(await findRow('EV-20423'));
    await screen.findByRole('complementary', { name: 'EV-20423' });
    await act(() => router.navigate(-1));
    expect(screen.queryByRole('complementary')).toBeNull();
    expect(getAddress(router)).toBe('?tab=all&page=2');
    await act(() => router.navigate(1));
    expect(await screen.findByRole('complementary', { name: 'EV-20423' })).toBeVisible();
  });

  test('an unknown record is not found, in the panel', async () => {
    const { router, user } = await openPage('?open=EV-99999');
    const panel = await screen.findByRole('complementary', { name: 'EV-99999' });
    expect(await within(panel).findByText('This submission was not found')).toBeVisible();
    expect(getTable()).toBeVisible();
    await user.click(within(panel).getByRole('button', { name: 'Back to the list' }));
    await waitFor(() => expect(getAddress(router)).toBe(''));
  });

  test('unknown values are ignored', async () => {
    await openPage('?tab=nope&category=car&page=-3&sort=nope');
    expect(getQuery()).toMatchObject({ tab: 'all', filters: {}, page: 1 });
    expect(await screen.findByText('1 to 10 of 34')).toBeVisible();
  });
});

describe('searching', () => {
  test('waits until typing stops', async () => {
    const { user } = await openPage();
    await findRow('EV-20434');
    const before = getSamples.mock.calls.length;
    await user.type(screen.getByLabelText('Search'), 'dell');
    expect(getSamples).toHaveBeenCalledTimes(before);
    await waitFor(() => expect(getSamples).toHaveBeenCalledTimes(before + 1));
    expect(getQuery()?.search).toBe('dell');
    expect(await screen.findByText('1 to 5 of 5')).toBeVisible();
  });

  test('ignores an older answer that arrives late', async () => {
    const answers: Record<string, () => void> = {};
    const { user } = await openPage();
    await findRow('EV-20434');
    getSamples.mockImplementation((query, mode) => {
      const answer = actualGetSamples(query, mode);
      return new Promise((resolve) => {
        answers[query.search] = () => void answer.then(resolve);
      });
    });
    const field = screen.getByLabelText('Search');
    await user.type(field, 'dell');
    await waitFor(() => expect(answers.dell).toBeDefined());
    await user.clear(field);
    await user.type(field, 'ipad');
    await waitFor(() => expect(answers.ipad).toBeDefined());

    await act(async () => answers.ipad?.());
    await waitFor(() => expect(getTable()).toHaveTextContent('Apple iPad Air 2'));
    await act(async () => answers.dell?.());
    await act(() => new Promise((resolve) => setTimeout(resolve, 20)));
    expect(getTable()).toHaveTextContent('Apple iPad Air 2');
    expect(getTable()).not.toHaveTextContent('Dell');
  });

  test('says when nothing matches', async () => {
    await openPage('?q=zzz');
    expect(
      await screen.findByText('No submissions match. Clear the search or choose another filter or tab.'),
    ).toBeVisible();
  });
});

describe('the table', () => {
  test('shows an error, and tries again', async () => {
    getSamples.mockResolvedValueOnce({ ok: false, error: 'network' });
    const { user } = await openPage();
    const list = screen.getByRole('tabpanel', { name: 'All' });
    await user.click(await within(list).findByRole('button', { name: 'Try again' }));
    expect(await findRow('EV-20434')).toBeVisible();
  });

  test('shows when nothing was added yet', async () => {
    const { user } = await openPage();
    await user.selectOptions(screen.getByLabelText('How the mock API answers'), 'nothingYet');
    expect(await screen.findByText('No submissions yet')).toBeVisible();
  });

  test('works with the keyboard, and keeps the focus on Next on the last page', async () => {
    const { user } = await openPage('?page=3');
    await screen.findByText('21 to 30 of 34');
    const next = screen.getByRole('button', { name: 'Next' });
    next.focus();
    await user.keyboard('{Enter}');
    expect(await screen.findByText('31 to 34 of 34')).toBeVisible();
    expect(next).toHaveFocus();
    expect(next).toHaveAttribute('aria-disabled', 'true');
    await user.keyboard('{Enter}');
    expect(screen.getByText('31 to 34 of 34')).toBeVisible();

    screen.getByRole('tab', { name: /^All/ }).focus();
    await user.keyboard('{ArrowRight}');
    expect(screen.getByRole('tab', { name: /^Open/ })).toHaveFocus();
    expect(await screen.findByText('1 to 10 of 22')).toBeVisible();
  });

  test('says how it is sorted', async () => {
    const { user } = await openPage();
    await user.click(await screen.findByRole('button', { name: 'Date' }));
    const header = () => screen.getByRole('columnheader', { name: 'Date' });
    await waitFor(() => expect(header()).toHaveAttribute('aria-sort', 'ascending'));
    await user.click(screen.getByRole('button', { name: 'Date' }));
    await waitFor(() => expect(header()).toHaveAttribute('aria-sort', 'descending'));
  });

  test('leaves columns out beside a panel and on a narrow screen', async () => {
    await openPage('?open=EV-20434');
    await findRow('EV-20434');
    expect(screen.queryByRole('columnheader', { name: 'Offer' })).toBeNull();
    setScreenWidth(1024);
    expect(screen.getByRole('columnheader', { name: 'Offer', hidden: true })).toBeVisible();
    expect(screen.queryByRole('columnheader', { name: 'Date', hidden: true })).toBeNull();
  });
});

describe('the panel from 1360px', () => {
  test('takes the focus, lets Tab leave to the table, and Escape closes it from there', async () => {
    setScreenWidth(1360);
    const { user } = await openPage();
    await user.click(await findRow('EV-20433'));
    const panel = screen.getByRole('complementary', { name: 'EV-20433' });
    expect(panel).toHaveFocus();
    await within(panel).findByRole('button', { name: 'Open a dialog' });
    await user.tab();
    expect(within(panel).getByRole('button', { name: 'Close record' })).toHaveFocus();
    await user.tab();
    await user.tab();
    expect(within(panel).getByRole('button', { name: 'Open a dialog' })).toHaveFocus();
    await user.tab();
    expect(screen.getByRole('main')).toContainElement(document.activeElement as HTMLElement);
    const search = screen.getByLabelText('Search');
    search.focus();
    expect(search).toHaveFocus();
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('complementary')).toBeNull());
    // The user was working in the table, so the focus is not moved.
    expect(search).toHaveFocus();
  });

  test('Escape in the panel returns the focus to the row', async () => {
    const { user } = await openPage();
    await user.click(await findRow('EV-20432'));
    await user.keyboard('{Escape}{Escape}');
    await waitFor(() => expect(screen.queryByRole('complementary')).toBeNull());
    expect(await findRow('EV-20432')).toHaveFocus();
  });
});

describe('the panel below 1360px', () => {
  test('keeps the focus inside, and Escape closes it', async () => {
    setScreenWidth(1359);
    const { user } = await openPage();
    await user.click(await findRow('EV-20433'));
    const panel = screen.getByRole('dialog', { name: 'EV-20433' });
    expect(panel).toHaveAttribute('aria-modal', 'true');
    expect(panel).toHaveFocus();
    const last = await within(panel).findByRole('button', { name: 'Open a dialog' });
    const first = within(panel).getByRole('button', { name: 'Close record' });
    await user.tab({ shift: true });
    expect(last).toHaveFocus();
    await user.tab();
    expect(first).toHaveFocus();
    await user.tab({ shift: true });
    expect(last).toHaveFocus();
    act(() => screen.getByLabelText('Search').focus());
    expect(panel).toHaveFocus();
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(await findRow('EV-20433')).toHaveFocus();
  });

  test('takes the focus when the window becomes narrow', async () => {
    const { user } = await openPage();
    await user.click(await findRow('EV-20433'));
    act(() => screen.getByLabelText('Search').focus());
    setScreenWidth(1024);
    expect(screen.getByRole('dialog', { name: 'EV-20433' })).toHaveFocus();
  });

  test.each([1024, 1440])('at %dpx a dialog over it closes first', async (width) => {
    setScreenWidth(width);
    const { user } = await openPage();
    await user.click(await findRow('EV-20433'));
    const opener = await screen.findByRole('button', { name: 'Open a dialog' });
    await user.click(opener);
    const dialog = screen.getByRole('dialog', { name: 'A dialog over a panel' });
    expect(dialog).toHaveFocus();
    for (let step = 0; step < 3; step += 1) {
      await user.tab();
      expect(dialog).toContainElement(document.activeElement as HTMLElement);
    }
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog', { name: 'A dialog over a panel' })).toBeNull();
    expect(opener).toHaveFocus();
    expect(screen.getByRole('heading', { name: 'EV-20433' })).toBeVisible();
  });
});
