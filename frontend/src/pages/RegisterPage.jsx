import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Check, Lock, Mail, Moon, Sun, User } from 'lucide-react';
import { Button, Card, ErrorState, Input, MacToggle, useToast } from '../components';
import { useTheme } from '../context/ThemeContext';
import { useAuth } from '../context/AuthContext';
import { normalizeApiError } from '../api/client';

function evaluatePassword(pw) {
  const checks = [
    { label: 'At least 10 characters', ok: pw.length >= 10 },
    { label: 'Contains a letter and number', ok: /[A-Za-z]/.test(pw) && /\d/.test(pw) },
  ];
  return { checks, score: checks.filter((c) => c.ok).length };
}

export function RegisterPage() {
  const navigate = useNavigate();
  const { isDark, toggleTheme } = useTheme();
  const { register } = useAuth();
  const { showToast } = useToast();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [apiError, setApiError] = useState(null);

  const { checks, score } = evaluatePassword(password);
  const emailInvalid = email.length > 0 && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setApiError(null);
    if (fullName.trim().length < 2) {
      setApiError({ message: 'Full name must be at least 2 characters.' });
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setApiError({ message: 'Enter a valid email address.' });
      return;
    }
    if (score < 2) {
      setApiError({ message: 'Password must be at least 10 characters with a letter and number.' });
      return;
    }

    setSubmitting(true);
    try {
      await register({ full_name: fullName.trim(), email: email.trim(), password });
      showToast({ variant: 'success', title: 'Account created', message: 'Welcome to DraftIQ.' });
      navigate('/dashboard', { replace: true });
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
            subtitle="Sign up to upload resumes and generate explainable match reports."
          >
            <form className="space-y-4" onSubmit={handleSubmit} noValidate>
              {apiError && (
                <ErrorState
                  title="Registration failed"
                  message={apiError.message}
                  requestId={apiError.request_id}
                />
              )}
              <Input
                label="Full name"
                placeholder="Alex Rivera"
                icon={User}
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                autoComplete="name"
                required
              />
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
              <div className="space-y-2">
                <Input
                  label="Password"
                  type="password"
                  placeholder="At least 10 characters"
                  icon={Lock}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="new-password"
                  required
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

              <Button type="submit" variant="primary" fullWidth loading={submitting}>
                Create account
              </Button>
            </form>

            <p className="mt-5 border-t border-[var(--color-border)] pt-4 text-center text-xs text-[var(--color-text-muted)]">
              Already have an account?{' '}
              <Link to="/login" className="underline font-medium text-[var(--color-text)]">
                Sign in
              </Link>
            </p>
          </Card>
        </div>
      </main>
    </div>
  );
}
