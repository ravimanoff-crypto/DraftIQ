import { Shield, User } from 'lucide-react';
import { AppShell } from '../components/AppShell';
import { Button, Card, Input, StatusBadge } from '../components';
import { useTheme } from '../context/ThemeContext';
import { SAMPLE_MATCHES, SAMPLE_PROFILE } from '../utils/sampleData';

export function ProfilePage() {
  const { theme } = useTheme();

  return (
    <AppShell
      title="Profile"
      subtitle="Sample account summary. Live profile editing connects in Phase 3."
      isSample
    >
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-4 text-center" padding="lg">
          <div className="mx-auto mb-4 inline-flex h-20 w-20 items-center justify-center rounded-full bg-[var(--color-inverse-bg)] text-[var(--color-inverse-text)] text-2xl font-semibold">
            {SAMPLE_PROFILE.initials}
          </div>
          <h2 className="text-lg font-semibold">{SAMPLE_PROFILE.fullName}</h2>
          <p className="text-sm text-[var(--color-text-muted)]">{SAMPLE_PROFILE.email}</p>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            <StatusBadge variant="sample">Sample</StatusBadge>
            <StatusBadge variant="info" icon={Shield}>
              Role: {SAMPLE_PROFILE.role}
            </StatusBadge>
          </div>
          <dl className="mt-6 grid grid-cols-2 gap-3 border-t border-[var(--color-border)] pt-4 text-xs">
            <div>
              <dt className="text-[var(--color-text-muted)]">Saved Matches</dt>
              <dd className="mt-1 text-lg font-semibold tabular-nums">{SAMPLE_MATCHES.length}</dd>
            </div>
            <div>
              <dt className="text-[var(--color-text-muted)]">Theme</dt>
              <dd className="mt-1 text-lg font-semibold capitalize">{theme}</dd>
            </div>
          </dl>
        </Card>

        <Card
          className="lg:col-span-8"
          title="Account Details"
          subtitle="Read-only until JWT authentication connects in Phase 3."
          badge={<StatusBadge variant="pending">Backend Pending</StatusBadge>}
        >
          <form className="space-y-4" onSubmit={(e) => e.preventDefault()}>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Input
                label="Full name"
                icon={User}
                value={SAMPLE_PROFILE.fullName}
                disabled
              />
              <Input
                label="Email address"
                type="email"
                value={SAMPLE_PROFILE.email}
                disabled
                hint="Email changes are managed securely server-side."
              />
            </div>
            <Input
              label="Account role"
              value="user (standard)"
              disabled
              hint="Role permissions are strictly enforced by the backend."
            />
            <div className="flex flex-wrap gap-3 pt-2">
              <Button variant="primary" disabled>
                Save Changes (Requires Backend)
              </Button>
              <Button variant="secondary" disabled>
                Export Account Data (Phase 7)
              </Button>
            </div>
          </form>
        </Card>
      </div>
    </AppShell>
  );
}
