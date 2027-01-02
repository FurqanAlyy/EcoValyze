import type { User, UserRole } from '@/types/auth';

/** For showing the sidebar. They are not logged in. */
export const sampleUsers: Record<UserRole, User> = {
  admin: {
    id: 'admin-1',
    fullName: 'Hina Tariq',
    email: 'hina.tariq@ecovalyze.example',
    role: 'admin',
  },
  recycler: {
    id: 'recycler-11',
    fullName: 'Kamran Sheikh',
    email: 'kamran.sheikh@chenabmetal.example',
    role: 'recycler',
    company: { name: 'Chenab Metal Recovery', status: 'approved' },
  },
};
