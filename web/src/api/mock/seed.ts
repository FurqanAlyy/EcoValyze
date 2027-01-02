// Mock only. The sample people and companies of the designs. Dates are counted from today.
import type { CompanyDocument, DocumentStatus, DocumentType } from '@/types/company';
import { formatDate } from '@/utils/pakistanTime';

import type { Database, StoredAccount, StoredCompany } from './database';
import { atTime, getDay } from './dates';

export function createSampleData(now: Date): Database {
  return {
    accounts: createAccounts(),
    companies: createCompanies(now),
    sessions: [],
    resets: [],
    uploads: [],
  };
}

/** Every sample password is in web/README.md. Only the salted hash is here. */
function createAccounts(): StoredAccount[] {
  return [
    {
      id: 'admin-1',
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
      id: 'agent-104',
      fullName: 'Naveed Akhtar',
      email: 'naveed.akhtar@ecovalyze.example',
      phone: '03010000104',
      role: 'agent',
      password: {
        salt: 'df38482200bbaae9d6e25335302810c3',
        hash: 'efd93679c585c5fb8d7e092d6535033a45f84ac2250f034718873b53c0b49112',
      },
      suspended: true,
    },
    {
      id: 'agent-118',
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
      id: 'customer-1207',
      fullName: 'Ayesha Khan',
      email: 'ayesha.khan@example.com',
      phone: '03000001207',
      role: 'consumer',
      password: {
        salt: '8cabca46dd69df0e2433a7922890b3a5',
        hash: '0d615a60c8843bec496651171c1faebbce685a9d4137bfcdb30928567316c013',
      },
    },
  ];
}

function createCompanies(now: Date): StoredCompany[] {
  const at = (days: number, time: string) => atTime(getDay(now, days), time);
  const createDocuments = (
    prefix: string,
    uploadedAt: string,
    statuses: Record<DocumentType, DocumentStatus>,
  ): CompanyDocument[] => [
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
      ...(statuses.environmental === 'rejected' && {
        reason: `It expired on ${formatDate(at(-33, '12:00'))}. Upload the approval that is valid today.`,
      }),
    },
  ];
  return [
    {
      id: 'REC-0011',
      name: 'Chenab Metal Recovery',
      registrationNumber: '0081127',
      ntn: '3906142-7',
      address: '14-B, Quaid-e-Azam Industrial Estate',
      city: 'Lahore',
      phone: '04200000000',
      buys: ['smartphone', 'laptop', 'tablet'],
      status: 'approved',
      submittedAt: at(-54, '11:30'),
      decidedAt: at(-52, '10:05'),
      documents: createDocuments('chenab-', at(-54, '11:20'), {
        registration: 'approved',
        ntn: 'approved',
        environmental: 'approved',
      }),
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
}
