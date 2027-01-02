import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { createMemoryRouter, MemoryRouter, RouterProvider } from 'react-router';

import { sampleUsers } from '@/api/mock/users';
import { routes } from '@/routes';

import { Button } from '../Button';
import { Checkbox } from '../Checkbox';
import { ConfirmDialog } from '../ConfirmDialog';
import { FileUpload } from '../FileUpload';
import { PriceStepChart, type PriceStep } from '../PriceStepChart';
import { ProgressBar } from '../ProgressBar';
import { RadioGroup } from '../RadioGroup';
import { Sidebar } from '../Sidebar';
import { SubmissionStatusLabel } from '../StatusLabel';
import { TextField } from '../TextField';
import { Timeline } from '../Timeline';

test('a loading button keeps the focus and does nothing', async () => {
  const onClick = jest.fn();
  const { rerender } = render(<Button onClick={onClick}>Save</Button>);
  await userEvent.click(screen.getByRole('button', { name: 'Save' }));
  rerender(
    <Button onClick={onClick} loading>
      Save
    </Button>,
  );
  await userEvent.click(screen.getByRole('button', { name: 'Save' }));
  expect(onClick).toHaveBeenCalledTimes(1);
  expect(screen.getByRole('button')).toHaveFocus();
});

test('a loading button does not submit its form', async () => {
  const onSubmit = jest.fn();
  render(
    <form onSubmit={onSubmit}>
      <Button type="submit" loading>
        Save
      </Button>
    </form>,
  );
  await userEvent.click(screen.getByRole('button'));
  expect(onSubmit).not.toHaveBeenCalled();
});

test('a field says what is wrong, and shows a password', async () => {
  render(
    <TextField
      label="Password"
      type="password"
      value="secret"
      onChange={() => undefined}
      hint="At least 8 characters"
      error="Too short."
    />,
  );
  const field = screen.getByLabelText('Password');
  expect(field).toBeInvalid();
  expect(field).toHaveAccessibleDescription('Too short.');
  await userEvent.click(screen.getByRole('button', { name: 'Show password' }));
  expect(field).toHaveAttribute('type', 'text');
});

test('choices: nothing is chosen at first, and the keyboard chooses', async () => {
  function Choices() {
    const [value, setValue] = useState<'a' | 'b' | null>(null);
    const [checked, setChecked] = useState(false);
    const options = [
      { value: 'a', label: 'First' },
      { value: 'b', label: 'Second' },
    ] as const;
    return (
      <>
        <RadioGroup label="Pick" options={options} value={value} onChange={setValue} />
        <Checkbox label="Agree" checked={checked} onChange={setChecked} />
      </>
    );
  }
  render(<Choices />);
  for (const radio of screen.getAllByRole('radio')) expect(radio).not.toBeChecked();
  await userEvent.tab();
  await userEvent.keyboard(' {ArrowDown}');
  expect(screen.getByRole('radio', { name: 'Second' })).toBeChecked();
  await userEvent.click(screen.getByLabelText('Agree'));
  expect(screen.getByLabelText('Agree')).toBeChecked();
});

test('a refused file never reaches the page', async () => {
  const user = userEvent.setup({ applyAccept: false });
  const onChoose = jest.fn();
  render(
    <FileUpload
      label="NTN certificate"
      state={{ status: 'empty' }}
      onChoose={onChoose}
      onCancel={() => undefined}
    />,
  );
  await user.upload(
    screen.getByLabelText('Choose file, NTN certificate'),
    new File(['x'], 'ntn.docx'),
  );
  expect(onChoose).not.toHaveBeenCalled();
  expect(screen.getByRole('alert')).toHaveTextContent('.docx files are not accepted.');
  await user.upload(
    screen.getByLabelText('Choose another file, NTN certificate'),
    new File(['x'], 'ntn.pdf'),
  );
  expect(onChoose).toHaveBeenCalledTimes(1);
  expect(screen.queryByRole('alert')).toBeNull();
});

test('a dialog that is sending cannot be closed', async () => {
  const onClose = jest.fn();
  const dialog = (loading: boolean) => (
    <ConfirmDialog
      title="Verify this payment?"
      text="The lot can be released after this."
      confirmLabel="Verify payment"
      loading={loading}
      onConfirm={() => undefined}
      onClose={onClose}
    />
  );
  const { rerender } = render(dialog(true));
  await userEvent.keyboard('{Escape}');
  expect(onClose).not.toHaveBeenCalled();
  rerender(dialog(false));
  await userEvent.keyboard('{Escape}');
  expect(onClose).toHaveBeenCalledTimes(1);
});

test('a status always has its text', () => {
  render(<SubmissionStatusLabel status="deviceVerified" />);
  expect(screen.getByText('Device verified')).toBeVisible();
});

test('progress and timeline are readable without the picture', () => {
  render(
    <>
      <ProgressBar label="34 of 50 smartphones" value={34} max={50} />
      <Timeline
        items={[
          { title: 'Lot sealed', time: '31 Dec', done: true },
          { title: 'Collected', done: false },
        ]}
      />
    </>,
  );
  expect(screen.getByRole('progressbar', { name: '34 of 50 smartphones' })).toHaveAttribute(
    'aria-valuenow',
    '34',
  );
  expect(screen.getAllByRole('listitem').map(({ textContent }) => textContent)).toEqual([
    'Lot sealed, done31 Dec',
    'Collected, not started',
  ]);
});

describe('the price chart', () => {
  const at = (minutes: number) => new Date(Date.UTC(2027, 0, 2, 6, minutes)).toISOString();
  const steps: [PriceStep, ...PriceStep[]] = [
    { price: 100000, at: at(0) },
    { price: 98000, at: at(5) },
    { price: 96000, at: at(10) },
  ];

  test('a recycler sees the current and next price, and no minimum', () => {
    const { container } = render(
      <PriceStepChart steps={steps} endsAt={at(15)} now={at(7)} />,
    );
    expect(screen.getByRole('img')).toHaveAccessibleName(
      'The price starts at PKR 100,000 at 11:00 am. It is now PKR 98,000. The next price is PKR 96,000 at 11:10 am.',
    );
    expect(container).not.toHaveTextContent(/minimum|paid/i);
  });

  test('an ended auction shows no next price', () => {
    const { container } = render(
      <PriceStepChart steps={steps} endsAt={at(15)} now={at(7)} ended />,
    );
    expect(container).not.toHaveTextContent('96,000');
  });

  test('an admin sees the minimum, also when the two lines are close', () => {
    render(
      <PriceStepChart
        steps={steps}
        endsAt={at(15)}
        adminLines={{ minimum: 96000, paidToCustomers: 95900 }}
      />,
    );
    const tops = [/^Minimum 96,000/, /^Paid to customers 95,900/].map((text) =>
      parseFloat(screen.getByText(text).style.top),
    );
    expect(tops[1]! - tops[0]!).toBeGreaterThanOrEqual(20);
  });
});

describe('the sidebar', () => {
  const renderSidebar = (role: 'admin' | 'recycler', onLogOut = jest.fn()) => {
    render(
      <MemoryRouter initialEntries={[role === 'admin' ? '/admin/lots' : '/recycler/purchases']}>
        <Sidebar user={sampleUsers[role]} onLogOut={onLogOut} />
      </MemoryRouter>,
    );
    return onLogOut;
  };

  test('each role has its menu, with the current page marked', () => {
    renderSidebar('admin');
    expect(screen.getAllByRole('link')).toHaveLength(12);
    expect(screen.getByRole('link', { current: 'page' })).toHaveTextContent('Bulk lots');
  });

  test('a recycler sees only the recycler menu', () => {
    renderSidebar('recycler');
    expect(screen.getAllByRole('link').map(({ textContent }) => textContent)).toEqual([
      'Auctions',
      'Purchases',
      'Company profile',
    ]);
    expect(screen.getByRole('link', { current: 'page' })).toHaveTextContent('Purchases');
  });

  test('the account menu works with the keyboard', async () => {
    const onLogOut = renderSidebar('recycler');
    const button = screen.getByRole('button', { name: 'Account menu, Kamran Sheikh' });
    button.focus();
    await userEvent.keyboard('{Enter}');
    expect(screen.getByText('Chenab Metal Recovery')).toBeVisible();
    await userEvent.tab();
    expect(screen.getByRole('button', { name: 'Log out' })).toHaveFocus();
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('button', { name: 'Log out' })).toBeNull();
    expect(button).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    await userEvent.click(screen.getByRole('button', { name: 'Log out' }));
    expect(onLogOut).toHaveBeenCalledTimes(1);
  });
});

test.each([
  ['/admin/submissions', 'Choose another page from the menu.'],
  ['/recycler', 'Choose another page from the menu.'],
  ['/dev/components', 'Check the address and try again.'],
])('%s is not found yet', async (path, text) => {
  render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: [path] })} />);
  expect(await screen.findByText(text)).toBeVisible();
});
