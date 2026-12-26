import { AppShell } from '../components/AppShell';
import { Button, Card, MacToggle, StatusBadge, useToast } from '../components';
import { useTheme } from '../context/ThemeContext';

export function SettingsPage() {
  const {
    theme,
    isDark,
    toggleTheme,
    reducedMotion,
    setReducedMotion,
    highContrast,
    setHighContrast,
  } = useTheme();
  const { showToast } = useToast();

  return (
    <AppShell
      title="Settings"
      subtitle="Appearance, accessibility, and backend connection status."
      isSample={false}
    >
      <div className="mx-auto max-w-3xl space-y-6">
        <Card
          title="Appearance"
          subtitle="Theme preference is saved locally in your browser."
        >
          <div className="divide-y divide-[var(--color-border)]">
            <div className="py-3 first:pt-0">
              <MacToggle
                id="settings-theme-toggle"
                className="w-full"
                checked={isDark}
                showStateText
                label="Dark theme"
                description={`Currently using ${theme === 'dark' ? 'Dark (#000000 / #111111)' : 'Light (#FFFFFF / #F5F5F7)'} monochrome tokens.`}
                onChange={() => {
                  toggleTheme();
                  showToast({
                    variant: 'success',
                    title: 'Theme updated',
                    message: `Switched to ${isDark ? 'Light' : 'Dark'} mode.`,
                  });
                }}
              />
            </div>

            <div className="py-3">
              <MacToggle
                id="settings-contrast-toggle"
                className="w-full"
                checked={highContrast}
                showStateText
                label="Stronger monochrome borders"
                description="Increases hairline border weight and muted text contrast."
                onChange={setHighContrast}
              />
            </div>

            <div className="py-3 last:pb-0">
              <MacToggle
                id="settings-motion-toggle"
                className="w-full"
                checked={reducedMotion}
                showStateText
                label="Reduce motion"
                description="Disables animations and transitions (also honors OS reduced-motion)."
                onChange={setReducedMotion}
              />
            </div>
          </div>
        </Card>

        <Card
          title="System & Backend Status"
          subtitle="Honest local environment status for Phase 2."
        >
          <div className="space-y-3 text-sm">
            {[
              { name: 'FastAPI Backend (/api/v1)', status: 'Not connected', variant: 'pending' },
              { name: 'PostgreSQL Database', status: 'Pending Phase 0 install', variant: 'warning' },
              { name: 'Tesseract OCR Binary', status: 'Pending Phase 0 install', variant: 'warning' },
              { name: 'Monochrome Design Tokens', status: 'Active', variant: 'success' },
            ].map((row) => (
              <div
                key={row.name}
                className="flex flex-wrap items-center justify-between gap-2 rounded-[12px] border border-[var(--color-border)] bg-[var(--color-surface-elevated)] px-4 py-3"
              >
                <span className="font-medium">{row.name}</span>
                <StatusBadge variant={row.variant}>{row.status}</StatusBadge>
              </div>
            ))}
          </div>
        </Card>

        <Card
          title="Notification Test"
          subtitle="Verify monochrome toast notifications (icon + label + border style)."
        >
          <div className="flex flex-wrap gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={() =>
                showToast({
                  variant: 'info',
                  message: 'Informational monochrome toast preview.',
                })
              }
            >
              Show Info
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={() =>
                showToast({
                  variant: 'warning',
                  message: 'Warning toast uses dashed border + alert icon.',
                })
              }
            >
              Show Warning
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={() =>
                showToast({
                  variant: 'error',
                  message: 'Error toast uses thick solid border + X icon.',
                })
              }
            >
              Show Error
            </Button>
          </div>
        </Card>
      </div>
    </AppShell>
  );
}
