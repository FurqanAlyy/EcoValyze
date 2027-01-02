import { getAuction, getAuctions, getLotDevices } from '@/api/auctions';
import { fillLot, setLotDay, startAuction } from '@/api/dev/demoWarehouse';
import { letOtherCompanyWin } from '@/api/dev/demoAuctions';
import {
  findReceivable,
  getDevice,
  getInventory,
  markChecked,
  receiveDevice,
} from '@/api/inventory';
import { getDevicesInLot, getLot, getLots, openSeal, sealLot } from '@/api/lots';
import { updateDatabase, type Database } from '@/api/mock/database';
import { addDevice, findDevices, getLotStage, toNewDevice } from '@/api/mock/warehouse';
import { getOverview } from '@/api/overview';
import { getPurchase } from '@/api/purchases';
import { tokenStore } from '@/auth/tokenStore';
import type { ReceiveInput } from '@/types/inventory';
import type { SealInput } from '@/types/lot';
import { parseKilograms } from '@/utils/weights';

import { readSaved } from '../../../test/storage';

/** 11:32 am in Lahore. */
let mockNow = 0;
const opened = new Date('2027-01-02T06:32:46Z').getTime();

jest.mock('@/api/mock/clock', () => ({
  clockReady: Promise.resolve(),
  getServerTime: () => mockNow,
}));
jest.mock('@/api/mock/server', () => ({
  ...jest.requireActual<object>('@/api/mock/server'),
  mockDelay: () => Promise.resolve(),
}));

const hina = 'admin-1';
const asad = 'admin-2';
const chenab = 'recycler-11';
/** It bought lots before. */
const indus = 'recycler-8';
const as = (account: string) => tokenStore.save(account);
const query = { search: '', tab: '', filters: {}, page: 1 };

const input = (change: Partial<ReceiveInput> = {}): ReceiveInput => ({
  requestId: 'form-1',
  condition: 'notWorking',
  weightGrams: 200,
  erasure: 'erased',
  ...change,
});
const addPhoto = (id = 'photo-1', name = 'photo.jpg') =>
  updateDatabase(({ uploads }) => {
    uploads.push({ id, file: { name, type: 'image/jpeg', size: 1000 } } as never);
  });
const findLot = (name: string, database: Database = readSaved()) => {
  const lot = database.lots.find((item) => item.lot === name);
  if (!lot) throw new Error(`${name} is missing.`);
  return lot;
};
const stageOf = (name: string) => getLotStage(readSaved(), findLot(name), mockNow);
const count = (name: string) => findDevices(readSaved(), name).length;

/** Only devices that were never submitted, so each one is new. */
const addPhones = (amount: number) =>
  updateDatabase((database) => {
    const sample = database.submissions.find(({ reference }) => reference === 'EV-20416')!;
    return Array.from({ length: amount }, (_, index) =>
      addDevice(
        database,
        {
          ...toNewDevice(sample),
          category: 'smartphone',
          reference: `EV-4${String(database.nextTag).padStart(4, '0')}${index}`,
          condition: 'damaged',
          weightGrams: 200,
          received: { adminId: hina, adminName: 'Hina Tariq', at: new Date(mockNow).toISOString() },
        },
        mockNow,
      ),
    );
  });

beforeEach(async () => {
  mockNow = opened;
  await updateDatabase(({ sessions }) => {
    [hina, asad, chenab, indus].forEach((id) => sessions.push({ token: id, accountId: id }));
  });
  as(hina);
});

describe('receiving', () => {
  test('gives the next tag, the lot and a history with who, what and when', async () => {
    expect(await findReceivable('ev 20416')).toMatchObject({
      ok: true,
      data: { reference: 'EV-20416', nextTag: 'WH-01284', agentCondition: 'notWorking' },
    });
    const answer = await receiveDevice('EV-20416', input());
    expect(answer).toMatchObject({ ok: true, data: { tag: 'WH-01284' } });
    const device = await getDevice('WH-01284');
    if (!device.ok) throw new Error(device.error);
    expect(device.data.flag).toBeUndefined();
    expect(device.data.history.map(({ title }) => title)).toEqual(
      expect.arrayContaining([
        'Submitted by the customer',
        'Offer accepted',
        'Collected and checked',
        'Received at the warehouse',
        'Data erased',
        'Tag assigned',
      ]),
    );
    expect(device.data.history).toContainEqual(
      expect.objectContaining({
        title: 'Received at the warehouse',
        by: 'Hina Tariq',
        at: new Date(mockNow).toISOString(),
      }),
    );
  });

  test('refuses each reference that cannot be received', async () => {
    const { submissions } = readSaved();
    const withStatus = (status: string) =>
      submissions.find((item) => item.status === status)!.reference;
    expect(await findReceivable('EV-99999')).toEqual({ ok: false, error: 'unknown' });
    for (const status of ['submitted', 'underReview', 'offerAccepted', 'pickupScheduled']) {
      const expected = { ok: false, error: 'notVerified', status };
      expect(await findReceivable(withStatus(status))).toEqual(expected);
      expect(await receiveDevice(withStatus(status), input())).toEqual(expected);
    }
    for (const status of ['declined', 'cancelled']) {
      const expected = { ok: false, error: 'ended', status };
      expect(await findReceivable(withStatus(status))).toEqual(expected);
      expect(await receiveDevice(withStatus(status), input())).toEqual(expected);
    }
    const device = readSaved().devices.find(({ reference }) => reference === 'EV-20415')!;
    const received = { ok: false, error: 'received', reference: 'EV-20415', tag: device.tag };
    expect(await findReceivable('EV-20415')).toMatchObject(received);
    expect(await findReceivable(device.tag)).toMatchObject(received);
    expect(await receiveDevice('EV-20415', input())).toMatchObject(received);
    expect(readSaved().nextTag).toBe(1284);
  });

  test('two admins at once never get the same tag, and one device is received once', async () => {
    await updateDatabase(({ submissions }) => {
      const other = submissions.find(({ reference }) => reference === 'EV-20417')!;
      Object.assign(other, { agentCondition: 'notWorking' });
      other.device.category = 'smartphone';
    });
    const send = (account: string, reference: string, requestId: string) => {
      as(account);
      return receiveDevice(reference, input({ requestId }));
    };
    const answers = await Promise.all([
      send(hina, 'EV-20416', 'a'),
      send(asad, 'EV-20417', 'b'),
      send(asad, 'EV-20416', 'c'),
    ]);
    expect(answers[0]).toMatchObject({ ok: true, data: { tag: 'WH-01284' } });
    expect(answers[1]).toMatchObject({ ok: true, data: { tag: 'WH-01285' } });
    expect(answers[2]).toMatchObject({ error: 'received', tag: 'WH-01284', by: 'Hina Tariq' });
    const tags = readSaved().devices.map(({ tag }) => tag);
    expect(new Set(tags).size).toBe(tags.length);
  });

  test('the same form sent twice, or again after a lost reply, receives it once', async () => {
    const sent = input();
    const before = readSaved().devices.length;
    const [first, second] = await Promise.all([
      receiveDevice('EV-20416', sent),
      receiveDevice('EV-20416', sent),
    ]);
    expect(first).toMatchObject({ ok: true });
    expect(second).toEqual(first);
    const history = readSaved().custody.length;
    expect(await receiveDevice('EV-20416', sent)).toEqual(first);
    expect(readSaved().devices).toHaveLength(before + 1);
    expect(readSaved().custody).toHaveLength(history);
  });

  test('another condition needs a note and a photo, is flagged, and never changes the price', async () => {
    const before = readSaved().submissions.find((item) => item.reference === 'EV-20416')!;
    const other = { condition: 'noDamage' as const };
    expect(await receiveDevice('EV-20416', input(other))).toMatchObject({ error: 'noteMissing' });
    const noted = { ...other, note: 'It starts after charging.' };
    expect(await receiveDevice('EV-20416', input(noted))).toMatchObject({ error: 'photoMissing' });
    await addPhoto('document', 'report.pdf');
    expect(
      await receiveDevice('EV-20416', input({ ...noted, uploadId: 'document' })),
    ).toMatchObject({ error: 'photoMissing' });
    await addPhoto();
    expect(await receiveDevice('EV-20416', input({ ...noted, uploadId: 'photo-1' }))).toMatchObject({
      ok: true,
    });
    expect(readSaved().submissions.find((item) => item.reference === 'EV-20416')).toEqual(before);
    expect(await getOverview()).toMatchObject({
      data: { flagged: { count: 1, tag: 'WH-01284' } },
    });

    as(asad);
    const history = readSaved().custody;
    expect(await markChecked('WH-01284')).toMatchObject({ ok: true });
    expect(await markChecked('WH-01284')).toMatchObject({ error: 'handled', by: 'Asad Mehdi' });
    expect(await getOverview()).toMatchObject({ data: { flagged: { count: 0 } } });
    // The earlier entries are still the same, and one was added.
    expect(readSaved().custody.slice(0, -1)).toEqual(history);
    expect(readSaved().custody.at(-1)).toMatchObject({
      title: 'Different condition checked',
      by: 'Asad Mehdi',
    });
  });

  test('refuses a weight that is not sensible for the kind of device', async () => {
    // A smartphone. 1880 is what a laptop weighs, and what 1.88 kg is in grams.
    for (const weightGrams of [0, -5, 79, 501, 1880, 200.5, NaN]) {
      expect(await receiveDevice('EV-20416', input({ weightGrams }))).toMatchObject({
        error: 'weightInvalid',
      });
    }
    expect(await receiveDevice('EV-20416', input({ weightGrams: 80 }))).toMatchObject({ ok: true });
    expect(parseKilograms('0,19')).toBe(190);
    expect(parseKilograms('1.880')).toBe(1880);
    for (const text of ['', '0', '-1', '1.8801', '1e3', 'abc']) {
      expect(parseKilograms(text)).toBeUndefined();
    }
  });
});

describe('lots', () => {
  test('the open lots match the design', async () => {
    const result = await getLots();
    if (!result.ok) throw new Error(result.error);
    const { ready, sealed, open } = result.data;
    expect(ready).toEqual([]);
    expect(sealed.map(({ lot }) => lot)).toEqual(['LOT-0018', 'LOT-0010']);
    expect(sealed[0]).toMatchObject({ deviceCount: 50, weightGrams: 9900, paid: 61800 });
    expect(Object.fromEntries(open.map((row) => [row.lot, [row.deviceCount, row.paid]]))).toEqual({
      'LOT-0019': [34, 41900],
      'LOT-0020': [14, 64400],
      'LOT-0021': [9, 17100],
    });
  });

  test('49 devices is open, 50 is ready, and number 51 starts a new lot', async () => {
    await addPhones(15);
    expect(count('LOT-0019')).toBe(49);
    expect(stageOf('LOT-0019')).toBe('open');
    await addPhones(1);
    expect(count('LOT-0019')).toBe(50);
    expect(stageOf('LOT-0019')).toBe('ready');
    const [next] = await addPhones(1);
    expect(next?.lot).toBe('LOT-0022');
    expect(count('LOT-0019')).toBe(50);
    expect(count('LOT-0022')).toBe(1);
  });

  test('the demo tool fills a lot to 49 and 50', async () => {
    await fillLot('LOT-0019', 49);
    expect([count('LOT-0019'), stageOf('LOT-0019')]).toEqual([49, 'open']);
    await fillLot('LOT-0019', 50);
    expect([count('LOT-0019'), stageOf('LOT-0019')]).toEqual([50, 'ready']);
    await fillLot('LOT-0019', 51);
    expect(count('LOT-0019')).toBe(50);
  });

  test('day 29 is open and day 30 is ready, from midnight in Pakistan', async () => {
    await setLotDay('LOT-0019', 29);
    expect(stageOf('LOT-0019')).toBe('open');
    // 11:59:59 pm in Lahore, which is 6:59:59 pm in UTC.
    mockNow = new Date('2027-01-02T18:59:59.999Z').getTime();
    expect(stageOf('LOT-0019')).toBe('open');
    mockNow += 1;
    expect(stageOf('LOT-0019')).toBe('ready');
    // It takes no more devices, also with 34.
    expect((await addPhones(1))[0]?.lot).toBe('LOT-0022');
    mockNow = opened;
    await setLotDay('LOT-0020', 30);
    expect(stageOf('LOT-0020')).toBe('ready');
  });

  test('an empty lot is never ready, and its days start with the first device', async () => {
    await updateDatabase((database) => {
      database.devices = database.devices.filter(({ lot }) => lot !== 'LOT-0019');
    });
    await setLotDay('LOT-0019', 40);
    expect(stageOf('LOT-0019')).toBe('open');
    expect((await addPhones(1))[0]?.lot).toBe('LOT-0019');
    expect(stageOf('LOT-0019')).toBe('open');
  });

  test('every device is in one lot, and every tag and reference is there once', async () => {
    await addPhones(20);
    const { devices, lots } = readSaved();
    for (const values of [devices.map((d) => d.tag), devices.map((d) => d.reference), lots.map((l) => l.lot)]) {
      expect(new Set(values).size).toBe(values.length);
    }
    const names = lots.map(({ lot }) => lot);
    expect(devices.every(({ lot }) => names.includes(lot))).toBe(true);
    const total = names.reduce((sum, name) => sum + count(name), 0);
    expect(total).toBe(devices.length);
  });

  test('the details are calculated, and only count what was really paid', async () => {
    const before = await getLot('LOT-0018');
    expect(before).toMatchObject({
      data: { paid: 61800, average: 1236, unpaid: { count: 0 }, weightGrams: 9900 },
    });
    if (!before.ok) throw new Error(before.error);
    const { noDamage, damaged, notWorking } = before.data.conditions;
    expect(noDamage + damaged + notWorking).toBe(50);

    await receiveDevice('EV-20416', input());
    const lot = readSaved().devices.at(-1)!.lot;
    const after = await getLot(lot);
    expect(after).toMatchObject({ data: { unpaid: { count: 1 } } });
    const list = await getDevicesInLot(lot, { ...query, search: 'WH-01284' });
    expect(list).toMatchObject({ data: { rows: [{ tag: 'WH-01284', isPaid: false }] } });
  });
});

describe('seal', () => {
  const seal = (change: Partial<SealInput> = {}): SealInput => ({
    version: findLot('LOT-0019').version,
    weightGrams: 10_000,
    sealNumber: 'S-0900',
    uploadIds: ['photo-1'],
    ...change,
  });
  const fill = async () => {
    await fillLot('LOT-0019', 50);
    // So the limit of 3% is exactly 300 grams.
    await updateDatabase(({ devices }) => {
      devices.forEach((device) => {
        if (device.lot === 'LOT-0019') device.weightGrams = 200;
      });
    });
    await addPhoto();
  };

  test('only a ready lot, with a weight, a number and a photo', async () => {
    await addPhoto();
    expect(await sealLot('LOT-0019', seal())).toMatchObject({ error: 'notReady' });
    await fill();
    expect(await sealLot('LOT-0019', seal({ weightGrams: 0 }))).toMatchObject({ error: 'weightInvalid' });
    expect(await sealLot('LOT-0019', seal({ sealNumber: ' - ' }))).toMatchObject({ error: 'sealMissing' });
    expect(await sealLot('LOT-0019', seal({ uploadIds: [] }))).toMatchObject({ error: 'photoMissing' });
    expect(findLot('LOT-0019').seals).toEqual([]);
    expect(await sealLot('LOT-0019', seal())).toMatchObject({ ok: true });
    expect(stageOf('LOT-0019')).toBe('sealed');
  });

  test('a difference of more than 3% needs a note', async () => {
    await fill();
    for (const weightGrams of [10_301, 9_699]) {
      expect(await sealLot('LOT-0019', seal({ weightGrams }))).toMatchObject({ error: 'noteMissing' });
    }
    expect(await sealLot('LOT-0019', seal({ weightGrams: 10_300 }))).toMatchObject({ ok: true });
    expect(await openSeal('LOT-0019', { version: findLot('LOT-0019').version, reason: 'Weighed wrongly.' })).toMatchObject({ ok: true });
    await addPhoto('photo-2');
    expect(
      await sealLot(
        'LOT-0019',
        seal({ weightGrams: 10_301, sealNumber: 'S-0901', uploadIds: ['photo-2'], note: 'Extra bags.' }),
      ),
    ).toMatchObject({ ok: true });
  });

  test('a number is used once, however it is written, also after it was opened', async () => {
    await fill();
    expect(await sealLot('LOT-0019', seal({ sealNumber: 's 0418' }))).toEqual({
      ok: false,
      error: 'sealUsed',
      lot: 'LOT-0018',
    });
    const { version } = findLot('LOT-0018');
    expect(await openSeal('LOT-0018', { version, reason: 'A photo is missing.' })).toMatchObject({ ok: true });
    expect(await sealLot('LOT-0019', seal({ sealNumber: 'S-0418' }))).toMatchObject({ error: 'sealUsed' });
  });

  test('two admins at once seal it once', async () => {
    await fill();
    await addPhoto('photo-2');
    const sent = seal();
    const first = sealLot('LOT-0019', sent);
    as(asad);
    const second = sealLot('LOT-0019', { ...sent, sealNumber: 'S-0901', uploadIds: ['photo-2'] });
    expect(await first).toMatchObject({ ok: true });
    expect(await second).toMatchObject({ error: 'handled', by: 'Hina Tariq' });
    expect(findLot('LOT-0019').seals).toHaveLength(1);
  });

  test('after sealing nothing is added or removed', async () => {
    await fill();
    await sealLot('LOT-0019', seal());
    const before = findDevices(readSaved(), 'LOT-0019');
    expect((await addPhones(1))[0]?.lot).toBe('LOT-0022');
    await fillLot('LOT-0019', 60);
    expect(findDevices(readSaved(), 'LOT-0019')).toEqual(before);
    // The days stop too.
    mockNow += 60 * 24 * 60 * 60 * 1000;
    expect(stageOf('LOT-0019')).toBe('sealed');
  });

  test('opening needs a reason, and is refused when it is scheduled, live or sold', async () => {
    const open = (name: string, reason = 'The count was wrong.') =>
      openSeal(name, { version: findLot(name).version, reason });
    expect(await open('LOT-0018', '   short   ')).toMatchObject({ error: 'reasonMissing' });
    const { auctions } = readSaved();
    const scheduled = auctions.find(({ lot }) => stageOf(lot) === 'scheduled')!.lot;
    const sold = auctions.find(({ lot }) => stageOf(lot) === 'sold')!.lot;
    for (const lot of [scheduled, sold, 'LOT-0012']) {
      expect(await open(lot)).toMatchObject({ error: 'inAuction' });
    }
    await startAuction('LOT-0018');
    expect(stageOf('LOT-0018')).toBe('live');
    expect(await open('LOT-0018')).toMatchObject({ error: 'inAuction' });
    expect(await open('LOT-0010')).toMatchObject({ ok: true });
    expect(await open('LOT-0010')).toMatchObject({ error: 'notSealed' });
  });
});

describe('recyclers', () => {
  test('a lot that was filled and sealed here is auctioned with the same devices and custody', async () => {
    await fillLot('LOT-0019', 50);
    await addPhoto();
    const expected = findDevices(readSaved(), 'LOT-0019');
    const weightGrams = expected.reduce((sum, device) => sum + device.weightGrams, 0);
    const { version } = findLot('LOT-0019');
    await sealLot('LOT-0019', { version, weightGrams, sealNumber: 'S-0900', uploadIds: ['photo-1'] });
    await startAuction('LOT-0019');
    as(chenab);
    expect(await getAuction('LOT-0019')).toMatchObject({
      ok: true,
      data: {
        weightKg: weightGrams / 1000,
        custody: { seal: 'S-0900', sealedAt: new Date(mockNow).toISOString() },
      },
    });
    const devices = await getLotDevices('LOT-0019');
    if (!devices.ok) throw new Error(devices.error);
    expect(devices.data).toEqual(
      expected.map(({ reference, model, condition }) => ({ reference, model, condition })),
    );
  });

  test('never see what customers were paid, or a name', async () => {
    await startAuction('LOT-0018');
    const database = readSaved();
    as(indus);
    const own = database.purchases.filter(({ companyId }) => companyId === 'REC-0008');
    const answers = JSON.stringify([
      await getAuctions({ ...query, tab: 'live' }),
      await getAuctions({ ...query, tab: 'past' }),
      await getAuction('LOT-0018'),
      await getLotDevices('LOT-0018'),
      ...(await Promise.all(own.map(({ lot }) => getPurchase(lot)))),
    ]);
    expect(own.length).toBeGreaterThan(0);
    const names = [
      ...database.submissions.map(({ customer }) => customer.name),
      'Hina Tariq',
      'Asad Mehdi',
    ];
    names.forEach((name) => expect(answers).not.toContain(name));
    for (const field of ['weightGrams', 'isPaid', 'history', 'flag', 'adminName', 'WH-0']) {
      expect(answers).not.toContain(field);
    }
    const devices = await getLotDevices('LOT-0018');
    if (!devices.ok) throw new Error(devices.error);
    devices.data.forEach((device) =>
      expect(Object.keys(device).sort()).toEqual(['condition', 'model', 'reference']),
    );
  });

  test('cannot use any part of the warehouse', async () => {
    as(chenab);
    const before = readSaved();
    const answers = [
      await getInventory(query),
      await getDevice('WH-01280'),
      await findReceivable('EV-20416'),
      await receiveDevice('EV-20416', input()),
      await markChecked('WH-01280'),
      await getLots(),
      await getLot('LOT-0018'),
      await getDevicesInLot('LOT-0018', query),
      await sealLot('LOT-0019', { version: 1, weightGrams: 1, sealNumber: 'S-1', uploadIds: [] }),
      await openSeal('LOT-0018', { version: 1, reason: 'I want to look inside.' }),
    ];
    answers.forEach((answer) => expect(answer).toEqual({ ok: false, error: 'notAllowed' }));
    expect(readSaved()).toEqual(before);
  });

  test('a new auction after all three were sold has new devices', async () => {
    as(chenab);
    for (const lot of ['LOT-0012', 'LOT-0013', 'LOT-0014']) await letOtherCompanyWin(lot);
    await getAuctions({ ...query, tab: 'live' });
    const { devices, auctions } = readSaved();
    expect(auctions.filter(({ lot }) => lot > 'LOT-0021').length).toBeGreaterThan(0);
    const references = devices.map(({ reference }) => reference);
    expect(new Set(references).size).toBe(references.length);
    const tags = devices.map(({ tag }) => tag);
    expect(new Set(tags).size).toBe(tags.length);
  });
});

describe('inventory', () => {
  test('searches by tag, reference, device and lot, and counts from the data', async () => {
    const ask = async (change: Partial<typeof query>) => {
      const result = await getInventory({ ...query, tab: 'warehouse', ...change });
      if (!result.ok) throw new Error(result.error);
      return result.data;
    };
    const all = await ask({});
    const database = readSaved();
    const handedOver = database.lots.filter(({ lot }) => stageOf(lot) === 'handedOver');
    const gone = handedOver.reduce((sum, { lot }) => sum + count(lot), 0);
    expect(all.inWarehouse).toBe(database.devices.length - gone);
    const [first] = all.rows;
    if (!first?.received) throw new Error('There is no device.');
    expect((await ask({ search: first.id })).rows).toMatchObject([{ id: first.id }]);
    expect((await ask({ search: first.reference })).rows).toMatchObject([{ id: first.id }]);
    expect((await ask({ search: 'LOT-0021' })).total).toBe(9);
    const named = await ask({ search: first.deviceName });
    expect(named.rows.every(({ deviceName }) => deviceName.includes(first.deviceName))).toBe(true);
    expect((await ask({ filters: { category: 'tablet', status: 'inWarehouse' } })).total).toBe(9);
    const agents = await ask({ tab: 'agents' });
    expect(agents.rows.every(({ status }) => status === 'withAgent')).toBe(true);
    expect(agents.total).toBeGreaterThan(0);
  });
});
