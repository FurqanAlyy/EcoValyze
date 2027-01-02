// Development only. What customers, agents and another admin do, to try the admin pages by hand.
import { getDueTime } from '@/api/mock/auctions';
import { getServerTime } from '@/api/mock/clock';
import { touch } from '@/api/mock/companies';
import { updateDatabase, type AdminStamp, type Database } from '@/api/mock/database';
import { getDay } from '@/api/mock/dates';
import {
  findWaitingTransfer,
  getInvoiceStatus,
  getNextTransferId,
  settleInvoice,
} from '@/api/mock/payments';
import { findPickups } from '@/api/mock/pickupDay';
import { calculatePrice, findModel, getModelName, getRates } from '@/api/mock/rates';
import { noPassword } from '@/api/mock/seedPeople';
import { createIban, createOffer, createPhotos } from '@/api/mock/seedSubmissions';
import {
  closeAsDifferentModel,
  findPayouts,
  findReviews,
  getAgreedPrice,
  logAction,
  saveChange,
} from '@/api/mock/submissions';
import type { StoredInvoice, StoredSubmission, StoredTransfer } from '@/api/mock/database';
import { toIsoDate } from '@/utils/pakistanTime';

export type DemoAdmin = ReturnType<typeof getDemoAdmin>;

/** What each button would do now. Undefined when there is nothing for it. */
export function getDemoAdmin(database: Database) {
  const [started, waiting] = [findNextVisit(database, true), findNextVisit(database)];
  return {
    nextReview: findReviews(database)[0]?.reference,
    nextPayout: findPayouts(database)[0]?.reference,
    nextVisit: (started ?? waiting)?.reference,
    nextStart: waiting?.reference,
    nextPhone: findPhoneVisit(database)?.reference,
    withoutAgent: findWithoutAgent(database)?.reference,
    transfer: findTransfer(database)?.lot,
    rates: database.ratesProblem ?? 'normal',
  };
}

/** In both tabs the same people work, so the other admin is always this one. */
const other = { adminId: 'EV-S001', adminName: 'Asad Mehdi' };
const stampNow = (): AdminStamp => ({ ...other, at: toIso(getServerTime()) });

const newDevices = [
  { name: 'Tecno Spark 7', customer: 'Farah Javed', photo: 'phoneLight', confidence: 57 },
  { name: 'Samsung Galaxy A32', customer: 'Bilal Nawaz', photo: 'phoneTeal', confidence: 63 },
  { name: 'Lenovo Tab M8', customer: 'Hira Saeed', photo: 'laptopDark', confidence: 49 },
] as const;

/** The AI was not sure, so a person has to look. */
export function addReview(): Promise<void> {
  return updateDatabase(({ accounts, submissions, bankAccounts }) => {
    const number = 1 + Math.max(...submissions.map(({ reference }) => Number(reference.slice(3))));
    const sample = newDevices[number % newDevices.length] ?? newDevices[0];
    const model = findModel(sample.name);
    const at = toIso(getServerTime());
    const id = `EV-C${number}`;
    accounts.push({
      id,
      version: 1,
      fullName: sample.customer,
      email: `customer.${number}@example.com`,
      phone: `030000${number}`,
      role: 'consumer',
      createdAt: at,
      password: noPassword,
    });
    bankAccounts.push({
      customerId: id,
      accountTitle: sample.customer,
      bankName: 'HBL',
      iban: createIban(String(number)),
      version: 1,
    });
    submissions.push({
      reference: `EV-${number}`,
      version: 1,
      customer: { id, name: sample.customer, phone: `030000${number}` },
      device: { category: model.category, name: getModelName(model) },
      photos: createPhotos(sample.photo),
      assessment: {
        suggestion: { model, confidence: sample.confidence },
        damage: ['crackedScreen'],
      },
      status: 'underReview',
      createdAt: at,
      reviewReason: 'requested',
      reviews: [],
      statusHistory: [
        { status: 'submitted', at },
        { status: 'underReview', at },
      ],
    });
  });
}

/** From then on the agent and address cannot be changed. */
export function startVisit(): Promise<void> {
  return updateDatabase((database) => {
    const visit = findNextVisit(database);
    const at = toIso(getServerTime());
    if (visit?.pickup) {
      saveChange(visit, { pickup: { ...visit.pickup, verificationStartedAt: at } }, { at });
    }
  });
}

/** Takes the device. It is then ready to pay. */
export function verifyDevice(): Promise<void> {
  return updateDatabase((database) => {
    const visit = findNextVisit(database, true) ?? findNextVisit(database);
    if (visit) saveChange(visit, { status: 'deviceVerified' }, { at: toIso(getServerTime()) });
  });
}

/** As in the design: the Oppo A54 is an Oppo A15. */
export function findOtherModel(): Promise<void> {
  return updateDatabase((database) => {
    const visit = findPhoneVisit(database);
    if (!visit) return;
    const isOppo = visit.device.name === 'Oppo A54';
    const name = isOppo ? 'Oppo A15' : 'Tecno Spark 7';
    closeAsDifferentModel(
      database,
      visit,
      {
        model: findModel(name),
        damage: ['worseScreen'],
        photos: createPhotos('phoneTeal'),
        note: `Settings and the label under the cover say ${name}. The screen has dead lines that the photos did not show.`,
      },
      toIso(getServerTime()),
    );
  });
}

/** Another admin is first, to see what an open page does. */
export function actAsOther(action: 'offer' | 'assign' | 'pay'): Promise<void> {
  return updateDatabase((database) => {
    const stamp = stampNow();
    if (action === 'offer') {
      const review = findReviews(database)[0];
      if (review) offerAsOther(database, review, stamp);
    }
    if (action === 'assign') {
      const pickup = findWithoutAgent(database);
      if (!pickup?.pickup) return;
      const agent = { agentId: 'EV-A121', agentName: 'Adeel Raza', agentPhone: '03010000121' };
      saveChange(pickup, { pickup: { ...pickup.pickup, ...agent } }, stamp);
      logAction(database, pickup.reference, stamp, 'Agent assigned', agent.agentName);
    }
    if (action === 'pay') {
      const payout = findPayouts(database)[0];
      if (payout) payAsOther(database, payout, stamp);
    }
  });
}

export function setRates(problem: NonNullable<Database['ratesProblem']> | 'normal'): Promise<void> {
  return updateDatabase((database) => {
    if (problem === 'normal') delete database.ratesProblem;
    else database.ratesProblem = problem;
  });
}

/** The customer of the next payout saves another account. */
export function changeBankAccount(): Promise<void> {
  return updateDatabase((database) => {
    const payout = findPayouts(database)[0];
    const account = database.bankAccounts.find(({ customerId }) => customerId === payout?.customer.id);
    if (!account) return;
    account.version += 1;
    account.bankName = account.bankName === 'HBL' ? 'Meezan Bank' : 'HBL';
    account.iban = createIban(String(6000 + account.version * 11));
    account.changedAt = toIso(getServerTime());
  });
}

/** So the overview shows its overdue version. */
export function makeTransferOverdue(): Promise<void> {
  return updateDatabase((database) => {
    const invoice = findTransfer(database);
    if (!invoice) return;
    invoice.payments = [];
    // As if the money never came. Otherwise the sale could not be cancelled.
    database.transfers = database.transfers.filter(
      (transfer) => transfer !== findWaitingTransfer(database, invoice),
    );
    invoice.dueAt = Math.min(invoice.dueAt, getServerTime());
  });
}

/** So the overview says "Nothing needs your attention". */
export function clearAttention(): Promise<void> {
  return updateDatabase((database) => {
    const now = getServerTime();
    const stamp = stampNow();
    findReviews(database).forEach((review) => offerAsOther(database, review, stamp));
    findPayouts(database).forEach((payout) => payAsOther(database, payout, stamp));
    database.devices.forEach(({ flag }) => {
      if (flag && !flag.checked) flag.checked = stamp;
    });
    const nextYear = getDay(new Date(now), 365);
    database.companies.forEach((company) => {
      if (company.status === 'rejected') return;
      if (company.status === 'pending') company.decidedAt = stamp.at;
      company.status = 'approved';
      company.documents = company.documents.map(({ replacement: _newer, ...item }) => ({
        ...item,
        status: 'approved',
        ...(item.type === 'environmental' && { expiresOn: nextYear }),
      }));
      touch(company, stamp);
    });
    database.invoices.forEach((invoice) => {
      const status = getInvoiceStatus(invoice, now);
      if (status === 'verifying') {
        settleInvoice(invoice, findOrAddTransfer(database, invoice, stamp), stamp);
      }
      if (status === 'overdue') invoice.dueAt = getDueTime(now);
    });
  });
}

function findOrAddTransfer(
  database: Database,
  invoice: StoredInvoice,
  stamp: AdminStamp,
): StoredTransfer {
  const found = findWaitingTransfer(database, invoice);
  if (found?.amount === invoice.amount) return found;
  const added: StoredTransfer = {
    id: getNextTransferId(database),
    version: 1,
    amount: invoice.amount,
    sender: invoice.buyer.name.toUpperCase(),
    reference: invoice.reference,
    bankNumber: `DEMO-${invoice.id}`,
    receivedOn: toIsoDate(new Date(stamp.at)),
    recorded: stamp,
    corrections: [],
  };
  database.transfers.push(added);
  return added;
}

function offerAsOther(database: Database, review: StoredSubmission, stamp: AdminStamp): void {
  const now = new Date(stamp.at).getTime();
  const { assessment, device, reviews } = review;
  const suggestion = assessment?.suggestion;
  if (!suggestion) return;
  const { model } = suggestion;
  const choice = { modelId: model.id, damage: assessment.damage };
  const price = calculatePrice(device.category, choice, getRates(database, now), now);
  if (price.status === 'noPrice') return;
  const offer = { ...createOffer(price.amount, device.category, now, false), breakdown: price.breakdown };
  saveChange(
    review,
    { offer, reviews: [...reviews, { ...stamp, model, damage: choice.damage, suggestion }] },
    stamp,
  );
  logAction(database, review.reference, stamp, 'Offer sent', getModelName(model));
}

function payAsOther(database: Database, payout: StoredSubmission, stamp: AdminStamp): void {
  const account = database.bankAccounts.find(({ customerId }) => customerId === payout.customer.id);
  const amount = getAgreedPrice(payout);
  if (!account || amount === undefined) return;
  saveChange(
    payout,
    {
      status: 'paid',
      payment: {
        amount,
        paidAt: stamp.at,
        transferReference: `EVT-9${payout.reference.slice(3)}`,
        bankName: account.bankName,
        accountLast4: account.iban.slice(-4),
        by: stamp,
      },
    },
    stamp,
  );
}

function findNextVisit(database: Database, started = false): StoredSubmission | undefined {
  return findScheduledToday(database).find(
    ({ pickup }) => pickup.agentId && Boolean(pickup.verificationStartedAt) === started,
  );
}

function findPhoneVisit(database: Database): StoredSubmission | undefined {
  const phones = findScheduledToday(database).filter(
    ({ pickup, device }) => pickup.agentId && device.category === 'smartphone',
  );
  return phones.find(({ device }) => device.name === 'Oppo A54') ?? phones[0];
}

function findWithoutAgent(database: Database): StoredSubmission | undefined {
  return findScheduledToday(database).find(({ pickup }) => !pickup.agentId);
}

function findScheduledToday(database: Database) {
  const today = toIsoDate(new Date(getServerTime()));
  return findPickups(database, today).filter(({ status }) => status === 'pickupScheduled');
}

function findTransfer({ invoices }: Database) {
  return invoices.find((invoice) => getInvoiceStatus(invoice, getServerTime()) === 'verifying');
}

function toIso(time: number): string {
  return new Date(time).toISOString();
}
