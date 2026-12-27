import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { LogOut, Shield, User } from 'lucide-react';
import { AppShell } from '../components/AppShell';
import { Button, Card, ErrorState, Input, StatusBadge, useToast } from '../components';
import { useTheme } from '../context/ThemeContext';
import { useAuth } from '../context/AuthContext';
import { normalizeApiError } from '../api/client';

export function ProfilePage() {
  const navigate = useNavigate();
  const { user, updateProfile, logout } = useAuth();
  const { theme } = useTheme();
  const { showToast } = useToast();

  const [fullName, setFullName] = useState(user?.full_name || '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  const initials = (user?.full_name || 'U')
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await updateProfile({ full_name: fullName.trim(), preferred_theme: theme });
      showToast({ variant: 'success', title: 'Profile updated', message: 'Your changes were saved.' });
    } catch (err) {
      setError(normalizeApiError(err));
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  return (
    <AppShell title="Profile" subtitle="Manage your authenticated DraftIQ account.">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-4 text-center" padding="lg">
          <div className="mx-auto mb-4 inline-flex h-20 w-20 items-center justify-center rounded-full bg-[var(--color-inverse-bg)] text-[var(--color-inverse-text)] text-2xl font-semibold">
            {initials || 'U'}
          </div>
          <h2 className="text-lg font-semibold">{user?.full_name}</h2>
          <p className="text-sm text-[var(--color-text-muted)]">{user?.email}</p>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            <StatusBadge variant="info" icon={Shield}>
              Role: {user?.role}
            </StatusBadge>
          </div>
          <div className="mt-6 border-t border-[var(--color-border)] pt-4">
            <Button variant="secondary" fullWidth size="sm" icon={LogOut} onClick={handleLogout}>
              Sign out
            </Button>
          </div>
        </Card>

        <Card className="lg:col-span-8" title="Account Details">
          <form className="space-y-4" onSubmit={handleSave}>
            {error && <ErrorState title="Save failed" message={error.message} requestId={error.request_id} />}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Input
                label="Full name"
                icon={User}
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                required
              />
              <Input
                label="Email address"
                type="email"
                value={user?.email || ''}
                disabled
                hint="Email changes are protected server-side."
              />
            </div>
            <Input label="Account role" value={user?.role || 'user'} disabled />
            <Button type="submit" variant="primary" loading={saving}>
              Save Changes
            </Button>
          </form>
        </Card>
      </div>
    </AppShell>
  );
}
