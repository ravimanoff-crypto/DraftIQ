import { useCallback, useEffect, useState } from 'react';
import { AppShell } from '../components/AppShell';
import { Card, MacToggle, Skeleton, StatusBadge, useToast } from '../components';
import { useTheme } from '../context/ThemeContext';
import { useAuth } from '../context/AuthContext';
import { systemApi } from '../api/services';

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
  const { updateProfile } = useAuth();
  const { showToast } = useToast();

  const [checking, setChecking] = useState(true);
  const [readiness, setReadiness] = useState(null);

  const checkReadiness = useCallback(async () => {
    setChecking(true);
    try {
      const data = await systemApi.ready();
      setReadiness({ ok: true, ...data });
    } catch {
      setReadiness({ ok: false, checks: { database: 'unreachable', ocr_binary: 'unknown' } });
    } finally {
      setChecking(false);
    }
  }, []);

  useEffect(() => {
    checkReadiness();
  }, [checkReadiness]);

  const handleThemeToggle = async () => {
    const nextTheme = isDark ? 'light' : 'dark';
    toggleTheme();
    try {
      await updateProfile({ preferred_theme: nextTheme });
    } catch {
      // Theme still persisted locally in browser.
    }
    showToast({
      variant: 'success',
      title: 'Theme updated',
      message: `Switched to ${nextTheme} mode.`,
    });
  };

  return (
    <AppShell title="Settings" subtitle="Appearance, accessibility, and live backend readiness.">
      <div className="mx-auto max-w-3xl space-y-6">
        <Card title="Appearance" subtitle="Saved locally and synced to your account when online.">
          <div className="divide-y divide-[var(--color-border)]">
            <div className="py-3 first:pt-0">
              <MacToggle
                id="settings-theme-toggle"
                className="w-full"
                checked={isDark}
                showStateText
                label="Dark theme"
                description={`Currently using ${theme === 'dark' ? 'Dark (#000000 / #111111)' : 'Light (#FFFFFF / #F5F5F7)'} monochrome tokens.`}
                onChange={handleThemeToggle}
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
                description="Disables animations and transitions."
                onChange={setReducedMotion}
              />
            </div>
          </div>
        </Card>

        <Card title="Live System Readiness" subtitle="Queried directly from GET /api/v1/health/ready.">
          {checking ? (
            <Skeleton variant="line" count={3} label="Checking backend readiness" />
          ) : (
            <div className="space-y-3 text-sm">
              {[
                {
                  name: 'FastAPI Backend (/api/v1)',
                  status: readiness?.ok ? 'Online' : 'Unreachable',
                  variant: readiness?.ok ? 'success' : 'error',
                },
                {
                  name: 'PostgreSQL Database',
                  status: readiness?.checks?.database || 'unreachable',
                  variant: readiness?.checks?.database === 'ok' ? 'success' : 'error',
                },
                {
                  name: 'Tesseract OCR Binary',
                  status: readiness?.checks?.ocr_binary || 'unknown',
                  variant: readiness?.checks?.ocr_binary === 'available' ? 'success' : 'warning',
                },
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
          )}
        </Card>
      </div>
    </AppShell>
  );
}
