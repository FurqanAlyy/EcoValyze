import { acceptPrice, getAuction, getAuctions } from '@/api/auctions';
import { getMyCompany } from '@/api/company';
import {
  confirmCard,
  makeOverdue,
  setHoldsCardConfirmations,
} from '@/api/dev/demoPayments';
import { closeCardPayment, getInvoice, sendTransfer, startCardPayment } from '@/api/invoices';
import { updateDatabase } from '@/api/mock/database';
import {
  getPrintable,
  getPurchase,
  getPurchases,
  sendDisposalDocument,
} from '@/api/purchases';
import { finishCheckout, getCheckout, type CheckoutOutcome } from '@/api/sampleProvider';
import { uploadDocument } from '@/api/uploads';
import { tokenStore } from '@/auth/tokenStore';

import {
  cancelSale,
  decideTransfer,
  extendDeadline,
  releaseLot,
} from '../../../test/admin';
import { files } from '../../../test/app';
import { readSaved } from '../../../test/storage';

const openedAt = new Date('2027-01-02T06:32:46Z').getTime();
/** Mon 4 Jan, 5 pm in Lahore. */
const dueAt = new Date('2027-01-04T12:00:00Z').getTime();
let mockNow = openedAt;
jest.mock('@/api/mock/clock', () => ({
  clockReady: Promise.resolve(),
  getServerTime: () => mockNow,
}));
jest.mock('@/api/mock/server', () => ({
  ...jest.requireActual<object>('@/api/mock/server'),
  mockDelay: () => Promise.resolve(),
}));

const id = 'INV-0012';
const lot = 'LOT-0012';
const chenab = 'recycler-11';
const indus = 'recycler-8';

const logInAs = async (accountId: string) => {
  await updateDatabase(({ sessions }) => sessions.push({ token: accountId, accountId }));
  tokenStore.save(accountId);
};
const read = async (invoiceId = id) => {
  const result = await getInvoice(invoiceId);
  if (!result.ok) throw new Error(result.error);
  return result.data;
};
const getStatus = async () => (await read()).status;
const find = (invoiceId = id) => readSaved().invoices.find((invoice) => invoice.id === invoiceId)!;
const upload = async () => {
  const result = await uploadDocument(files.pdf('receipt.pdf'), {
    signal: new AbortController().signal,
    onProgress: () => undefined,
  });
  if (!result.ok) throw new Error(result.error);
  return result.data.uploadId;
};
const transfer = async (transferReference = 'TRF-7730418', attemptId: string = crypto.randomUUID()) =>
  sendTransfer(id, { attemptId, transferReference, uploadId: await upload() });
const openCard = async (attemptId: string = crypto.randomUUID()) => {
  const result = await startCardPayment(id, attemptId);
  if (!result.ok) throw new Error(result.error);
  return result.data.address.split('/').at(-1)!;
};
const payByCard = async (outcome: CheckoutOutcome) => finishCheckout(await openCard(), outcome);
const ok = { ok: true, data: undefined };
const fails = (error: string) => ({ ok: false, error });

beforeEach(async () => {
  mockNow = openedAt;
  await logInAs(chenab);
  await acceptPrice(lot, 88000);
});

describe('states', () => {
  test('due, with the amount and deadline of the server', async () => {
    expect(await read()).toMatchObject({
      status: 'due',
      amount: 88000,
      dueAt: new Date(dueAt).toISOString(),
      nextChangeAt: new Date(dueAt).toISOString(),
      companyName: 'Chenab Metal Recovery',
    });
  });

  test('overdue from the exact deadline, and it can still be paid', async () => {
    mockNow = dueAt - 1;
    expect(await getStatus()).toBe('due');
    mockNow = dueAt;
    expect(await getStatus()).toBe('overdue');
    expect(await transfer()).toEqual(ok);
    expect(await getStatus()).toBe('verifying');
  });

  test('a transfer sent in time does not become overdue while it is checked', async () => {
    await transfer();
    mockNow = dueAt + 1;
    expect(await getStatus()).toBe('verifying');
    const company = await getMyCompany();
    expect(company).toMatchObject({ data: { blockedBy: undefined } });
  });

  test('awaiting, then paid', async () => {
    await transfer(' TRF-7730418 ');
    expect(await read()).toMatchObject({
      status: 'verifying',
      payment: { method: 'bank', transferReference: 'TRF-7730418', receiptName: 'receipt.pdf' },
    });
    await decideTransfer(id);
    expect(await read()).toMatchObject({ status: 'paid', handover: 'ready' });
  });

  test('not accepted, with the reason of the admin', async () => {
    await transfer();
    await decideTransfer(id, 'The receipt is for another amount.');
    expect(await read()).toMatchObject({
      status: 'refused',
      payment: { reason: 'The receipt is for another amount.' },
    });
    mockNow = dueAt;
    expect(await read()).toMatchObject({
      status: 'overdue',
      payment: { reason: 'The receipt is for another amount.' },
    });
  });

  test('failed card', async () => {
    expect(await payByCard('declined')).toEqual(ok);
    expect(await read()).toMatchObject({
      status: 'failed',
      payment: { method: 'card', reason: 'Declined by the card’s bank' },
    });
  });

  test('a card payment that was cancelled is due again', async () => {
    await payByCard('cancelled');
    expect(await read()).toMatchObject({ status: 'due', cardWasCancelled: true, payment: undefined });
  });

  test('extended to the first day that can be chosen, and the first deadline is kept', async () => {
    mockNow = dueAt;
    await extendDeadline(id);
    expect(await read()).toMatchObject({
      status: 'due',
      dueAt: '2027-01-06T12:00:00.000Z',
      firstDueAt: '2027-01-04T12:00:00.000Z',
    });
  });

  test('a cancelled sale cannot be paid', async () => {
    const session = await openCard();
    await cancelSale(id);
    expect(await getStatus()).toBe('due');
    await makeOverdue(id);
    await cancelSale(id);
    expect(await read()).toMatchObject({ status: 'cancelled', handover: 'none' });
    expect(await finishCheckout(session, 'success')).toEqual(fails('closed'));
    expect(await startCardPayment(id, 'new')).toEqual(fails('saleCancelled'));
    expect(await transfer()).toEqual(fails('saleCancelled'));
    expect(await getStatus()).toBe('cancelled');
    expect(await getAuction(lot)).toMatchObject({
      data: { state: { status: 'won', payment: { status: 'cancelled' } } },
    });
    const closed = await getAuctions({ search: '', tab: 'closed', filters: {}, page: 1 });
    expect(closed.ok && closed.data.rows[0]).toMatchObject({ lot, result: 'saleCancelled' });
  });

  test.each(['verifying', 'confirming', 'paid'] as const)(
    'a sale that is %s cannot be cancelled, made overdue or extended',
    async (status) => {
      await setHoldsCardConfirmations(true);
      if (status === 'confirming') await payByCard('success');
      else await transfer();
      if (status === 'paid') await decideTransfer(id);
      mockNow = dueAt + 1;
      const before = find();
      await makeOverdue(id);
      await extendDeadline(id);
      await cancelSale(id);
      expect(find()).toEqual(before);
      expect(await getStatus()).toBe(status);
    },
  );
});

describe('card', () => {
  test('is paid only when the provider confirms it', async () => {
    await payByCard('success');
    expect(await read()).toMatchObject({
      status: 'confirming',
      nextChangeAt: new Date(openedAt + 4000).toISOString(),
    });
    mockNow = openedAt + 3999;
    expect(await getStatus()).toBe('confirming');
    mockNow = openedAt + 4000;
    expect(await read()).toMatchObject({
      status: 'paid',
      payment: { method: 'card', decidedAt: new Date(openedAt + 4000).toISOString() },
    });
  });

  test('waits as long as the confirmation is held, and the lot is not released', async () => {
    await setHoldsCardConfirmations(true);
    await payByCard('success');
    mockNow = dueAt + 1;
    expect(await getStatus()).toBe('confirming');
    await releaseLot(id);
    expect(await getPurchase(lot)).toMatchObject({ data: { handover: 'afterPayment' } });
    await confirmCard(id);
    expect(await getStatus()).toBe('paid');
  });

  test('opening the page proves nothing', async () => {
    const session = await openCard();
    expect(await getCheckout(session)).toMatchObject({ data: { amount: 88000, isOpen: true } });
    expect(await getStatus()).toBe('due');
  });

  test('a page works once', async () => {
    const session = await openCard();
    const answers = await Promise.all([
      finishCheckout(session, 'success'),
      finishCheckout(session, 'success'),
    ]);
    expect(answers).toEqual([ok, fails('closed')]);
    expect(await finishCheckout('unknown', 'success')).toEqual(fails('notFound'));
  });
});

describe('never twice', () => {
  test('a double click on card opens one payment', async () => {
    const [first, second] = await Promise.all([openCard('a'), openCard('a')]);
    expect(first).toBe(second);
    // Another tab gets the same page too.
    expect(await openCard('b')).toBe(first);
    expect(find().payments).toHaveLength(1);
  });

  test('a repeated transfer after a lost answer is one payment', async () => {
    const input = { attemptId: 'a', transferReference: 'TRF-1', uploadId: await upload() };
    expect(await sendTransfer(id, input)).toEqual(ok);
    expect(await sendTransfer(id, input)).toEqual(ok);
    await decideTransfer(id);
    expect(await sendTransfer(id, input)).toEqual(ok);
    expect(find().payments).toHaveLength(1);
  });

  test('a transfer and a card payment at once: only one counts', async () => {
    const session = await openCard();
    const uploadId = await upload();
    const answers = await Promise.all([
      finishCheckout(session, 'success'),
      sendTransfer(id, { attemptId: 'b', transferReference: 'TRF-2', uploadId }),
    ]);
    expect(answers).toEqual([ok, fails('beingChecked')]);
    expect(find().payments).toHaveLength(1);
  });

  test('a transfer closes the card page that is still open', async () => {
    const session = await openCard();
    await transfer();
    expect(await finishCheckout(session, 'success')).toEqual(fails('closed'));
    expect(await getStatus()).toBe('verifying');
  });

  test('card is locked while a transfer is checked, and bank while a card is confirmed', async () => {
    await transfer();
    expect(await startCardPayment(id, 'x')).toEqual(fails('beingChecked'));
    await decideTransfer(id, 'It is not in our account.');
    await setHoldsCardConfirmations(true);
    await payByCard('success');
    expect(await transfer('TRF-3')).toEqual(fails('beingChecked'));
    expect(await closeCardPayment(id)).toEqual(fails('beingChecked'));
  });

  test('a paid invoice takes no other payment', async () => {
    await transfer();
    await decideTransfer(id);
    expect(await startCardPayment(id, 'x')).toEqual(fails('alreadyPaid'));
    expect(await transfer('TRF-4')).toEqual(fails('alreadyPaid'));
    // The admin cannot refuse it afterwards either.
    await decideTransfer(id, 'Too late for this.');
    expect(await getStatus()).toBe('paid');
  });
});

describe('transfer reference', () => {
  test.each(['TRF-772233', 'trf 772233', 'TRF772233'])(
    '%s was used by this company before',
    async (reference) => {
      expect(find('INV-0009').payments[0]).toMatchObject({ transferReference: 'TRF-772233' });
      expect(await transfer(reference)).toEqual(fails('referenceUsed'));
      expect(find().payments).toEqual([]);
    },
  );

  test('used by another company', async () => {
    const other = find('INV-0011').payments[0];
    const reference = other?.method === 'bank' ? other.transferReference : '';
    expect(await transfer(reference)).toEqual(fails('referenceUsed'));
  });

  test('a refused one can be sent again, for the same invoice only', async () => {
    await transfer();
    await decideTransfer(id, 'We cannot read the receipt.');
    expect(await transfer()).toEqual(ok);
    await decideTransfer(id, 'We cannot read the receipt.');
    await logInAs(indus);
    await acceptPrice('LOT-0013', 164000);
    const input = { attemptId: 'i', transferReference: 'TRF-7730418', uploadId: await upload() };
    expect(await sendTransfer('INV-0013', input)).toEqual(fails('referenceUsed'));
  });

  test('an empty reference or an unknown receipt is refused', async () => {
    expect(await transfer(' - ')).toEqual(fails('referenceInvalid'));
    const input = { attemptId: 'a', transferReference: 'TRF-5', uploadId: 'unknown' };
    expect(await sendTransfer(id, input)).toEqual(fails('uploadMissing'));
  });
});

test('another company finds nothing', async () => {
  const uploadId = await upload();
  await logInAs(indus);
  const notFound = fails('notFound');
  expect(await getInvoice(id)).toEqual(notFound);
  expect(await getInvoice('INV-9999')).toEqual(notFound);
  expect(await startCardPayment(id, 'x')).toEqual(notFound);
  expect(await closeCardPayment(id)).toEqual(notFound);
  const input = { attemptId: 'a', transferReference: 'TRF-6', uploadId };
  expect(await sendTransfer(id, input)).toEqual(notFound);
  expect(await getPurchase(lot)).toEqual(notFound);
  expect(await getPrintable(lot, 'invoice')).toEqual(notFound);
  expect(await sendDisposalDocument('LOT-0008', uploadId)).toEqual(notFound);
  await logInAs('EV-S003');
  expect(await getInvoice(id)).toEqual(fails('notAllowed'));
});

describe('handover', () => {
  const getHandover = async () => {
    const result = await getPurchase(lot);
    return result.ok ? result.data.handover : result.error;
  };

  test('every step needs the one before', async () => {
    const uploadId = await upload();
    await releaseLot(id);
    expect(await getHandover()).toBe('afterPayment');
    await transfer();
    await releaseLot(id);
    expect(await getHandover()).toBe('afterPayment');
    await decideTransfer(id);
    expect(await getHandover()).toBe('ready');
    expect(await sendDisposalDocument(lot, uploadId)).toEqual(fails('notCollected'));
    await releaseLot(id);
    expect(await getHandover()).toBe('collected');
    expect(await sendDisposalDocument(lot, 'unknown')).toEqual(fails('uploadMissing'));
    expect(await sendDisposalDocument(lot, uploadId)).toEqual(ok);
    expect(await getHandover()).toBe('recycled');
    const { disposal } = readSaved().purchases.find((purchase) => purchase.lot === lot)!;
    expect(disposal?.file).toEqual({ name: 'receipt.pdf', type: 'application/pdf', size: 15 });
    // Again, such as after a lost answer.
    expect(await sendDisposalDocument(lot, uploadId)).toEqual(ok);
  });

  test('a document exists only after its step', async () => {
    const getKinds = async () => {
      const answers = await Promise.all(
        (['invoice', 'receipt', 'handover'] as const).map((kind) => getPrintable(lot, kind)),
      );
      return answers.map((answer) => (answer.ok ? 'ok' : answer.error));
    };
    expect(await getKinds()).toEqual(['ok', 'notReady', 'notReady']);
    await transfer();
    expect(await getKinds()).toEqual(['ok', 'notReady', 'notReady']);
    await decideTransfer(id);
    expect(await getKinds()).toEqual(['ok', 'ok', 'notReady']);
    await releaseLot(id);
    expect(await getKinds()).toEqual(['ok', 'ok', 'ok']);
  });
});

describe('purchases', () => {
  const ask = async (query: { search?: string; filters?: Record<string, string> } = {}) => {
    const result = await getPurchases({ search: '', tab: '', filters: {}, page: 1, ...query });
    if (!result.ok) throw new Error(result.error);
    return result.data;
  };
  const lots = async (...input: Parameters<typeof ask>) =>
    (await ask(...input)).rows.map((row) => Number(row.lot.slice(4)));

  test('has the lots of the design, in their order', async () => {
    expect(await lots()).toEqual([12, 9, 8, 6, 4, 2]);
    expect(await ask()).toMatchObject({
      lotCount: 6,
      dueCount: 1,
      nextPayment: { invoiceId: id, amount: 88000 },
    });
    expect((await ask()).rows.map(({ handover }) => handover)).toEqual([
      'afterPayment',
      'ready',
      'collected',
      'recycled',
      'recycled',
      'recycled',
    ]);
  });

  test('filters by payment and handover, and searches', async () => {
    expect(await lots({ filters: { payment: 'due' } })).toEqual([12]);
    expect(await lots({ filters: { handover: 'recycled' } })).toEqual([6, 4, 2]);
    expect(await lots({ filters: { payment: 'paid', handover: 'ready' } })).toEqual([9]);
    expect(await lots({ search: '0008' })).toEqual([8]);
    await transfer();
    await decideTransfer(id, 'It is not in our account.');
    expect(await lots({ filters: { payment: 'failed' } })).toEqual([12]);
  });

  test('says nothing about customers', async () => {
    const texts = JSON.stringify([
      await ask(),
      await getPurchase('LOT-0006'),
      await getPrintable('LOT-0006', 'handover'),
    ]);
    expect(texts).not.toMatch(/customer|Ayesha|offer|pricePaid/i);
  });
});
