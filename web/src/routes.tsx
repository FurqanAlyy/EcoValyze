import type { RouteObject } from 'react-router';

import {
  addresses,
  getAuctionAddress,
  getLotAddress,
  getInvoiceAddress,
  getPrintAddress,
  getProviderAddress,
} from '@/auth/access';
import { LoggedOutOnly, ProtectedLayout, StartPage } from '@/auth/guards';
import { adminMenu } from '@/components/menus';
import { InventoryPage } from '@/pages/admin/InventoryPage';
import { LotPage } from '@/pages/admin/LotPage';
import { LotsPage } from '@/pages/admin/LotsPage';
import { OverviewPage } from '@/pages/admin/OverviewPage';
import { PayoutsPage } from '@/pages/admin/PayoutsPage';
import { PickupsPage } from '@/pages/admin/PickupsPage';
import { SubmissionsPage } from '@/pages/admin/SubmissionsPage';
import { LogInPage } from '@/pages/auth/LogInPage';
import { NewPasswordPage } from '@/pages/auth/NewPasswordPage';
import { ResetPasswordPage } from '@/pages/auth/ResetPasswordPage';
import { NotFoundInLayout, NotFoundPage } from '@/pages/NotFoundPage';
import { PlaceholderPage } from '@/pages/PlaceholderPage';
import { AuctionPage } from '@/pages/recycler/AuctionPage';
import { AuctionsPage } from '@/pages/recycler/AuctionsPage';
import { CompanyPage } from '@/pages/recycler/CompanyPage';
import { InvoicePage } from '@/pages/recycler/InvoicePage';
import { PrintPage } from '@/pages/recycler/PrintPage';
import { PurchasesPage } from '@/pages/recycler/PurchasesPage';
import { VerificationPage } from '@/pages/recycler/VerificationPage';
import { CompanyStep } from '@/pages/register/CompanyStep';
import { ContactStep } from '@/pages/register/ContactStep';
import { DocumentsStep } from '@/pages/register/DocumentsStep';
import { RegisterLayout } from '@/pages/register/RegisterLayout';
import { SampleProviderPage } from '@/pages/SampleProviderPage';

const builtAdminPages: readonly string[] = [
  addresses.adminOverview,
  addresses.submissions,
  addresses.pickups,
  addresses.payouts,
  addresses.inventory,
  addresses.lots,
];

/** Real pages replace the placeholders, at the same addresses. */
export const routes: RouteObject[] = [
  { path: '/', element: <StartPage /> },
  {
    element: <LoggedOutOnly />,
    children: [
      { path: addresses.logIn, element: <LogInPage /> },
      {
        element: <RegisterLayout />,
        children: [
          { path: addresses.register, element: <CompanyStep /> },
          { path: addresses.registerContact, element: <ContactStep /> },
          { path: addresses.registerDocuments, element: <DocumentsStep /> },
        ],
      },
    ],
  },
  { path: addresses.resetPassword, element: <ResetPasswordPage /> },
  { path: `${addresses.resetPassword}/:token`, element: <NewPasswordPage /> },
  {
    path: '/admin',
    element: <ProtectedLayout key="admin" role="admin" />,
    children: [
      { index: true, element: <StartPage /> },
      { path: addresses.adminOverview, element: <OverviewPage /> },
      { path: addresses.submissions, element: <SubmissionsPage /> },
      { path: addresses.pickups, element: <PickupsPage /> },
      { path: addresses.payouts, element: <PayoutsPage /> },
      { path: addresses.inventory, element: <InventoryPage /> },
      { path: addresses.lots, element: <LotsPage /> },
      { path: getLotAddress(':lot'), element: <LotPage /> },
      { path: addresses.newAuction, element: <PlaceholderPage title="Create auction" /> },
      ...adminMenu
        .flatMap(({ items }) => items)
        .filter(({ path }) => !builtAdminPages.includes(path))
        .map(({ label, path }) => ({ path, element: <PlaceholderPage title={label} /> })),
      { path: '*', element: <NotFoundInLayout /> },
    ],
  },
  {
    path: '/recycler',
    element: <ProtectedLayout key="recycler" role="recycler" />,
    children: [
      { index: true, element: <StartPage /> },
      { path: addresses.auctions, element: <AuctionsPage /> },
      { path: getAuctionAddress(':lot'), element: <AuctionPage /> },
      { path: getInvoiceAddress(':id'), element: <InvoicePage /> },
      { path: addresses.purchases, element: <PurchasesPage /> },
      { path: addresses.company, element: <CompanyPage /> },
      { path: addresses.verification, element: <VerificationPage /> },
      { path: '*', element: <NotFoundInLayout /> },
    ],
  },
  {
    // Without the menu, to print it.
    path: getPrintAddress(':lot', ':kind'),
    element: <ProtectedLayout key="print" role="recycler" bare />,
    children: [{ index: true, element: <PrintPage /> }],
  },
  { path: getProviderAddress(':sessionId'), element: <SampleProviderPage /> },
  { path: '*', element: <NotFoundPage /> },
];
