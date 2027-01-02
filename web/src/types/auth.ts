import type { CompanyStatus } from './company';

/** The web app has two roles. Consumers and agents use the mobile app. */
export type UserRole = 'admin' | 'recycler';

export type User = {
  id: string;
  fullName: string;
  email: string;
  role: UserRole;
  /** Only for recyclers. */
  company?: { name: string; status: CompanyStatus };
};

export type Session = {
  token: string;
  user: User;
};
