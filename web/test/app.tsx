import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';

import type { Database } from '@/api/mock/database';
import { AuthProvider } from '@/auth/AuthProvider';
import { routes } from '@/routes';

import { readSaved, saveInOtherTab } from './storage';

/** The emails of the sample accounts. They all have the same password. */
export const people = {
  admin: 'hina.tariq@ecovalyze.example',
  approved: 'kamran.sheikh@chenabmetal.example',
  otherApproved: 'shazia.latif@indusrecovery.example',
  pending: 'nadia.rehman@sutlejalloys.example',
  rejected: 'faisal.ghani@ravitraders.example',
  suspended: 'naveed.akhtar@ecovalyze.example',
  agent: 'bilal.ahmed@ecovalyze.example',
  consumer: 'ayesha.khan@example.com',
};
export const samplePassword = 'Lahore2026';

/** Opens the whole app at an address. Rendering again after `unmount` is a refresh. */
export function openApp(address: string) {
  const router = createMemoryRouter(routes, { initialEntries: [address] });
  const view = render(
    <AuthProvider>
      <RouterProvider router={router} />
    </AuthProvider>,
  );
  const user = userEvent.setup({ applyAccept: false });
  return {
    router,
    user,
    unmount: view.unmount,
    getAddress: () => router.state.location.pathname + router.state.location.search,
  };
}

export async function logInAs(
  user: ReturnType<typeof openApp>['user'],
  email: string,
  password = samplePassword,
) {
  const field = await screen.findByLabelText('Email');
  await user.clear(field);
  await user.type(field, email);
  await user.clear(screen.getByLabelText('Password'));
  await user.type(screen.getByLabelText('Password'), password);
  await user.click(screen.getByRole('button', { name: 'Log in' }));
}

export async function openAs(email: string, address = '/') {
  const app = openApp(address);
  await logInAs(app.user, email);
  await waitFor(() => expect(app.getAddress()).not.toContain('/login'));
  return app;
}

/** What another tab does: it changes the same data, and this tab is only told that something changed. */
export function changeInOtherTab(change: (database: Database) => void): void {
  const database = readSaved();
  change(database);
  act(() => saveInOtherTab(database));
}

export const files = {
  pdf: (name = 'document.pdf') => new File(['%PDF-1.7 sample'], name, { type: 'application/pdf' }),
  /** A text file with the name of a PDF. */
  fake: () => new File(['only text'], 'fake.pdf', { type: 'application/pdf' }),
  word: () => new File(['x'], 'approval.docx'),
};
