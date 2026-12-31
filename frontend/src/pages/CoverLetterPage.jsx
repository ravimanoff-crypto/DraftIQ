import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Check,
  Copy,
  Download,
  FileText,
  Save,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { AppShell } from '../components/AppShell';
import {
  Button,
  Card,
  ConsentModal,
  EmptyState,
  ErrorState,
  Input,
  StatusBadge,
  useToast,
} from '../components';
import { useAnalysis } from '../context/AnalysisContext';
import { useSettings } from '../context/SettingsContext';
import { AiAnalysisError } from '../utils/aiErrors';
import { draftCoverLetterWithGemini } from '../utils/geminiClient';

export function CoverLetterPage() {
  const {
    analysis,
    selectedJob,
    coverLetters,
    saveDraftCoverLetter,
    removeDraftCoverLetter,
    logActivity,
  } = useAnalysis();
  const { apiKey, hasApiKey, hasConsented, grantConsent } = useSettings();
  const { showToast } = useToast();

  const [jobTitle, setJobTitle] = useState(selectedJob?.title || '');
  const [company, setCompany] = useState(selectedJob?.company || '');
  const [jobDescription, setJobDescription] = useState(selectedJob?.description || '');
  const [draft, setDraft] = useState('');
  const [activeDraftId, setActiveDraftId] = useState(null);

  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState(null);
  const [consentOpen, setConsentOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  const hasRealResume = Boolean(analysis && !analysis.isSample && analysis.text);
  const wordCount = draft.trim() ? draft.trim().split(/\s+/).length : 0;

  const runDraft = async () => {
    if (!hasRealResume || generating) return;
    setGenerating(true);
    setError(null);

    try {
      const res = await draftCoverLetterWithGemini({
        apiKey,
        resumeText: analysis.text,
        jobTitle,
        company,
        jobDescription,
      });
      setDraft(res.text);
      const saved = await saveDraftCoverLetter({
        id: activeDraftId,
        jobTitle: jobTitle.trim() || 'Target role',
        company: company.trim(),
        content: res.text,
      });
      if (saved?.id) setActiveDraftId(saved.id);
      logActivity('Drafted cover letter', jobTitle.trim() || 'Target role');
      showToast({
        variant: 'success',
        title: 'Cover letter drafted',
        message: 'Review placeholders like [Hiring Manager Name] before sending.',
      });
    } catch (err) {
      if (err instanceof AiAnalysisError) {
        setError({ title: err.title, message: err.message });
      } else {
        setError({
          title: 'Draft failed',
          message: 'Could not reach Google Gemini right now. Please try again.',
        });
      }
    } finally {
      setGenerating(false);
    }
  };

  const handleGenerate = () => {
    if (!hasRealResume) {
      setError({
        title: 'Resume required',
        message: 'Upload a PDF on My Resume first so the draft uses only your real experience.',
      });
      return;
    }
    if (!hasApiKey) {
      setError({
        title: 'API key required',
        message: 'Add your Gemini API key in Settings to draft with AI, or write manually below.',
      });
      return;
    }
    if (!hasConsented) {
      setConsentOpen(true);
      return;
    }
    runDraft();
  };

  const handleSaveManual = async () => {
    if (!draft.trim()) return;
    const saved = await saveDraftCoverLetter({
      id: activeDraftId,
      jobTitle: jobTitle.trim() || 'Target role',
      company: company.trim(),
      content: draft,
    });
    if (saved?.id) setActiveDraftId(saved.id);
    logActivity('Saved cover letter draft', saved.jobTitle);
    showToast({
      variant: 'success',
      title: 'Draft saved',
      message: 'Saved locally in IndexedDB.',
    });
  };

  const handleCopy = async () => {
    if (!draft.trim()) return;
    try {
      await navigator.clipboard.writeText(draft);
      setCopied(true);
      showToast({ variant: 'success', title: 'Copied', message: 'Cover letter copied.' });
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      showToast({ variant: 'error', title: 'Copy failed', message: 'Clipboard access blocked.' });
    }
  };

  const handleDownload = () => {
    if (!draft.trim()) return;
    const blob = new Blob([draft], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const slug = (jobTitle || 'cover-letter').toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 32);
    a.href = url;
    a.download = `${slug || 'cover-letter'}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast({ variant: 'success', title: 'Downloaded', message: 'Saved as plain text (.txt).' });
  };

  return (
    <AppShell
      title="Cover Letter"
      subtitle="Draft, edit, copy, and download cover letters grounded strictly in your resume facts and target role."
      headerRight={
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="secondary" size="sm" icon={copied ? Check : Copy} disabled={!draft.trim()} onClick={handleCopy}>
            {copied ? 'Copied' : 'Copy'}
          </Button>
          <Button variant="secondary" size="sm" icon={Download} disabled={!draft.trim()} onClick={handleDownload}>
            Download .txt
          </Button>
        </div>
      }
    >
      <div className="space-y-5">
        <Card highlighted padding="md">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--color-highlight-muted)]">
                Grounded drafting
              </p>
              <h2 className="text-[18px] font-semibold text-[var(--color-highlight-text)]">
                {hasRealResume ? `Resume loaded: ${analysis.fileName}` : 'Upload a resume to enable AI drafting'}
              </h2>
            </div>
            <Button
              variant="highlight"
              size="sm"
              icon={Sparkles}
              loading={generating}
              onClick={handleGenerate}
            >
              {generating ? 'Drafting...' : 'Draft with Gemini'}
            </Button>
          </div>
        </Card>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:items-start">
          <Card title="Target job context" subtitle="Auto-filled from your active Job Match if saved.">
            <div className="space-y-4">
              <Input
                id="cl-job-title"
                label="Role title"
                value={jobTitle}
                onChange={(e) => setJobTitle(e.target.value)}
                placeholder="e.g., Frontend Engineer"
              />
              <Input
                id="cl-company"
                label="Company"
                value={company}
                onChange={(e) => setCompany(e.target.value)}
                placeholder="e.g., Northstar Labs"
              />
              <Input
                id="cl-jd"
                as="textarea"
                rows={7}
                label="Job description / notes"
                value={jobDescription}
                onChange={(e) => setJobDescription(e.target.value)}
                placeholder="Paste key responsibilities or requirements..."
              />
              {!hasApiKey && (
                <p className="text-[12px] text-[var(--color-text-muted)]">
                  No API key set —{' '}
                  <Link to="/settings" className="underline underline-offset-4 text-[var(--color-text)] font-medium">
                    add your key in Settings
                  </Link>{' '}
                  for AI drafting, or write manually on the right.
                </p>
              )}
              {error && (
                <ErrorState
                  title={error.title}
                  message={error.message}
                  retryLabel="Dismiss"
                  onRetry={() => setError(null)}
                />
              )}
            </div>
          </Card>

          <Card
            title="Cover letter editor"
            badge={<span className="ui-tag font-mono-score">{wordCount} words</span>}
            actions={
              <Button variant="primary" size="sm" icon={Save} disabled={!draft.trim()} onClick={handleSaveManual}>
                Save draft
              </Button>
            }
          >
            <Input
              id="cl-editor"
              as="textarea"
              rows={15}
              label="Letter text"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="Dear [Hiring Manager Name],&#10;&#10;Write your cover letter here or click Draft with Gemini above..."
            />
            <p className="mt-3 text-[11px] text-[var(--color-text-muted)]">
              Always review bracketed placeholders ([Hiring Manager Name], [X%], [Date]) and verify
              every claim before submitting.
            </p>
          </Card>
        </div>

        <Card
          title="Saved drafts"
          badge={<span className="ui-tag font-mono-score">{coverLetters.length}</span>}
        >
          {coverLetters.length === 0 ? (
            <EmptyState
              icon={FileText}
              title="No cover letter drafts saved yet"
              description="Draft with Gemini or write manually, then click Save draft to store locally in IndexedDB."
            />
          ) : (
            <ul className="space-y-2.5 list-none m-0 p-0">
              {coverLetters.map((item) => (
                <li
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-[14px] border border-[var(--color-border)] bg-[var(--color-card)] p-3.5"
                >
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      {activeDraftId === item.id && <StatusBadge variant="success">Open</StatusBadge>}
                      <span className="truncate text-[14px] font-semibold text-[var(--color-text)]">
                        {item.jobTitle}
                      </span>
                      {item.company && (
                        <span className="text-[12px] text-[var(--color-text-muted)]">
                          · {item.company}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => {
                        setActiveDraftId(item.id);
                        setJobTitle(item.jobTitle || '');
                        setCompany(item.company || '');
                        setDraft(item.content || '');
                      }}
                    >
                      Load
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      icon={Trash2}
                      aria-label={`Delete draft ${item.jobTitle}`}
                      onClick={async () => {
                        await removeDraftCoverLetter(item.id);
                        if (activeDraftId === item.id) setActiveDraftId(null);
                      }}
                    >
                      Delete
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <ConsentModal
        open={consentOpen}
        onCancel={() => setConsentOpen(false)}
        onConfirm={() => {
          setConsentOpen(false);
          grantConsent();
          runDraft();
        }}
      />
    </AppShell>
  );
}
