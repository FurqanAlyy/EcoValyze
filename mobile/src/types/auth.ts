/** The mobile app has two roles. Registration always creates a consumer. */
export type UserRole = 'consumer' | 'agent';

export type User = {
  id: string;
  fullName: string;
  email: string;
  role: UserRole;
};

export type Session = {
  token: string;
  user: User;
};

/** An account waiting for its emailed code. */
export type PendingVerification = {
  verificationId: string;
  email: string;
};
