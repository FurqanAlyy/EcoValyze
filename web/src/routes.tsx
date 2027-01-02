import type { RouteObject } from 'react-router';

import {
  addresses,
  getAdminAuctionAddress,
  getAuctionAddress,
  getLotAddress,
  getHandoverAddress,
  getInvoiceAddress,
  getPrintAddress,
  getProviderAddress,
  getRecyclerAddress,
} from '@/auth/access';
import { LoggedOutOnly, ProtectedLayout, StartPage } from '@/auth/guards';
import { AuctionPage as AdminAuctionPage, NewAuctionPage } from '@/pages/admin/AuctionPage';
import { AuctionsPage as AdminAuctionsPage } from '@/pages/admin/AuctionsPage';
import { HeatmapPage } from '@/pages/admin/HeatmapPage';
import { InventoryPage } from '@/pages/admin/InventoryPage';
import { LotPage } from '@/pages/admin/LotPage';
import { LotsPage } from '@/pages/admin/LotsPage';
import { OverviewPage } from '@/pages/admin/OverviewPage';
import { PayoutsPage } from '@/pages/admin/PayoutsPage';
import { PickupsPage } from '@/pages/admin/PickupsPage';
import { RatesPage } from '@/pages/admin/RatesPage';
import { RecyclerPage } from '@/pages/admin/RecyclerPage';
import { RecyclerPaymentsPage } from '@/pages/admin/RecyclerPaymentsPage';
import { RecyclersPage } from '@/pages/admin/RecyclersPage';
import { SubmissionsPage } from '@/pages/admin/SubmissionsPage';
import { UsersPage } from '@/pages/admin/UsersPage';
import { LogInPage } from '@/pages/auth/LogInPage';
import { NewPasswordPage } from '@/pages/auth/NewPasswordPage';
import { ResetPasswordPage } from '@/pages/auth/ResetPasswordPage';
import { NotFoundInLayout, NotFoundPage } from '@/pages/NotFoundPage';
import { AuctionPage } from '@/pages/recycler/AuctionPage';
import { AuctionsPage } from '@/pages/recycler/AuctionsPage';
import { CompanyPage } from '@/pages/recycler/CompanyPage';
import { InvoicePage } from '@/pages/recycler/InvoicePage';
import { HandoverPage, PrintPage } from '@/pages/recycler/PrintPage';
import { PurchasesPage } from '@/pages/recycler/PurchasesPage';
import { VerificationPage } from '@/pages/recycler/VerificationPage';
import { CompanyStep } from '@/pages/register/CompanyStep';
import { ContactStep } from '@/pages/register/ContactStep';
import { DocumentsStep } from '@/pages/register/DocumentsStep';
import { RegisterLayout } from '@/pages/register/RegisterLayout';
import { SampleProviderPage } from '@/pages/SampleProviderPage';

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
      { path: addresses.adminAuctions, element: <AdminAuctionsPage /> },
      { path: addresses.newAuction, element: <NewAuctionPage /> },
      { path: getAdminAuctionAddress(':id'), element: <AdminAuctionPage /> },
      { path: addresses.recyclerPayments, element: <RecyclerPaymentsPage /> },
      { path: addresses.users, element: <UsersPage /> },
      { path: addresses.recyclers, element: <RecyclersPage /> },
      { path: getRecyclerAddress(':id'), element: <RecyclerPage /> },
      { path: addresses.heatmap, element: <HeatmapPage /> },
      { path: addresses.rates, element: <RatesPage /> },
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
    path: getPrintAddress(':reference', ':kind'),
    element: <ProtectedLayout key="print" role="recycler" bare />,
    children: [{ index: true, element: <PrintPage /> }],
  },
  {
    path: getHandoverAddress(':id'),
    element: <ProtectedLayout key="handover" role="admin" bare />,
    children: [{ index: true, element: <HandoverPage /> }],
  },
  { path: getProviderAddress(':sessionId'), element: <SampleProviderPage /> },
  { path: '*', element: <NotFoundPage /> },
];
