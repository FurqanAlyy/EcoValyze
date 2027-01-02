import type { RouteObject } from 'react-router';

import { NotFoundInLayout, NotFoundPage } from '@/pages/NotFoundPage';
import { RoleLayout } from '@/pages/RoleLayout';

const noPage = <NotFoundInLayout />;

/** Real pages are added to `children`, at the addresses in `components/menus.ts`. */
export const routes: RouteObject[] = [
  {
    path: '/admin',
    element: <RoleLayout key="admin" role="admin" />,
    children: [
      { index: true, element: noPage },
      { path: '*', element: noPage },
    ],
  },
  {
    path: '/recycler',
    element: <RoleLayout key="recycler" role="recycler" />,
    children: [
      { index: true, element: noPage },
      { path: '*', element: noPage },
    ],
  },
  { path: '*', element: <NotFoundPage /> },
];
