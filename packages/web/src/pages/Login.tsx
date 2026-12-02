import { useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { api, ApiError } from '../lib/api.ts';
import { useSession } from '../lib/session.tsx';
import { landingPath } from '../lib/landing.ts';
import { AuthShell } from './AuthShell.tsx';
import { Button, Field, Input, Notice } from '../components/ui.tsx';
import type { User } from '../lib/types.ts';

export function Login() {
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const { setUser } = useSession();
  const navigate = useNavigate();
  const location = useLocation();
  const [params] = useSearchParams();
  const verified = params.get('verified');
  const reset = params.get('reset');

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const user = await api.post<User>('/api/auth/login', { identifier, password });
      setUser(user);
      navigate(landingPath(location.state), { replace: true });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Something went wrong');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell title="Sign In" subtitle="Welcome back to Watchmuse.">
      <div className="stack">
        {verified === '1' && (
          <Notice tone="up" role="status">
            <p>Email verified. You can sign in now.</p>
          </Notice>
        )}
        {verified === '0' && (
          <Notice tone="down" role="alert">
            <p>That verification link is invalid or expired.</p>
          </Notice>
        )}
        {reset === '1' && (
          <Notice tone="up" role="status">
            <p>Password updated. Sign in with your new password.</p>
          </Notice>
        )}
        <form onSubmit={submit} className="stack">
          <Field label="Email or username">
            <Input value={identifier} onChange={(e) => setIdentifier(e.target.value)} autoComplete="username" required />
          </Field>
          <Field label="Password" error={error ?? undefined}>
            <Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required />
          </Field>
          <div className="form-aside">
            <Link to="/forgot-password" className="text-link">
              Forgot Password?
            </Link>
          </div>
          <Button type="submit" loading={loading} className="btn-block">
            Sign In
          </Button>
        </form>
        <p className="auth-alt">
          No account?{' '}
          <Link to="/register" className="text-link">
            Create one
          </Link>
        </p>
      </div>
    </AuthShell>
  );
}
