// Which pages a user can open. Only for finding the way: the server must check every request.
import type { User } from '@/types/auth';

export const addresses = {
  logIn: '/login',
  resetPassword: '/reset-password',
  register: '/register',
  registerContact: '/register/contact',
  registerDocuments: '/register/documents',
  adminOverview: '/admin/overview',
  auctions: '/recycler/auctions',
  /** The addresses below this one are for one lot. */
  purchases: '/recycler/purchases',
  company: '/recycler/company',
  verification: '/recycler/verification',
} as const;

export const getAuctionAddress = (lot: string) => `${addresses.auctions}/${lot}`;
/** Both are placeholders until the payment pages are built. */
export const getTransferAddress = (lot: string) => `${addresses.purchases}/${lot}/transfer`;
export const getCardAddress = (lot: string) => `${addresses.purchases}/${lot}/card`;

export function getStartPage({ role, company }: User): string {
  if (role === 'admin') return addresses.adminOverview;
  return company?.status === 'approved' ? addresses.auctions : addresses.verification;
}

/** Until a company is approved it has no purchases or profile, as in the designs. */
export function canOpen({ role, company }: User, pathname: string): boolean {
  if (!isBelow(pathname, `/${role}`)) return false;
  const needsApproval = [addresses.purchases, addresses.company];
  return (
    company?.status === 'approved' || !needsApproval.some((address) => isBelow(pathname, address))
  );
}

export function getLogInAddress(requested: string): string {
  return `${addresses.logIn}?${new URLSearchParams({ next: requested }).toString()}`;
}

/** The page that was asked for, if it is inside this app and allowed. Otherwise the start page. */
export function getReturnAddress(requested: string | null, user: User): string {
  const startPage = getStartPage(user);
  if (!requested?.startsWith('/')) return startPage;
  try {
    // Parsed as the browser would, because "//other.site" and "/\other.site" leave the app.
    const { origin, pathname, search } = new URL(requested, window.location.origin);
    return origin === window.location.origin && canOpen(user, pathname)
      ? pathname + search
      : startPage;
  } catch {
    return startPage;
  }
}

function isBelow(pathname: string, address: string): boolean {
  return pathname === address || pathname.startsWith(`${address}/`);
}
