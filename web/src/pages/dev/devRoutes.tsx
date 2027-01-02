import type { RouteObject } from 'react-router';

import { ComponentsPage } from './ComponentsPage';
import { DemoDataPage } from './DemoDataPage';

/** Loaded only in development. */
export const devRoutes: RouteObject[] = [
  { path: '/dev/components', element: <ComponentsPage /> },
  { path: '/dev/data', element: <DemoDataPage /> },
];
