// Mock only. The sample people and companies of the designs. Dates are counted from today.
import type { DocumentStatus, DocumentType } from '@/types/company';
import { formatDate } from '@/utils/pakistanTime';

import { createLiveAuction, getDueTime, liveSamples, toBuyer } from './auctions';
import type {
  Database,
  StoredAccount,
  StoredAuction,
  StoredCompany,
  StoredDocument,
  StoredInvoice,
  StoredPayment,
  StoredPurchase,
  StoredTransfer,
} from './database';
import { atTime, getDay } from './dates';
import { createNotifications } from './notifications';
import { createCustomers, getStaffDetails, noPassword } from './seedPeople';
import { createRates } from './seedRates';
import { createSubmissions } from './seedSubmissions';
import { fillWarehouse, toDemoLot } from './seedWarehouse';

export function createSampleData(now: Date): Database {
  const companies = createCompanies(now);
  const database: Database = {
    accounts: createAccounts(now),
    companies,
    sessions: [],
    resets: [],
    uploads: [],
    ...createAuctions(now, companies),
    ...createSubmissions(now),
    lots: [],
    devices: [],
    custody: [],
    nextTag: 1,
    rates: createRates(now),
  };
  fillWarehouse(database, now);
  return database;
}

/** Every sample password is in web/README.md. Only the salted hash is here. */
type SampleAccount = Omit<StoredAccount, 'createdAt' | 'version'>;
function createAccounts(now: Date): StoredAccount[] {
  const people: SampleAccount[] = [
    {
      id: 'EV-S003',
      fullName: 'Hina Tariq',
      email: 'hina.tariq@ecovalyze.example',
      phone: '03010000001',
      role: 'admin',
      password: {
        salt: '2e798728c900f364f776cbf676fc4741',
        hash: '5450d1a710df50a4042e4dd2aab14a8e13dc476491d343d7ab436db5bd941e66',
      },
    },
    {
      id: 'EV-S001',
      fullName: 'Asad Mehdi',
      email: 'asad.mehdi@ecovalyze.example',
      phone: '03010000002',
      role: 'admin',
      password: {
        salt: '89bb311c77ed6723175863de466d5fb5',
        hash: 'c414cd731614622ae0836fd109c0ec0bb2bd2fb60639b8319317199020efc70c',
      },
    },
    {
      id: 'recycler-11',
      fullName: 'Kamran Sheikh',
      email: 'kamran.sheikh@chenabmetal.example',
      phone: '03000000011',
      role: 'recycler',
      password: {
        salt: 'd0266ae253762f1ffd81983ce27dccff',
        hash: '6a86628dfc2e8fefb87f3589b56f601d91ac325aaac5fde1374daa7be15698a8',
      },
      companyId: 'REC-0011',
      jobTitle: 'Purchasing manager',
    },
    {
      id: 'recycler-8',
      fullName: 'Shazia Latif',
      email: 'shazia.latif@indusrecovery.example',
      phone: '03000000008',
      role: 'recycler',
      password: {
        salt: '11f64f12269507faf88f48d61b8e2ed7',
        hash: '5693131f108d0a0cf248ad22cacbd89f51a4e66277e6d908ef467a063a5b6745',
      },
      companyId: 'REC-0008',
      jobTitle: 'Operations manager',
    },
    {
      id: 'recycler-19',
      fullName: 'Nadia Rehman',
      email: 'nadia.rehman@sutlejalloys.example',
      phone: '03000000019',
      role: 'recycler',
      password: {
        salt: 'bd7dbe7235371480863a27a774a643c8',
        hash: 'a682a7414f39ea0902a57499cc6a0a5879f2a8b985b8cb1fcb90fed8001e8f2c',
      },
      companyId: 'REC-0019',
      jobTitle: 'Operations manager',
    },
    {
      id: 'recycler-16',
      fullName: 'Faisal Ghani',
      email: 'faisal.ghani@ravitraders.example',
      phone: '03000000016',
      role: 'recycler',
      password: {
        salt: 'd2cce6a14563c4598cd0868ec92bf5f0',
        hash: 'cd9abf393f22088fbf3c2e7e0fb8b7b4b69adc7b2b4d82993af4406376b275a9',
      },
      companyId: 'REC-0016',
      jobTitle: 'Owner',
    },
    {
      id: 'EV-A104',
      fullName: 'Naveed Akhtar',
      email: 'naveed.akhtar@ecovalyze.example',
      phone: '03010000104',
      role: 'agent',
      password: {
        salt: 'df38482200bbaae9d6e25335302810c3',
        hash: 'efd93679c585c5fb8d7e092d6535033a45f84ac2250f034718873b53c0b49112',
      },
    },
    {
      id: 'EV-A118',
      fullName: 'Bilal Ahmed',
      email: 'bilal.ahmed@ecovalyze.example',
      phone: '03010000118',
      role: 'agent',
      password: {
        salt: '7461c84a10f46de8d58b070041db302f',
        hash: 'dbc7a8834a5b4e17fd9573af68ab6fcc2244793bf3149dac57ab4c8148ab5edb',
      },
    },
    {
      id: 'EV-A121',
      fullName: 'Adeel Raza',
      email: 'adeel.raza@ecovalyze.example',
      phone: '03010000121',
      role: 'agent',
      password: {
        salt: '2fe25aa16ef54f31ab183067af210293',
        hash: '1b65313494c470affe27bcd3a2e5a8a85e050981c7bdba7b4f56533baa5f3c6a',
      },
    },
    {
      id: 'EV-A124',
      fullName: 'Sadia Akram',
      email: 'sadia.akram@ecovalyze.example',
      phone: '03010000124',
      role: 'agent',
      password: noPassword,
    },
    {
      id: 'EV-S007',
      fullName: 'Rida Zahid',
      email: 'rida.zahid@ecovalyze.example',
      phone: '03010000007',
      role: 'admin',
      password: noPassword,
    },
    {
      id: 'recycler-6',
      fullName: 'Tariq Mengal',
      email: 'tariq.mengal@bolanmetals.example',
      phone: '03000000006',
      role: 'recycler',
      password: noPassword,
      companyId: 'REC-0006',
      jobTitle: 'Owner',
    },
    {
      id: 'recycler-14',
      fullName: 'Hassan Abbasi',
      email: 'hassan.abbasi@margallarecycling.example',
      phone: '03000000014',
      role: 'recycler',
      password: noPassword,
      companyId: 'REC-0014',
      jobTitle: 'Operations manager',
    },
  ];
  return [
    ...people.map((person) => ({ ...person, version: 1, ...getStaffDetails(person.id, now) })),
    ...createCustomers(now),
  ];
}

const allApproved = {
  registration: 'approved',
  ntn: 'approved',
  environmental: 'approved',
} as const;

function createCompanies(now: Date): StoredCompany[] {
  const at = (days: number, time: string) => atTime(getDay(now, days), time);
  const createDocuments = (
    prefix: string,
    uploadedAt: string,
    statuses: Record<DocumentType, DocumentStatus>,
    expiresOn?: string,
  ): StoredDocument[] => [
    {
      type: 'registration',
      file: { name: `${prefix}registration.pdf`, type: 'application/pdf', size: 1_258_000 },
      uploadedAt,
      status: statuses.registration,
    },
    {
      type: 'ntn',
      file: { name: `${prefix}ntn.pdf`, type: 'application/pdf', size: 842_000 },
      uploadedAt,
      status: statuses.ntn,
    },
    {
      type: 'environmental',
      file: { name: `${prefix}environmental.pdf`, type: 'application/pdf', size: 2_310_000 },
      uploadedAt,
      status: statuses.environmental,
      expiresOn,
      // As in the designs, the others expired a month ago.
      ...(statuses.environmental !== 'approved' && { sampleValidUntil: getDay(now, -33) }),
      ...(statuses.environmental === 'rejected' && {
        reason: `It expired on ${formatDate(at(-33, '12:00'))}. Upload the approval that is valid today.`,
      }),
    },
  ];
  const companies: Omit<StoredCompany, 'notifications' | 'version'>[] = [
    {
      id: 'REC-0011',
      name: 'Chenab Metal Recovery',
      registrationNumber: '0076531',
      ntn: '3307142-8',
      address: '14-B, Quaid-e-Azam Industrial Estate',
      city: 'Lahore',
      phone: '04200000000',
      buys: ['smartphone', 'laptop', 'tablet'],
      status: 'approved',
      submittedAt: at(-54, '11:30'),
      decidedAt: at(-51, '10:05'),
      documents: createDocuments('chenab-', at(-54, '11:20'), allApproved, getDay(now, 16)),
    },
    {
      id: 'REC-0008',
      name: 'Indus Recovery',
      registrationNumber: '0076340',
      ntn: '3811905-2',
      address: 'Plot 9, Kot Lakhpat Industrial Area',
      city: 'Lahore',
      phone: '04200000000',
      buys: ['smartphone', 'laptop'],
      status: 'approved',
      submittedAt: at(-61, '10:40'),
      decidedAt: at(-59, '15:25'),
      documents: createDocuments('indus-', at(-61, '10:30'), allApproved, getDay(now, 179)),
    },
    {
      id: 'REC-0006',
      name: 'Bolan Metals',
      registrationNumber: '0071188',
      ntn: '3650277-1',
      address: '22 Sheikhupura Road',
      city: 'Lahore',
      phone: '04200000000',
      buys: ['smartphone', 'tablet'],
      status: 'approved',
      submittedAt: at(-66, '09:50'),
      decidedAt: at(-64, '11:10'),
      documents: createDocuments('bolan-', at(-66, '09:40'), allApproved, getDay(now, 255)),
    },
    {
      id: 'REC-0014',
      name: 'Margalla Recycling',
      registrationNumber: '0088420',
      ntn: '4200316-5',
      address: 'Plot 5, Industrial Triangle',
      city: 'Islamabad',
      phone: '05100000000',
      buys: ['smartphone', 'laptop', 'tablet'],
      status: 'approved',
      submittedAt: at(-29, '13:05'),
      decidedAt: at(-27, '10:30'),
      documents: createDocuments('margalla-', at(-29, '12:55'), allApproved, getDay(now, 424)),
    },
    {
      id: 'REC-0019',
      name: 'Sutlej Alloys',
      registrationNumber: '0098214',
      ntn: '4120857-3',
      address: 'Plot 31, Sundar Industrial Estate, Raiwind Road',
      city: 'Lahore',
      phone: '04200000000',
      buys: ['smartphone', 'laptop'],
      status: 'pending',
      submittedAt: at(-2, '16:20'),
      documents: createDocuments('sutlej-', at(-2, '16:10'), {
        registration: 'inReview',
        ntn: 'inReview',
        environmental: 'inReview',
      }),
    },
    {
      id: 'REC-0016',
      name: 'Ravi Traders',
      registrationNumber: '0090455',
      ntn: '4011236-8',
      address: '7 Band Road',
      city: 'Lahore',
      phone: '04200000000',
      buys: ['laptop'],
      status: 'rejected',
      submittedAt: at(-16, '14:45'),
      decidedAt: at(-14, '12:15'),
      documents: createDocuments('ravi-', at(-16, '14:30'), {
        registration: 'approved',
        ntn: 'approved',
        environmental: 'rejected',
      }),
    },
  ];
  return companies.map((company) => ({
    ...company,
    version: 1,
    notifications: createNotifications(),
  }));
}

const minute = 60 * 1000;

/** The live, upcoming and closed auctions of the designs, and what was bought in them. */
function createAuctions(
  now: Date,
  companies: readonly StoredCompany[],
): Pick<Database, 'auctions' | 'invoices' | 'purchases' | 'transfers'> {
  const startOn = (days: number, time: string) => new Date(atTime(getDay(now, days), time)).getTime();

  const plan = (
    number: number,
    startsAt: number,
    [startingPrice, drop, minimum]: [number, number, number],
    [intervalMinutes, openMinutes]: [number, number],
  ): StoredAuction => ({
    version: 1,
    ...toDemoLot(number),
    startsAt,
    closesAt: startsAt + openMinutes * minute,
    startingPrice,
    drop,
    interval: intervalMinutes * minute,
    minimum,
  });

  const upcoming = [
    plan(15, startOn(2, '11:00'), [102000, 2000, 72000], [5, 90]),
    plan(16, startOn(2, '14:00'), [150000, 4000, 104000], [10, 120]),
    plan(17, startOn(4, '11:00'), [101000, 2000, 70000], [5, 90]),
  ];
  // The lot that nobody bought last week. It is planned again, and not scheduled yet.
  const isSunday = new Date(startOn(3, '12:00')).getUTCDay() === 0;
  const draft: StoredAuction = {
    ...plan(10, startOn(isSunday ? 4 : 3, '11:00'), [80000, 4000, 60000], [10, 90]),
    id: 'AUC-0010-2',
    isDraft: true,
  };
  const indus = 'REC-0008';
  const chenab = 'REC-0011';
  const closed = [
    sell(plan(11, startOn(-3, '11:00'), [104000, 2000, 76000], [5, 90]), indus, 4),
    plan(10, startOn(-5, '11:00'), [96000, 4000, 72000], [10, 90]),
    sell(plan(9, startOn(-10, '11:00'), [174000, 4000, 118000], [10, 180]), chenab, 4),
    sell(plan(8, startOn(-14, '11:00'), [98000, 2000, 68000], [5, 90]), chenab, 6),
    sell(plan(7, startOn(-17, '11:00'), [205000, 3000, 142000], [5, 120]), indus, 6),
    sell(plan(6, startOn(-19, '11:00'), [101000, 2000, 70000], [5, 90]), chenab, 5),
    sell(plan(4, startOn(-29, '11:00'), [138000, 4000, 92000], [10, 120]), chenab, 3),
    sell(plan(2, startOn(-39, '11:00'), [86000, 3000, 58000], [5, 90]), chenab, 4),
  ];
  const sold = closed.flatMap(({ id, lot, seal, sale }) =>
    sale ? [{ auctionId: id, lot, seal, ...sale }] : [],
  );
  // LOT-0011 is still being checked.
  const paidDaysAgo: Record<string, number> = {
    'LOT-0009': 9,
    'LOT-0008': 14,
    'LOT-0007': 17,
    'LOT-0006': 19,
    'LOT-0004': 28,
    'LOT-0002': 39,
  };
  const junaid = { by: 'Junaid Akhtar', vehicle: 'LEB-4827' };
  const waqas = { by: 'Waqas Anjum', vehicle: 'LES-1930' };
  const collected: Record<string, { at: number; by: string; vehicle: string }> = {
    'LOT-0008': { at: startOn(-11, '10:30'), ...junaid },
    'LOT-0007': { at: startOn(-14, '15:10'), ...waqas },
    'LOT-0006': { at: startOn(-16, '11:45'), ...junaid },
    'LOT-0004': { at: startOn(-25, '12:20'), ...junaid },
    'LOT-0002': { at: startOn(-36, '10:15'), ...junaid },
  };
  const recycledDaysAgo: Record<string, number> = { 'LOT-0006': 10, 'LOT-0004': 18, 'LOT-0002': 29 };
  const createPayment = (lot: string, soldAt: number): StoredPayment => {
    const days = paidDaysAgo[lot];
    const number = Number(lot.slice(4));
    return {
      attemptId: `sample-${lot}`,
      method: 'bank',
      transferReference: `TRF-77${String(number * 137 + 1000)}`,
      receipt: { name: 'transfer-receipt.pdf', type: 'application/pdf', size: 312_000 },
      startedAt: soldAt + 60 * minute,
      ...(days === undefined
        ? { status: 'checking' }
        : {
            status: 'verified',
            decidedAt: startOn(-days, '15:10'),
            decidedBy: hina.adminName,
            transferId: toTransferId(Object.keys(paidDaysAgo).indexOf(lot)),
          }),
    };
  };
  const getNumber = (lot: string, at: number) => {
    const payment = createPayment(lot, at);
    return payment.method === 'bank' ? payment.transferReference : '';
  };
  const getBuyer = (companyId: string) => {
    const company = companies.find(({ id }) => id === companyId);
    if (!company) throw new Error(`There is no sample company ${companyId}.`);
    return toBuyer(company);
  };
  const transfers = Object.entries(paidDaysAgo).flatMap(([lot, days], index): StoredTransfer[] => {
    const sale = sold.find((item) => item.lot === lot);
    if (!sale) return [];
    const stamp = { ...hina, at: atTime(getDay(now, -days), '15:05') };
    return [
      {
        id: toTransferId(index),
        version: 2,
        amount: sale.price,
        sender: getBuyer(sale.companyId).name.toUpperCase(),
        reference: lot,
        bankNumber: getNumber(lot, sale.at),
        receivedOn: getDay(now, -days),
        recorded: stamp,
        corrections: [],
        invoiceId: lot.replace('LOT', 'INV'),
      },
    ];
  });
  // The two of the design that belong to no invoice yet.
  const waiting = [
    {
      amount: 96000,
      sender: 'INDUS RECOVERY',
      reference: 'LOT-0011',
      bankNumber: getNumber('LOT-0011', 0),
      receivedOn: getDay(now, -2),
    },
    {
      amount: 69000,
      sender: 'KASUR SCRAP',
      reference: 'SCRAP DEC',
      bankNumber: 'TRF-7727410',
      receivedOn: getDay(now, -3),
    },
  ].map((facts, index): StoredTransfer => ({
    ...facts,
    id: toTransferId(transfers.length + index),
    version: 1,
    recorded: { ...hina, at: atTime(getDay(now, -1), '16:30') },
    corrections: [],
  }));
  return {
    auctions: [
      ...liveSamples.map((sample, index) =>
        // As in the designs, they have been live for about 32 minutes.
        createLiveAuction(sample, toDemoLot(12 + index), now.getTime() - 32 * minute),
      ),
      ...upcoming,
      ...closed,
      draft,
    ],
    transfers: [...transfers, ...waiting],
    invoices: sold.map(({ auctionId, lot, companyId, price, at }): StoredInvoice => ({
      id: lot.replace('LOT', 'INV'),
      version: 1,
      lot,
      auctionId,
      reference: lot,
      companyId,
      buyer: getBuyer(companyId),
      amount: price,
      issuedAt: at,
      firstDueAt: getDueTime(at),
      dueAt: getDueTime(at),
      payments: [createPayment(lot, at)],
    })),
    purchases: sold.map(({ lot, seal, companyId, price, at }): StoredPurchase => {
      const handover = collected[lot];
      const days = recycledDaysAgo[lot];
      const name = `disposal-${lot.toLowerCase()}.pdf`;
      return {
        invoiceId: lot.replace('LOT', 'INV'),
        lot,
        companyId,
        price,
        boughtAt: at,
        collected: handover && {
          ...handover,
          seal,
          recorded: { ...hina, at: new Date(handover.at).toISOString() },
        },
        ...(days !== undefined && {
          disposal: {
            file: { name, type: 'application/pdf', size: 2_720_000 },
            at: startOn(-days, '16:00'),
          },
        }),
      };
    }),
  };
}

const hina = { adminId: 'EV-S003', adminName: 'Hina Tariq' };
const toTransferId = (index: number) => `BT-${String(index + 1).padStart(4, '0')}`;

/** Sold two minutes after that many drops. */
function sell(auction: StoredAuction, companyId: string, drops: number): StoredAuction {
  const { startsAt, interval, startingPrice, drop } = auction;
  const at = startsAt + drops * interval + 2 * minute;
  return { ...auction, sale: { companyId, price: startingPrice - drops * drop, at } };
}
