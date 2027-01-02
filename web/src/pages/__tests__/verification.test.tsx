import { act, screen, waitFor, within } from '@testing-library/react';

import { canBuy } from '@/api/mock/access';
import { readDatabase } from '@/api/mock/database';
import { decide } from '@/api/dev/demoData';

import { changeInOtherTab, files, openApp, openAs, people } from '../../../test/app';

jest.mock('@/api/mock/server', () => ({
  ...jest.requireActual<object>('@/api/mock/server'),
  mockDelay: () => Promise.resolve(),
}));

const getRow = (document: string) =>
  screen.getByRole('cell', { name: document }).closest('tr') as HTMLElement;
const getCompany = (id: string) => readDatabase().companies.find((company) => company.id === id);

test('a pending company can browse, but not accept or pay', async () => {
  const { user } = await openAs(people.pending);
  expect(await screen.findByText('We are checking your documents')).toBeVisible();
  expect(getRow('Accept a price')).toHaveTextContent('After approval');
  expect(getRow('Pay invoices and collect lots')).toHaveTextContent('After approval');
  await user.click(screen.getByRole('link', { name: 'Browse auctions' }));
  expect(await screen.findByText('Verification pending')).toBeVisible();
  await user.click(screen.getByRole('link', { name: 'Check status' }));
  expect(await screen.findByRole('heading', { name: 'Verification status' })).toBeVisible();
});

test('only an approved company can buy', () => {
  expect(['REC-0011', 'REC-0019', 'REC-0016'].map((id) => canBuy(getCompany(id)))).toEqual([
    true,
    false,
    false,
  ]);
  expect(canBuy(undefined)).toBe(false);
});

test('the page follows a decision in another tab', async () => {
  const { getAddress } = await openAs(people.pending);
  await screen.findByText('We are checking your documents');
  changeInOtherTab(({ companies }) => {
    const company = companies.find(({ id }) => id === 'REC-0019')!;
    company.status = 'approved';
    company.decidedAt = new Date().toISOString();
    company.documents.forEach((document) => (document.status = 'approved'));
  });
  expect(await screen.findByText('Your company is approved')).toBeVisible();
  expect(getRow('Accept a price')).toHaveTextContent('Available');
  expect(await screen.findByRole('link', { name: 'Purchases' })).toBeVisible();
  expect(getAddress()).toBe('/recycler/verification');
});

test('a rejected company replaces only the rejected document', async () => {
  const { user, unmount } = await openAs(people.rejected);
  expect(await screen.findByText('One document was not accepted')).toBeVisible();
  expect(screen.getByText(/^It expired on .* Upload the approval that is valid today\.$/)).toBeVisible();
  const inputs = screen.getAllByLabelText(/^Replace document/);
  expect(inputs).toHaveLength(1);
  await user.upload(inputs[0]!, files.fake());
  expect(await screen.findByText(/not a real PDF/)).toBeVisible();
  expect(getCompany('REC-0016')?.status).toBe('rejected');

  await user.upload(screen.getByLabelText(/^Replace document/), files.pdf('new-approval.pdf'));
  expect(await screen.findByText('We are checking your documents')).toBeVisible();
  const isRight = () => {
    expect(getRow('Environmental approval')).toHaveTextContent('new-approval.pdf');
    expect(getRow('Environmental approval')).toHaveTextContent('In review');
    expect(getRow('NTN certificate')).toHaveTextContent('Approved');
  };
  isRight();
  unmount();
  openApp('/recycler/verification');
  await screen.findByText('We are checking your documents');
  isRight();
});

test('with two rejected documents it is pending after the last one', async () => {
  const { user } = await openAs(people.pending);
  await screen.findByText('We are checking your documents');
  act(() => decide('REC-0019', { ntn: 'We cannot read it.', environmental: 'It expired.' }));
  expect(await screen.findByText('2 documents were not accepted')).toBeVisible();
  const ntn = within(screen.getByRole('region', { name: 'NTN certificate' }));
  expect(ntn.getByText('We cannot read it.')).toBeVisible();
  await user.upload(ntn.getByLabelText(/^Replace/), files.pdf());
  expect(await screen.findByText('One document was not accepted')).toBeVisible();
  expect(screen.getByText('It expired.')).toBeVisible();
  await user.upload(screen.getByLabelText(/^Replace document/), files.pdf());
  expect(await screen.findByText('We are checking your documents')).toBeVisible();
  await waitFor(() => expect(getCompany('REC-0019')?.status).toBe('pending'));
});
