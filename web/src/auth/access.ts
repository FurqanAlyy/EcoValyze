// Which pages a user can open. Only for finding the way: the server must check every request.
import type { User } from '@/types/auth';

export const addresses = {
  logIn: '/login',
  resetPassword: '/reset-password',
  register: '/register',
  registerContact: '/register/contact',
  registerDocuments: '/register/documents',
  adminOverview: '/admin/overview',
  submissions: '/admin/submissions',
  pickups: '/admin/pickups',
  payouts: '/admin/payouts',
  inventory: '/admin/inventory',
  lots: '/admin/lots',
  adminAuctions: '/admin/auctions',
  newAuction: '/admin/auctions/new',
  recyclerPayments: '/admin/payments',
  users: '/admin/users',
  recyclers: '/admin/recyclers',
  heatmap: '/admin/heatmap',
  rates: '/admin/rates',
  auctions: '/recycler/auctions',
  purchases: '/recycler/purchases',
  /** The addresses below these two are for one invoice or document. */
  invoices: '/recycler/invoices',
  print: '/recycler/print',
  company: '/recycler/company',
  verification: '/recycler/verification',
  sampleProvider: '/sample-provider',
} as const;

/** A draft or a scheduled auction opens in the form, every other one in the live monitor. */
export const getAdminAuctionAddress = (id: string) => `${addresses.adminAuctions}/${id}`;
/** Opens the payment of an invoice, or a bank transfer, beside the list. */
export const getPaymentAddress = (id: string) => `${addresses.recyclerPayments}?open=${id}`;
/** The handover record for an admin, without the menu, to print. */
export const getHandoverAddress = (invoiceId: string) =>
  `${addresses.recyclerPayments}/${invoiceId}/handover`;
export const getRecyclerAddress = (id: string) => `${addresses.recyclers}/${id}`;
export const getPickupDayAddress = (day: string) => `${addresses.pickups}?day=${day}`;
export const getLotAddress = (lot: string) => `${addresses.lots}/${lot}`;
export const getNewAuctionAddress = (lot: string) => `${addresses.newAuction}?lot=${lot}`;
/** Opens the record of a device beside the list. */
export const getDeviceAddress = (tag: string) => `${addresses.inventory}?open=${tag}`;
export const getAuctionAddress = (lot: string) => `${addresses.auctions}/${lot}`;
export const getInvoiceAddress = (id: string) => `${addresses.invoices}/${id}`;
/** Opens the record of a purchase beside the list, by its payment reference. */
export const getPurchaseAddress = (reference: string) =>
  `${addresses.purchases}?open=${reference}`;
/** A page without the menu, to print or to save as a PDF. */
export const getPrintAddress = (reference: string, kind: string) =>
  `${addresses.print}/${reference}/${kind}`;
/** Mock only. The real address comes from the card provider and is on its own site. */
export const getProviderAddress = (sessionId: string) => `${addresses.sampleProvider}/${sessionId}`;

export function getStartPage({ role, company }: User): string {
  if (role === 'admin') return addresses.adminOverview;
  return company?.status === 'approved' ? addresses.auctions : addresses.verification;
}

/** Until a company is approved it has no purchases or profile, as in the designs. */
export function canOpen({ role, company }: User, pathname: string): boolean {
  if (!isBelow(pathname, `/${role}`)) return false;
  const needsApproval = [
    addresses.purchases,
    addresses.invoices,
    addresses.print,
    addresses.company,
  ];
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
