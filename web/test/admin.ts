// What an admin does, for tests about the other side. Everything goes through the real admin APIs.
import { getAdminAuctions, saveAuction, stopAuction as stop } from '@/api/adminAuctions';
import { updateDatabase } from '@/api/mock/database';
import { getServerTime } from '@/api/mock/clock';
import {
  addTransfer,
  cancelSale as cancel,
  extendDeadline as extend,
  getPaymentRecord,
  refuseTransfer,
  verifyPayment,
} from '@/api/recyclerPayments';
import { decideCompany, decideReplacement as decideNew, getRecycler } from '@/api/recyclers';
import { releaseLot as release } from '@/api/releases';
import { getDay } from '@/api/mock/dates';
import { tokenStore } from '@/auth/tokenStore';
import type { DocumentType } from '@/types/company';
import type { PaymentRecord } from '@/types/recyclerPayment';
import { toIsoDate } from '@/utils/pakistanTime';

import { readSaved } from './storage';

export const signature = 'M10 50 L40 20 L70 80 L110 30 L150 70 L190 40 L230 60';

/** An API reads the token when it is called, so the own one is back at once. */
export async function asAdmin<Answer>(
  run: () => Promise<Answer>,
  accountId: 'EV-S003' | 'EV-S001' = 'EV-S003',
): Promise<Answer> {
  await updateDatabase(({ sessions }) => {
    if (sessions.every(({ token }) => token !== `test-${accountId}`)) {
      sessions.push({ token: `test-${accountId}`, accountId });
    }
  });
  const own = tokenStore.read();
  tokenStore.save(`test-${accountId}`);
  const answer = run();
  if (own) tokenStore.save(own);
  else tokenStore.clear();
  return answer;
}

export async function getRecord(id: string): Promise<PaymentRecord> {
  const answer = await asAdmin(() => getPaymentRecord(id));
  if (!answer.ok || answer.data.kind !== 'invoice') throw new Error(`${id} was not found.`);
  return answer.data;
}

let bankNumber = 0;

/** Money for that invoice reaches the bank account, exactly as it should. */
export async function receiveMoney(
  id: string,
  change: Partial<Parameters<typeof addTransfer>[0]> = {},
): Promise<string> {
  const { amount, companyName, reference, sent } = await getRecord(id);
  bankNumber += 1;
  const answer = await asAdmin(() =>
    addTransfer({
      amount,
      sender: companyName,
      reference,
      bankNumber: sent?.transferReference ?? `BANK-${bankNumber}`,
      receivedOn: toIsoDate(new Date(getServerTime())),
      ...change,
    }),
  );
  if (!answer.ok) throw new Error(answer.error);
  return answer.data.id;
}

/** With a reason, the transfer is not accepted. Does nothing when the rules do not allow it. */
export async function decideTransfer(id: string, reason?: string): Promise<void> {
  const { version, status } = await getRecord(id);
  if (reason) {
    await asAdmin(() => refuseTransfer(id, { version, reason }));
    return;
  }
  if (status !== 'verifying') return;
  const transferId = await receiveMoney(id);
  const answer = await asAdmin(() =>
    verifyPayment(id, { version, transferId, transferVersion: 1 }),
  );
  if (!answer.ok) throw new Error(answer.error);
}

export async function releaseLot(id: string) {
  const { version } = await getRecord(id);
  return asAdmin(() =>
    release(id, {
      version,
      collectedBy: 'Junaid Akhtar',
      vehicle: 'LEB-4827',
      date: toIsoDate(new Date(getServerTime())),
      isSealIntact: true,
      signature,
    }),
  );
}

export async function extendDeadline(id: string) {
  const { version, deadlines } = await getRecord(id);
  return asAdmin(() => extend(id, { version, dueAt: deadlines[0] ?? '' }));
}

export async function cancelSale(id: string) {
  const { version } = await getRecord(id);
  return asAdmin(() => cancel(id, { version }));
}

export async function stopAuction(lot: string, reason: string) {
  const { auctions } = readSaved();
  const id = auctions.findLast((auction) => auction.lot === lot)?.id ?? '';
  return asAdmin(() => stop(id, { reason }));
}

const minute = 60 * 1000;

/** Creates and schedules one with the admin API, and then moves its start to now. */
export async function startAuction(lot: string): Promise<string> {
  const now = getServerTime();
  const answer = await asAdmin(() =>
    saveAuction(
      {
        lot,
        startingPrice: 100000,
        minimum: 70000,
        drop: 2000,
        interval: 5 * minute,
        startsAt: now + minute,
        closesAt: now + 91 * minute,
      },
      { schedule: true },
    ),
  );
  if (!answer.ok) throw new Error(answer.error);
  const { id } = answer.data;
  await updateDatabase(({ auctions }) => {
    const auction = auctions.find((item) => item.id === id);
    if (!auction) return;
    auction.startsAt = now;
    auction.closesAt = now + 90 * minute;
  });
  return id;
}

export const listAuctions = () =>
  asAdmin(() => getAdminAuctions({ search: '', tab: 'all', filters: {}, page: 1 }));

async function getCompany(id: string) {
  const answer = await asAdmin(() => getRecycler(id));
  if (!answer.ok) throw new Error(answer.error);
  return answer.data;
}
const nextYear = () => getDay(new Date(getServerTime()), 365);

/** Rejects these documents of a new company and accepts the others. */
export async function decideDocuments(id: string, rejected: DocumentType[], reason?: string) {
  const { version } = await getCompany(id);
  const decide = (type: DocumentType) => (rejected.includes(type) ? 'reject' : 'accept');
  const answer = await asAdmin(() =>
    decideCompany(id, {
      version,
      decisions: {
        registration: decide('registration'),
        ntn: decide('ntn'),
        environmental: decide('environmental'),
      },
      validUntil: nextYear(),
      reason,
    }),
  );
  if (!answer.ok) throw new Error(answer.error);
}

/** With a reason, the newer document is refused and the current one stays. */
export async function decideReplacement(id: string, type: DocumentType, reason?: string) {
  const { version } = await getCompany(id);
  const answer = await asAdmin(() =>
    decideNew(id, {
      version,
      type,
      decision: reason ? 'reject' : 'accept',
      validUntil: nextYear(),
      reason,
    }),
  );
  if (!answer.ok) throw new Error(answer.error);
}
