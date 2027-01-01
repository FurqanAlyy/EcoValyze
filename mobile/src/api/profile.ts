// Mock implementation. Replace the function bodies with HTTP calls when the backend is ready.
import type { User } from '@/types/auth';
import { isLahoreArea } from '@/types/pickup';
import type {
  AddressInput,
  NotificationGroup,
  NotificationSetting,
  Profile,
  SavedAddress,
} from '@/types/profile';
import type { Result } from '@/types/result';
import { checkFullName, checkPhone, normalizePhone } from '@/utils/validation';

import type { MockAccount } from './mock/accounts';
import { lockedGroups } from './mock/notifications';
import { takeSaveProblem } from './mock/options';
import { withAccount } from './mock/request';
import { fail, succeed } from './mock/server';
import { settings } from './mock/settings';

export type ProfileError = 'invalidSession' | 'network';
export type SaveProfileError = ProfileError | 'invalidDetails';
export type AddressError = SaveProfileError | 'notFound' | 'tooMany';

export function getProfile(): Promise<Result<Profile, ProfileError>> {
  return withAccount(({ account }) =>
    succeed({
      fullName: account.fullName,
      email: account.email,
      phone: account.phone,
      addresses: account.addresses ?? [],
      bankAccount: account.bankAccount ?? null,
    }),
  );
}

/** The email is not an input, because changing it needs verification. */
export function updateDetails(input: {
  fullName: string;
  phone: string;
}): Promise<Result<User, SaveProfileError>> {
  return withAccount(({ account }) => {
    if (takeSaveProblem('noConnection')) return fail('network');
    if (checkFullName(input.fullName) || checkPhone(input.phone)) return fail('invalidDetails');
    account.fullName = input.fullName.trim();
    account.phone = normalizePhone(input.phone);
    const { id, fullName, email, role } = account;
    return succeed({ id, fullName, email, role });
  });
}

let addressCount = 0;

/** The first address is always the default. Booked pickups keep their own copy of an address. */
export function saveAddress(input: AddressInput): Promise<Result<SavedAddress[], AddressError>> {
  return withAccount(({ account }) => {
    if (takeSaveProblem('noConnection')) return fail('network');
    const addresses = account.addresses ?? [];
    const existing = addresses.find(({ id }) => id === input.id);
    if (input.id !== undefined && !existing) return fail('notFound');
    const label = input.label.trim();
    const address = input.address.trim();
    if (!label || !address || !isLahoreArea(input.area)) return fail('invalidDetails');
    if (!existing && addresses.length >= settings.maxAddresses) return fail('tooMany');
    const saved: SavedAddress = {
      id: existing?.id ?? `mock-address-${++addressCount}`,
      label,
      address,
      area: input.area,
      // The default is changed by choosing another one, never by switching it off.
      isDefault: input.isDefault || existing?.isDefault === true || addresses.length === 0,
    };
    const others = addresses.map((item) =>
      saved.isDefault && item.id !== saved.id ? { ...item, isDefault: false } : item,
    );
    return setAddresses(
      account,
      existing ? others.map((item) => (item.id === saved.id ? saved : item)) : [...others, saved],
    );
  });
}

/** When the default is deleted, the first one that is left becomes the default. */
export function deleteAddress(id: string): Promise<Result<SavedAddress[], AddressError>> {
  return withAccount(({ account }) => {
    if (takeSaveProblem('noConnection')) return fail('network');
    const addresses = account.addresses ?? [];
    const left = addresses.filter((item) => item.id !== id);
    if (left.length === addresses.length) return fail('notFound');
    const hasDefault = left.some(({ isDefault }) => isDefault);
    return setAddresses(
      account,
      left.map((item, index) => (!hasDefault && index === 0 ? { ...item, isDefault: true } : item)),
    );
  });
}

function setAddresses(account: MockAccount, addresses: SavedAddress[]) {
  account.addresses = addresses;
  return succeed(addresses);
}

const groups: readonly NotificationGroup[] = ['offers', 'pickups', 'payments', 'account'];

function toSettings({ turnedOff = [] }: MockAccount): NotificationSetting[] {
  return groups.map((group) => {
    const locked = lockedGroups.includes(group);
    return { group, locked, enabled: locked || !turnedOff.includes(group) };
  });
}

export function getNotificationSettings(): Promise<Result<NotificationSetting[], ProfileError>> {
  return withAccount(({ account }) => succeed(toSettings(account)));
}

/** Refuses to turn off what is always on. Old notifications stay. */
export function setNotificationSetting(
  group: NotificationGroup,
  enabled: boolean,
): Promise<Result<NotificationSetting[], ProfileError | 'notAllowed'>> {
  return withAccount(({ account }) => {
    if (takeSaveProblem('noConnection')) return fail('network');
    if (!enabled && lockedGroups.includes(group)) return fail('notAllowed');
    const others = (account.turnedOff ?? []).filter((item) => item !== group);
    account.turnedOff = enabled ? others : [...others, group];
    return succeed(toSettings(account));
  });
}
