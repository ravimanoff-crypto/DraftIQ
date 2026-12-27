import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Lock, Mail, Moon, Sun } from 'lucide-react';
import { Button, Card, ErrorState, Input, MacToggle, useToast } from '../components';
import { useTheme } from '../context/ThemeContext';
import { useAuth } from '../context/AuthContext';
import { normalizeApiError } from '../api/client';

export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { isDark, toggleTheme } = useTheme();
  const { login } = useAuth();
  const { showToast } = useToast();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [apiError, setApiError] = useState(null);

  const destination = location.state?.from || '/dashboard';
  const emailInvalid = email.length > 0 && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setApiError(null);
    if (!email.trim() || !password) {
      setApiError({ message: 'Enter both your email and password.' });
      return;
    }

    setSubmitting(true);
    try {
      await login({ email: email.trim(), password });
      showToast({ variant: 'success', title: 'Signed in', message: 'Welcome back.' });
      navigate(destination, { replace: true });
    } catch (err) {
      setApiError(normalizeApiError(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[var(--color-bg)] text-[var(--color-text)]">
      <header className="flex h-16 items-center justify-between px-4 sm:px-8 border-b border-[var(--color-border)]">
        <Link to="/" className="inline-flex items-center gap-2 font-semibold">
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[var(--color-inverse-bg)] text-[var(--color-inverse-text)] text-sm font-bold">
            D
          </span>
          <span>DraftIQ</span>
        </Link>
        <div className="inline-flex items-center gap-2 rounded-full border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 py-1">
          <Sun className="h-3.5 w-3.5" aria-hidden="true" />
          <MacToggle
            checked={isDark}
            onChange={toggleTheme}
            size="sm"
            aria-label="Dark mode"
            id="login-theme-toggle"
          />
          <Moon className="h-3.5 w-3.5" aria-hidden="true" />
        </div>
      </header>

      <main className="flex flex-1 items-center justify-center px-4 py-10">
        <div className="w-full max-w-md">
          <Card
            elevated
            padding="lg"
            title="Sign in to DraftIQ"
            subtitle="Access your resumes, job descriptions, match results, and roadmap."
          >
            <form className="space-y-4" onSubmit={handleSubmit} noValidate>
              {apiError && (
                <ErrorState
                  title="Sign in failed"
                  message={apiError.message}
                  requestId={apiError.request_id}
                />
              )}
              <Input
                label="Email address"
                type="email"
                placeholder="alex@example.com"
                icon={Mail}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                error={emailInvalid ? 'Enter a valid email address.' : ''}
                autoComplete="email"
                required
              />
              <Input
                label="Password"
                type="password"
                placeholder="Enter your password"
                icon={Lock}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
                required
              />
              <Button type="submit" variant="primary" fullWidth loading={submitting}>
                Sign in
              </Button>
            </form>

            <p className="mt-5 border-t border-[var(--color-border)] pt-4 text-center text-xs text-[var(--color-text-muted)]">
              New to DraftIQ?{' '}
              <Link to="/register" className="underline font-medium text-[var(--color-text)]">
                Create an account
              </Link>
            </p>
          </Card>
        </div>
      </main>
    </div>
  );
}
