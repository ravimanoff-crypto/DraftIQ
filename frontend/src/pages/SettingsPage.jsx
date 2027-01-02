import { useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  Info,
  KeyRound,
  Shield,
  Trash2,
} from 'lucide-react';
import { AppShell } from '../components/AppShell';
import {
  Button,
  Card,
  ErrorState,
  Input,
  MacToggle,
  Modal,
  StatusBadge,
  useToast,
} from '../components';
import { BRAND_NAME } from '../config/brand';
import { GEMINI_MODEL } from '../config/gemini';
import { useTheme } from '../context/ThemeContext';
import { useSettings } from '../context/SettingsContext';
import { useAnalysis } from '../context/AnalysisContext';
import { useCareerCoach } from '../context/CareerCoachContext';
import { exportWorkspaceData } from '../db/resumeStore';
import { AiAnalysisError } from '../utils/aiErrors';
import { testGeminiApiKey } from '../utils/geminiClient';

export function SettingsPage() {
  const {
    theme,
    isDark,
    toggleTheme,
    reducedMotion,
    setReducedMotion,
    highContrast,
    setHighContrast,
    reduceTransparency,
    setReduceTransparency,
    resetPreferences,
  } = useTheme();
  const {
    apiKey,
    hasApiKey,
    rememberOnDevice,
    hasConsented,
    displayName,
    initials,
    setDisplayName,
    saveApiKey,
    removeApiKey,
    setRememberOnDevice,
    revokeConsent,
    clearAllSettings,
  } = useSettings();
  const { versions, clearAllWorkspaceData, logActivity } = useAnalysis();
  const { resetChatState } = useCareerCoach();
  const { showToast } = useToast();

  const [keyInput, setKeyInput] = useState('');
  const [nameInput, setNameInput] = useState(displayName);
  const [showKey, setShowKey] = useState(false);
  const [keyError, setKeyError] = useState('');
  const [clearModalOpen, setClearModalOpen] = useState(false);

  const [testingKey, setTestingKey] = useState(false);
  const [testResult, setTestResult] = useState(null);
  const [exporting, setExporting] = useState(false);

  const handleThemeToggle = () => {
    const nextTheme = isDark ? 'light' : 'dark';
    toggleTheme();
    logActivity('Switched theme', `${nextTheme} mode`);
    showToast({
      variant: 'success',
      title: 'Theme updated',
      message: `Switched to ${nextTheme} mode.`,
    });
  };

  const handleSaveName = (e) => {
    e.preventDefault();
    setDisplayName(nameInput);
    logActivity('Updated display name', nameInput.trim() ? 'Local profile saved' : 'Reset to default');
    showToast({
      variant: 'success',
      title: 'Display name updated',
      message: nameInput.trim()
        ? 'Greeting and avatar initials updated locally.'
        : 'Cleared local display name.',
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
    setTestResult(null);
    saveApiKey(trimmed);
    setKeyInput('');
    setShowKey(false);
    logActivity('Updated Gemini key', rememberOnDevice ? 'Saved on device' : 'Held in memory');
    showToast({
      variant: 'success',
      title: rememberOnDevice ? 'Key saved on this device' : 'Key held in memory',
      message: rememberOnDevice
        ? 'Your API key is saved in localStorage on this browser.'
        : 'Kept in memory for this tab session only and cleared on refresh.',
    });
  };

  const handleTestKey = async () => {
    const candidateKey = keyInput.trim() || apiKey;
    if (!candidateKey) {
      setKeyError('Enter or save a Gemini API key before testing.');
      setTestResult(null);
      return;
    }

    setKeyError('');
    setTestResult(null);
    setTestingKey(true);

    try {
      const res = await testGeminiApiKey({ apiKey: candidateKey });
      setTestResult({
        ok: true,
        model: res.model,
        latencyMs: res.latencyMs,
      });
      logActivity('Tested Gemini key', `Connected (${res.latencyMs} ms)`);
      showToast({
        variant: 'success',
        title: 'API key verified',
        message: `Connected to ${res.model} in ${res.latencyMs} ms.`,
      });
    } catch (err) {
      const mapped =
        err instanceof AiAnalysisError
          ? { title: err.title, message: err.message }
          : {
              title: 'Connection test failed',
              message: 'Could not reach Google Gemini right now. Check your network and try again.',
            };
      setTestResult({ ok: false, ...mapped });
    } finally {
      setTestingKey(false);
    }
  };

  const handleRemoveKey = () => {
    removeApiKey();
    setKeyInput('');
    setShowKey(false);
    setKeyError('');
    setTestResult(null);
    logActivity('Removed Gemini key', 'Cleared from memory and storage');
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

  const handleRevokeConsent = () => {
    revokeConsent();
    logActivity('Revoked Gemini consent', 'Will prompt before next AI run');
    showToast({
      variant: 'info',
      title: 'AI consent revoked',
      message: 'DraftIQ will ask for your explicit consent before the next Gemini request.',
    });
  };

  const handleExportData = async () => {
    if (exporting) return;
    setExporting(true);
    try {
      const dbData = await exportWorkspaceData();
      const payload = {
        ...dbData,
        app: BRAND_NAME,
        preferences: {
          theme,
          reducedMotion,
          highContrast,
          reduceTransparency,
          displayName: displayName || null,
          hasConsented,
        },
        note: 'API keys are strictly excluded from exports for security.',
      };

      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      const stamp = new Date().toISOString().slice(0, 10);
      anchor.href = url;
      anchor.download = `draftiq-export-${stamp}.json`;
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
      URL.revokeObjectURL(url);

      logActivity('Exported workspace JSON', `${dbData.resumes.length} resume version(s)`);
      showToast({
        variant: 'success',
        title: 'Data exported',
        message: 'Downloaded local workspace JSON (API keys excluded).',
      });
    } catch {
      showToast({
        variant: 'error',
        title: 'Export failed',
        message: 'Could not read local IndexedDB data to build the export file.',
      });
    } finally {
      setExporting(false);
    }
  };

  const handleClearData = async () => {
    resetPreferences();
    clearAllSettings();
    resetChatState();
    await clearAllWorkspaceData();
    setKeyInput('');
    setNameInput('');
    setShowKey(false);
    setKeyError('');
    setTestResult(null);
    setClearModalOpen(false);
    showToast({
      variant: 'success',
      title: 'Local data cleared',
      message: 'Preferences, consent, API key, display name, and saved resume versions were cleared.',
    });
  };

  return (
    <AppShell
      title="Settings & About"
      subtitle="Gemini API key controls, local profile, appearance, data export, and privacy."
    >
      <div className="space-y-5 max-w-3xl">
        {/* Highlighted AI readiness summary card (exactly one per view) */}
        <Card highlighted padding="lg">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--color-highlight-badge-border)] bg-[var(--color-highlight-badge-bg)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--color-highlight-text)]">
                  <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    {hasApiKey
                      ? rememberOnDevice
                        ? 'Key saved on device'
                        : 'Key held in memory'
                      : 'No API key set'}
                  </span>
                </span>
                <span className="font-mono-score text-xs text-[var(--color-highlight-muted)]">
                  {GEMINI_MODEL}
                </span>
              </div>
              <h2 className="text-[20px] font-semibold tracking-tight text-[var(--color-highlight-text)]">
                {hasApiKey ? 'Gemini AI insights ready' : 'Bring your own Gemini API key'}
              </h2>
              <p className="text-[13px] text-[var(--color-highlight-muted)]">
                Rule-based resume scoring works without a key. Add and test your own key below to
                unlock factual summaries and rewrite tips.
              </p>
            </div>
            <a
              href="https://aistudio.google.com/apikey"
              target="_blank"
              rel="noopener noreferrer"
              className="shrink-0"
            >
              <Button variant="highlight" size="sm" iconRight={ExternalLink}>
                Get key
              </Button>
            </a>
          </div>
        </Card>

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
                Never logged, committed, exported, or placed in any URL.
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
                    if (testResult) setTestResult(null);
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

            <div className="flex flex-wrap items-center gap-2.5">
              <Button type="submit" variant="primary" size="md">
                Save key
              </Button>
              <Button
                type="button"
                variant="secondary"
                size="md"
                icon={Activity}
                loading={testingKey}
                disabled={(!hasApiKey && !keyInput.trim()) || testingKey}
                onClick={handleTestKey}
              >
                {testingKey ? 'Testing...' : 'Test key'}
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

            {testResult?.ok && (
              <div
                role="status"
                className="flex items-start gap-2.5 rounded-[12px] border border-[var(--color-border-strong)] bg-[var(--color-surface)] px-4 py-3 text-xs sm:text-sm text-[var(--color-text)]"
              >
                <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
                <p className="leading-relaxed">
                  <strong>Connection verified.</strong> Model{' '}
                  <code className="font-mono-score font-semibold">{testResult.model}</code> responded
                  in <span className="font-mono-score font-semibold">{testResult.latencyMs} ms</span>.
                  No resume text was sent.
                </p>
              </div>
            )}

            {testResult && !testResult.ok && (
              <ErrorState
                title={testResult.title}
                message={testResult.message}
                retryLabel="Dismiss"
                onRetry={() => setTestResult(null)}
              />
            )}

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
                  className="flex items-start gap-2.5 rounded-[12px] border border-dashed border-[var(--color-border-strong)] bg-[var(--color-surface)] px-4 py-3 text-xs sm:text-sm text-[var(--color-text)]"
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

            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between rounded-[12px] border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-3 text-xs text-[var(--color-text-muted)]">
              <div className="flex items-start gap-2.5 min-w-0">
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
                    {hasConsented
                      ? 'Gemini consent granted.'
                      : 'Consent required before first use.'}
                  </strong>{' '}
                  Your extracted resume text is sent directly from your browser to Google&rsquo;s
                  Gemini API only after you agree.
                </p>
              </div>
              {hasConsented && (
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  className="shrink-0"
                  onClick={handleRevokeConsent}
                >
                  Revoke consent
                </Button>
              )}
            </div>
          </form>
        </Card>

        <Card
          title="Local profile (optional)"
          subtitle="Used only for your greeting and top-bar avatar initials. Never sent anywhere."
        >
          <form onSubmit={handleSaveName} className="flex flex-col sm:flex-row sm:items-end gap-3">
            <div className="flex items-center gap-3 flex-1 min-w-0">
              <span
                aria-hidden="true"
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--color-inverse-bg)] text-[var(--color-inverse-text)] text-xs font-semibold"
              >
                {initials}
              </span>
              <div className="flex-1 min-w-0">
                <Input
                  id="local-display-name"
                  label="Display name"
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  placeholder="Optional (leave blank for default)"
                  maxLength={40}
                />
              </div>
            </div>
            <Button type="submit" variant="secondary" size="md" className="shrink-0">
              Save name
            </Button>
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
                description={`Currently using ${theme === 'dark' ? 'Dark smoked glass' : 'Light frosted glass'} monochrome tokens.`}
                onChange={handleThemeToggle}
              />
            </div>
            <div className="py-3">
              <MacToggle
                id="settings-transparency-toggle"
                className="w-full"
                checked={reduceTransparency}
                showStateText
                label="Reduce transparency"
                description="Replaces translucent glass blur with solid high-contrast surfaces."
                onChange={setReduceTransparency}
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
          title="Export &amp; delete local data"
          subtitle="Download your saved resume versions and activity as JSON (API keys excluded), or wipe everything stored in this browser."
        >
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-[var(--color-text-muted)]">
              <span className="font-mono-score font-semibold text-[var(--color-text)]">
                {versions.length}
              </span>{' '}
              saved resume {versions.length === 1 ? 'version' : 'versions'} in IndexedDB. No server
              copies exist.
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="secondary"
                size="sm"
                icon={Download}
                loading={exporting}
                onClick={handleExportData}
              >
                Export data
              </Button>
              <Button
                variant="secondary"
                size="sm"
                icon={Trash2}
                onClick={() => setClearModalOpen(true)}
              >
                Delete all data
              </Button>
            </div>
          </div>
        </Card>

        <Card
          title={`About ${BRAND_NAME}`}
          badge={
            <StatusBadge variant="info" icon={Info}>
              Frontend-only
            </StatusBadge>
          }
        >
          <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2 text-[13px]">
            <div className="rounded-[12px] border border-[var(--color-border)] bg-[var(--color-surface)] p-3.5">
              <dt className="text-[11px] font-semibold uppercase tracking-wide text-[var(--color-text-muted)]">
                Architecture
              </dt>
              <dd className="mt-1 font-medium text-[var(--color-text)]">
                React + Vite + Tailwind + Dexie IndexedDB
              </dd>
            </div>
            <div className="rounded-[12px] border border-[var(--color-border)] bg-[var(--color-surface)] p-3.5">
              <dt className="text-[11px] font-semibold uppercase tracking-wide text-[var(--color-text-muted)]">
                AI Model (BYOK)
              </dt>
              <dd className="mt-1 font-mono-score font-medium text-[var(--color-text)]">
                {GEMINI_MODEL}
              </dd>
            </div>
            <div className="rounded-[12px] border border-[var(--color-border)] bg-[var(--color-surface)] p-3.5">
              <dt className="text-[11px] font-semibold uppercase tracking-wide text-[var(--color-text-muted)]">
                Scoring engine
              </dt>
              <dd className="mt-1 text-[var(--color-text)]">
                Fixed 100-point JS rubric (estimate only, not an ATS result)
              </dd>
            </div>
            <div className="rounded-[12px] border border-[var(--color-border)] bg-[var(--color-surface)] p-3.5">
              <dt className="text-[11px] font-semibold uppercase tracking-wide text-[var(--color-text-muted)]">
                Accounts &amp; telemetry
              </dt>
              <dd className="mt-1 text-[var(--color-text)]">
                None — zero tracking, cookies, or backend servers
              </dd>
            </div>
          </dl>
        </Card>
      </div>

      <Modal
        open={clearModalOpen}
        onClose={() => setClearModalOpen(false)}
        maxWidth="max-w-md"
        title="Delete all local data?"
        description="This removes your theme preferences, AI consent, saved resume versions in IndexedDB, activity log, display name, and any API key stored in memory or localStorage."
        footer={
          <>
            <Button variant="secondary" size="sm" onClick={() => setClearModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" size="sm" onClick={handleClearData}>
              Confirm delete
            </Button>
          </>
        }
      >
        <p className="text-sm text-[var(--color-text-muted)]">
          Nothing is stored on a server. You can re-enter your key or upload PDFs again anytime.
        </p>
      </Modal>
    </AppShell>
  );
}
