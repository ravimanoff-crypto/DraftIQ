import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Check,
  Printer,
  Save,
  Sparkles,
  X,
} from 'lucide-react';
import { AppShell } from '../components/AppShell';
import {
  Button,
  Card,
  ConsentModal,
  ErrorState,
  Input,
  StatusBadge,
  useToast,
} from '../components';
import { useAnalysis } from '../context/AnalysisContext';
import { useSettings } from '../context/SettingsContext';
import { AiAnalysisError } from '../utils/aiErrors';
import { rewriteBulletWithGemini } from '../utils/geminiClient';
import { assembleResumeText, parseResumeSections } from '../utils/resumeParser';
import { scoreResume } from '../utils/resumeScorer';

function BulletLinePreview({ text }) {
  const parts = String(text || '').split(/(\[[^\]]+\])/g);
  return parts.map((part, idx) =>
    part.startsWith('[') && part.endsWith(']') && part.length > 2 ? (
      <span key={idx} className="ui-placeholder">
        {part}
      </span>
    ) : (
      <span key={idx}>{part}</span>
    )
  );
}

export function ResumeEditorPage() {
  const { analysis, saveNewVersion, logActivity } = useAnalysis();
  const { apiKey, hasApiKey, hasConsented, grantConsent } = useSettings();
  const { showToast } = useToast();

  const initialSections = useMemo(
    () => parseResumeSections(analysis && !analysis.isSample ? analysis.text : ''),
    [analysis?.id, analysis?.text, analysis?.isSample]
  );

  const [sections, setSections] = useState(initialSections);
  const [bulletDraft, setBulletDraft] = useState('');
  const [targetField, setTargetField] = useState('experience');
  const [rewriteLoading, setRewriteLoading] = useState(false);
  const [rewriteError, setRewriteError] = useState(null);
  const [suggestion, setSuggestion] = useState(null);
  const [consentOpen, setConsentOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const assembledText = useMemo(() => assembleResumeText(sections), [sections]);
  const liveScore = useMemo(
    () =>
      assembledText.trim()
        ? scoreResume({ text: assembledText, pageCount: 1 })
        : null,
    [assembledText]
  );

  const updateField = (key, value) => {
    setSections((prev) => ({ ...prev, [key]: value }));
  };

  const handleLoadActive = () => {
    setSections(parseResumeSections(analysis && !analysis.isSample ? analysis.text : ''));
    showToast({
      variant: 'info',
      title: 'Reloaded active resume',
      message: 'Editor fields refreshed from your active saved version.',
    });
  };

  const runRewrite = async () => {
    const clean = bulletDraft.trim();
    if (!clean || rewriteLoading) return;
    setRewriteLoading(true);
    setRewriteError(null);
    setSuggestion(null);

    try {
      const res = await rewriteBulletWithGemini({
        apiKey,
        bullet: clean,
        resumeContext: assembledText,
      });
      setSuggestion({
        original: clean,
        rewritten: res.rewritten,
        notes: res.notes,
        field: targetField,
      });
      logActivity('Generated bullet rewrite', targetField);
    } catch (err) {
      if (err instanceof AiAnalysisError) {
        setRewriteError({ title: err.title, message: err.message });
      } else {
        setRewriteError({
          title: 'Rewrite failed',
          message: 'Could not reach Google Gemini right now. Please try again.',
        });
      }
    } finally {
      setRewriteLoading(false);
    }
  };

  const handleRequestRewrite = () => {
    if (!bulletDraft.trim()) {
      setRewriteError({
        title: 'Bullet text required',
        message: 'Paste or type a resume bullet line before requesting an AI rewrite.',
      });
      return;
    }
    if (!hasApiKey) {
      setRewriteError({
        title: 'API key required',
        message: 'Add your own Gemini API key in Settings to rewrite bullets with AI.',
      });
      return;
    }
    if (!hasConsented) {
      setConsentOpen(true);
      return;
    }
    runRewrite();
  };

  const handleAcceptSuggestion = () => {
    if (!suggestion) return;
    const fieldKey = suggestion.field;
    setSections((prev) => {
      const current = prev[fieldKey] || '';
      if (current.includes(suggestion.original)) {
        return { ...prev, [fieldKey]: current.replace(suggestion.original, suggestion.rewritten) };
      }
      const linePrefix = fieldKey === 'summary' ? '' : '- ';
      const separator = current.trim() ? '\n' : '';
      return {
        ...prev,
        [fieldKey]: `${current.trim()}${separator}${linePrefix}${suggestion.rewritten}`,
      };
    });
    setBulletDraft('');
    setSuggestion(null);
    logActivity('Accepted bullet rewrite', fieldKey);
    showToast({
      variant: 'success',
      title: 'Rewrite accepted',
      message: 'Updated editor text. Remember to replace any [X%] placeholders with real facts.',
    });
  };

  const handleRejectSuggestion = () => {
    setSuggestion(null);
    showToast({
      variant: 'info',
      title: 'Rewrite rejected',
      message: 'Original wording kept unchanged.',
    });
  };

  const handleSaveVersion = async () => {
    if (!assembledText.trim() || saving) return;
    setSaving(true);
    try {
      const scored = scoreResume({ text: assembledText, pageCount: 1 });
      const baseName =
        (sections.fullName || 'edited-resume').toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 28) ||
        'edited-resume';
      const saved = await saveNewVersion({
        fileName: `${baseName}.pdf`,
        pageCount: 1,
        wordCount: scored.wordCount,
        text: assembledText,
        extractionMetrics: {
          rawCharCount: assembledText.length,
          nonWhitespaceChars: assembledText.replace(/\s+/g, '').length,
          replacementCharCount: 0,
          controlCharCount: 0,
          bulletGlyphCount: 0,
        },
        score: scored.score,
        maxScore: 100,
        breakdown: scored.breakdown,
        ai: null,
      });
      logActivity('Saved edited version', `${saved.label} (${scored.score} / 100)`);
      showToast({
        variant: 'success',
        title: 'Version saved',
        message: `Saved "${saved.label}" with deterministic score ${scored.score} / 100.`,
      });
    } finally {
      setSaving(false);
    }
  };

  const previewLines = (text) =>
    String(text || '')
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);

  return (
    <AppShell
      title="Resume Editor"
      subtitle="Edit sections, rewrite bullets with Accept / Reject controls, save new versions, and print an ATS-friendly PDF."
      headerRight={
        <div className="no-print flex flex-wrap items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            icon={Printer}
            onClick={() => window.print()}
            disabled={!assembledText.trim()}
          >
            Print / Save PDF
          </Button>
          <Button
            variant="primary"
            size="sm"
            icon={Save}
            loading={saving}
            onClick={handleSaveVersion}
            disabled={!assembledText.trim()}
          >
            Save new version
          </Button>
        </div>
      }
    >
      <div className="space-y-5">
        {/* Highlighted live score card (single .ui-card-highlight per view) */}
        <Card highlighted padding="md" className="no-print">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--color-highlight-muted)]">
                Live deterministic estimate
              </p>
              <h2 className="text-[20px] font-semibold text-[var(--color-highlight-text)]">
                {liveScore ? (
                  <>
                    Score: <span className="font-mono-score">{liveScore.score} / 100</span>{' '}
                    <span className="text-[13px] font-normal text-[var(--color-highlight-muted)]">
                      · {liveScore.wordCount} words
                    </span>
                  </>
                ) : (
                  'Start editing to measure your resume'
                )}
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {analysis && !analysis.isSample && (
                <Button variant="highlight" size="sm" onClick={handleLoadActive}>
                  Reload active PDF
                </Button>
              )}
            </div>
          </div>
        </Card>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:items-start">
          {/* Left: Structured Editor + AI Bullet Rewrite */}
          <div className="no-print space-y-5">
            <Card
              title="AI bullet rewrite"
              subtitle="Uses only your stated facts. Missing metrics become [X%] placeholders — accept or reject before changing your draft."
              badge={
                <StatusBadge variant={hasApiKey ? 'info' : 'warning'} icon={Sparkles}>
                  {hasApiKey ? 'BYOK ready' : 'Key needed'}
                </StatusBadge>
              }
            >
              <div className="space-y-3">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-[minmax(0,1fr)_160px]">
                  <Input
                    id="editor-bullet-input"
                    label="Bullet or line to improve"
                    value={bulletDraft}
                    onChange={(e) => setBulletDraft(e.target.value)}
                    placeholder="e.g., Worked on frontend UI updates and fixed bugs"
                  />
                  <div className="flex flex-col gap-1.5 min-w-0">
                    <label
                      htmlFor="editor-target-field"
                      className="text-sm font-medium text-[var(--color-text)]"
                    >
                      Target section
                    </label>
                    <select
                      id="editor-target-field"
                      value={targetField}
                      onChange={(e) => setTargetField(e.target.value)}
                      className="ui-input"
                    >
                      <option value="experience">Experience</option>
                      <option value="projects">Projects</option>
                      <option value="summary">Summary</option>
                    </select>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    variant="primary"
                    size="sm"
                    icon={Sparkles}
                    loading={rewriteLoading}
                    onClick={handleRequestRewrite}
                  >
                    Rewrite with AI
                  </Button>
                  {!hasApiKey && (
                    <Link to="/settings" className="text-[12px] font-medium underline underline-offset-4">
                      Add API key in Settings
                    </Link>
                  )}
                </div>

                {rewriteError && (
                  <ErrorState
                    title={rewriteError.title}
                    message={rewriteError.message}
                    retryLabel="Dismiss"
                    onRetry={() => setRewriteError(null)}
                  />
                )}

                {suggestion && (
                  <div className="space-y-3 rounded-[14px] border-2 border-solid border-[var(--color-border-strong)] bg-[var(--color-surface)] p-4">
                    <div className="space-y-1 text-[12px]">
                      <p className="font-semibold uppercase tracking-wide text-[var(--color-text-muted)]">
                        Original
                      </p>
                      <p className="text-[var(--color-text-muted)]">{suggestion.original}</p>
                    </div>
                    <div className="space-y-1 text-[13px] border-t border-[var(--color-border)] pt-2.5">
                      <p className="text-[12px] font-semibold uppercase tracking-wide text-[var(--color-text)]">
                        Suggested rewrite
                      </p>
                      <p className="leading-relaxed text-[var(--color-text)]">
                        <BulletLinePreview text={suggestion.rewritten} />
                      </p>
                      {suggestion.notes && (
                        <p className="text-[11px] text-[var(--color-text-muted)] pt-1">
                          Note: {suggestion.notes}
                        </p>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <Button variant="primary" size="sm" icon={Check} onClick={handleAcceptSuggestion}>
                        Accept
                      </Button>
                      <Button variant="secondary" size="sm" icon={X} onClick={handleRejectSuggestion}>
                        Reject
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            </Card>

            <Card title="Edit resume sections" subtitle="Single-column structure optimized for readability and clean printing.">
              <div className="space-y-4">
                <Input
                  id="editor-name"
                  label="Full name"
                  value={sections.fullName}
                  onChange={(e) => updateField('fullName', e.target.value)}
                  placeholder="Your Name"
                />
                <Input
                  id="editor-contact"
                  label="Contact line"
                  value={sections.contactLine}
                  onChange={(e) => updateField('contactLine', e.target.value)}
                  placeholder="email@example.com | +1 555 010 0199 | linkedin.com/in/..."
                />
                <Input
                  id="editor-summary"
                  as="textarea"
                  rows={3}
                  label="Summary"
                  value={sections.summary}
                  onChange={(e) => updateField('summary', e.target.value)}
                  placeholder="2–3 concise sentences focused on your target role and real strengths."
                />
                <Input
                  id="editor-experience"
                  as="textarea"
                  rows={6}
                  label="Experience"
                  value={sections.experience}
                  onChange={(e) => updateField('experience', e.target.value)}
                  placeholder="Role — Company (Dates)&#10;- Built feature improving..."
                />
                <Input
                  id="editor-projects"
                  as="textarea"
                  rows={4}
                  label="Projects"
                  value={sections.projects}
                  onChange={(e) => updateField('projects', e.target.value)}
                  placeholder="Project Name&#10;- Implemented..."
                />
                <Input
                  id="editor-education"
                  as="textarea"
                  rows={3}
                  label="Education"
                  value={sections.education}
                  onChange={(e) => updateField('education', e.target.value)}
                  placeholder="Degree — Institution (Dates)"
                />
                <Input
                  id="editor-skills"
                  as="textarea"
                  rows={3}
                  label="Skills"
                  value={sections.skills}
                  onChange={(e) => updateField('skills', e.target.value)}
                  placeholder="Languages: ...&#10;Frameworks: ...&#10;Tools: ..."
                />
              </div>
            </Card>
          </div>

          {/* Right: Clean ATS-Friendly Live Preview Sheet (prints cleanly via window.print()) */}
          <div className="space-y-3">
            <div className="no-print flex items-center justify-between gap-2">
              <span className="text-[12px] font-semibold uppercase tracking-wide text-[var(--color-text-muted)]">
                ATS-friendly preview
              </span>
              <span className="ui-tag">Prints single-column</span>
            </div>

            <article
              aria-label="ATS-friendly resume preview"
              className="ats-print-sheet rounded-[20px] border border-[var(--color-border)] bg-[var(--color-card)] p-6 sm:p-8 shadow-sm space-y-5 text-[var(--color-text)]"
            >
              <header className="border-b border-[var(--color-border-strong)] pb-3 text-center space-y-1">
                <h2 className="text-[22px] font-bold tracking-tight">
                  {sections.fullName || 'Your Name'}
                </h2>
                <p className="text-[12px] text-[var(--color-text-muted)] break-words">
                  {sections.contactLine || 'Email · Phone · City, Region · Link'}
                </p>
              </header>

              {[
                { label: 'Summary', content: sections.summary },
                { label: 'Experience', content: sections.experience },
                { label: 'Projects', content: sections.projects },
                { label: 'Education', content: sections.education },
                { label: 'Skills', content: sections.skills },
              ]
                .filter((sec) => sec.content && sec.content.trim())
                .map((sec) => (
                  <section key={sec.label} className="space-y-1.5">
                    <h3 className="border-b border-[var(--color-border)] pb-1 text-[12px] font-bold uppercase tracking-wider">
                      {sec.label}
                    </h3>
                    <div className="space-y-1 text-[12.5px] leading-relaxed">
                      {previewLines(sec.content).map((line, idx) => (
                        <p key={idx} className="break-words">
                          <BulletLinePreview text={line} />
                        </p>
                      ))}
                    </div>
                  </section>
                ))}

              {!assembledText.trim() && (
                <p className="py-10 text-center text-[13px] text-[var(--color-text-muted)]">
                  Fill in sections on the left (or reload your uploaded PDF) to preview your
                  ATS-friendly layout here.
                </p>
              )}
            </article>
          </div>
        </div>
      </div>

      <ConsentModal
        open={consentOpen}
        onCancel={() => setConsentOpen(false)}
        onConfirm={() => {
          setConsentOpen(false);
          grantConsent();
          runRewrite();
        }}
      />
    </AppShell>
  );
}
