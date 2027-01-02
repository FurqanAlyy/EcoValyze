import type { UserRole } from '@/types/auth';

import type { IconName } from './Icon';

type MenuItem = { label: string; icon: IconName; path: string };
type MenuGroup = { title?: string; items: readonly MenuItem[] };

/** Only for finding the way. The server must check what each role may see and do. */
export const menus: Record<UserRole, readonly MenuGroup[]> = {
  admin: [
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
  ],
  recycler: [
    {
      items: [
        { label: 'Auctions', icon: 'auctions', path: '/recycler/auctions' },
        { label: 'Purchases', icon: 'receipt', path: '/recycler/purchases' },
        { label: 'Company profile', icon: 'company', path: '/recycler/company' },
      ],
    },
  ],
};

export const roleLabels: Record<UserRole, string> = { admin: 'Admin', recycler: 'Recycler' };
