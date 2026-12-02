import { useEffect, type ReactNode } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { SessionProvider, useSession } from './lib/session.tsx';
import { HOME, landingPath } from './lib/landing.ts';
import { Layout } from './components/Layout.tsx';
import { ShellSkeleton } from './components/ui.tsx';
import { Login } from './pages/Login.tsx';
import { Register } from './pages/Register.tsx';
import { ForgotPassword } from './pages/ForgotPassword.tsx';
import { ResetPassword } from './pages/ResetPassword.tsx';
import { Catalogs } from './pages/Catalogs.tsx';
import { Connections } from './pages/Connections.tsx';
import { Settings } from './pages/Settings.tsx';

const PAGE_TITLE: Record<string, string> = {
  '/login': 'Sign In',
  '/register': 'Create Account',
  '/forgot-password': 'Reset Password',
  '/reset-password': 'Set a New Password',
  '/catalogs': 'Catalogs',
  '/connections': 'Connections',
  '/settings': 'Settings',
};

/** Names the tab after the page, since a single-page app never reloads to change it. */
function RouteAnnouncer() {
  const { pathname } = useLocation();
  useEffect(() => {
    const page = PAGE_TITLE[pathname];
    document.title = page ? `${page} · Watchmuse` : 'Watchmuse';
  }, [pathname]);
  return null;
}

function RequireAuth({ children }: { children: ReactNode }) {
  const { user, loading } = useSession();
  const location = useLocation();
  if (loading) return <ShellSkeleton />;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  return <Layout>{children}</Layout>;
}

function PublicOnly({ children }: { children: ReactNode }) {
  const { user, loading } = useSession();
  const location = useLocation();
  if (loading) return <ShellSkeleton />;
  if (user) return <Navigate to={landingPath(location.state)} replace />;
  return <>{children}</>;
}

export function App() {
  return (
    <SessionProvider>
      <BrowserRouter>
        <RouteAnnouncer />
        <Routes>
          <Route path="/login" element={<PublicOnly><Login /></PublicOnly>} />
          <Route path="/register" element={<PublicOnly><Register /></PublicOnly>} />
          <Route path="/forgot-password" element={<PublicOnly><ForgotPassword /></PublicOnly>} />
          <Route path="/reset-password" element={<PublicOnly><ResetPassword /></PublicOnly>} />
          <Route path="/catalogs" element={<RequireAuth><Catalogs /></RequireAuth>} />
          <Route path="/connections" element={<RequireAuth><Connections /></RequireAuth>} />
          <Route path="/settings" element={<RequireAuth><Settings /></RequireAuth>} />
          <Route path="*" element={<Navigate to={HOME} replace />} />
        </Routes>
      </BrowserRouter>
    </SessionProvider>
  );
}
