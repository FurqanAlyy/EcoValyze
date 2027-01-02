import { act, screen, waitFor, within } from '@testing-library/react';

import { suspendAccount } from '@/api/users';

import { asAdmin } from '../../../test/admin';
import { changeInOtherTab, openApp, openAs, people, samplePassword } from '../../../test/app';
import { readSaved } from '../../../test/storage';

jest.mock('@/api/mock/server', () => ({
  ...jest.requireActual<object>('@/api/mock/server'),
  mockDelay: () => Promise.resolve(),
}));

const dialog = () => within(screen.getByRole('dialog'));
const reason = 'They asked us to close it.';

describe('users and agents', () => {
  test('an agent is added, sets a password and is active', async () => {
    const { user, unmount } = await openAs(people.admin, '/admin/users?tab=agents');
    await user.click(await screen.findByRole('button', { name: 'Add agent' }));
    expect(await screen.findByText('Agent ID EV-A125')).toBeVisible();
    const send = screen.getByRole('button', { name: 'Send invitation' });
    await user.click(send);
    expect(screen.getByLabelText('Full name')).toHaveFocus();
    expect(screen.getByText('Choose the area.')).toBeVisible();
    await user.type(screen.getByLabelText('Full name'), 'Rabia Anjum');
    await user.type(screen.getByLabelText('Mobile'), '03017654321');
    await user.type(screen.getByLabelText('Email'), people.agent);
    await user.selectOptions(screen.getByLabelText('Area'), 'South Lahore');
    await user.click(send);
    expect(await screen.findByText('Another account has this email.')).toBeVisible();
    await user.clear(screen.getByLabelText('Email'));
    await user.type(screen.getByLabelText('Email'), 'rabia@ecovalyze.example');
    await user.click(send);
    expect(await screen.findByText('Invitation sent to Rabia Anjum, EV-A125.')).toBeVisible();
    const row = (await screen.findByText('rabia@ecovalyze.example')).closest('tr')!;
    expect(row).toHaveTextContent('Invited');
    unmount();
    sessionStorage.clear();
    const { token } = readSaved().resets.find(({ accountId }) => accountId === 'EV-A125')!;
    const app = openApp(`/reset-password/${token}`);
    await app.user.type(await screen.findByLabelText('Password'), samplePassword);
    await app.user.type(screen.getByLabelText('Confirm password'), samplePassword);
    await app.user.click(screen.getByRole('button', { name: 'Set password' }));
    expect(await screen.findByText('Log in to the mobile app')).toBeVisible();
    expect(readSaved().accounts.find(({ id }) => id === 'EV-A125')?.invited).toBeUndefined();
  });

  test('suspending and activating need a reason and a confirmation', async () => {
    const { user } = await openAs(people.admin, '/admin/users?q=Ayesha&open=EV-C1207');
    const suspend = await screen.findByRole('button', { name: 'Suspend account' });
    await user.click(suspend);
    expect(screen.getByText('Write a reason of at least 10 characters.')).toBeVisible();
    expect(screen.queryByRole('dialog')).toBeNull();
    await user.type(screen.getByLabelText('Reason, required'), reason);
    await user.click(suspend);
    await user.click(dialog().getByRole('button', { name: 'Suspend account' }));
    expect(await screen.findByText('Ayesha Khan is suspended.')).toBeVisible();
    await user.click(await screen.findByRole('button', { name: 'Open Ayesha Khan' }));
    expect(await screen.findByText(reason)).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Make active again' }));
    await user.type(dialog().getByRole('textbox'), 'The problem is solved.');
    await user.click(dialog().getByRole('button', { name: 'Continue' }));
    await user.click(dialog().getByRole('button', { name: 'Make active' }));
    expect(await screen.findByText('Ayesha Khan is active again.')).toBeVisible();
  });

  test('your own account and an agent with pickups have no suspend button', async () => {
    const { user, router } = await openAs(people.admin, '/admin/users?tab=admins&open=EV-S003');
    expect(await screen.findByText(/This is your account/)).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Suspend account' })).toBeNull();
    await act(() => router.navigate('/admin/users?tab=agents&open=EV-A118'));
    const link = (await screen.findAllByRole('link', { name: /pickups?$/ }))[0]!;
    expect(screen.queryByRole('button', { name: 'Suspend account' })).toBeNull();
    await user.click(link);
    expect(router.state.location.pathname).toBe('/admin/pickups');
  });

  test('an admin who is suspended elsewhere is logged out at once', async () => {
    await openAs(people.admin, '/admin/users');
    await screen.findByRole('button', { name: 'Open Usman Raza' });
    await act(() =>
      asAdmin(() => suspendAccount('EV-S003', { version: 1, reason }), 'EV-S001'),
    );
    changeInOtherTab(() => undefined);
    expect(await screen.findByText('You were logged out. Log in again.')).toBeVisible();
  });
});

describe('recycler review', () => {
  const openReview = () => openAs(people.admin, '/admin/recyclers/REC-0019');
  const accept = (name: string) => screen.getByRole('radio', { name: `Accept ${name}` });

  test('nothing is chosen, and approving is locked until all three are accepted', async () => {
    const { user } = await openReview();
    expect(await screen.findByText('0 of 3 documents checked')).toBeVisible();
    screen.getAllByRole('radio').forEach((radio) => expect(radio).not.toBeChecked());
    const approve = screen.getByRole('button', { name: 'Approve company' });
    await user.click(approve);
    expect(screen.queryByRole('dialog')).toBeNull();
    await user.click(accept('Company registration'));
    await user.click(accept('NTN certificate'));
    await user.click(accept('Environmental approval'));
    expect(screen.getByText(/Enter until when/)).toBeVisible();
    const date = screen.getByLabelText('Valid until');
    await user.type(date, '2020-01-01');
    expect(screen.getByText(/has expired. Reject it to continue/)).toBeVisible();
    expect(approve).toHaveAttribute('aria-disabled', 'true');
    await user.clear(date);
    await user.type(date, '2099-01-01');
    await user.click(approve);
    await user.click(dialog().getByRole('button', { name: 'Approve company' }));
    expect(await screen.findByText(/Sutlej Alloys is approved/)).toBeVisible();
    expect(readSaved().companies.find(({ id }) => id === 'REC-0019')?.status).toBe('approved');
  });

  test('rejecting needs a reason', async () => {
    const { user } = await openReview();
    await screen.findByText('0 of 3 documents checked');
    await user.click(accept('Company registration'));
    await user.click(accept('NTN certificate'));
    await user.click(screen.getByRole('radio', { name: 'Reject Environmental approval' }));
    await user.click(screen.getByRole('button', { name: 'Reject with reason' }));
    const field = screen.getByRole('textbox', { name: 'Environmental approval' });
    expect(field).toHaveFocus();
    expect(screen.getByText(/The recycler needs to know what to fix/)).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Not readable' }));
    expect(field).toHaveValue(
      'We cannot read this document. Upload a clear copy that shows every page.',
    );
    await user.click(screen.getByRole('button', { name: 'Reject with reason' }));
    await user.click(dialog().getByRole('button', { name: 'Reject with reason' }));
    expect(await screen.findByText(/Sutlej Alloys is rejected/)).toBeVisible();
  });

  test('the viewer says that it is a sample, and zooms', async () => {
    const { user } = await openReview();
    expect(await screen.findByText('Sample document')).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Zoom in' }));
    expect(screen.getByText('125%')).toBeVisible();
  });
});

test('Overview links to the approval that ends first', async () => {
  const { user, router } = await openAs(people.admin);
  const row = (await screen.findByText(/Environmental approvals? ends?$/)).closest('li')!;
  await user.click(within(row).getByRole('link'));
  await waitFor(() => expect(router.state.location.pathname).toMatch(/^\/admin\/recyclers/));
});
