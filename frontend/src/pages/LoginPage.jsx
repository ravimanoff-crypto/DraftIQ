import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Info, Lock, Mail, Moon, Sun } from 'lucide-react';
import { Button, Card, Input, MacToggle, StatusBadge } from '../components';
import { useTheme } from '../context/ThemeContext';

export function LoginPage() {
  const { isDark, toggleTheme } = useTheme();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const emailError =
    email.length > 0 && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
      ? 'Enter a valid email address.'
      : '';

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
            subtitle="Access your resumes, saved matches, and learning paths."
            badge={<StatusBadge variant="pending">Backend Pending</StatusBadge>}
          >
            <div className="mb-5 flex items-start gap-2.5 rounded-[12px] border border-dashed border-[var(--color-border-strong)] bg-[var(--color-surface)] p-3 text-xs text-[var(--color-text)]">
              <Info className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
              <p>
                JWT + httpOnly refresh auth connects in Phase 3. Use the button below to
                inspect the sample workspace right now.
              </p>
            </div>

            <form className="space-y-4" onSubmit={(e) => e.preventDefault()} noValidate>
              <Input
                label="Email address"
                type="email"
                placeholder="alex@example.com"
                icon={Mail}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                error={emailError}
                autoComplete="email"
              />
              <Input
                label="Password"
                type="password"
                placeholder="Enter your password"
                icon={Lock}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
              />
              <Button type="submit" variant="primary" fullWidth disabled>
                Sign in (Requires Backend)
              </Button>
            </form>

            <div className="mt-5 flex flex-col gap-2 border-t border-[var(--color-border)] pt-4 text-center">
              <Link to="/dashboard">
                <Button variant="secondary" fullWidth>
                  Explore Sample Dashboard
                </Button>
              </Link>
              <p className="mt-2 text-xs text-[var(--color-text-muted)]">
                New to DraftIQ?{' '}
                <Link to="/register" className="underline font-medium text-[var(--color-text)]">
                  Create an account
                </Link>
              </p>
            </div>
          </Card>
        </div>
      </main>
    </div>
  );
}
