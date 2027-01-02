import { act, screen, waitFor, within } from '@testing-library/react';

import * as demo from '@/api/dev/demoAdmin';
import type { Database } from '@/api/mock/database';
import * as overview from '@/api/overview';
import * as payouts from '@/api/payouts';
import * as pickups from '@/api/pickups';
import * as submissions from '@/api/submissions';
import { logIn } from '@/api/auth';
import { tokenStore } from '@/auth/tokenStore';
import { formatPkr } from '@/utils/formatPkr';

import { changeInOtherTab, openAs, people } from '../../../test/app';
import { readSaved, setSaved } from '../../../test/storage';

jest.mock('@/api/mock/server', () => ({
  ...jest.requireActual<object>('@/api/mock/server'),
  mockDelay: () => Promise.resolve(),
}));

/** The open page reacts to a change, so React has to know that it comes from the test. */
const inAct =
  <Input extends unknown[], Answer>(request: (...input: Input) => Promise<Answer>) =>
  (...input: Input): Promise<Answer> =>
    act(async () => request(...input));
const clearAttention = inAct(demo.clearAttention);
const findOtherModel = inAct(demo.findOtherModel);
const makeTransferOverdue = inAct(demo.makeTransferOverdue);
const getOverview = inAct(overview.getOverview);
const getPickupDay = inAct(pickups.getPickupDay);
const assignAgent = inAct(pickups.assignAgent);
const askForLocation = inAct(pickups.askForLocation);
const saveLocation = inAct(pickups.saveLocation);
const getPayouts = inAct(payouts.getPayouts);
const getPayout = inAct(payouts.getPayout);
const showIban = inAct(payouts.showIban);
const recordPayment = inAct(payouts.recordPayment);
const getSubmissions = inAct(submissions.getSubmissions);
const getSubmission = inAct(submissions.getSubmission);
const getReviewPrice = inAct(submissions.getReviewPrice);
const sendOffer = inAct(submissions.sendOffer);
const askForPhotos = inAct(submissions.askForPhotos);
const declineSubmission = inAct(submissions.declineSubmission);
/** What another admin saves while this page still shows the old data. */
function changeUnnoticed(change: (database: Database) => void): void {
  const database = readSaved();
  change(database);
  setSaved(database);
}

const otherAdmin = 'asad.mehdi@ecovalyze.example';
const query = { search: '', tab: '', filters: {}, page: 1 };
const find = (reference: string, database: Database = readSaved()) => {
  const submission = database.submissions.find((item) => item.reference === reference);
  if (!submission) throw new Error(`${reference} is missing.`);
  return submission;
};
/** What Asad Mehdi does in another tab, while this page is not told yet or at once. */
const asOther = () => ({
  adminId: 'admin-2',
  adminName: 'Asad Mehdi',
  at: new Date().toISOString(),
});
const redmi = { modelId: 'redmi-9c', damage: [] };

describe('only admins', () => {
  const requests: [string, () => Promise<unknown>][] = [
    ['overview', getOverview],
    ['submissions', () => getSubmissions(query)],
    ['submission', () => getSubmission('EV-20424')],
    ['price', () => getReviewPrice('EV-20424', redmi)],
    ['offer', () => sendOffer('EV-20424', { version: 1, choice: redmi, shownAmount: 1128 })],
    ['photos', () => askForPhotos('EV-20424', { version: 1, reason: 'The photos are blurred.' })],
    ['decline', () => declineSubmission('EV-20424', { version: 1, reason: 'We do not buy it.' })],
    ['pickups', () => getPickupDay()],
    ['assign', () => assignAgent('EV-20408', { version: 1, agentId: 'agent-118' })],
    ['ask for a location', () => askForLocation('EV-20412', { version: 1 })],
    [
      'save a location',
      () => saveLocation('EV-20412', { version: 1, address: 'House 1', area: 'Township' }),
    ],
    ['payouts', () => getPayouts({ ...query, tab: 'ready' })],
    ['payout', () => getPayout('EV-20417')],
    ['IBAN', () => showIban('EV-20417', { accountVersion: 1 })],
    [
      'record',
      () =>
        recordPayment('EV-20417', { version: 1, accountVersion: 1, transferReference: 'EVT-1' }),
    ],
  ];

  test('the API refuses a recycler and a visitor, and changes nothing', async () => {
    await openAs(people.approved);
    const before = readSaved();
    for (const [, request] of requests) {
      expect(await request()).toEqual({ ok: false, error: 'notAllowed' });
    }
    tokenStore.clear();
    for (const [, request] of requests) {
      expect(await request()).toEqual({ ok: false, error: 'notAllowed' });
    }
    expect(readSaved()).toEqual(before);
  });

  test('a recycler cannot open an admin page', async () => {
    const app = await openAs(people.approved, '/admin/payouts');
    await waitFor(() => expect(app.getAddress()).toBe('/recycler/auctions'));
  });
});

describe('overview', () => {
  const getRow = (title: string) => {
    const row = screen.getByText(title).closest('li');
    if (!row) throw new Error(`${title} is not in the list.`);
    return within(row);
  };

  test('counts and links follow the data, also after a change in another tab', async () => {
    await openAs(people.admin);
    await screen.findByText('Devices for manual review');
    expect(getRow('Devices for manual review').getByText('3')).toBeVisible();
    expect(getRow('Devices for manual review').getByRole('link')).toHaveAttribute(
      'href',
      '/admin/submissions?tab=review&date=all',
    );
    expect(getRow('Payouts to send').getByText('2')).toBeVisible();
    expect(getRow('Payouts to send').getByText(/PKR 5,650/)).toBeVisible();
    expect(getRow('Recycler awaiting approval').getByText(/Sutlej Alloys/)).toBeVisible();
    expect(getRow('Bank transfer to verify').getByText(/PKR 96,000 from Indus/)).toBeVisible();
    expect(screen.getByText('2 of 11 collected')).toBeVisible();
    expect(screen.getByText('34 of 50')).toBeVisible();
    expect(screen.getByText('16 more smartphones fill this lot.')).toBeVisible();

    changeInOtherTab((database) => {
      find('EV-20420', database).offer = find('EV-20418', database).offer;
      find('EV-20416', database).status = 'paid';
      database.devices = database.devices.filter(({ tag }) => tag !== 'WH-01280');
    });
    expect(await screen.findByText('33 of 50')).toBeVisible();
    expect(getRow('Devices for manual review').getByText('2')).toBeVisible();
    expect(screen.getByRole('link', { name: 'Review 2 devices' })).toHaveAttribute(
      'href',
      '/admin/submissions?tab=review&date=all&open=EV-20422',
    );
    expect(getRow('Payout to send').getByText(/PKR 4,700/)).toBeVisible();
  });

  test('an overdue payment is the first one, and it can be empty', async () => {
    await openAs(people.admin);
    await screen.findByText('Devices for manual review');
    await makeTransferOverdue();
    await screen.findByText('Overdue payment');
    expect(screen.getAllByRole('listitem').find((item) => item.textContent?.includes('PKR'))).toHaveTextContent(
      '1Overdue paymentPKR 96,000 from Indus Recovery for LOT-0011Choose what to do',
    );
    await clearAttention();
    expect(await screen.findByText('Nothing needs your attention.')).toBeVisible();
    expect(screen.queryByRole('link', { name: /^Review/ })).not.toBeInTheDocument();
  });
});

describe('submissions', () => {
  test('every status can be found, and the next review is the oldest', async () => {
    const { user } = await openAs(people.admin, '/admin/submissions');
    expect(await screen.findByText('28 submissions, 3 waiting for review')).toBeVisible();
    const all = readSaved().submissions;
    const filter = screen.getByLabelText('Status');
    for (const option of within(filter).getAllByRole<HTMLOptionElement>('option').slice(1)) {
      await user.selectOptions(filter, option.value);
      const count = all.filter(({ status }) => status === option.value).length;
      expect(count).toBeGreaterThan(0);
      await screen.findByText(new RegExp(` of ${count}$`));
    }
    await user.selectOptions(filter, '');
    await user.type(screen.getByPlaceholderText('Reference, device or customer'), 'usman');
    expect(await screen.findByText('1 to 2 of 2')).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Review next device' }));
    expect(await screen.findByRole('heading', { name: 'EV-20420' })).toBeVisible();
  });

  test('other submissions are read-only, with their history', async () => {
    await openAs(people.admin, '/admin/submissions?open=EV-20400');
    expect(await screen.findByText('We do not buy this model yet.')).toBeVisible();
    const panel = screen.getByRole('complementary', { name: 'EV-20400' });
    expect(within(panel).getByText('Visit closed: different model')).toBeVisible();
    expect(within(panel).getByText(/Adeel Raza: The label under/)).toBeVisible();
    expect(within(panel).getByText('Submitted')).toBeVisible();
    expect(within(panel).queryByText('Send offer')).not.toBeInTheDocument();
  });
});

describe('review', () => {
  const openReview = async (reference = 'EV-20424') => {
    const app = await openAs(people.admin, `/admin/submissions?open=${reference}`);
    await screen.findByText('Price breakdown');
    return app;
  };
  const getPanel = () => within(screen.getByRole('complementary'));

  test('the API calculates the price from the model and the damage', async () => {
    const { user } = await openReview();
    // 1,558 − 180 − 40 − 310 − 120
    expect(getPanel().getByText('PKR 908')).toBeVisible();
    await user.click(screen.getByLabelText('Cracked screen'));
    expect(await getPanel().findByText('PKR 1,088')).toBeVisible();
    await user.click(screen.getByRole('combobox', { name: 'Confirmed model' }));
    await user.keyboard('a12{Enter}');
    // 1,900 − 40 − 310 − 120
    expect(await getPanel().findByText('PKR 1,430')).toBeVisible();
    expect(screen.queryByRole('spinbutton')).not.toBeInTheDocument();
    expect(getPanel().queryAllByRole('textbox')).toHaveLength(0);

    await user.click(screen.getByRole('button', { name: 'Send offer' }));
    const dialog = within(await screen.findByRole('dialog', { name: 'Send this offer?' }));
    expect(find('EV-20424').offer).toBeUndefined();
    await user.click(dialog.getByRole('button', { name: 'Send PKR 1,430' }));
    expect(await screen.findByText('Offer of PKR 1,430 sent to Usman Raza, EV-20424.')).toBeVisible();

    const saved = find('EV-20424');
    expect(saved.status).toBe('underReview');
    expect(saved.offer?.amount).toBe(1430);
    expect(saved.lastAction).toMatchObject({ adminName: 'Hina Tariq' });
    // The AI's answer stays beside the choice.
    expect(saved.reviews).toEqual([
      expect.objectContaining({
        adminName: 'Hina Tariq',
        model: expect.objectContaining({ name: 'Galaxy A12' }),
        damage: ['scratchedFrame'],
        suggestion: { model: expect.objectContaining({ name: 'Redmi 9C' }), confidence: 54 },
      }),
    ]);
    expect(saved.assessment?.suggestion?.model.name).toBe('Redmi 9C');
    expect(await screen.findByText('28 submissions, 2 waiting for review')).toBeVisible();
  });

  test('the API never takes a price from the page', async () => {
    await openReview();
    const choice = { modelId: 'redmi-9c', damage: [] };
    expect(
      await sendOffer('EV-20424', { version: 1, choice, shownAmount: 5000 }),
    ).toEqual({ ok: false, error: 'priceChanged' });
    expect(find('EV-20424').offer).toBeUndefined();
  });

  test.each([
    ['outdated', /rates are more than 7 days old/],
    ['missing', /no rate for this model/],
    ['low', /higher than the value of the materials/],
  ] as const)('without a valid price (%s) it says why, and no offer can be sent', async (rates, text) => {
    const { user } = await openReview();
    changeInOtherTab((database) => {
      database.rates = rates;
    });
    expect(await screen.findByText(text)).toBeVisible();
    const button = screen.getByRole('button', { name: 'Send offer' });
    expect(button).toHaveAttribute('aria-disabled', 'true');
    await user.click(button);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    const choice = { modelId: 'redmi-9c', damage: [] };
    expect((await sendOffer('EV-20424', { version: 1, choice, shownAmount: 1128 })).ok).toBe(false);
  });

  test.each([
    ['Ask for new photos', 'Ask for photos', 'underReview'],
    ['Cannot make an offer', 'Decline device', 'declined'],
  ] as const)('%s needs a reason and a confirmation', async (link, confirm, status) => {
    const { user } = await openReview();
    await user.click(screen.getByRole('button', { name: link }));
    await user.click(screen.getByRole('button', { name: 'Continue' }));
    expect(screen.getByText('Write a reason before you continue.')).toBeVisible();
    const field = screen.getByLabelText('Reason the customer will see');
    expect(field).toHaveFocus();
    await user.type(field, 'Too old');
    expect(screen.getByText('Write at least 10 characters.')).toBeVisible();
    await user.type(field, ' for our rates.');
    expect(screen.queryByText('Write at least 10 characters.')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Continue' }));
    const dialog = within(await screen.findByRole('dialog'));
    expect(dialog.getByText('Too old for our rates.')).toBeVisible();
    await user.click(dialog.getByRole('button', { name: confirm }));
    await waitFor(() => expect(find('EV-20424').version).toBe(2));
    const { photoRequest, declined, ...saved } = find('EV-20424');
    expect(saved.status).toBe(status);
    expect((photoRequest ?? declined)?.reason).toBe('Too old for our rates.');
    expect(await screen.findByText('28 submissions, 2 waiting for review')).toBeVisible();
  });

  test('the API refuses both without a reason', async () => {
    await openReview();
    const choice = { version: 1, reason: '   short  ' };
    const refused = { ok: false, error: 'reasonMissing' };
    expect(await askForPhotos('EV-20424', choice)).toEqual(refused);
    expect(await declineSubmission('EV-20424', choice)).toEqual(refused);
  });

  test('after a different model, the device stays with the customer and needs a new pickup', async () => {
    const { user } = await openAs(people.admin, '/admin/submissions');
    await screen.findByText('28 submissions, 3 waiting for review');
    await findOtherModel();
    await user.click(await screen.findByRole('button', { name: 'Open EV-20419' }));
    expect(await screen.findByText(/The device is still with the customer\./)).toBeVisible();
    expect(screen.queryByText(/Waiting with the customer/)).not.toBeInTheDocument();
    // 38 × (50 − 11) − 40 − 100 − 310 − 120
    expect(await getPanel().findByText('PKR 912')).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Send new offer' }));
    expect(screen.getByText(/It replaces the agreed PKR 1,400/)).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Send PKR 912' }));
    await screen.findByText('New offer of PKR 912 sent to Fatima Noor, EV-20419.');
    expect(find('EV-20419').pickup).toBeUndefined();
    expect(find('EV-20419').status).toBe('underReview');
  });

  test('when another admin is first, the second action is refused', async () => {
    const { user } = await openReview();
    await user.click(screen.getByRole('button', { name: 'Send offer' }));
    await screen.findByRole('dialog');
    // This tab was not told: the saved data is newer than the page.
    const stamp = asOther();
    changeUnnoticed((database) => {
      Object.assign(find('EV-20424', database), {
        status: 'declined',
        declined: { at: stamp.at, reason: 'We do not buy this model yet.', offer: 'none' },
        version: 2,
        lastAction: stamp,
      });
    });
    await user.click(screen.getByRole('button', { name: 'Send PKR 908' }));
    expect(await screen.findByText('This was already handled by Asad Mehdi.')).toBeVisible();
    expect(await screen.findByText('We do not buy this model yet.')).toBeVisible();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(find('EV-20424').offer).toBeUndefined();
    const choice = { modelId: 'redmi-9c', damage: [] };
    expect(await sendOffer('EV-20424', { version: 1, choice, shownAmount: 1128 })).toEqual({
      ok: false,
      error: 'handled',
      by: 'Asad Mehdi',
    });
  });
});

describe('pickups', () => {
  const openPickups = async (search = '') => {
    const app = await openAs(people.admin, `/admin/pickups${search}`);
    await screen.findByText('2 without an agent');
    return app;
  };

  test('those without an agent come first, and the API gives the order and the total', async () => {
    await openPickups();
    expect(screen.getByText(/11 pickups, 2 collected/)).toBeVisible();
    const buttons = screen.getAllByRole('button', { name: /^Open EV-/ });
    expect(buttons.slice(0, 2).map((button) => button.textContent)).toEqual(['EV-20408', 'EV-20407']);
    const day = await getPickupDay();
    if (!day.ok) throw new Error('The day did not load.');
    const bilal = day.data.groups.find(({ agentId }) => agentId === 'agent-118');
    expect(bilal?.stops.map(({ number }) => number)).toEqual([1, 2, 3, 4, 5, 6]);
    expect(bilal).toMatchObject({ left: 4, notOnRoute: 1 });
    expect(
      screen.getByText(`6 pickups, ${bilal?.kilometres} km, 1 not on the route`),
    ).toBeVisible();
  });

  test('an agent can be assigned, changed and removed', async () => {
    const { user } = await openPickups();
    await user.selectOptions(screen.getByLabelText('Agent for EV-20408'), 'agent-121');
    expect(await screen.findByText('1 without an agent')).toBeVisible();
    expect(find('EV-20408')).toMatchObject({
      pickup: { agentId: 'agent-121', agentName: 'Adeel Raza' },
      lastAction: { adminName: 'Hina Tariq' },
    });
    await user.selectOptions(screen.getByLabelText('Agent for EV-20408'), '');
    expect(await screen.findByText('2 without an agent')).toBeVisible();
    expect(find('EV-20408').pickup?.agentId).toBeUndefined();
  });

  test('not to a suspended or invited agent, and not once the check has started', async () => {
    await openPickups();
    const select = within(screen.getByLabelText('Agent for EV-20408'));
    expect(select.getByRole('option', { name: 'Naveed Akhtar, suspended' })).toBeDisabled();
    expect(select.getByRole('option', { name: 'Sadia Akram, invited' })).toBeDisabled();
    for (const agentId of ['agent-104', 'agent-124', 'customer-1207']) {
      expect(await assignAgent('EV-20408', { version: 1, agentId })).toEqual({
        ok: false,
        error: 'agentNotActive',
      });
    }
    changeInOtherTab((database) => {
      const { pickup } = find('EV-20418', database);
      if (pickup) pickup.verificationStartedAt = new Date().toISOString();
    });
    await waitFor(() =>
      expect(screen.queryByLabelText('Agent for EV-20418')).not.toBeInTheDocument(),
    );
    expect(await assignAgent('EV-20418', { version: 1, agentId: 'agent-121' })).toEqual({
      ok: false,
      error: 'started',
    });
    // Collected.
    expect(screen.queryByLabelText('Agent for EV-20417')).not.toBeInTheDocument();
  });

  test('a busy time window asks first', async () => {
    const { user } = await openPickups();
    for (const reference of ['EV-20408', 'EV-20407']) {
      await user.selectOptions(screen.getByLabelText(`Agent for ${reference}`), 'agent-118');
      await waitFor(() => expect(find(reference).pickup?.agentId).toBe('agent-118'));
    }
    await user.selectOptions(screen.getByLabelText('Agent for EV-20409'), 'agent-118');
    const dialog = within(await screen.findByRole('dialog'));
    expect(dialog.getByText(/Bilal Ahmed already has 3 stops left for 5–7 pm/)).toBeVisible();
    expect(find('EV-20409').pickup?.agentId).toBe('agent-121');
    await user.click(dialog.getByRole('button', { name: 'Assign anyway' }));
    await waitFor(() => expect(find('EV-20409').pickup?.agentId).toBe('agent-118'));
  });

  test('a missing location: ask the customer, or enter the address', async () => {
    const { user } = await openPickups('?open=EV-20412');
    await user.click(await screen.findByRole('button', { name: 'Ask customer for location' }));
    expect(await screen.findByText(/Request sent to Usman Tariq/)).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Enter address' }));
    const save = () => user.click(screen.getByRole('button', { name: 'Save address' }));
    await user.clear(screen.getByLabelText('Address from the customer'));
    await save();
    expect(screen.getByText('Enter the address the customer gave you.')).toBeVisible();
    await user.type(screen.getByLabelText('Address from the customer'), 'next to the park');
    await save();
    expect(await screen.findByText(/it has no house number either/)).toBeVisible();
    await user.click(await screen.findByRole('button', { name: 'Enter address' }));
    await user.clear(screen.getByLabelText('Address from the customer'));
    await user.type(screen.getByLabelText('Address from the customer'), 'House 12, Block 3');
    await save();
    await waitFor(() => expect(screen.queryByText('Location missing')).not.toBeInTheDocument());
    expect(find('EV-20412').pickup?.location).toBeTruthy();
  });

  test('another day, with the closed visits', async () => {
    const { user } = await openPickups();
    await user.click(screen.getByRole('button', { name: 'Previous day' }));
    expect(await screen.findByText('Closed visits (4)')).toBeVisible();
    for (const outcome of [
      'Customer not available',
      'No reply to the new price',
      'Different model',
      'New price declined',
    ]) {
      expect(screen.getByText(outcome)).toBeVisible();
    }
    await user.click(screen.getByRole('button', { name: 'Open closed visit EV-20404' }));
    expect(await screen.findByText(/Nobody opened the door/)).toBeVisible();
  });

  test('two admins who assign the same pickup: the second one is refused', async () => {
    const { user } = await openPickups();
    changeUnnoticed((database) => {
      Object.assign(find('EV-20408', database), { version: 2, lastAction: asOther() });
    });
    await user.selectOptions(screen.getByLabelText('Agent for EV-20408'), 'agent-118');
    expect(await screen.findByText('This was already handled by Asad Mehdi.')).toBeVisible();
    expect(find('EV-20408').pickup?.agentId).toBeUndefined();
  });
});

describe('payouts', () => {
  const openPayout = async (reference = 'EV-20417') => {
    const app = await openAs(people.admin, `/admin/payouts?open=${reference}`);
    await screen.findByText('Amount to pay');
    return app;
  };
  const iban = 'PK00 TEST 0000 0000 0000 7215';

  test('the IBAN is hidden, every view is recorded, and closing hides it again', async () => {
    const logs = (['log', 'info', 'warn', 'error'] as const).map((name) => jest.spyOn(console, name));
    const { user, getAddress } = await openPayout();
    const answers = JSON.stringify([
      await getPayouts({ ...query, tab: 'ready' }),
      await getPayout('EV-20417'),
      await getSubmission('EV-20417'),
      await getOverview(),
    ]);
    expect(answers).not.toMatch(/PK00/);
    expect(document.body).not.toHaveTextContent('PK00');
    expect(readSaved().ibanViews).toHaveLength(0);

    await user.click(screen.getByRole('button', { name: 'Show IBAN' }));
    expect(await screen.findByText(iban)).toBeVisible();
    expect(readSaved().ibanViews).toEqual([
      expect.objectContaining({ reference: 'EV-20417', adminName: 'Hina Tariq' }),
    ]);
    expect(within(screen.getByRole('table')).queryByText(/PK00/)).not.toBeInTheDocument();
    expect(getAddress()).not.toContain('PK00');
    await user.click(screen.getByRole('button', { name: 'Hide IBAN' }));
    expect(screen.queryByText(iban)).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Show IBAN' }));
    await screen.findByText(iban);
    expect(readSaved().ibanViews).toHaveLength(2);

    await user.click(screen.getByRole('button', { name: 'Close record' }));
    expect(document.body).not.toHaveTextContent('PK00');
    await user.click(screen.getByRole('button', { name: 'Open EV-20417' }));
    expect(await screen.findByRole('button', { name: 'Show IBAN' })).toBeVisible();
    expect(document.body).not.toHaveTextContent('PK00');
    for (const log of logs) {
      expect(JSON.stringify(log.mock.calls)).not.toContain('PK00');
      log.mockRestore();
    }
  });

  test('copying the IBAN is recorded too', async () => {
    const { user } = await openPayout();
    await user.click(screen.getByRole('button', { name: 'Copy IBAN' }));
    await waitFor(() => expect(readSaved().ibanViews).toHaveLength(1));
    expect(await navigator.clipboard.readText()).toBe(iban.replaceAll(' ', ''));
    expect(document.body).not.toHaveTextContent('PK00');
  });

  test('a reference is required, never used twice, and the payment is recorded once', async () => {
    const { user } = await openPayout();
    const record = () => user.click(screen.getByRole('button', { name: 'Record payment' }));
    await record();
    expect(screen.getByText('Enter the transfer reference from your bank.')).toBeVisible();
    const field = screen.getByLabelText('Transfer reference');
    await user.type(field, 'evt 771204');
    await record();
    await user.click(await screen.findByRole('button', { name: 'Record PKR 4,700' }));
    expect(await screen.findByText(/was already used for EV-20377, Ayesha Khan, on/)).toBeVisible();
    expect(field).toHaveFocus();
    expect(find('EV-20417').status).toBe('deviceVerified');

    await user.clear(field);
    await user.type(field, 'evt-800001');
    await record();
    expect(screen.getByText(/You cannot undo this/)).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Record PKR 4,700' }));
    expect(await screen.findByText('PKR 4,700 to Ali Hassan recorded, EVT-800001.')).toBeVisible();
    expect(find('EV-20417')).toMatchObject({
      status: 'paid',
      payment: {
        amount: 4700,
        transferReference: 'EVT-800001',
        accountLast4: '7215',
        by: { adminName: 'Hina Tariq' },
      },
    });
    for (const version of [1, 2]) {
      expect(
        await recordPayment('EV-20417', {
          version,
          accountVersion: 1,
          transferReference: 'EVT-800002',
        }),
      ).toEqual({ ok: false, error: 'handled', by: 'Hina Tariq' });
    }
    expect(find('EV-20417').payment?.transferReference).toBe('EVT-800001');
  });

  test('only verified devices, at the approved new price', async () => {
    await openPayout();
    for (const reference of ['EV-20418', 'EV-20424', 'EV-20414']) {
      expect(await getPayout(reference)).toEqual({ ok: false, error: 'notFound' });
      expect(
        (
          await recordPayment(reference, {
            version: 1,
            accountVersion: 1,
            transferReference: 'EVT-9',
          })
        ).ok,
      ).toBe(false);
      expect((await showIban(reference, { accountVersion: 1 })).ok).toBe(false);
    }
    changeInOtherTab((database) => {
      find('EV-20417', database).revisedOffer = { amount: 4100, decision: 'approved' };
    });
    expect(
      await screen.findByText('Matches the new price the customer approved at pickup.'),
    ).toBeVisible();
    expect(screen.getAllByText(formatPkr(4100)).length).toBeGreaterThan(0);
  });

  test('a changed account shows a warning and stops a payment for the old one', async () => {
    const { user } = await openPayout();
    await user.click(screen.getByRole('button', { name: 'Show IBAN' }));
    await screen.findByText(iban);
    changeInOtherTab((database) => {
      const account = database.bankAccounts.find(({ accountTitle }) => accountTitle === 'Ali Hassan');
      if (!account) throw new Error('The account is missing.');
      Object.assign(account, {
        iban: 'PK00TEST0000000000006022',
        version: 2,
        changedAt: new Date().toISOString(),
      });
    });
    expect(await screen.findByText(/The customer changed it on/)).toBeVisible();
    expect(screen.getByText(/changed their bank account while this was open/)).toBeVisible();
    expect(screen.queryByText(iban)).not.toBeInTheDocument();
    expect(
      await recordPayment('EV-20417', {
        version: 1,
        accountVersion: 1,
        transferReference: 'EVT-800001',
      }),
    ).toEqual({ ok: false, error: 'accountChanged' });
  });

  test('an old change has no warning', async () => {
    await openPayout();
    changeInOtherTab((database) => {
      const changedAt = new Date(Date.now() - 8 * 24 * 60 * 60 * 1000).toISOString();
      database.bankAccounts.forEach((account) => (account.changedAt = changedAt));
    });
    const payout = await getPayout('EV-20417');
    expect(payout.ok && payout.data.accountChangedAt).toBeUndefined();
  });

  test('paid ones are read-only', async () => {
    const { user } = await openAs(people.admin, '/admin/payouts?tab=paid');
    expect(await screen.findByText('EVT-778340')).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Open EV-20402' }));
    const panel = within(await screen.findByRole('complementary', { name: 'EV-20402' }));
    expect(await panel.findByText('•••• 1168')).toBeVisible();
    expect(panel.getByText('Asad Mehdi')).toBeVisible();
    expect(panel.queryByText('Show IBAN')).not.toBeInTheDocument();
    expect(panel.queryByText('Record payment')).not.toBeInTheDocument();
  });

  test('two admins at once: one pays, and the other sees who did it', async () => {
    await openPayout();
    const first = tokenStore.read();
    const pay = (transferReference: string) =>
      payouts.recordPayment('EV-20417', { version: 1, accountVersion: 1, transferReference });
    const answers = await act(async () => {
      const session = await logIn({ email: otherAdmin, password: 'Lahore2026' });
      if (!session.ok) throw new Error('Asad could not log in.');
      tokenStore.save(session.data.token);
      const other = pay('EVT-800001');
      tokenStore.save(first ?? '');
      return Promise.all([other, pay('EVT-800002')]);
    });
    expect(answers).toEqual([
      { ok: true, data: undefined },
      { ok: false, error: 'handled', by: 'Asad Mehdi' },
    ]);
    expect(await screen.findByText('This was already handled by Asad Mehdi.')).toBeVisible();
    expect(await screen.findByText('Amount paid')).toBeVisible();
  });
});

test('every sample IBAN is clearly fake', async () => {
  await openAs(people.admin);
  await screen.findByText('Needs your attention');
  const { bankAccounts } = readSaved();
  expect(bankAccounts.length).toBeGreaterThan(20);
  for (const { iban } of bankAccounts) expect(iban).toMatch(/^PK00TEST\d{16}$/);
});
