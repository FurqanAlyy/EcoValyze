import '@/theme/global.css';

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter, RouterProvider } from 'react-router';

import { AuthProvider } from '@/auth/AuthProvider';
import { routes } from '@/routes';

// Vite removes this import from the production build, and `npm run build` checks it.
const devRoutes = import.meta.env.DEV ? (await import('@/pages/dev/devRoutes')).devRoutes : [];

const router = createBrowserRouter([...devRoutes, ...routes]);

const root = document.getElementById('root');
if (!root) throw new Error('index.html has no element with the ID "root".');
createRoot(root).render(
  <StrictMode>
    <AuthProvider>
      <RouterProvider router={router} />
    </AuthProvider>
  </StrictMode>,
);
