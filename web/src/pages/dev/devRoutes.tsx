import type { RouteObject } from 'react-router';

import { ComponentsPage } from './ComponentsPage';

/** Loaded only in development. */
export const devRoutes: RouteObject[] = [{ path: '/dev/components', element: <ComponentsPage /> }];
