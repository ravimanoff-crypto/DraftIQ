import { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Shield,
  Trash2,
} from 'lucide-react';
import { AppShell } from '../components/AppShell';
import {
  Button,
  Card,
  Input,
  MacToggle,
  Modal,
  StatusBadge,
  useToast,
} from '../components';
import { useTheme } from '../context/ThemeContext';
import { useSettings } from '../context/SettingsContext';
import { useAnalysis } from '../context/AnalysisContext';

export function SettingsPage() {
  const {
    theme,
    isDark,
    toggleTheme,
    reducedMotion,
    setReducedMotion,
    highContrast,
    setHighContrast,
    resetPreferences,
  } = useTheme();
  const {
    hasApiKey,
    rememberOnDevice,
    hasConsented,
    saveApiKey,
    removeApiKey,
    setRememberOnDevice,
    clearAllSettings,
  } = useSettings();
  const { clearAnalysis } = useAnalysis();
  const { showToast } = useToast();

  const [keyInput, setKeyInput] = useState('');
  const [showKey, setShowKey] = useState(false);
  const [keyError, setKeyError] = useState('');
  const [clearModalOpen, setClearModalOpen] = useState(false);

  const handleThemeToggle = () => {
    const nextTheme = isDark ? 'light' : 'dark';
    toggleTheme();
    showToast({
      variant: 'success',
      title: 'Theme updated',
      message: `Switched to ${nextTheme} mode.`,
    });
  };

  const handleSaveKey = (e) => {
    e.preventDefault();
    const trimmed = keyInput.trim();
    if (!trimmed) {
      setKeyError('Enter a Gemini API key before saving.');
      return;
    }
    setKeyError('');
    saveApiKey(trimmed);
    setKeyInput('');
    setShowKey(false);
    showToast({
      variant: 'success',
      title: rememberOnDevice ? 'Key saved on this device' : 'Key held in memory',
      message: rememberOnDevice
        ? 'Your API key is saved in localStorage on this browser.'
        : 'Kept in memory for this tab session only and cleared on refresh.',
    });
  };

  const handleRemoveKey = () => {
    removeApiKey();
    setKeyInput('');
    setShowKey(false);
    setKeyError('');
    showToast({
      variant: 'success',
      title: 'Key removed',
      message: 'Removed your API key from memory and device storage.',
    });
  };

  const handleRememberChange = (nextEnabled) => {
    setRememberOnDevice(nextEnabled);
    if (!nextEnabled && hasApiKey) {
      showToast({
        variant: 'info',
        title: 'Removed from device storage',
        message: 'Key remains in memory for this session and will clear on refresh.',
      });
    } else if (nextEnabled && hasApiKey) {
      showToast({
        variant: 'warning',
        title: 'Saved on this device',
        message: 'Your API key is now stored in localStorage. Only use on a personal device.',
      });
    }
  };

  const handleClearData = () => {
    resetPreferences();
    clearAllSettings();
    clearAnalysis();
    setKeyInput('');
    setShowKey(false);
    setKeyError('');
    setClearModalOpen(false);
    showToast({
      variant: 'success',
      title: 'Local data cleared',
      message: 'Preferences, consent, API key, and active analysis were cleared.',
    });
  };

  return (
    <AppShell
      title="Settings"
      subtitle="Gemini API key controls, monochrome appearance, and local data."
    >
      <div className="mx-auto max-w-3xl space-y-6">
        <Card
          title="Gemini API key"
          subtitle="Bring your own key to generate a resume summary, strengths, and improvement tips."
        >
          <form onSubmit={handleSaveKey} className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              {hasApiKey ? (
                <StatusBadge variant="success" icon={KeyRound}>
                  {rememberOnDevice ? 'Key saved on this device' : 'Key held in memory'}
                </StatusBadge>
              ) : (
                <StatusBadge variant="info" icon={KeyRound}>
                  No key set
                </StatusBadge>
              )}
              <span className="text-xs text-[var(--color-text-muted)]">
                Never logged, committed, or placed in any URL.
              </span>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-end gap-3">
              <div className="flex-1 min-w-0">
                <Input
                  id="gemini-api-key-input"
                  label="API key"
                  type={showKey ? 'text' : 'password'}
                  value={keyInput}
                  onChange={(e) => {
                    setKeyInput(e.target.value);
                    if (keyError) setKeyError('');
                  }}
                  placeholder={
                    hasApiKey ? 'Enter a new key to replace current' : 'Paste your Gemini API key'
                  }
                  autoComplete="off"
                  spellCheck={false}
                  error={keyError}
                  hint={
                    rememberOnDevice
                      ? 'Saving will store this key in localStorage on this device.'
                      : 'Stored in memory by default and cleared when you refresh or close the tab.'
                  }
                />
              </div>
              <Button
                variant="secondary"
                size="md"
                type="button"
                icon={showKey ? EyeOff : Eye}
                aria-pressed={showKey}
                onClick={() => setShowKey((prev) => !prev)}
                className="shrink-0 sm:mb-[22px]"
              >
                {showKey ? 'Hide' : 'Show'}
              </Button>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <Button type="submit" variant="primary" size="md">
                Save key
              </Button>
              <Button
                type="button"
                variant="secondary"
                size="md"
                icon={Trash2}
                disabled={!hasApiKey && !keyInput}
                onClick={handleRemoveKey}
              >
                Remove key
              </Button>
            </div>

            <div className="border-t border-[var(--color-border)] pt-4 space-y-3">
              <MacToggle
                id="remember-key-toggle"
                className="w-full"
                checked={rememberOnDevice}
                showStateText
                label="Remember on this device"
                description="Opt-in localStorage saving so you do not have to re-enter your key every visit."
                onChange={handleRememberChange}
              />

              {rememberOnDevice && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 rounded-[12px] border border-dashed border-[var(--color-border-strong)] bg-[var(--color-surface-elevated)] px-4 py-3 text-xs sm:text-sm text-[var(--color-text)]"
                >
                  <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
                  <p className="leading-relaxed text-[var(--color-text-muted)]">
                    <strong className="text-[var(--color-text)]">Warning:</strong> Saving an API key
                    in <code className="ui-placeholder">localStorage</code> allows scripts or
                    browser extensions on this device to read it. Only enable this on a personal
                    device you trust.
                  </p>
                </div>
              )}
            </div>

            <div className="flex items-start gap-2.5 rounded-[12px] border border-[var(--color-border)] bg-[var(--color-surface-elevated)] px-4 py-3 text-xs text-[var(--color-text-muted)]">
              {hasConsented ? (
                <CheckCircle2
                  className="h-4 w-4 shrink-0 mt-0.5 text-[var(--color-text)]"
                  aria-hidden="true"
                />
              ) : (
                <Shield
                  className="h-4 w-4 shrink-0 mt-0.5 text-[var(--color-text)]"
                  aria-hidden="true"
                />
              )}
              <p className="leading-relaxed">
                <strong className="text-[var(--color-text)]">
                  {hasConsented ? 'Gemini consent granted.' : 'Consent required before first use.'}
                </strong>{' '}
                Your extracted resume text is sent directly from your browser to Google&rsquo;s
                Gemini API only after you agree. Rule-based scoring always works without a key.
              </p>
            </div>
          </form>
        </Card>

        <Card title="Appearance &amp; Accessibility" subtitle="Saved locally in your browser.">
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

        <Card
          title="Clear local data"
          subtitle="Reset saved preferences, AI consent, active analysis, and any stored API key."
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-[var(--color-text-muted)]">
              DraftIQ stores no accounts, resumes, or analysis history on any server.
            </p>
            <Button
              variant="secondary"
              size="sm"
              icon={Trash2}
              onClick={() => setClearModalOpen(true)}
            >
              Clear data
            </Button>
          </div>
        </Card>
      </div>

      <Modal
        open={clearModalOpen}
        onClose={() => setClearModalOpen(false)}
        maxWidth="max-w-md"
        title="Clear local data?"
        description="This removes your theme preferences, AI consent, active resume analysis, and any API key stored in memory or localStorage."
        footer={
          <>
            <Button variant="secondary" size="sm" onClick={() => setClearModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" size="sm" onClick={handleClearData}>
              Confirm clear
            </Button>
          </>
        }
      >
        <p className="text-sm text-[var(--color-text-muted)]">
          Nothing is stored on a server. You can re-enter your key or preferences anytime.
        </p>
      </Modal>
    </AppShell>
  );
}
