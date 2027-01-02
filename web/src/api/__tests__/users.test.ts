import { checkResetLink, requestPasswordReset, resetPassword, restoreSession } from '@/api/auth';
import { updateDatabase, type Database } from '@/api/mock/database';
import { assignAgent, getPickupDay } from '@/api/pickups';
import { activateAccount, addAgent, getUser, getUsers, resendInvitation, suspendAccount } from '@/api/users';
import { tokenStore } from '@/auth/tokenStore';
import type { NewAgentInput } from '@/types/user';

import { asAdmin } from '../../../test/admin';
import { people, samplePassword } from '../../../test/app';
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

const hina = 'EV-S003';
const asad = 'EV-S001';
const reason = 'They asked us to do this.';
const query = { search: '', tab: 'customers', filters: {}, page: 1 };
const agent: NewAgentInput = {
  fullName: 'Rabia  Anjum ',
  phone: '0301 7654321',
  email: ' Rabia@Ecovalyze.example',
  area: 'South Lahore',
};
const find = (id: string, database: Database = readSaved()) =>
  database.accounts.find((account) => account.id === id)!;
const read = async (id: string) => {
  const answer = await asAdmin(() => getUser(id));
  if (!answer.ok) throw new Error(answer.error);
  return answer.data;
};
const suspend = async (id: string, as: typeof hina | typeof asad = hina) =>
  asAdmin(() => suspendAccount(id, { version: find(id).version, reason }), as);
const activate = async (id: string) =>
  asAdmin(() => activateAccount(id, { version: find(id).version, reason }));
const links = (id: string) =>
  readSaved().resets.filter(({ accountId, expiresAt }) => accountId === id && expiresAt > mockNow);

beforeEach(async () => {
  mockNow = new Date('2027-01-02T06:32:46Z').getTime();
  await updateDatabase(() => undefined);
});

test('only an admin gets an answer', async () => {
  for (const accountId of ['recycler-11', 'EV-A118', 'EV-C1207']) {
    await updateDatabase(({ sessions }) => sessions.push({ token: accountId, accountId }));
    tokenStore.save(accountId);
    for (const request of [
      () => getUsers(query),
      () => getUser(asad),
      () => addAgent(agent),
      () => resendInvitation('EV-A124', { version: 1 }),
      () => suspendAccount(asad, { version: 1, reason }),
      () => activateAccount('EV-A104', { version: 1, reason }),
    ]) {
      expect((await request()).ok).toBe(false);
    }
  }
  tokenStore.clear();
  expect((await getUsers(query)).ok).toBe(false);
});

test('no answer has an IBAN or anything about a password', async () => {
  const ibans = readSaved().bankAccounts.map(({ iban }) => iban);
  expect(ibans.length).toBeGreaterThan(0);
  const answers: unknown[] = [];
  for (const tab of ['customers', 'agents', 'admins']) {
    answers.push(await asAdmin(() => getUsers({ ...query, tab })));
  }
  for (const { id, role } of readSaved().accounts) {
    if (role !== 'recycler') answers.push(await read(id));
  }
  const text = JSON.stringify(answers);
  ibans.forEach((iban) => expect(text).not.toContain(iban));
  expect(text).not.toMatch(/"(password|salt|hash|iban|token)"/i);
});

test('tabs, search and status work together', async () => {
  const list = async (change: object) => {
    const answer = await asAdmin(() => getUsers({ ...query, ...change }));
    if (!answer.ok) throw new Error(answer.error);
    return answer.data.rows.map(({ id }) => id);
  };
  // The newest first.
  expect((await list({})).slice(0, 3)).toEqual(['EV-C2041', 'EV-C2038', 'EV-C1984']);
  expect(await list({ tab: 'admins' })).toEqual([asad, hina, 'EV-S007']);
  expect(await list({ tab: 'agents', filters: { status: 'invited' } })).toEqual(['EV-A124']);
  expect(await list({ search: 'imran', filters: { status: 'suspended' } })).toEqual(['EV-C1902']);
  expect(await list({ search: 'EV-C1207' })).toEqual(['EV-C1207']);
});

describe('add an agent', () => {
  test('gets the next ID, is invited, and is active after setting a password', async () => {
    const answer = await asAdmin(() => addAgent(agent));
    expect(answer).toEqual({ ok: true, data: { id: 'EV-A125' } });
    expect(find('EV-A125')).toMatchObject({
      fullName: 'Rabia Anjum',
      email: 'rabia@ecovalyze.example',
      phone: '03017654321',
      invited: true,
    });
    const token = links('EV-A125')[0]!.token;
    expect(await checkResetLink(token)).toEqual({
      ok: true,
      data: { email: 'rabia@ecovalyze.example', isInvitation: true },
    });
    expect((await resetPassword({ resetToken: token, password: samplePassword })).ok).toBe(true);
    expect((await read('EV-A125')).status).toBe('active');
    expect(await checkResetLink(token)).toEqual({ ok: false, error: 'invitationEnded' });
  });

  test('the phone and email must be new, also those of a recycler', async () => {
    const { phone } = find('recycler-11');
    expect(
      await asAdmin(() => addAgent({ ...agent, phone, email: people.approved.toUpperCase() })),
    ).toEqual({ ok: false, error: 'taken', fields: ['phone', 'email'] });
    expect(await asAdmin(() => addAgent({ ...agent, phone: '12' }))).toEqual({
      ok: false,
      error: 'invalid',
    });
  });

  test('two admins at once get two IDs, and only one gets the email', async () => {
    const both = await Promise.all([
      asAdmin(() => addAgent(agent)),
      asAdmin(() => addAgent({ ...agent, phone: '03017654322', email: 'b@example.com' })),
      asAdmin(() => addAgent(agent), asad),
    ]);
    expect(both.map((answer) => (answer.ok ? answer.data.id : answer.error))).toEqual([
      'EV-A125',
      'EV-A126',
      'taken',
    ]);
  });
});

describe('invitation', () => {
  const resend = () =>
    asAdmin(() => resendInvitation('EV-A124', { version: find('EV-A124').version }));

  test('a new one ends the one before, and it works for 7 days', async () => {
    await resend();
    const first = links('EV-A124')[0]!.token;
    await resend();
    expect(links('EV-A124')).toHaveLength(1);
    expect(await checkResetLink(first)).toEqual({ ok: false, error: 'invitationEnded' });
    const second = links('EV-A124')[0]!.token;
    mockNow += 7 * 24 * 60 * 60 * 1000 - 1;
    expect((await checkResetLink(second)).ok).toBe(true);
    mockNow += 1;
    expect(await checkResetLink(second)).toEqual({ ok: false, error: 'invitationEnded' });
  });

  test('"forgot password" gives an invited agent no link', async () => {
    const before = links('EV-A124').length;
    await requestPasswordReset(find('EV-A124').email);
    expect(links('EV-A124')).toHaveLength(before);
  });

  test('an invited agent cannot receive a pickup', async () => {
    const day = await asAdmin(() => getPickupDay());
    expect(day.ok && day.data.agents.find(({ id }) => id === 'EV-A124')?.status).toBe('invited');
    const answer = await asAdmin(() =>
      assignAgent('EV-20408', { version: 1, agentId: 'EV-A124' }),
    );
    expect(answer.ok).toBe(false);
  });
});

describe('suspend', () => {
  test('ends every session at once and saves who, when and why', async () => {
    await updateDatabase(({ sessions }) =>
      sessions.push({ token: 'phone', accountId: 'EV-C1207' }, { token: 'web', accountId: 'EV-C1207' }),
    );
    expect(await suspend('EV-C1207')).toEqual({ ok: true, data: undefined });
    expect(readSaved().sessions.some(({ accountId }) => accountId === 'EV-C1207')).toBe(false);
    tokenStore.save('web');
    expect((await restoreSession()).ok).toBe(false);
    tokenStore.clear();
    const user = await read('EV-C1207');
    expect(user.suspension).toEqual({ reason, by: 'Hina Tariq', at: new Date(mockNow).toISOString() });
    expect(user.history[0]).toMatchObject({ title: 'Account suspended' });
  });

  test('not yourself, also not by calling the API', async () => {
    expect(await suspend(hina)).toEqual({ ok: false, error: 'ownAccount' });
    expect(find(hina).suspension).toBeUndefined();
  });

  test('two admins who suspend each other: one stays', async () => {
    const answers = await Promise.all([suspend(asad, hina), suspend(hina, asad)]);
    expect(answers.filter(({ ok }) => ok)).toHaveLength(1);
    expect([hina, asad].filter((id) => !find(id).suspension)).toHaveLength(1);
  });

  test('not an agent with an open pickup, on any day', async () => {
    expect((await read('EV-A118')).open.pickups.length).toBeGreaterThan(0);
    await updateDatabase(({ submissions }) => {
      submissions.forEach(({ pickup }) => {
        if (pickup?.agentId === 'EV-A118') pickup.date = '2027-02-20';
      });
    });
    expect(await suspend('EV-A118')).toEqual({ ok: false, error: 'hasPickups' });
    await updateDatabase(({ submissions }) => {
      submissions.forEach(({ pickup }) => {
        if (pickup?.agentId === 'EV-A118') pickup.agentId = 'EV-A121';
      });
    });
    expect((await suspend('EV-A118')).ok).toBe(true);
  });

  test('needs a reason of 10 characters without spaces around it', async () => {
    const send = (text: string) =>
      asAdmin(() => suspendAccount('EV-C1207', { version: find('EV-C1207').version, reason: text }));
    expect(await send('  short     ')).toEqual({ ok: false, error: 'reasonMissing' });
  });

  test('a recycler’s unpaid lots and a customer’s payouts are listed and stay', async () => {
    const owner = readSaved().submissions.find(({ reference }) => reference === 'EV-20417')!;
    const { id } = owner.customer;
    expect((await read(id)).open.payouts).toMatchObject([{ reference: 'EV-20417' }]);
    await suspend(id);
    expect((await read(id)).open.payouts).toMatchObject([{ reference: 'EV-20417' }]);
  });

  test('a later action of another admin is refused with their name', async () => {
    const { version } = find('EV-C1207');
    await asAdmin(() => suspendAccount('EV-C1207', { version, reason }), asad);
    expect(await asAdmin(() => suspendAccount('EV-C1207', { version, reason }))).toMatchObject({
      ok: false,
      error: 'handled',
      by: 'Asad Mehdi',
    });
  });
});

test('active again needs a reason, and an invited agent is invited again', async () => {
  const { version } = find('EV-A104');
  expect(await asAdmin(() => activateAccount('EV-A104', { version, reason: 'ok' }))).toEqual({
    ok: false,
    error: 'reasonMissing',
  });
  await activate('EV-A104');
  expect((await read('EV-A104')).status).toBe('active');
  await asAdmin(() => resendInvitation('EV-A124', { version: find('EV-A124').version }));
  await suspend('EV-A124');
  expect(links('EV-A124')).toHaveLength(0);
  await activate('EV-A124');
  expect(await read('EV-A124')).toMatchObject({ status: 'invited', invitationEndsAt: undefined });
});
