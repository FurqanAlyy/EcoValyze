import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';

import * as registration from '@/api/registration';
import * as server from '@/api/mock/server';

import { changeInOtherTab, files, openApp, people } from '../../../test/app';
import { readSaved } from '../../../test/storage';

jest.mock('@/api/mock/server', () => ({
  ...jest.requireActual<object>('@/api/mock/server'),
  mockDelay: jest.fn(() => Promise.resolve()),
}));
jest.mock('@/api/registration', () => {
  const actual = jest.requireActual<typeof registration>('@/api/registration');
  return { ...actual, submitRegistration: jest.fn(actual.submitRegistration) };
});
const submitRegistration = jest.mocked(registration.submitRegistration);
const mockDelay = jest.mocked(server.mockDelay);

beforeEach(() => {
  submitRegistration.mockClear();
  mockDelay.mockImplementation(() => Promise.resolve());
});

type App = ReturnType<typeof openApp>;
const password = 'Jhelum2027';
const documents = ['Company registration', 'NTN certificate', 'Environmental approval'];
const press = (app: App, name: string) => app.user.click(screen.getByRole('button', { name }));

/** Pasting is much faster than typing each letter. */
async function fill(app: App, values: Record<string, string>) {
  for (const [label, value] of Object.entries(values)) {
    const field = screen.getByLabelText(label);
    await app.user.clear(field);
    await app.user.click(field);
    await app.user.paste(value);
  }
}

async function fillCompany(app: App, changes: Record<string, string> = {}) {
  await screen.findByRole('heading', { name: 'Company details' });
  await fill(app, {
    'Registered company name': 'Jhelum Recovery (Pvt) Ltd',
    'Company registration number': '0101010',
    'National Tax Number (NTN)': '50505057',
    'Registered address': '5 Canal Road',
    City: 'Lahore',
    'Company phone': '042 00000000',
    ...changes,
  });
  await app.user.click(screen.getByLabelText('Laptops'));
  await press(app, 'Continue');
}

async function fillContact(app: App, changes: Record<string, string> = {}) {
  await screen.findByRole('heading', { name: 'Contact person' });
  await fill(app, {
    'Full name': 'Amna Yousaf',
    Role: 'Owner',
    'Work email': 'amna@jhelum.example',
    Mobile: '0300 1234567',
    'Create password': password,
    ...changes,
  });
  await press(app, 'Continue');
}

const getInput = (document: string) =>
  within(screen.getByRole('region', { name: document })).getByLabelText(/file, /);

async function uploadAll(app: App) {
  await screen.findByRole('heading', { level: 1, name: 'Documents' });
  for (const document of documents) await app.user.upload(getInput(document), files.pdf());
  await screen.findByText('3 of 3 uploaded');
}

const getNewCompanies = () =>
  readSaved().companies.filter(({ ntn }) => ntn === '5050505-7');

test('registers a company and shows its verification status', async () => {
  const app = openApp('/login');
  await app.user.click(await screen.findByRole('link', { name: 'Register your company' }));
  await fillCompany(app);
  await fillContact(app);
  await uploadAll(app);
  expect(getNewCompanies()).toEqual([]);
  await press(app, 'Submit for review');
  expect(await screen.findByText('We are checking your documents')).toBeVisible();
  expect(app.getAddress()).toBe('/recycler/verification');
  expect(screen.getByText(/^Jhelum Recovery \(Pvt\) Ltd, submitted/)).toBeVisible();

  const [company] = getNewCompanies();
  expect(company).toMatchObject({ id: 'REC-0020', status: 'pending', buys: ['laptop'] });
  expect(company?.documents.map(({ file }) => file)).toEqual(
    documents.map(() => ({ name: 'document.pdf', type: 'application/pdf', size: 15 })),
  );
  const saved = JSON.stringify([readSaved(), { ...sessionStorage }]);
  expect(saved).not.toContain(password);
  expect(saved).not.toContain('%PDF');
});

test('step 1 shows what is wrong, and goes to the first field', async () => {
  const app = openApp('/register');
  await screen.findByRole('heading', { name: 'Company details' });
  await press(app, 'Continue');
  expect(screen.getByLabelText('Registered company name')).toHaveFocus();
  expect(screen.getAllByRole('alert')).toHaveLength(7);
  await fillCompany(app, { 'National Tax Number (NTN)': '123', 'Company phone': '123' });
  expect(screen.getByLabelText('National Tax Number (NTN)')).toHaveFocus();
  expect(screen.getAllByRole('alert')).toHaveLength(2);
});

test('step 2 checks the email, mobile and password', async () => {
  const app = openApp('/register');
  await fillCompany(app);
  await fillContact(app, { 'Work email': 'amna', Mobile: '0421234567', 'Create password': 'weak' });
  expect(screen.getByText('Enter an email like name@example.com.')).toBeVisible();
  expect(screen.getByText(/1 digit short/)).toBeVisible();
  expect(screen.getByText('Use a password that meets all three rules.')).toBeVisible();
});

test('a registration number, NTN or email in use shows an error on that field', async () => {
  const app = openApp('/register');
  await fillCompany(app, {
    'Company registration number': '0098214',
    'National Tax Number (NTN)': '4120857-3',
  });
  const number = screen.getByLabelText('Company registration number');
  await waitFor(() => expect(number).toHaveAccessibleDescription(/already registered/));
  expect(number).toHaveFocus();
  expect(screen.getByLabelText('National Tax Number (NTN)')).toHaveAccessibleDescription(
    /already registered/,
  );
  await fill(app, {
    'Company registration number': '0101010',
    'National Tax Number (NTN)': '5050505-7',
  });
  await press(app, 'Continue');
  await fillContact(app, { 'Work email': people.pending.toUpperCase() });
  await waitFor(() =>
    expect(screen.getByLabelText('Work email')).toHaveAccessibleDescription(
      'This email already has an account. Log in or use another email.',
    ),
  );
});

test('keeps the answers and documents when moving between the steps', async () => {
  const app = openApp('/register');
  await fillCompany(app);
  await fillContact(app);
  await uploadAll(app);
  await app.user.click(screen.getByRole('link', { name: 'Back' }));
  expect(screen.getByLabelText('Work email')).toHaveValue('amna@jhelum.example');
  expect(screen.getByLabelText('Create password')).toHaveValue(password);
  await app.user.click(screen.getByRole('link', { name: 'Company details, done' }));
  expect(screen.getByLabelText('City')).toHaveValue('Lahore');
  expect(screen.getByLabelText('Laptops')).toBeChecked();
  await press(app, 'Continue');
  await screen.findByRole('heading', { name: 'Contact person' });
  await press(app, 'Continue');
  expect(await screen.findByText('3 of 3 uploaded')).toBeVisible();
});

test('warns before leaving with answers, and not without', async () => {
  const app = openApp('/register');
  const city = await screen.findByLabelText('City');
  const isRefreshStopped = () => !fireEvent(window, new Event('beforeunload', { cancelable: true }));
  expect(isRefreshStopped()).toBe(false);
  await app.user.type(city, 'L');
  expect(isRefreshStopped()).toBe(true);
  await app.user.click(screen.getByRole('link', { name: 'Cancel' }));
  const dialog = await screen.findByRole('dialog', { name: 'Leave registration?' });
  await app.user.click(within(dialog).getByRole('button', { name: 'Stay' }));
  expect(screen.getByLabelText('City')).toHaveValue('L');
  await app.user.click(screen.getByRole('link', { name: 'Log in' }));
  await app.user.click(await screen.findByRole('button', { name: 'Leave' }));
  await waitFor(() => expect(app.getAddress()).toBe('/login'));
  expect(isRefreshStopped()).toBe(false);
});

test('a later step cannot be opened first, such as after a refresh', async () => {
  const app = openApp('/register/documents');
  expect(await screen.findByRole('heading', { name: 'Company details' })).toBeVisible();
  expect(app.getAddress()).toBe('/register');
});

describe('documents', () => {
  async function openDocuments() {
    const app = openApp('/register');
    await fillCompany(app);
    await fillContact(app);
    await screen.findByRole('heading', { level: 1, name: 'Documents' });
    return { app, section: within(screen.getByRole('region', { name: 'NTN certificate' })) };
  }

  test('refuses a wrong type, a false PDF and a file that is too large', async () => {
    const { app, section } = await openDocuments();
    const large = files.pdf('large.pdf');
    Object.defineProperty(large, 'size', { value: 11 * 1024 * 1024 });
    for (const [file, message] of [
      [files.word(), '.docx files are not accepted.'],
      [files.fake(), 'This is not a real PDF file.'],
      [large, 'This file is over 10 MB.'],
    ] as const) {
      await app.user.upload(getInput('NTN certificate'), file);
      await waitFor(() => expect(section.getByRole('alert')).toHaveTextContent(message));
    }
    expect(readSaved().uploads).toEqual([]);
    await app.user.upload(getInput('NTN certificate'), files.pdf());
    expect(await section.findByText('Uploaded')).toBeVisible();
    expect(section.queryByRole('alert')).toBeNull();
  });

  test('a failed upload can be tried again, and a bad replacement keeps the good file', async () => {
    const { app, section } = await openDocuments();
    await app.user.upload(getInput('NTN certificate'), files.pdf('fail.pdf'));
    expect(await section.findByText(/The connection was lost/)).toBeVisible();
    await app.user.upload(getInput('NTN certificate'), files.pdf('good.pdf'));
    await section.findByText('Uploaded');
    await app.user.upload(getInput('NTN certificate'), files.word());
    expect(await section.findByText(/approval\.docx: \.docx files/)).toBeVisible();
    expect(section.getByText(/^good\.pdf/)).toBeVisible();
    expect(screen.getByText('1 of 3 uploaded')).toBeVisible();
    await app.user.upload(getInput('NTN certificate'), files.pdf('better.pdf'));
    expect(await section.findByText(/^better\.pdf/)).toBeVisible();
  });

  test('shows the progress and can be cancelled', async () => {
    const { app, section } = await openDocuments();
    let next = () => undefined as void;
    mockDelay.mockImplementation(() => new Promise((resolve) => (next = resolve)));
    await app.user.upload(getInput('NTN certificate'), files.pdf());
    const bar = await section.findByRole('progressbar');
    await act(async () => next());
    expect(bar).toHaveAttribute('aria-valuenow', '4');
    await app.user.click(section.getByRole('button', { name: /^Cancel upload/ }));
    await act(async () => next());
    expect(section.getByText('No file chosen')).toBeVisible();
    expect(readSaved().uploads).toEqual([]);
  });

  test('says which documents are missing', async () => {
    const { app } = await openDocuments();
    await press(app, 'Submit for review');
    expect(screen.getAllByText('Upload this document.')).toHaveLength(3);
    expect(getInput('Company registration')).toHaveFocus();
    expect(submitRegistration).not.toHaveBeenCalled();
  });
});

describe('submitting', () => {
  async function openSubmit() {
    const app = openApp('/register');
    await fillCompany(app);
    await fillContact(app);
    await uploadAll(app);
    return app;
  }

  test('a double click creates one company', async () => {
    const app = await openSubmit();
    await app.user.dblClick(screen.getByRole('button', { name: 'Submit for review' }));
    await screen.findByText('We are checking your documents');
    expect(submitRegistration).toHaveBeenCalledTimes(1);
    expect(getNewCompanies()).toHaveLength(1);
  });

  test('trying again after a lost answer creates one company', async () => {
    const app = await openSubmit();
    submitRegistration.mockImplementationOnce(async (...input) => {
      await jest
        .requireActual<typeof registration>('@/api/registration')
        .submitRegistration(...input);
      return { ok: false, error: 'network' };
    });
    await press(app, 'Submit for review');
    expect(await screen.findByText(/We could not connect/)).toBeVisible();
    await press(app, 'Submit for review');
    await screen.findByText('We are checking your documents');
    expect(getNewCompanies()).toHaveLength(1);
    expect(readSaved().companies.filter(({ registrationId }) => registrationId)).toHaveLength(1);
  });

  test('an NTN that was taken meanwhile goes back to its field', async () => {
    const app = await openSubmit();
    changeInOtherTab(({ companies }) => {
      companies[0]!.ntn = '5050505-7';
    });
    await press(app, 'Submit for review');
    await screen.findByRole('heading', { name: 'Company details' });
    const ntn = screen.getByLabelText('National Tax Number (NTN)');
    expect(ntn).toHaveFocus();
    expect(ntn).toHaveAccessibleDescription(/already registered/);
    await fill(app, { 'National Tax Number (NTN)': '5050505-8' });
    await press(app, 'Continue');
    await screen.findByRole('heading', { name: 'Contact person' });
    await press(app, 'Continue');
    await screen.findByText('3 of 3 uploaded');
    await press(app, 'Submit for review');
    expect(await screen.findByText('We are checking your documents')).toBeVisible();
  });
});
