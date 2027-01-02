// Mock only. The sample people of the designs. Dates are counted from today.
import type { IsoDateTime } from '@/types/submission';
import type { AgentArea } from '@/types/user';

import type { StoredAccount } from './database';
import { atTime, getDay } from './dates';

/** Nobody can log in with this, because no password has this hash. */
export const noPassword = { salt: '', hash: '' };

/** The days are since the account was made. */
const customers: readonly [name: string, number: number, days: number][] = [
  ['Usman Raza', 2041, 0],
  ['Sana Iqbal', 2038, 0],
  ['Ali Hassan', 1984, 4],
  ['Zainab Malik', 1977, 5],
  ['Hamza Siddiqui', 1969, 6],
  ['Mariam Aslam', 1955, 7],
  ['Noman Sheikh', 1949, 8],
  ['Saad Mirza', 1946, 8],
  ['Nida Aslam', 1941, 9],
  ['Hassan Javed', 1938, 9],
  ['Rabia Saleem', 1934, 10],
  ['Kashif Mehmood', 1930, 11],
  ['Lubna Tahir', 1926, 11],
  ['Waleed Anjum', 1921, 12],
  ['Sidra Khalid', 1917, 12],
  ['Adnan Mirza', 1911, 13],
  ['Imran Butt', 1902, 14],
  ['Saima Yousaf', 1897, 15],
  ['Fatima Noor', 1888, 16],
  ['Haris Waheed', 1879, 17],
  ['Komal Shah', 1872, 18],
  ['Omar Farooq', 1861, 19],
  ['Mahnoor Shah', 1853, 20],
  ['Bushra Anwar', 1840, 21],
  ['Usman Tariq', 1822, 23],
  ['Danish Iqbal', 1790, 27],
  ['Ayesha Khan', 1207, 43],
];

export function findSampleCustomer(name: string): { id: string } {
  const customer = customers.find(([known]) => known === name);
  if (!customer) throw new Error(`${name} is not a sample customer.`);
  return { id: `EV-C${customer[1]}` };
}

const toEmail = (name: string, host: string) => `${name.toLowerCase().replace(' ', '.')}@${host}`;

/** Only Ayesha Khan can log in. The others are there for the list. */
export function createCustomers(now: Date): StoredAccount[] {
  return customers.map(([fullName, number, days]) => ({
    id: `EV-C${number}`,
    version: 1,
    fullName,
    email: toEmail(fullName, 'example.com'),
    phone: `0300000${number}`,
    role: 'consumer',
    // Early in the day, so before anything that was submitted on it.
    createdAt: days === 0 ? justNow(now) : atTime(getDay(now, -days), '07:30'),
    password:
      fullName === 'Ayesha Khan'
        ? {
            salt: '8cabca46dd69df0e2433a7922890b3a5',
            hash: '0d615a60c8843bec496651171c1faebbce685a9d4137bfcdb30928567316c013',
          }
        : noPassword,
    ...(fullName === 'Imran Butt' && {
      suspension: {
        adminId: 'EV-S001',
        adminName: 'Asad Mehdi',
        at: atTime(getDay(now, -1), '15:20'),
        reason: 'Submitted a phone reported as stolen',
      },
    }),
  }));
}

/** The staff. The days are since they started. */
const staff: Record<string, { days: number; area?: AgentArea }> = {
  'EV-S001': { days: 210 },
  'EV-S003': { days: 180 },
  'EV-A104': { days: 150, area: 'North Lahore' },
  'EV-A118': { days: 90, area: 'South Lahore' },
  'EV-A121': { days: 75, area: 'North Lahore' },
  'EV-A124': { days: 1, area: 'South Lahore' },
};

export function getStaffDetails(
  id: string,
  now: Date,
): Pick<StoredAccount, 'createdAt' | 'area' | 'suspension' | 'invited'> {
  const { days, area } = staff[id] ?? { days: 60 };
  return {
    createdAt: atTime(getDay(now, -days), '09:00'),
    area,
    ...(id === 'EV-A104' && {
      suspension: {
        adminId: 'EV-S003',
        adminName: 'Hina Tariq',
        at: atTime(getDay(now, -6), '17:45'),
        reason: 'Missed three pickups without notice',
      },
    }),
    ...(id === 'EV-A124' && { invited: true }),
  };
}

/** Before every sample submission of today, and never later than now. */
function justNow(now: Date): IsoDateTime {
  const morning = new Date(atTime(getDay(now, 0), '07:30')).getTime();
  return new Date(Math.min(morning, now.getTime() - 3 * 60 * 60 * 1000)).toISOString();
}
