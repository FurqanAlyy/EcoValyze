import type { RouteObject } from 'react-router';

import {
  addresses,
  getAuctionAddress,
  getCardAddress,
  getTransferAddress,
} from '@/auth/access';
import { LoggedOutOnly, ProtectedLayout, StartPage } from '@/auth/guards';
import { adminMenu } from '@/components/menus';
import { LogInPage } from '@/pages/auth/LogInPage';
import { NewPasswordPage } from '@/pages/auth/NewPasswordPage';
import { ResetPasswordPage } from '@/pages/auth/ResetPasswordPage';
import { NotFoundInLayout, NotFoundPage } from '@/pages/NotFoundPage';
import { PlaceholderPage } from '@/pages/PlaceholderPage';
import { AuctionPage } from '@/pages/recycler/AuctionPage';
import { AuctionsPage } from '@/pages/recycler/AuctionsPage';
import { VerificationPage } from '@/pages/recycler/VerificationPage';
import { CompanyStep } from '@/pages/register/CompanyStep';
import { ContactStep } from '@/pages/register/ContactStep';
import { DocumentsStep } from '@/pages/register/DocumentsStep';
import { RegisterLayout } from '@/pages/register/RegisterLayout';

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
      ...adminMenu
        .flatMap(({ items }) => items)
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
      {
        path: getTransferAddress(':lot'),
        element: <PlaceholderPage title="Pay by bank transfer" />,
      },
      { path: getCardAddress(':lot'), element: <PlaceholderPage title="Pay by card" /> },
      { path: addresses.purchases, element: <PlaceholderPage title="Purchases" /> },
      { path: addresses.company, element: <PlaceholderPage title="Company profile" /> },
      { path: addresses.verification, element: <VerificationPage /> },
      { path: '*', element: <NotFoundInLayout /> },
    ],
  },
  { path: '*', element: <NotFoundPage /> },
];
