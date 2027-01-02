/** The web app has two roles. Consumers and agents use the mobile app. */
export type UserRole = 'admin' | 'recycler';

export type User = {
  id: string;
  fullName: string;
  email: string;
  role: UserRole;
  /** Only recyclers have one. */
  company?: string;
};
