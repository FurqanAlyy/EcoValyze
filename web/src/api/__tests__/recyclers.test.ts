import { getMyCompany, sendReplacement } from '@/api/company';
import { updateDatabase } from '@/api/mock/database';
import { getOverview } from '@/api/overview';
import { decideCompany, decideReplacement, getRecycler, getRecyclers } from '@/api/recyclers';
import { uploadDocument } from '@/api/uploads';
import { tokenStore } from '@/auth/tokenStore';
import type { CompanyDecision, Decision } from '@/types/recycler';

import { asAdmin } from '../../../test/admin';
import { files } from '../../../test/app';
import { readSaved } from '../../../test/storage';

let mockNow = 0;
jest.mock('@/api/mock/clock', () => ({
  clockReady: Promise.resolve(),
  getServerTime: () => mockNow,
}));
jest.mock('@/api/mock/server', () => ({
  ...jest.requireActual<object>('@/api/mock/server'),
  mockDelay: () => Promise.resolve(),
}));

const sutlej = 'REC-0019';
const chenab = 'REC-0011';
const reason = 'We cannot read this document.';
const query = { search: '', tab: 'all', filters: {}, page: 1 };
const find = (id: string) => readSaved().companies.find((company) => company.id === id)!;
const all = (decision: Decision): CompanyDecision['decisions'] => ({
  registration: decision,
  ntn: decision,
  environmental: decision,
});
const decide = (change: Partial<CompanyDecision>, id = sutlej) =>
  asAdmin(() =>
    decideCompany(id, {
      version: find(id).version,
      decisions: all('accept'),
      validUntil: '2027-12-31',
      ...change,
    }),
  );
const asRecycler = (accountId: string) => {
  tokenStore.save(accountId);
  return updateDatabase(({ sessions }) => sessions.push({ token: accountId, accountId }));
};
const send = async (details: Parameters<typeof sendReplacement>[1] | object, type: 'registration' | 'ntn' | 'environmental') => {
  const upload = await uploadDocument(files.pdf('new.pdf'), {
    signal: new AbortController().signal,
    onProgress: () => undefined,
  });
  if (!upload.ok) throw new Error('The upload failed.');
  return sendReplacement(type, { uploadId: upload.data.uploadId, ...details });
};

beforeEach(async () => {
  mockNow = new Date('2027-01-02T06:32:46Z').getTime();
  await updateDatabase(() => undefined);
});

test('only an admin gets an answer', async () => {
  await asRecycler('recycler-11');
  expect((await getRecyclers(query)).ok).toBe(false);
  expect((await getRecycler(chenab)).ok).toBe(false);
  expect(
    (await decideCompany(sutlej, { version: 1, decisions: all('accept'), validUntil: '2027-12-31' }))
      .ok,
  ).toBe(false);
  expect(
    (await decideReplacement(chenab, { version: 1, type: 'ntn', decision: 'accept' })).ok,
  ).toBe(false);
});

describe('a new company', () => {
  test('is approved with all three documents and a valid approval', async () => {
    expect(await decide({})).toEqual({ ok: true, data: { status: 'approved' } });
    expect(find(sutlej).documents.find(({ type }) => type === 'environmental')).toMatchObject({
      status: 'approved',
      expiresOn: '2027-12-31',
    });
    await asRecycler('recycler-19');
    const answer = await getMyCompany();
    expect(answer.ok && answer.data.status).toBe('approved');
  });

  test('the last day is still valid, in Pakistan time', async () => {
    mockNow = new Date('2027-01-02T18:59:59Z').getTime();
    expect((await decide({ validUntil: '2027-01-01' })).ok).toBe(false);
    mockNow += 1000;
    expect(await decide({ validUntil: '2027-01-02' })).toEqual({ ok: false, error: 'expired' });
    expect((await decide({ validUntil: '2027-01-03' })).ok).toBe(true);
  });

  test.each([undefined, '', 'soon', '2027-13-45'])('needs a real date, not %s', async (validUntil) => {
    expect(await decide({ validUntil })).toEqual({ ok: false, error: 'dateMissing' });
    expect(find(sutlej).status).toBe('pending');
  });

  test('one rejected document rejects it, with a reason the recycler sees', async () => {
    const decisions = { ...all('accept'), ntn: 'reject' as const };
    expect(await decide({ decisions, reason: 'short' })).toEqual({
      ok: false,
      error: 'reasonMissing',
    });
    expect(await decide({ decisions, reason })).toEqual({ ok: true, data: { status: 'rejected' } });
    await asRecycler('recycler-19');
    const answer = await getMyCompany();
    const text = JSON.stringify(answer);
    expect(text).toContain(reason);
    // A recycler does not see which admin it was.
    expect(text).not.toContain('Hina');
  });

  test('two admins: the second one is refused with the name of the first', async () => {
    const input = { version: 1, decisions: all('accept'), validUntil: '2027-12-31' };
    const answers = await Promise.all([
      asAdmin(() => decideCompany(sutlej, { ...input, version: find(sutlej).version })),
      asAdmin(() => decideCompany(sutlej, { ...input, version: find(sutlej).version }), 'EV-S001'),
    ]);
    expect(answers.filter(({ ok }) => ok)).toHaveLength(1);
    expect(answers[1]).toMatchObject({ ok: false, error: 'handled', by: 'Hina Tariq' });
  });
});

describe('a newer document', () => {
  const details = { companyName: 'Chenab Recycling', registrationNumber: '0099999' };
  const answer = (change: object, type: 'registration' | 'ntn' | 'environmental') =>
    asAdmin(() =>
      decideReplacement(chenab, {
        version: find(chenab).version,
        type,
        decision: 'accept',
        ...change,
      }),
    );

  test('shows old and new, and the old ones count until it is accepted', async () => {
    await asRecycler('recycler-11');
    await send(details, 'registration');
    const record = await asAdmin(() => getRecycler(chenab));
    expect(record.ok && record.data.name).toBe('Chenab Metal Recovery');
    expect(record.ok && record.data.documents[0]?.replacement?.changes).toEqual([
      { label: 'Registered name', from: 'Chenab Metal Recovery', to: 'Chenab Recycling' },
      { label: 'Registration number', from: '0076531', to: '0099999' },
    ]);
    expect((await answer({}, 'registration')).ok).toBe(true);
    expect(find(chenab)).toMatchObject({ name: 'Chenab Recycling', registrationNumber: '0099999' });
  });

  test('rejecting needs a reason and keeps the old details', async () => {
    await asRecycler('recycler-11');
    await send(details, 'registration');
    expect(await answer({ decision: 'reject' }, 'registration')).toEqual({
      ok: false,
      error: 'reasonMissing',
    });
    expect((await answer({ decision: 'reject', reason }, 'registration')).ok).toBe(true);
    expect(find(chenab)).toMatchObject({ name: 'Chenab Metal Recovery', status: 'approved' });
  });

  test('is refused when another company took the number since then', async () => {
    await asRecycler('recycler-11');
    await send({ ntn: '11112223' }, 'ntn');
    await updateDatabase(({ companies }) => {
      companies.find(({ id }) => id === 'REC-0008')!.ntn = '1111222-3';
    });
    expect(await answer({}, 'ntn')).toEqual({ ok: false, error: 'taken', field: 'ntn' });
    expect(find(chenab).ntn).toBe('3307142-8');
  });

  test('an environmental approval needs a date that is valid', async () => {
    await asRecycler('recycler-11');
    await send({}, 'environmental');
    expect(await answer({}, 'environmental')).toEqual({ ok: false, error: 'dateMissing' });
    expect(await answer({ validUntil: '2026-12-31' }, 'environmental')).toEqual({
      ok: false,
      error: 'expired',
    });
    expect((await answer({ validUntil: '2028-01-18' }, 'environmental')).ok).toBe(true);
  });

  test('a decision about an older version of it is refused', async () => {
    await asRecycler('recycler-11');
    await send({ ntn: '11112223' }, 'ntn');
    const { version } = find(chenab);
    await send({ ntn: '11112224' }, 'ntn');
    expect(await answer({ version }, 'ntn')).toMatchObject({ ok: false, error: 'handled' });
    expect(find(chenab).ntn).toBe('3307142-8');
  });
});

test('approvals that end within 30 days are flagged, also on Overview', async () => {
  const end = (day: string) =>
    updateDatabase(({ companies }) => {
      companies.forEach((company) =>
        company.documents.forEach((document) => {
          if (document.type === 'environmental' && company.status === 'approved') {
            document.expiresOn = company.id === chenab ? day : '2028-01-01';
          }
        }),
      );
    });
  const read = async () => {
    const answer = await asAdmin(() => getOverview());
    if (!answer.ok) throw new Error(answer.error);
    return answer.data.approvals;
  };
  await end('2027-02-02');
  expect(await read()).toMatchObject({ count: 0 });
  await end('2027-02-01');
  expect(await read()).toMatchObject({ count: 1, companyId: chenab, daysLeft: 30 });
  await end('2027-01-01');
  expect(await read()).toMatchObject({ count: 1, daysLeft: -1 });
});
