import { acceptPrice } from '@/api/auctions';
import { makeOverdue, setHoldsCardConfirmations } from '@/api/dev/demoPayments';
import { getDevice } from '@/api/inventory';
import { getInvoice, sendTransfer, startCardPayment } from '@/api/invoices';
import { getLot } from '@/api/lots';
import { updateDatabase } from '@/api/mock/database';
import { findDevices } from '@/api/mock/warehouse';
import { getPrintable, getPurchase } from '@/api/purchases';
import {
  addTransfer,
  cancelSale,
  correctTransfer,
  extendDeadline,
  getPaymentRecord,
  getRecyclerPayments,
  refuseTransfer,
  setNeedsRefund,
  verifyPayment,
} from '@/api/recyclerPayments';
import { getHandoverRecord, releaseLot, reportBrokenSeal, sealAgain } from '@/api/releases';
import { finishCheckout } from '@/api/sampleProvider';
import { tokenStore } from '@/auth/tokenStore';
import type { ReleaseInput, TransferRecord } from '@/types/recyclerPayment';

import { getRecord, receiveMoney, signature } from '../../../test/admin';
import { readSaved } from '../../../test/storage';

const openedAt = new Date('2027-01-02T06:32:46Z').getTime();
const day = 24 * 60 * 60 * 1000;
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
const sentNumber = 'TRF-7730418';
const as = (account: string) => tokenStore.save(account);
const inTab = <Answer>(account: string, run: () => Promise<Answer>) => {
  as(account);
  return run();
};
const addUpload = (uploadId: string, name: string, type: string) =>
  updateDatabase(({ uploads }) => {
    uploads.push({ id: uploadId, file: { name, type, size: 1000 } } as never);
  });
/** What the recycler does: it says that it sent the money. */
const send = async (transferReference = sentNumber) => {
  await addUpload('receipt-1', 'receipt.pdf', 'application/pdf');
  const answer = await inTab('recycler-11', () =>
    sendTransfer(id, { attemptId: crypto.randomUUID(), transferReference, uploadId: 'receipt-1' }),
  );
  as('admin-1');
  if (!answer.ok) throw new Error(answer.error);
};
const verify = async (transferId: string, note?: string, invoiceId = id) => {
  const { version } = await getRecord(invoiceId);
  const transferVersion = findTransfer(transferId).version;
  return verifyPayment(invoiceId, { version, transferId, transferVersion, note });
};
const findTransfer = (transferId: string) =>
  readSaved().transfers.find((item) => item.id === transferId)!;
const getTransfer = async (transferId: string) => {
  const answer = await getPaymentRecord(transferId);
  if (!answer.ok || answer.data.kind !== 'transfer') throw new Error('not found');
  return answer.data as TransferRecord;
};
const seen = async () => {
  const answer = await inTab('recycler-11', () => getInvoice(id));
  as('admin-1');
  if (!answer.ok) throw new Error(answer.error);
  return answer.data;
};
const pay = async () => {
  await send();
  const answer = await verify(await receiveMoney(id));
  if (!answer.ok) throw new Error(answer.error);
};
const release = async (change: Partial<ReleaseInput> = {}) => {
  const { version } = await getRecord(id);
  return releaseLot(id, {
    version,
    collectedBy: 'Junaid Akhtar',
    vehicle: 'leb-4827',
    date: '2027-01-02',
    isSealIntact: true,
    signature,
    ...change,
  });
};

beforeEach(async () => {
  mockNow = openedAt;
  await updateDatabase(({ sessions }) =>
    sessions.push(
      ...['admin-1', 'admin-2', 'recycler-11', 'recycler-8'].map((account) => ({
        token: account,
        accountId: account,
      })),
    ),
  );
  as('recycler-11');
  await acceptPrice('AUC-0012', 88000);
  as('admin-1');
});

describe('bank transfers', () => {
  const fields = {
    amount: 88000,
    sender: 'CHENAB METAL',
    reference: lot,
    bankNumber: 'TRF-900',
    receivedOn: '2027-01-02',
  };

  test.each([
    [{ amount: 0 }, 'amount'],
    [{ amount: NaN }, 'amount'],
    [{ sender: ' ' }, 'sender'],
    [{ reference: '' }, 'reference'],
    [{ bankNumber: '--' }, 'bankNumber'],
    [{ receivedOn: '' }, 'receivedOn'],
    [{ receivedOn: '2027-01-03' }, 'receivedOn'],
  ])('%o is refused', async (change, field) => {
    const answer = await addTransfer({ ...fields, ...change });
    expect('fields' in answer && Object.keys(answer.fields)).toEqual([field]);
  });

  test('a transaction number is used once, however it is typed', async () => {
    expect(await addTransfer(fields)).toMatchObject({ ok: true });
    const { length } = readSaved().transfers;
    expect(await addTransfer({ ...fields, bankNumber: 'trf 900' })).toMatchObject({
      ok: false,
      error: 'numberUsed',
      receivedOn: '2027-01-02',
    });
    expect(readSaved().transfers).toHaveLength(length);
  });

  test('two admins adding the same one: one is saved', async () => {
    const answers = await Promise.all([
      inTab('admin-1', () => addTransfer(fields)),
      inTab('admin-2', () => addTransfer(fields)),
    ]);
    expect(answers.filter(({ ok }) => ok)).toHaveLength(1);
  });

  test('can be corrected until it is matched, and keeps what it said before', async () => {
    const transferId = await receiveMoney(id, { amount: 80000 });
    const change = { ...fields, bankNumber: 'TRF-901', version: 1 };
    expect(await correctTransfer(transferId, change)).toMatchObject({ ok: true });
    expect(await getTransfer(transferId)).toMatchObject({
      amount: 88000,
      corrections: [{ by: 'Hina Tariq', before: { amount: 80000 } }],
    });
    await verify(transferId, 'The company told us by phone');
    expect(await correctTransfer(transferId, { ...change, version: 3 })).toMatchObject({
      error: 'handled',
    });
  });

  test('only for admins', async () => {
    as('recycler-11');
    const refused = { ok: false, error: 'notAllowed' };
    expect(await addTransfer(fields)).toEqual(refused);
    expect(await getPaymentRecord(id)).toEqual(refused);
    expect(
      await getRecyclerPayments({ search: '', tab: 'all', filters: {}, page: 1 }),
    ).toEqual(refused);
    expect(await cancelSale(id, { version: 1 })).toEqual(refused);
  });
});

describe('verifying', () => {
  test('an exact transfer pays the invoice, and the recycler sees it', async () => {
    await send();
    const transferId = await receiveMoney(id);
    expect(await verify(transferId)).toMatchObject({ ok: true });
    expect(await seen()).toMatchObject({ status: 'paid' });
    expect(JSON.stringify(await seen())).not.toContain('Hina');
    expect(findTransfer(transferId).invoiceId).toBe(id);
    expect(await getRecord(id)).toMatchObject({
      release: 'ready',
      paid: { by: 'Hina Tariq', transfer: { id: transferId } },
    });
  });

  test.each([87999, 88001, 44000])('PKR %d is never accepted, with a note neither', async (amount) => {
    await send();
    const transferId = await receiveMoney(id, { amount });
    expect(await verify(transferId, 'The rest comes tomorrow')).toEqual({
      ok: false,
      error: 'amountDiffers',
    });
    expect((await getRecord(id)).status).toBe('verifying');
  });

  test.each([
    ['reference', { reference: 'SCRAP' }],
    ['sender', { sender: 'KAMRAN SHEIKH' }],
    ['transfer number', { bankNumber: 'TRF-OTHER' }],
  ])('another %s needs a note', async (_, change) => {
    await send();
    const transferId = await receiveMoney(id, change);
    expect(await verify(transferId, '  ')).toMatchObject({ error: 'noteMissing' });
    expect(await verify(transferId, 'Confirmed by phone')).toMatchObject({ ok: true });
    expect((await getRecord(id)).paid?.note).toBe('Confirmed by phone');
  });

  test('one transfer pays one invoice', async () => {
    await send();
    const transferId = await receiveMoney(id);
    await verify(transferId);
    as('recycler-11');
    await updateDatabase(({ invoices }) => {
      const other = invoices.find((invoice) => invoice.id === 'INV-0011')!;
      other.amount = 88000;
    });
    as('admin-2');
    expect(await verify(transferId, 'Same company', 'INV-0011')).toEqual({
      ok: false,
      error: 'transferUsed',
      lot,
      by: 'Hina Tariq',
    });
    expect(
      readSaved().invoices.filter(({ payments }) =>
        payments.some((item) => item.method === 'bank' && item.transferId === transferId),
      ),
    ).toHaveLength(1);
  });

  test('two admins at once: it is verified once', async () => {
    await send();
    const transferId = await receiveMoney(id);
    const { version } = await getRecord(id);
    const both = { version, transferId, transferVersion: 1 };
    const answers = await Promise.all([
      inTab('admin-1', () => verifyPayment(id, both)),
      inTab('admin-2', () => verifyPayment(id, both)),
    ]);
    expect(answers[0]).toMatchObject({ ok: true });
    expect(answers[1]).toMatchObject({ ok: false, error: 'handled', by: 'Hina Tariq' });
    expect((await getRecord(id)).history.filter(({ title }) => title === 'Payment verified')).toHaveLength(1);
  });

  test('money can be matched before the company sends the details', async () => {
    expect(await verify(await receiveMoney(id))).toMatchObject({ ok: true });
    expect((await seen()).status).toBe('paid');
  });

  test('a card payment is never confirmed or refused by an admin', async () => {
    as('recycler-11');
    const card = await startCardPayment(id, 'attempt-1');
    if (!card.ok) throw new Error(card.error);
    await setHoldsCardConfirmations(true);
    await finishCheckout(card.data.address.split('/').at(-1)!, 'success');
    as('admin-1');
    expect((await getRecord(id)).status).toBe('confirming');
    expect(await verify(await receiveMoney(id))).toMatchObject({ error: 'notPayable' });
    const { version } = await getRecord(id);
    expect(await refuseTransfer(id, { version, reason: 'Not on the statement' })).toMatchObject({
      error: 'notWaiting',
    });
    expect((await getRecord(id)).status).toBe('confirming');
  });
});

describe('not accepted', () => {
  test('needs a reason that the recycler sees, and it can send the details again', async () => {
    await send();
    const { version } = await getRecord(id);
    expect(await refuseTransfer(id, { version, reason: 'no' })).toMatchObject({ error: 'reasonMissing' });
    const reason = 'The money has not reached our account';
    expect(await refuseTransfer(id, { version, reason })).toMatchObject({ ok: true });
    expect(JSON.stringify(await seen())).toContain(reason);
    expect(JSON.stringify(await seen())).not.toContain('Hina');
    expect((await seen()).status).toBe('refused');
    await send('TRF-7730500');
    expect((await seen()).status).toBe('verifying');
    expect(await verify(await receiveMoney(id))).toMatchObject({ ok: true });
  });
});

describe('overdue', () => {
  beforeEach(async () => {
    await makeOverdue(id);
    as('admin-1');
  });

  test('can be extended to one of the days, never on a Sunday', async () => {
    const { version, deadlines } = await getRecord(id);
    expect(deadlines).toEqual([
      '2027-01-04T12:00:00.000Z',
      '2027-01-05T12:00:00.000Z',
      '2027-01-06T12:00:00.000Z',
    ]);
    expect(await extendDeadline(id, { version, dueAt: '2027-06-01T12:00:00.000Z' })).toMatchObject({
      error: 'deadlineInvalid',
    });
    expect(await extendDeadline(id, { version, dueAt: deadlines[1]! })).toMatchObject({ ok: true });
    expect(await seen()).toMatchObject({ status: 'due', dueAt: deadlines[1] });
    expect(await extendDeadline(id, { version: version + 1, dueAt: deadlines[2]! })).toMatchObject({
      error: 'notOverdue',
    });
  });

  test('cancelling ends the invoice, and the lot is in Bulk lots with its seal', async () => {
    const before = await getLot(lot);
    const seals = readSaved().lots.find((item) => item.lot === lot)!.seals;
    const { version } = await getRecord(id);
    expect(await cancelSale(id, { version })).toMatchObject({ ok: true });
    expect((await seen()).status).toBe('cancelled');
    expect(await getRecord(id)).toMatchObject({
      release: 'cancelled',
      cancelled: { by: 'Hina Tariq' },
      canAuctionAgain: true,
    });
    expect(await getLot(lot)).toMatchObject({ data: { stage: 'sealed' } });
    expect(before).toMatchObject({ data: { stage: 'sold' } });
    expect(readSaved().lots.find((item) => item.lot === lot)!.seals).toEqual(seals);
    expect(await release()).toMatchObject({ error: 'locked', state: 'cancelled' });
  });

  test('cancelling is refused while a transfer waits to be checked', async () => {
    const transferId = await receiveMoney(id, { bankNumber: sentNumber });
    const { version } = await getRecord(id);
    expect(await cancelSale(id, { version })).toEqual({ ok: false, error: 'transferWaiting' });
    await send();
    const sent = await getRecord(id);
    expect(sent.status).toBe('verifying');
    expect(await cancelSale(id, { version: sent.version })).toEqual({ ok: false, error: 'beingChecked' });
    expect(await verify(transferId)).toMatchObject({ ok: true });
  });

  test('cancelling and verifying at once: one succeeds', async () => {
    const transferId = await receiveMoney(id, { reference: 'SCRAP' });
    const { version } = await getRecord(id);
    const answers = await Promise.all([
      inTab('admin-1', () => cancelSale(id, { version })),
      inTab('admin-2', () =>
        verifyPayment(id, { version, transferId, transferVersion: 1, note: 'Confirmed by phone' }),
      ),
    ]);
    expect(answers.filter(({ ok }) => ok)).toHaveLength(1);
    expect(findTransfer(transferId).invoiceId).toBeUndefined();
  });

  test('money that comes later needs a refund, and pays nothing', async () => {
    const { version } = await getRecord(id);
    await cancelSale(id, { version });
    const transferId = await receiveMoney(id);
    expect(await getTransfer(transferId)).toMatchObject({
      needsRefund: true,
      cancelledSale: { invoiceId: id, lot },
      matched: undefined,
    });
    expect((await getRecord(id)).lateTransfers).toMatchObject([{ id: transferId }]);
    expect(await verify(transferId)).toMatchObject({ error: 'notPayable' });
    const list = await getRecyclerPayments({ search: '', tab: 'transfers', filters: {}, page: 1 });
    expect(list).toMatchObject({ data: { refundCount: 1 } });
    expect(JSON.stringify(await getTransfer(transferId))).not.toMatch(/refunded|returned/i);
  });

  test('an admin can mark money and take the mark away', async () => {
    const transferId = await receiveMoney(id);
    expect(await setNeedsRefund(transferId, { version: 1, reason: 'no' })).toMatchObject({
      error: 'reasonMissing',
    });
    await setNeedsRefund(transferId, { version: 1, reason: 'The company paid twice' });
    expect(await verify(transferId)).toMatchObject({ error: 'transferNotWaiting' });
    await setNeedsRefund(transferId, { version: 2 });
    expect(await verify(transferId)).toMatchObject({ ok: true });
  });
});

describe('release', () => {
  test('locked until the payment is verified', async () => {
    expect(await release()).toEqual({ ok: false, error: 'locked', state: 'notPaid' });
    await send();
    expect(await release()).toEqual({ ok: false, error: 'locked', state: 'notVerified' });
    await makeOverdue(id);
    as('admin-1');
    expect(await release()).toMatchObject({ error: 'locked' });
    expect(readSaved().purchases.find(({ invoiceId }) => invoiceId === id)?.collected).toBeUndefined();
  });

  test.each<[Partial<ReleaseInput>, string]>([
    [{ collectedBy: ' ' }, 'collectedBy'],
    [{ vehicle: '4827' }, 'vehicle'],
    [{ date: '2027-01-03' }, 'date'],
    [{ date: '2027-01-01' }, 'date'],
    [{ date: '' }, 'date'],
    [{ isSealIntact: false }, 'isSealIntact'],
    [{ signature: '' }, 'signature'],
    [{ signature: 'M1 1 L2 2' }, 'signature'],
  ])('%o is refused', async (change, field) => {
    await pay();
    const answer = await release(change);
    expect('fields' in answer && Object.keys(answer.fields)).toEqual([field]);
    expect((await getRecord(id)).release).toBe('ready');
  });

  test('moves custody of every device, and makes the handover record', async () => {
    await pay();
    expect(await release()).toMatchObject({ ok: true });
    const devices = findDevices(readSaved(), lot);
    expect(devices.length).toBeGreaterThan(10);
    for (const { tag } of devices) {
      const device = await getDevice(tag);
      expect(JSON.stringify(device)).toContain('Handed over to a recycler');
    }
    const expected = {
      data: { kind: 'handover', lot, collected: { by: 'Junaid Akhtar', vehicle: 'LEB-4827', signature } },
    };
    expect(await getHandoverRecord(id)).toMatchObject(expected);
    as('recycler-11');
    expect(await getPurchase(lot)).toMatchObject({ data: { handover: 'collected' } });
    expect(await getPrintable(lot, 'handover')).toMatchObject(expected);
    expect(JSON.stringify(await getPrintable(lot, 'handover'))).not.toContain('Hina');
    as('recycler-8');
    expect(await getPrintable(lot, 'handover')).toMatchObject({ error: 'notFound' });
  });

  test('only once, also with two admins at the same time', async () => {
    await pay();
    const { version } = await getRecord(id);
    const input = {
      version,
      collectedBy: 'Junaid Akhtar',
      vehicle: 'LEB-4827',
      date: '2027-01-02',
      isSealIntact: true,
      signature,
    };
    const answers = await Promise.all([
      inTab('admin-1', () => releaseLot(id, input)),
      inTab('admin-2', () => releaseLot(id, { ...input, collectedBy: 'Somebody else' })),
    ]);
    expect(answers.map(({ ok }) => ok)).toEqual([true, false]);
    expect(answers[1]).toMatchObject({ error: 'handled', by: 'Hina Tariq' });
    expect(await release()).toMatchObject({ error: 'locked', state: 'collected' });
    expect((await getRecord(id)).collected?.by).toBe('Junaid Akhtar');
  });

  test('the day before is possible when it was paid then', async () => {
    await pay();
    mockNow += day;
    expect(await release({ date: '2027-01-02' })).toMatchObject({ ok: true });
    expect((await getRecord(id)).collected?.at.slice(0, 10)).toBe('2027-01-02');
  });
});

describe('broken seal', () => {
  const note = 'The seal was cut on one side';
  const report = async (change = {}) => {
    const { version } = await getRecord(id);
    return reportBrokenSeal(id, { version, note, uploadId: 'photo-1', ...change });
  };
  beforeEach(async () => {
    await pay();
    await addUpload('photo-1', 'broken.jpg', 'image/jpeg');
  });

  test('needs a note and a photo, and then locks the lot', async () => {
    expect(await report({ note: 'cut' })).toMatchObject({ error: 'noteMissing' });
    expect(await report({ uploadId: 'none' })).toMatchObject({ error: 'photoMissing' });
    expect(await report()).toMatchObject({ ok: true });
    expect(await getRecord(id)).toMatchObject({
      release: 'sealBroken',
      brokenSeal: { note, photoName: 'broken.jpg', by: 'Hina Tariq' },
    });
    expect(await release()).toEqual({ ok: false, error: 'locked', state: 'sealBroken' });
  });

  test('it is released after it was weighed and sealed again with a new number', async () => {
    const old = (await getRecord(id)).seal!;
    await report();
    await addUpload('photo-2', 'sealed.jpg', 'image/jpeg');
    const { version, expectedGrams } = await getRecord(id);
    const input = { version, weightGrams: expectedGrams, sealNumber: old, uploadIds: ['photo-2'] };
    expect(await sealAgain(id, input)).toMatchObject({ error: 'sealUsed' });
    expect(await sealAgain(id, { ...input, sealNumber: 'S-9001' })).toMatchObject({ ok: true });
    expect(await getRecord(id)).toMatchObject({ release: 'ready', seal: 'S-9001' });
    expect(await release()).toMatchObject({ ok: true });
    expect(await getHandoverRecord(id)).toMatchObject({ data: { seal: 'S-9001' } });
    as('recycler-11');
    expect(await getPrintable(lot, 'invoice')).toMatchObject({ data: { seal: old } });
  });
});
