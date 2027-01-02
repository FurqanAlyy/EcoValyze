import { addresses } from '@/auth/access';
import type { User, UserRole } from '@/types/auth';

import type { IconName } from './Icon';

type MenuItem = {
  label: string;
  icon: IconName;
  path: string;
  /** Other pages that belong to this item, such as an invoice. */
  alsoFor?: string;
};
type MenuGroup = { title?: string; items: readonly MenuItem[] };

export const adminMenu: readonly MenuGroup[] = [
  { items: [{ label: 'Overview', icon: 'overview', path: addresses.adminOverview }] },
  {
    title: 'Operations',
    items: [
      { label: 'Submissions', icon: 'submissions', path: addresses.submissions },
      { label: 'Pickups', icon: 'pickups', path: addresses.pickups },
      { label: 'Payouts', icon: 'payouts', path: addresses.payouts },
    ],
  },
  {
    title: 'Warehouse',
    items: [
      { label: 'Inventory', icon: 'inventory', path: addresses.inventory },
      { label: 'Bulk lots', icon: 'lots', path: addresses.lots },
    ],
  },
  {
    title: 'Sales',
    items: [
      { label: 'Auctions', icon: 'auctions', path: addresses.adminAuctions },
      { label: 'Recycler payments', icon: 'receipt', path: addresses.recyclerPayments },
    ],
  },
  {
    title: 'People',
    items: [
      { label: 'Users and agents', icon: 'users', path: addresses.users },
      { label: 'Recyclers', icon: 'company', path: addresses.recyclers },
    ],
  },
  {
    title: 'Insights',
    items: [
      { label: 'Heatmap', icon: 'heatmap', path: addresses.heatmap },
      { label: 'Rates', icon: 'rates', path: addresses.rates },
    ],
  },
];

const auctions: MenuItem = { label: 'Auctions', icon: 'auctions', path: addresses.auctions };

/** Until a company is approved, its profile is the verification status, as in the designs. */
export function getMenu({ role, company }: User): readonly MenuGroup[] {
  if (role === 'admin') return adminMenu;
  if (company?.status !== 'approved') {
    return [
      {
        items: [
          auctions,
          { label: 'Company profile', icon: 'company', path: addresses.verification },
        ],
      },
    ];
  }
  return [
    {
      items: [
        auctions,
        {
          label: 'Purchases',
          icon: 'receipt',
          path: addresses.purchases,
          alsoFor: addresses.invoices,
        },
        { label: 'Company profile', icon: 'company', path: addresses.company },
      ],
    },
  ];
}

export const roleLabels: Record<UserRole, string> = { admin: 'Admin', recycler: 'Recycler' };
