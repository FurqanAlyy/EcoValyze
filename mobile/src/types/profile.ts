import type { BankAccount } from './bankAccount';
import type { LahoreArea } from './pickup';

export type SavedAddress = {
  id: string;
  /** Such as "Home". */
  label: string;
  /** Without the area, such as "House 42, Block G". */
  address: string;
  area: LahoreArea;
  /** Exactly one address is the default, when there are any. */
  isDefault: boolean;
};

/** Without an ID, a new address is added. */
export type AddressInput = Omit<SavedAddress, 'id'> & { id?: string };

export type Profile = {
  fullName: string;
  email: string;
  phone: string;
  addresses: SavedAddress[];
  /** Null when the user has not added one. */
  bankAccount: BankAccount | null;
};

export type NotificationGroup = 'offers' | 'pickups' | 'payments' | 'account';

export type NotificationSetting = {
  group: NotificationGroup;
  enabled: boolean;
  /** Always on, because it needs the user's answer or protects the account. */
  locked: boolean;
};
