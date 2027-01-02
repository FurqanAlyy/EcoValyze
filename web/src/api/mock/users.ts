// Mock only. The sample names in the designs.
import type { User, UserRole } from '@/types/auth';

export const sampleUsers: Record<UserRole, User> = {
  admin: { id: 'admin-1', fullName: 'Hina Tariq', email: 'hina.tariq@ecovalyze.example', role: 'admin' },
  recycler: {
    id: 'recycler-1',
    fullName: 'Kamran Sheikh',
    email: 'kamran.sheikh@chenabmetal.example',
    role: 'recycler',
    company: 'Chenab Metal Recovery',
  },
};
