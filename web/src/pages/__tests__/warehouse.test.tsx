import { act, screen, waitFor, within } from '@testing-library/react';

import * as demo from '@/api/dev/demoWarehouse';
import type { Database } from '@/api/mock/database';

import * as admin from '../../../test/admin';
import { changeInOtherTab, openAs, people } from '../../../test/app';
import { readSaved } from '../../../test/storage';

jest.mock('@/api/mock/server', () => ({
  ...jest.requireActual<object>('@/api/mock/server'),
  mockDelay: () => Promise.resolve(),
}));

const inAct =
  <Input extends unknown[], Answer>(request: (...input: Input) => Promise<Answer>) =>
  (...input: Input): Promise<Answer> =>
    act(async () => request(...input));
const fillLot = inAct(demo.fillLot);
const setLotDay = inAct(demo.setLotDay);
const startAuction = inAct(admin.startAuction);

const photo = (name = 'photo.jpg') =>
  new File([new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0])], name, { type: 'image/jpeg' });
const findLot = (name: string, database: Database = readSaved()) => {
  const lot = database.lots.find((item) => item.lot === name);
  if (!lot) throw new Error(`${name} is missing.`);
  return lot;
};
const button = (name: string | RegExp) => screen.getByRole('button', { name });
const group = (name: string) => within(screen.getByRole('group', { name }));

describe('inventory', () => {
  test('every count comes from the data, and the tabs show other devices', async () => {
    const { user } = await openAs(people.admin, '/admin/inventory');
    const total = await screen.findByText(/^\d+ devices in the Lahore warehouse$/);
    const before = Number.parseInt(total.textContent ?? '', 10);
    changeInOtherTab((database) => {
      database.devices = database.devices.filter(({ tag }) => tag !== 'WH-01283');
    });
    expect(
      await screen.findByText(`${before - 1} devices in the Lahore warehouse`),
    ).toBeVisible();

    await user.click(screen.getByRole('tab', { name: /With agents/ }));
    expect(await screen.findByRole('button', { name: 'Receive EV-20416' })).toBeVisible();
    expect(screen.queryByLabelText('Category')).not.toBeInTheDocument();
  });

  test('the record shows who, what and when, and nothing to change it', async () => {
    await openAs(people.admin, '/admin/inventory?open=WH-01280');
    const panel = within(await screen.findByRole('complementary', { name: /WH-01280/ }));
    expect(await panel.findByText('Custody history')).toBeVisible();
    expect(panel.getByText('Received at the warehouse')).toBeVisible();
    expect(panel.getAllByText(/Hina Tariq/)[0]).toBeVisible();
    expect(panel.queryByRole('button', { name: /edit|delete|remove/i })).not.toBeInTheDocument();
    expect(panel.getAllByText('Not yet').length).toBeGreaterThan(0);
  });
});

describe('receive device', () => {
  const open = async () => {
    const app = await openAs(people.admin, '/admin/inventory?open=receive');
    const field = await screen.findByLabelText('Scan or enter a reference');
    return { ...app, field };
  };

  test('says what is wrong with each reference', async () => {
    const { user, field } = await open();
    // So a scanner can start at once.
    expect(field).toHaveFocus();
    expect(await screen.findByText('Next free tag WH-01284')).toBeVisible();
    const { submissions } = readSaved();
    const withStatus = (status: string) =>
      submissions.find((item) => item.status === status)?.reference ?? '';
    await user.type(field, '{Enter}');
    expect(screen.getByText(/Scan or enter a reference, such as/)).toBeVisible();
    const cases: [string, RegExp][] = [
      ['EV-99999', /There is no device with EV-99999/],
      ['nonsense', /There is no device with NONSENSE/],
      [withStatus('pickupScheduled'), /is not verified yet/],
      [withStatus('cancelled'), /was cancelled, so it cannot be received/],
      [withStatus('declined'), /was declined, so it cannot be received/],
      ['EV-20415', /EV-20415 already has the tag WH-\d{5}, received .+ by Hina Tariq/],
    ];
    for (const [reference, message] of cases) {
      // Like a scanner: it types over the last one, and sends Enter.
      await user.type(field, `${reference}{Enter}`, {
        initialSelectionStart: 0,
        initialSelectionEnd: 99,
      });
      expect(await screen.findByText(message)).toBeVisible();
    }
    expect(screen.queryByRole('button', { name: /Assign/ })).not.toBeInTheDocument();
  });

  test('nothing is chosen before, and a device in another condition gets a note and a photo', async () => {
    const { user, field, getAddress } = await open();
    await user.type(field, 'EV-20416');
    await user.click(await screen.findByRole('button', { name: 'Assign WH-01284' }));
    screen.getAllByRole('radio').forEach((radio) => expect(radio).not.toBeChecked());
    expect(screen.getByText('Choose the condition you see.')).toBeVisible();
    expect(screen.getByText('Choose what happened to the data.')).toBeVisible();
    expect(screen.getByText('Enter the weight in kilograms.')).toBeVisible();

    await user.click(group('Condition you see').getAllByRole('radio')[0]!);
    expect(await screen.findByText('Describe what is different.')).toBeVisible();
    await user.type(screen.getByLabelText('What is different'), 'It starts after charging.');
    await user.upload(screen.getByLabelText(/Photo of the difference/, { selector: 'input' }), photo());
    await screen.findByText(/photo\.jpg/);
    await user.click(group('Data on the device').getByLabelText('Erased'));
    await user.type(screen.getByLabelText('Weight in kg'), '190');
    expect(screen.getByText(/Enter kilograms, not grams/)).toBeVisible();
    await user.clear(screen.getByLabelText('Weight in kg'));
    await user.type(screen.getByLabelText('Weight in kg'), '0.19');
    await waitFor(() =>
      expect(screen.queryByText('Add a photo of the difference.')).not.toBeInTheDocument(),
    );
    await user.click(button('Assign WH-01284'));
    const dialog = within(await screen.findByRole('dialog', { name: 'Receive this device?' }));
    await user.dblClick(dialog.getByRole('button', { name: 'Receive device' }));
    expect(await screen.findByText(/received as WH-01284 and added to LOT-0019/)).toBeVisible();
    expect(readSaved().devices.filter(({ reference }) => reference === 'EV-20416')).toHaveLength(1);
    expect(getAddress()).toBe('/admin/inventory');
  });

  test('a flagged device is on the overview until an admin checked it', async () => {
    const { user, router } = await openAs(people.admin);
    await screen.findByText('Devices for manual review');
    changeInOtherTab((database) => {
      const device = database.devices.find(({ tag }) => tag === 'WH-01280');
      if (!device) throw new Error('WH-01280 is missing.');
      device.flag = {
        agentCondition: device.condition === 'damaged' ? 'noDamage' : 'damaged',
        note: 'The screen is broken.',
        photo: { name: 'screen.jpg', type: 'image/jpeg', size: 1 },
      };
    });
    const row = (await screen.findByText('Device in another condition')).closest('li');
    await user.click(within(row!).getByRole('link'));
    expect(await screen.findByText('The screen is broken.')).toBeVisible();
    await user.click(button('Mark as checked'));
    expect(await screen.findByText('Different condition checked')).toBeVisible();
    await act(async () => router.navigate('/admin/overview'));
    await screen.findByText('Devices for manual review');
    expect(screen.queryByText('Device in another condition')).not.toBeInTheDocument();
  });

  test('the form stays when another admin takes the tag, and the new one is shown', async () => {
    const { user, field } = await open();
    await user.type(field, 'EV-20416');
    await user.type(await screen.findByLabelText('Weight in kg'), '0.19');
    changeInOtherTab((database) => {
      database.nextTag = 1290;
    });
    expect(await screen.findByRole('button', { name: 'Assign WH-01290' })).toBeVisible();
    expect(screen.getByLabelText('Weight in kg')).toHaveValue('0.19');
  });
});

describe('lots', () => {
  test('only a sealed lot offers an auction, and a ready one can be sealed', async () => {
    const { user, router } = await openAs(people.admin, '/admin/lots');
    const openLots = within(await screen.findByRole('table', { name: 'Open lots' }));
    expect(openLots.getByText('34 of 50')).toBeVisible();
    expect(openLots.queryByRole('link', { name: /auction|seal/i })).not.toBeInTheDocument();
    await fillLot('LOT-0019', 50);
    await user.click(await screen.findByRole('link', { name: 'Weigh and seal LOT-0019' }));

    expect(await screen.findByText('50 of 50')).toBeVisible();
    expect(screen.queryByRole('link', { name: 'Create auction' })).not.toBeInTheDocument();
    await user.click(button('Weigh and seal'));
    await user.click(await screen.findByRole('button', { name: 'Seal lot' }));
    expect(screen.getByText('Enter the weight that you measured.')).toBeVisible();
    expect(screen.getByText('Enter the number on the seal.')).toBeVisible();
    expect(screen.getByText('Add at least one photo of the sealed lot.')).toBeVisible();

    await user.type(screen.getByLabelText('Measured weight in kg'), '20');
    await user.tab();
    expect(await screen.findByText(/which is over 3%/)).toBeVisible();
    await user.type(screen.getByLabelText('Seal number'), 's-0418');
    await user.upload(screen.getByLabelText(/Photo of the sealed lot/, { selector: 'input' }), photo('seal.jpg'));
    await screen.findByText(/seal\.jpg/);
    await user.click(button('Seal lot'));
    expect(await screen.findByText('Explain the difference in weight.')).toBeVisible();
    await user.type(screen.getByLabelText('Why the weight differs'), 'Weighed with the box.');
    await waitFor(() =>
      expect(screen.queryByText('Add at least one photo of the sealed lot.')).not.toBeInTheDocument(),
    );
    await user.click(button('Seal lot'));
    const confirm = async () =>
      user.click(
        within(await screen.findByRole('dialog', { name: 'Seal this lot?' })).getByRole('button', {
          name: 'Seal lot',
        }),
      );
    await confirm();
    expect(await screen.findByText(/S-0418 was already used for LOT-0018/)).toBeVisible();
    await user.clear(screen.getByLabelText('Seal number'));
    await user.type(screen.getByLabelText('Seal number'), 'S-0419');
    await user.click(button('Seal lot'));
    await confirm();
    expect(await screen.findByText(/LOT-0019 is sealed with S-0419/)).toBeVisible();
    await user.click(await screen.findByRole('link', { name: 'Create auction' }));
    await waitFor(() => expect(screen.getByLabelText('Lot')).toHaveValue('LOT-0019'));
    expect(router.state.location.search).toBe('?lot=LOT-0019');
  });

  test('opening a seal needs a reason, and is not offered during an auction', async () => {
    const { user } = await openAs(people.admin, '/admin/lots/LOT-0018');
    await user.click(await screen.findByRole('button', { name: 'Open seal' }));
    const panel = within(await screen.findByRole('dialog', { name: /Open seal/ }));
    await user.click(panel.getByRole('button', { name: 'Open seal' }));
    expect(screen.getByText('Write why you open the seal.')).toBeVisible();
    await user.type(screen.getByLabelText('Reason'), 'The photo is missing.');
    await startAuction('LOT-0018');
    await waitFor(() =>
      expect(screen.queryByRole('button', { name: 'Open seal' })).not.toBeInTheDocument(),
    );
    expect(findLot('LOT-0018').seals[0]?.opened).toBeUndefined();
  });

  test('day 29 waits and day 30 is ready', async () => {
    await openAs(people.admin, '/admin/lots/LOT-0020');
    await screen.findByText('14 of 50');
    await setLotDay('LOT-0020', 29);
    expect(await screen.findByText('Day 29 of 30')).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Weigh and seal' })).not.toBeInTheDocument();
    await setLotDay('LOT-0020', 30);
    expect(await screen.findByText('Day 30 of 30')).toBeVisible();
    expect(button('Weigh and seal')).toBeVisible();
  });

  test('a lot that is not there', async () => {
    await openAs(people.admin, '/admin/lots/LOT-9999');
    expect(await screen.findByText('This lot was not found')).toBeVisible();
  });
});
