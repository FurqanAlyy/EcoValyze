import { act, screen, waitFor, within } from '@testing-library/react';

import { setApprovalExpired } from '@/api/dev/demoAuctions';
import { decideReplacement } from '@/api/dev/demoPayments';

import { files, openApp, openAs, people } from '../../../test/app';

let mockNow = 0;
jest.mock('@/api/mock/clock', () => ({
  clockReady: Promise.resolve(),
  getServerTime: () => mockNow,
}));
jest.mock('@/api/mock/server', () => ({
  ...jest.requireActual<object>('@/api/mock/server'),
  mockDelay: () => Promise.resolve(),
}));

const address = '/recycler/company';
beforeEach(() => {
  mockNow = new Date('2027-01-02T06:32:46Z').getTime();
});

const openProfile = async () => {
  const app = await openAs(people.approved, address);
  await screen.findByText('Company details');
  return app;
};
const getRow = (name: string) => screen.getByRole('cell', { name }).closest('tr')!;
const inDialog = () => within(screen.getByRole('dialog'));

test('edits the contact details, and keeps them after a refresh', async () => {
  const { user, unmount } = await openProfile();
  await user.click(screen.getByRole('button', { name: 'Edit details' }));
  expect(screen.queryByRole('textbox', { name: /Company name|NTN|Registration/ })).toBeNull();
  await user.clear(screen.getByLabelText('Address'));
  await user.type(screen.getByLabelText('Address'), '7 Band Road');
  await user.clear(screen.getByLabelText('Phone'));
  await user.click(screen.getByRole('button', { name: 'Save details' }));
  expect(screen.getByText(/Enter the address and then the city/)).toBeVisible();
  expect(screen.getByText(/Enter the full number with its code/)).toBeVisible();
  await user.type(screen.getByLabelText('Address'), ', Lahore');
  await user.type(screen.getByLabelText('Phone'), '04235000000');
  await user.click(screen.getByRole('button', { name: 'Save details' }));
  expect(await screen.findByText('7 Band Road, Lahore')).toBeVisible();
  unmount();
  openApp(address);
  expect(await screen.findByText('7 Band Road, Lahore')).toBeVisible();
  expect(screen.getByText('042 35000000')).toBeVisible();
});

test('a new company name waits for approval', async () => {
  const { user } = await openProfile();
  await user.click(screen.getByRole('button', { name: 'Replace Company registration' }));
  const name = inDialog().getByLabelText('Company name on the document');
  await user.clear(name);
  await user.click(inDialog().getByRole('button', { name: 'Send for review' }));
  expect(inDialog().getByText('Choose the new document.')).toBeVisible();
  expect(inDialog().getByText('Enter the registered company name.')).toBeVisible();
  await user.type(name, 'Chenab Recycling');
  await user.upload(inDialog().getByLabelText(/^Choose file/), files.pdf('new.pdf'));
  await inDialog().findByText('new.pdf');
  await user.click(inDialog().getByRole('button', { name: 'Send for review' }));
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  await waitFor(() =>
    expect(getRow('New version')).toHaveTextContent('new.pdfAfter reviewIn review'),
  );
  expect(getRow('Company registration')).toHaveTextContent('chenab-registration.pdfNo expiryApproved');
  expect(screen.getByText(/Company name: Chenab Recycling/)).toBeVisible();
  expect(screen.getByText('Chenab Metal Recovery')).toBeVisible();
  await act(() => decideReplacement('REC-0011', 'registration'));
  expect(await screen.findByText('Chenab Recycling')).toBeVisible();
  expect(screen.queryByText(/We are checking/)).toBeNull();
});

test('a refused document shows the reason', async () => {
  const { user } = await openProfile();
  await user.click(screen.getByRole('button', { name: 'Replace NTN certificate' }));
  await user.clear(inDialog().getByLabelText('NTN on the document'));
  await user.type(inDialog().getByLabelText('NTN on the document'), '38119052');
  await user.upload(inDialog().getByLabelText(/^Choose file/), files.pdf());
  await inDialog().findByText('document.pdf');
  await user.click(inDialog().getByRole('button', { name: 'Send for review' }));
  expect(await inDialog().findByText('Another company has this NTN.')).toBeVisible();
  await user.clear(inDialog().getByLabelText('NTN on the document'));
  await user.type(inDialog().getByLabelText('NTN on the document'), '11112223');
  await user.click(inDialog().getByRole('button', { name: 'Send for review' }));
  expect(await screen.findByText(/NTN: 1111222-3/)).toBeVisible();
  await act(() => decideReplacement('REC-0011', 'ntn', 'We cannot read it.'));
  expect(await screen.findByText(/We cannot read it/)).toBeVisible();
  expect(screen.getByText('3307142-8')).toBeVisible();
});

test('warns before the environmental approval expires', async () => {
  const { user } = await openProfile();
  const row = () => getRow('Environmental approval');
  expect(row()).toHaveTextContent('Mon 18 Jan 2027Expires in 16 days');
  await user.click(screen.getByRole('button', { name: 'Replace Environmental approval' }));
  expect(inDialog().getByText(/or until it expires on Mon 18 Jan/)).toBeVisible();
  await user.click(inDialog().getByRole('button', { name: 'Go back' }));
  await act(() => setApprovalExpired('REC-0011', true));
  await waitFor(() => expect(row()).toHaveTextContent('Expired'));
  await act(() => setApprovalExpired('REC-0011', false));
  await waitFor(() => expect(row()).toHaveTextContent('Approved'));
});

test('the last way to hear about payments cannot be turned off', async () => {
  const { user, unmount } = await openProfile();
  await user.click(screen.getByRole('checkbox', { name: 'Payments by SMS' }));
  expect(await screen.findByText('Saved')).toBeVisible();
  await user.click(screen.getByRole('checkbox', { name: 'Payments by email' }));
  expect(await screen.findByText(/email or SMS must stay on/)).toBeVisible();
  expect(screen.getByRole('checkbox', { name: 'Payments by email' })).toBeChecked();
  unmount();
  openApp(address);
  expect(await screen.findByRole('checkbox', { name: 'Payments by SMS' })).not.toBeChecked();
});
