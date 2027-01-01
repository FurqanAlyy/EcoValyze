import { tokenStore } from '@/auth/tokenStore';
import type { Submission } from '@/types/submission';

import { getImpact } from '../impact';
import { calculateImpact } from '../mock/impact';
import { findSubmissionsOf, resetMockSubmissions } from '../mock/submissions';

async function unwrap<T>(result: Promise<{ ok: true; data: T } | { ok: false; error: string }>) {
  const value = await result;
  if (!value.ok) throw new Error(value.error);
  return value.data;
}
const logInAs = (name: string) => tokenStore.save(`mock-session:mock-${name}`);
const all = (account: string) => findSubmissionsOf(`mock-${account}`, new Date());

beforeEach(() => resetMockSubmissions());

test('gives the figures in the design for the four paid devices', async () => {
  await logInAs('consumer');
  expect(await unwrap(getImpact())).toMatchObject({
    deviceCount: 4,
    co2Kg: 61,
    waterLitres: 4200,
    hazardousKg: 0.9,
    devices: [
      { name: 'HP Pavilion 15', co2Kg: 24 },
      { name: 'Dell Inspiron 15', co2Kg: 22 },
      { name: 'Samsung Galaxy Tab A7', co2Kg: 9 },
      { name: 'Infinix Hot 10', co2Kg: 6 },
    ],
  });
});

test('only paid devices count', async () => {
  const submissions = all('statuses');
  const paid = submissions.filter(({ status }) => status === 'paid');
  expect(submissions.length).toBeGreaterThan(paid.length);
  const report = calculateImpact(submissions);
  expect(report.devices.map(({ submissionId }) => submissionId).sort()).toEqual(
    paid.map(({ id }) => id).sort(),
  );
  expect(calculateImpact(submissions.filter(({ status }) => status !== 'paid'))).toMatchObject({
    deviceCount: 0,
    co2Kg: 0,
    waterLitres: 0,
    hazardousKg: 0,
    devices: [],
  });
});

test('a device in the list twice counts once', () => {
  const submissions = all('consumer');
  expect(calculateImpact([...submissions, ...submissions])).toEqual(calculateImpact(submissions));
});

test('paid without a payment record does not count', () => {
  const paid = all('consumer').find(({ status }) => status === 'paid') as Submission;
  expect(calculateImpact([{ ...paid, payment: undefined }]).deviceCount).toBe(0);
});

test('the devices add up to the total, and every factor has a unit and a source', async () => {
  await logInAs('consumer');
  const { co2Kg, devices, factors } = await unwrap(getImpact());
  expect(devices.reduce((sum, device) => sum + device.co2Kg, 0)).toBe(co2Kg);
  for (const { unit, source } of factors) {
    expect(unit).toMatch(/per kg of device$/);
    expect(source).toBe('Sample value, not from a published source.');
  }
});

test('a user with nothing paid gets an empty report', async () => {
  await logInAs('empty');
  expect((await unwrap(getImpact())).deviceCount).toBe(0);
});
