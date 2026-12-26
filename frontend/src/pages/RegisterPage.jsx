import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Info, Lock, Mail, Moon, Sun, User } from 'lucide-react';
import { Button, Card, Input, MacToggle, StatusBadge } from '../components';
import { useTheme } from '../context/ThemeContext';

function evaluatePassword(pw) {
  const checks = [
    { label: 'At least 10 characters', ok: pw.length >= 10 },
    { label: 'Contains a letter and number', ok: /[A-Za-z]/.test(pw) && /\d/.test(pw) },
  ];
  const score = checks.filter((c) => c.ok).length;
  return { checks, score };
}

export function RegisterPage() {
  const { isDark, toggleTheme } = useTheme();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const { checks, score } = evaluatePassword(password);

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
            id="register-theme-toggle"
          />
          <Moon className="h-3.5 w-3.5" aria-hidden="true" />
        </div>
      </header>

      <main className="flex flex-1 items-center justify-center px-4 py-10">
        <div className="w-full max-w-md space-y-4">
          <Card
            elevated
            padding="lg"
            title="Create your account"
            subtitle="Set up your DraftIQ workspace to analyze resumes privately."
            badge={<StatusBadge variant="pending">Backend Pending</StatusBadge>}
          >
            <div className="mb-5 flex items-start gap-2.5 rounded-[12px] border border-dashed border-[var(--color-border-strong)] bg-[var(--color-surface)] p-3 text-xs text-[var(--color-text)]">
              <Info className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
              <p>
                Registration connects to FastAPI + PostgreSQL in Phase 3. Submit is
                disabled in this UI preview so no fake account is created.
              </p>
            </div>

            <form className="space-y-4" onSubmit={(e) => e.preventDefault()} noValidate>
              <Input
                label="Full name"
                placeholder="Alex Rivera"
                icon={User}
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                autoComplete="name"
              />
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
              <div className="space-y-2">
                <Input
                  label="Password"
                  type="password"
                  placeholder="Create a strong password"
                  icon={Lock}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="new-password"
                />
                <div className="flex gap-1.5" aria-hidden="true">
                  {[0, 1].map((idx) => (
                    <div
                      key={idx}
                      className="h-1.5 flex-1 rounded-full border border-[var(--color-border)]"
                      style={{
                        backgroundColor:
                          idx < score ? 'var(--color-inverse-bg)' : 'var(--color-bg)',
                      }}
                    />
                  ))}
                </div>
                <ul className="space-y-1 text-xs text-[var(--color-text-muted)] list-none p-0 m-0">
                  {checks.map((c) => (
                    <li key={c.label} className="inline-flex items-center gap-1.5 mr-3">
                      <Check
                        className={['h-3.5 w-3.5', c.ok ? 'opacity-100' : 'opacity-30'].join(' ')}
                        aria-hidden="true"
                      />
                      <span className={c.ok ? 'text-[var(--color-text)] font-medium' : ''}>
                        {c.label}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>

              <Button type="submit" variant="primary" fullWidth disabled>
                Create account (Requires Backend)
              </Button>
            </form>

            <div className="mt-5 flex flex-col gap-2 border-t border-[var(--color-border)] pt-4 text-center text-sm">
              <Link to="/dashboard">
                <Button variant="secondary" fullWidth>
                  Explore Sample Dashboard
                </Button>
              </Link>
              <p className="mt-2 text-xs text-[var(--color-text-muted)]">
                Already have an account?{' '}
                <Link to="/login" className="underline font-medium text-[var(--color-text)]">
                  Sign in
                </Link>
              </p>
            </div>
          </Card>
        </div>
      </main>
    </div>
  );
}
