import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';

import { acceptPrice } from '@/api/auctions';
import { makeOverdue } from '@/api/dev/demoPayments';
import { updateDatabase } from '@/api/mock/database';
import { verifyPayment } from '@/api/recyclerPayments';
import { tokenStore } from '@/auth/tokenStore';

import { asAdmin, receiveMoney } from '../../../test/admin';
import { openAs, people } from '../../../test/app';
import { readSaved } from '../../../test/storage';

/** 11:32:46 am in Lahore, as in the designs. */
jest.mock('@/api/mock/clock', () => ({
  clockReady: Promise.resolve(),
  getServerTime: () => new Date('2027-01-02T06:32:46Z').getTime(),
}));
jest.mock('@/api/mock/server', () => ({
  ...jest.requireActual<object>('@/api/mock/server'),
  mockDelay: () => Promise.resolve(),
}));

// jsdom has no pointer events. Drawing with a real mouse was tried in Chrome.
window.PointerEvent ??= class extends MouseEvent {} as typeof PointerEvent;

const button = (name: string | RegExp) => screen.getByRole('button', { name });
const dialog = async (name: string) => within(await screen.findByRole('dialog', { name }));
const findInvoice = (id: string) => readSaved().invoices.find((invoice) => invoice.id === id)!;
/** INV-0011 waits for an admin, and its money is on the bank statement. */
const open = async (id = 'INV-0011') => {
  const app = await openAs(people.admin, `/admin/payments?open=${id}`);
  await screen.findByText(id.startsWith('INV') ? '1. Payment' : /^Bank transfer /);
  return app;
};
const buy = async () => {
  await updateDatabase(({ sessions }) => sessions.push({ token: 'r', accountId: 'recycler-11' }));
  tokenStore.save('r');
  await acceptPrice('AUC-0012', 88000);
  tokenStore.clear();
  return 'INV-0012';
};
type User = Awaited<ReturnType<typeof open>>['user'];
async function verify(user: User) {
  await user.click(button('Verify payment'));
  const question = await dialog('Verify this payment?');
  await user.click(question.getByRole('button', { name: 'Verify PKR 96,000' }));
  // The record is then loaded again, with the form for the release.
  await screen.findByLabelText('Collected by');
  expect(
    screen.getByText('PKR 96,000 from Indus Recovery verified. LOT-0011 can be released.'),
  ).toBeVisible();
}
function draw() {
  const pad = screen.getByRole('group', { name: 'Signature of the person collecting' });
  fireEvent.pointerDown(pad, { button: 0, clientX: 10, clientY: 50 });
  for (let step = 1; step <= 8; step += 1) {
    fireEvent.pointerMove(pad, { clientX: 10 + step * 20, clientY: step % 2 ? 20 : 80 });
  }
  fireEvent.pointerUp(pad);
}
const photo = new File([new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0])], 'broken.jpg', {
  type: 'image/jpeg',
});

test('the list says what is waiting, and opens a payment beside it', async () => {
  const { user, getAddress } = await openAs(people.admin, '/admin/payments');
  expect(await screen.findByText('1 transfer to verify, 1 lot ready to release')).toBeVisible();
  // Nothing is overdue, so there is no tab for it.
  expect(screen.queryByRole('tab', { name: /Overdue/ })).toBeNull();
  await user.click(button('Open LOT-0011'));
  expect(getAddress()).toBe('/admin/payments?open=INV-0011');
  expect(await screen.findByText('Amount and reference match')).toBeVisible();
});

test('the overview opens the payments that wait', async () => {
  const { user, getAddress } = await openAs(people.admin, '/admin/overview');
  await screen.findByText('Needs your attention');
  const find = () =>
    screen
      .getAllByRole('link')
      .find((item) => item.getAttribute('href') === '/admin/payments?tab=verify')!;
  await waitFor(() => expect(find()).toBeVisible());
  await user.click(find());
  await waitFor(() => expect(getAddress()).toBe('/admin/payments?tab=verify'));
  expect(await screen.findByRole('tab', { name: 'To verify (1)', selected: true })).toBeVisible();
});

describe('verify', () => {
  test('the exact transfer is chosen, and the lot can leave after it', async () => {
    const { user } = await open();
    expect(screen.getByText('This lot cannot be released')).toBeVisible();
    await verify(user);
    expect(screen.getByLabelText('Collected by')).toHaveValue('');
    expect(screen.getByRole('radio', { name: /Intact/ })).not.toBeChecked();
    expect(screen.getByText('Hina Tariq, Sat 2 Jan, 11:32 am')).toBeVisible();
  });

  test('another amount cannot be verified', async () => {
    const { user } = await open();
    await user.click(screen.getByRole('radio', { name: /PKR 69,000/ }));
    expect(
      screen.getByText(
        /The bank received PKR 27,000 less than the invoice. The reference is not LOT-0011. Choose the right transfer./,
      ),
    ).toBeVisible();
    await user.click(button('Verify payment'));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  test('another sender needs a note', async () => {
    const { user } = await open();
    await act(() => receiveMoney('INV-0011', { sender: 'SHAZIA LATIF', bankNumber: 'TRF-8' }).then(() => undefined));
    await user.click(await screen.findByRole('radio', { name: /SHAZIA LATIF/ }));
    await user.click(button('Verify payment'));
    expect(screen.getByText('Explain why this transfer is right.')).toBeVisible();
    await user.type(screen.getByLabelText('Why this is the right transfer'), 'The owner paid it');
    await verify(user);
    expect(screen.getAllByText(/The owner paid it/)).toHaveLength(2);
  });

  test('another admin is first: the page says who, and nothing can be sent twice', async () => {
    const { user } = await open();
    await user.click(button('Verify payment'));
    await dialog('Verify this payment?');
    const { version } = findInvoice('INV-0011');
    const transfer = readSaved().transfers.find(({ reference, invoiceId }) => reference === 'LOT-0011' && !invoiceId)!;
    await act(() =>
      asAdmin(
        () =>
          verifyPayment('INV-0011', {
            version,
            transferId: transfer.id,
            transferVersion: transfer.version,
          }),
        'EV-S001',
      ),
    );
    expect(await screen.findByText('This was already handled by Asad Mehdi.')).toBeVisible();
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  test('not accepting needs a reason', async () => {
    const { user } = await open();
    await user.click(button('Do not accept'));
    const first = await dialog('Do not accept this transfer?');
    await user.type(first.getByLabelText('Reason, required'), 'The money is not there');
    await user.click(first.getByRole('button', { name: 'Continue' }));
    const second = await dialog('Refuse this transfer now?');
    await user.click(second.getByRole('button', { name: 'Do not accept' }));
    expect(await screen.findByText(/The transfer was not accepted/)).toBeVisible();
    expect(findInvoice('INV-0011').payments.at(-1)).toMatchObject({
      status: 'refused',
      reason: 'The money is not there',
    });
  });
});

describe('bank transfers', () => {
  test('one is added from the statement, and its number only once', async () => {
    const { user } = await openAs(people.admin, '/admin/payments');
    await user.click(await screen.findByRole('button', { name: 'Add bank transfer' }));
    await user.click(await screen.findByRole('button', { name: 'Add transfer' }));
    expect(screen.getByText('Enter the name of the sender.')).toBeVisible();
    await user.type(screen.getByLabelText('Amount'), '69,000');
    await user.type(screen.getByLabelText('Sender'), 'KASUR SCRAP');
    await user.type(screen.getByLabelText('Reference'), 'None');
    await user.type(screen.getByLabelText('Bank transaction number'), 'trf-7727410');
    fireEvent.change(screen.getByLabelText('Date received'), { target: { value: '2027-01-02' } });
    const add = async () => {
      await user.click(button('Add transfer'));
      await user.click((await dialog('Add this transfer?')).getByRole('button', { name: 'Add transfer' }));
    };
    await add();
    expect(await screen.findByText(/This transaction was already added as BT-0008/)).toBeVisible();
    await user.clear(screen.getByLabelText('Bank transaction number'));
    await user.type(screen.getByLabelText('Bank transaction number'), 'TRF-1');
    await add();
    expect(await screen.findByText('BT-0009 is added. Match it to an invoice.')).toBeVisible();
  });

  test('marking it says that the app returns no money', async () => {
    const { user } = await open('BT-0008');
    await user.click(button('Needs a refund'));
    const first = await dialog('Does this money need a refund?');
    await user.type(first.getByLabelText('Reason, required'), 'The company paid twice');
    await user.click(first.getByRole('button', { name: 'Continue' }));
    await user.click((await dialog('Mark this transfer?')).getByRole('button', { name: 'Needs a refund' }));
    expect(await screen.findByText(/This app only records it. It does not return money/)).toBeVisible();
    expect(document.body).not.toHaveTextContent(/was returned|refunded/i);
  });
});

describe('overdue', () => {
  test('the sale can be cancelled, but not while money waits', async () => {
    const id = await buy();
    await makeOverdue(id);
    const { user } = await open(id);
    expect(screen.getByText('What do you want to do?')).toBeVisible();
    expect(button('Cancel sale and sell again')).toBeEnabled();
    await act(() => receiveMoney(id).then(() => undefined));
    expect(await screen.findByText(/is waiting. Match it, or correct/)).toBeVisible();
    await user.click(button('Cancel sale and sell again'));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  test('extending asks for a day, and cancelling sends the lot back', async () => {
    const id = await buy();
    await makeOverdue(id);
    const { user } = await open(id);
    await user.click(button('Extend deadline'));
    expect(screen.getByText('Choose the new deadline.')).toBeVisible();
    await user.click(screen.getByRole('radio', { name: 'Tue 5 Jan, 5 pm' }));
    await user.click(button('Extend deadline'));
    await user.click((await dialog('Extend this deadline?')).getByRole('button', { name: 'Extend deadline' }));
    expect(
      await screen.findByText('Chenab Metal Recovery now has until Tue 5 Jan, 5 pm to pay PKR 88,000.'),
    ).toBeVisible();
    await act(() => makeOverdue(id));
    await user.click(await screen.findByRole('button', { name: 'Cancel sale and sell again' }));
    await user.click((await dialog('Cancel this sale?')).getByRole('button', { name: 'Cancel sale' }));
    expect(await screen.findByText(/Sale of LOT-0012 cancelled/)).toBeVisible();
    await act(() => receiveMoney(id).then(() => undefined));
    expect(await screen.findByText('Needs a refund')).toBeVisible();
    await user.click(screen.getByRole('link', { name: 'Create auction' }));
    await waitFor(() => expect(screen.getByLabelText('Lot')).toHaveValue('LOT-0012'));
  });
});

describe('release', () => {
  test('asks for everything, draws the signature and shows the record', async () => {
    const { user } = await open();
    await verify(user);
    await user.click(button('Release lot'));
    for (const text of [
      'Enter the name of the person collecting.',
      'Enter the vehicle number, like LEB-4827.',
      'Choose the day.',
      'Check the seal.',
      'Ask the collector to sign.',
    ]) {
      expect(screen.getByText(text)).toBeVisible();
    }
    await user.type(screen.getByLabelText('Collected by'), 'Junaid Akhtar');
    await user.type(screen.getByLabelText('Vehicle number'), 'leb-4827');
    await user.selectOptions(screen.getByLabelText('Date'), '2027-01-02');
    await user.click(screen.getByRole('radio', { name: 'Intact' }));
    draw();
    await user.click(button('Clear the signature'));
    expect(screen.getByText('Ask the collector to sign.')).toBeVisible();
    draw();
    expect(screen.queryByText('Ask the collector to sign.')).toBeNull();
    await user.click(button('Release lot'));
    const question = await dialog('Release this lot?');
    expect(question.getByText('LEB-4827')).toBeVisible();
    await user.click(question.getByRole('button', { name: 'Release lot' }));
    expect(await screen.findByRole('link', { name: 'Handover record' })).toHaveAttribute(
      'href',
      '/admin/payments/INV-0011/handover',
    );
    expect(screen.getByText('LOT-0011 released to Junaid Akhtar, Indus Recovery.')).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Release lot' })).toBeNull();
  });

  test('a broken seal locks the lot, also after a refresh', async () => {
    const app = await open();
    await verify(app.user);
    await app.user.click(screen.getByRole('radio', { name: /Broken/ }));
    expect(screen.queryByLabelText('Collected by')).toBeNull();
    await app.user.type(screen.getByLabelText('What is wrong with the seal'), 'It was cut on one side');
    await app.user.upload(screen.getByLabelText(/Photo of the broken seal/, { selector: 'input' }), photo);
    await screen.findByText('broken.jpg');
    await app.user.click(button('Report broken seal'));
    await app.user.click(
      (await dialog('Report this broken seal?')).getByRole('button', { name: 'Report broken seal' }),
    );
    expect(await screen.findByRole('button', { name: 'Weigh and seal again' })).toBeVisible();
    app.unmount();
    tokenStore.clear();
    await open();
    expect(screen.getByText(/Seal S-0411 is broken. It was cut on one side/)).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Release lot' })).toBeNull();
  });
});
