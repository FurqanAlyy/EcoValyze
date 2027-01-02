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
  { items: [{ label: 'Overview', icon: 'overview', path: '/admin/overview' }] },
  {
    title: 'Operations',
    items: [
      { label: 'Submissions', icon: 'submissions', path: '/admin/submissions' },
      { label: 'Pickups', icon: 'pickups', path: '/admin/pickups' },
      { label: 'Payouts', icon: 'payouts', path: '/admin/payouts' },
    ],
  },
  {
    title: 'Warehouse',
    items: [
      { label: 'Inventory', icon: 'inventory', path: '/admin/inventory' },
      { label: 'Bulk lots', icon: 'lots', path: '/admin/lots' },
    ],
  },
  {
    title: 'Sales',
    items: [
      { label: 'Auctions', icon: 'auctions', path: '/admin/auctions' },
      { label: 'Recycler payments', icon: 'receipt', path: '/admin/payments' },
    ],
  },
  {
    title: 'People',
    items: [
      { label: 'Users and agents', icon: 'users', path: '/admin/users' },
      { label: 'Recyclers', icon: 'company', path: '/admin/recyclers' },
    ],
  },
  {
    title: 'Insights',
    items: [
      { label: 'Heatmap', icon: 'heatmap', path: '/admin/heatmap' },
      { label: 'Rates', icon: 'rates', path: '/admin/rates' },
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
