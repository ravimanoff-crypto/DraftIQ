import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircle2,
  Circle,
  Loader2,
  Mic,
  RefreshCw,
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
  StatusBadge,
  useToast,
} from '../components';
import { GEMINI_MODEL } from '../config/gemini';
import { useAnalysis } from '../context/AnalysisContext';
import { useSettings } from '../context/SettingsContext';
import { AiAnalysisError } from '../utils/aiErrors';
import {
  generateInterviewQuestionsWithGemini,
  getInterviewFeedbackWithGemini,
} from '../utils/geminiClient';
import { buildRuleBasedQuestions, scoreInterviewAnswer } from '../utils/interviewCoach';

function formatShortDate(iso) {
  try {
    return new Date(iso).toLocaleDateString([], {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  } catch {
    return '';
  }
}

export function MockInterviewPage() {
  const {
    analysis,
    selectedJob,
    interviewSessions,
    interviewReadiness,
    addInterviewSession,
    removeInterviewSession,
    logActivity,
  } = useAnalysis();
  const { apiKey, hasApiKey, hasConsented, grantConsent } = useSettings();
  const { showToast } = useToast();

  const hasRealResume = Boolean(analysis && !analysis.isSample && analysis.text);
  const roleLabel = selectedJob?.title || 'General role';

  const ruleBasedQuestions = useMemo(
    () => buildRuleBasedQuestions(selectedJob, hasRealResume ? analysis : null),
    [selectedJob, hasRealResume, analysis]
  );

  const [aiQuestions, setAiQuestions] = useState(null);
  const [questionSource, setQuestionSource] = useState('rule_based');
  const [answers, setAnswers] = useState({});
  const [feedbackById, setFeedbackById] = useState({});
  const [loadingQuestions, setLoadingQuestions] = useState(false);
  const [loadingFeedbackId, setLoadingFeedbackId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [errorBanner, setErrorBanner] = useState(null);
  const [pendingConsentAction, setPendingConsentAction] = useState(null);

  const activeQuestions =
    questionSource === 'gemini' && aiQuestions?.length ? aiQuestions : ruleBasedQuestions;

  const evaluations = useMemo(() => {
    const map = {};
    for (const q of activeQuestions) {
      map[q.id] = scoreInterviewAnswer(answers[q.id] || '', q);
    }
    return map;
  }, [activeQuestions, answers]);

  const answeredList = useMemo(
    () => activeQuestions.filter((q) => evaluations[q.id]?.wordCount > 0),
    [activeQuestions, evaluations]
  );

  const sessionAverage = useMemo(() => {
    if (answeredList.length === 0) return null;
    const total = answeredList.reduce((sum, q) => sum + evaluations[q.id].score, 0);
    return Math.round(total / answeredList.length);
  }, [answeredList, evaluations]);

  const runGeminiQuestions = async () => {
    setErrorBanner(null);
    setLoadingQuestions(true);
    try {
      const generated = await generateInterviewQuestionsWithGemini({
        apiKey,
        resumeText: hasRealResume ? analysis.text : '',
        jobTitle: selectedJob?.title || '',
        jobDescription: selectedJob?.description || '',
      });
      setAiQuestions(generated);
      setQuestionSource('gemini');
      setAnswers({});
      setFeedbackById({});
      logActivity('Generated interview questions', `${roleLabel} (${generated.length} via Gemini)`);
      showToast({
        variant: 'success',
        title: 'Gemini questions ready',
        message: `Generated ${generated.length} tailored practice questions using ${GEMINI_MODEL}.`,
      });
    } catch (err) {
      if (err instanceof AiAnalysisError) {
        setErrorBanner({ title: err.title, message: err.message });
      } else {
        setErrorBanner({
          title: 'Could not generate questions',
          message: 'Rule-based practice questions remain available below.',
        });
      }
    } finally {
      setLoadingQuestions(false);
    }
  };

  const runGeminiFeedback = async (question) => {
    const answerText = String(answers[question.id] || '').trim();
    if (!answerText) return;
    setErrorBanner(null);
    setLoadingFeedbackId(question.id);
    try {
      const fb = await getInterviewFeedbackWithGemini({
        apiKey,
        question: question.question,
        answer: answerText,
      });
      setFeedbackById((prev) => ({ ...prev, [question.id]: fb }));
      logActivity('Received Gemini interview feedback', question.focus || roleLabel);
    } catch (err) {
      if (err instanceof AiAnalysisError) {
        setErrorBanner({ title: err.title, message: err.message });
      } else {
        setErrorBanner({
          title: 'Feedback unavailable',
          message: 'Deterministic structure checks are still shown on your answer card.',
        });
      }
    } finally {
      setLoadingFeedbackId(null);
    }
  };

  const requestWithConsent = (actionFn) => {
    if (!hasApiKey) {
      setErrorBanner({
        title: 'API key required',
        message:
          'Add your Gemini API key in Settings to generate AI questions or qualitative feedback. Rule-based scoring works completely offline.',
      });
      return;
    }
    if (!hasConsented) {
      setPendingConsentAction(() => actionFn);
      return;
    }
    actionFn();
  };

  const handleConfirmConsent = () => {
    grantConsent();
    const fn = pendingConsentAction;
    setPendingConsentAction(null);
    if (fn) fn();
  };

  const handleCompleteSession = async () => {
    if (answeredList.length === 0) {
      setErrorBanner({
        title: 'Answer at least one question',
        message: 'Write a response to one or more practice questions before saving a session.',
      });
      return;
    }
    setErrorBanner(null);
    setSaving(true);
    try {
      const saved = await addInterviewSession({
        roleTitle: roleLabel,
        readinessScore: sessionAverage ?? 0,
        questionCount: answeredList.length,
        source: questionSource,
        answers: answeredList.map((q) => ({
          question: q.question,
          focus: q.focus,
          type: q.type,
          wordCount: evaluations[q.id].wordCount,
          score: evaluations[q.id].score,
        })),
      });
      logActivity('Completed mock interview', `${saved.roleTitle} (${saved.readinessScore}%)`);
      showToast({
        variant: 'success',
        title: 'Session saved',
        message: `Interview readiness updated to reflect ${saved.readinessScore}% on ${saved.roleTitle}.`,
      });
      setAnswers({});
      setFeedbackById({});
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteSession = async (session) => {
    await removeInterviewSession(session.id);
    logActivity('Deleted interview session', session.roleTitle);
    showToast({
      variant: 'success',
      title: 'Session removed',
      message: `Removed mock interview session for "${session.roleTitle}".`,
    });
  };

  return (
    <AppShell
      title="Mock Interview"
      subtitle="Practice role-specific answers with deterministic STAR structure scoring. Interview readiness updates only from completed saved sessions."
      headerRight={
        <span className="ui-tag font-mono-score">
          Role: {roleLabel}
        </span>
      }
    >
      <div className="space-y-5">
        {/* Top summary row: exactly one highlighted card per view */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <Card highlighted padding="md" className="lg:col-span-2 flex flex-col justify-between gap-4">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--color-highlight-badge-bg)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--color-highlight-text)] border border-[var(--color-highlight-badge-border)]">
                  <Mic className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{interviewReadiness !== null ? 'Measured locally' : 'Not measured yet'}</span>
                </span>
                <span className="font-mono-score text-xs text-[var(--color-highlight-muted)]">
                  {interviewSessions.length} saved session{interviewSessions.length === 1 ? '' : 's'}
                </span>
              </div>

              <h2 className="text-[18px] font-semibold tracking-tight text-[var(--color-highlight-text)]">
                Interview readiness
              </h2>

              <p className="font-mono-score text-[34px] font-semibold leading-none tracking-tight text-[var(--color-highlight-text)]">
                {interviewReadiness !== null ? `${interviewReadiness}%` : 'Not measured yet'}
              </p>

              <p className="text-[13px] leading-relaxed text-[var(--color-highlight-muted)] max-w-xl">
                Scores are calculated deterministically in JavaScript from Situation, Action,
                Result, depth (40–260 words), and focus relevance. Gemini provides qualitative notes
                only — never numeric scores.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <Button
                variant="highlight"
                size="sm"
                icon={Save}
                disabled={saving || answeredList.length === 0}
                onClick={handleCompleteSession}
              >
                {saving ? 'Saving…' : 'Complete & Save Session'}
              </Button>
              <span className="font-mono-score text-[12px] text-[var(--color-highlight-muted)]">
                {sessionAverage !== null
                  ? `Draft avg: ${sessionAverage}% (${answeredList.length}/${activeQuestions.length} answered)`
                  : 'Answer a question below to score this draft'}
              </span>
            </div>
          </Card>

          <Card padding="md" className="flex flex-col justify-between gap-4">
            <div className="space-y-2.5">
              <StatusBadge variant="info" icon={Sparkles}>
                {questionSource === 'gemini' ? 'Gemini questions' : 'Rule-based questions'}
              </StatusBadge>
              <h2 className="text-[18px] font-semibold tracking-tight text-[var(--color-text)]">
                Question source
              </h2>
              <p className="text-[13px] leading-relaxed text-[var(--color-text-muted)]">
                {questionSource === 'gemini'
                  ? `Showing tailored questions generated via ${GEMINI_MODEL} from your saved context.`
                  : 'Showing 5 deterministic practice questions built from your active resume and target job match.'}
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              <Button
                variant="secondary"
                size="sm"
                icon={loadingQuestions ? Loader2 : Sparkles}
                disabled={loadingQuestions}
                onClick={() => requestWithConsent(runGeminiQuestions)}
              >
                {loadingQuestions ? 'Generating…' : 'Generate with Gemini'}
              </Button>
              {questionSource === 'gemini' && (
                <Button
                  variant="ghost"
                  size="sm"
                  icon={RefreshCw}
                  onClick={() => {
                    setQuestionSource('rule_based');
                    setAnswers({});
                    setFeedbackById({});
                  }}
                >
                  Use rule-based
                </Button>
              )}
              {!hasApiKey && (
                <Link
                  to="/settings"
                  className="self-center text-[12px] font-medium text-[var(--color-link)] underline underline-offset-4 hover:opacity-75"
                >
                  Add key in Settings
                </Link>
              )}
            </div>
          </Card>
        </div>

        {!selectedJob && (
          <Card padding="sm" className="flex flex-wrap items-center justify-between gap-3 bg-[var(--color-surface)]">
            <p className="text-[13px] text-[var(--color-text-muted)]">
              Tip: Save a job match first to tailor questions around your real matched and missing
              keywords.
            </p>
            <Link to="/job-match">
              <Button variant="secondary" size="sm">
                Open Job Match
              </Button>
            </Link>
          </Card>
        )}

        {errorBanner && (
          <ErrorState
            title={errorBanner.title}
            message={errorBanner.message}
            retryLabel="Dismiss"
            onRetry={() => setErrorBanner(null)}
          />
        )}

        {/* Active 5 questions */}
        <section aria-label="Practice questions" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-[13px] font-semibold uppercase tracking-wide text-[var(--color-text-muted)]">
              Practice questions ({activeQuestions.length})
            </h2>
            <span className="ui-tag">
              {questionSource === 'gemini' ? 'Gemini AI' : 'Rule-based questions'}
            </span>
          </div>

          <div className="space-y-4">
            {activeQuestions.map((q, idx) => {
              const ev = evaluations[q.id];
              const fb = feedbackById[q.id];
              const isBusy = loadingFeedbackId === q.id;
              return (
                <Card key={q.id} padding="md" className="space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono-score text-[11px] font-semibold text-[var(--color-text-muted)]">
                          Q{idx + 1}
                        </span>
                        <span className="ui-tag capitalize">{q.type}</span>
                        {q.focus && (
                          <span className="text-[12px] text-[var(--color-text-muted)]">
                            Focus: {q.focus}
                          </span>
                        )}
                      </div>
                      <h3 className="text-[16px] font-semibold leading-snug text-[var(--color-text)]">
                        {q.question}
                      </h3>
                    </div>

                    <div className="shrink-0 text-right">
                      <span className="font-mono-score text-[20px] font-semibold text-[var(--color-text)]">
                        {ev.wordCount > 0 ? `${ev.score}` : '—'}
                      </span>
                      <span className="font-mono-score text-[11px] text-[var(--color-text-muted)]">
                        {ev.wordCount > 0 ? ' / 100' : ' draft'}
                      </span>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor={`answer-${q.id}`}
                      className="text-[12px] font-medium text-[var(--color-text)]"
                    >
                      Your typed answer
                    </label>
                    <textarea
                      id={`answer-${q.id}`}
                      rows={4}
                      value={answers[q.id] || ''}
                      onChange={(e) =>
                        setAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))
                      }
                      placeholder="Describe the situation, your specific action, and the honest result (aim for 45–150 words)…"
                      className="ui-input h-auto min-h-[104px] py-2.5 resize-y leading-relaxed"
                    />
                  </div>

                  {/* Deterministic structure checklist & notes */}
                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--color-border)] pt-3">
                    <div className="flex flex-wrap items-center gap-3 text-[12px]">
                      {[
                        ['situation', 'Situation'],
                        ['action', 'Action'],
                        ['result', 'Result'],
                        ['depth', 'Depth'],
                      ].map(([key, label]) => {
                        const met = Boolean(ev.checks[key]);
                        return (
                          <span
                            key={key}
                            className={[
                              'inline-flex items-center gap-1',
                              met
                                ? 'text-[var(--color-text)] font-medium'
                                : 'text-[var(--color-text-muted)]',
                            ].join(' ')}
                          >
                            {met ? (
                              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                            ) : (
                              <Circle className="h-3.5 w-3.5" aria-hidden="true" />
                            )}
                            <span>{label}</span>
                          </span>
                        );
                      })}
                      <span className="font-mono-score text-[11px] text-[var(--color-text-muted)]">
                        {ev.wordCount} words
                      </span>
                    </div>

                    <Button
                      variant="secondary"
                      size="sm"
                      icon={isBusy ? Loader2 : Sparkles}
                      disabled={isBusy || ev.wordCount === 0}
                      onClick={() => requestWithConsent(() => runGeminiFeedback(q))}
                    >
                      {isBusy ? 'Reviewing…' : 'Get Gemini feedback'}
                    </Button>
                  </div>

                  <ul className="space-y-1 text-[12px] text-[var(--color-text-muted)] list-disc list-inside m-0 p-0">
                    {ev.notes.map((note) => (
                      <li key={note}>{note}</li>
                    ))}
                  </ul>

                  {fb && (
                    <div className="rounded-[12px] border border-[var(--color-border)] bg-[var(--color-surface)] p-3.5 space-y-2.5 text-[13px]">
                      <div className="flex items-center justify-between gap-2">
                        <StatusBadge variant="info" icon={Sparkles}>
                          Gemini AI qualitative feedback
                        </StatusBadge>
                        <span className="text-[11px] text-[var(--color-text-muted)]">
                          No numeric AI score
                        </span>
                      </div>
                      {fb.strengths.length > 0 && (
                        <div>
                          <p className="text-[12px] font-semibold text-[var(--color-text)]">
                            Strengths
                          </p>
                          <ul className="mt-1 list-disc list-inside space-y-0.5 text-[var(--color-text-muted)]">
                            {fb.strengths.map((s) => (
                              <li key={s}>{s}</li>
                            ))}
                          </ul>
                        </div>
                      )}
                      {fb.improve.length > 0 && (
                        <div>
                          <p className="text-[12px] font-semibold text-[var(--color-text)]">
                            To tighten
                          </p>
                          <ul className="mt-1 list-disc list-inside space-y-0.5 text-[var(--color-text-muted)]">
                            {fb.improve.map((item) => (
                              <li key={item}>{item}</li>
                            ))}
                          </ul>
                        </div>
                      )}
                      {fb.tip && (
                        <p className="text-[12px] text-[var(--color-text)]">
                          <span className="font-semibold">Next step:</span> {fb.tip}
                        </p>
                      )}
                    </div>
                  )}
                </Card>
              );
            })}
          </div>
        </section>

        {/* Session history */}
        <section aria-label="Completed interview sessions" className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-[13px] font-semibold uppercase tracking-wide text-[var(--color-text-muted)]">
              Completed sessions
            </h2>
            <span className="font-mono-score text-[12px] text-[var(--color-text-muted)]">
              {interviewSessions.length} saved
            </span>
          </div>

          {interviewSessions.length === 0 ? (
            <Card>
              <EmptyState
                icon={Mic}
                title="No completed sessions yet"
                description="Answer one or more practice questions above and select Complete & Save Session to record your interview readiness score locally."
              />
            </Card>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {interviewSessions.map((session) => (
                <Card key={session.id} padding="md" className="flex h-full flex-col justify-between gap-3">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <StatusBadge variant="info">
                        {session.source === 'gemini' ? 'Gemini AI' : 'Rule-based'}
                      </StatusBadge>
                      <span className="font-mono-score text-[11px] text-[var(--color-text-muted)]">
                        {formatShortDate(session.completedAt)}
                      </span>
                    </div>
                    <h3 className="text-[15px] font-semibold text-[var(--color-text)]">
                      {session.roleTitle}
                    </h3>
                    <p className="font-mono-score text-[24px] font-semibold text-[var(--color-text)] leading-none">
                      {session.readinessScore}%
                    </p>
                    <p className="text-[12px] text-[var(--color-text-muted)]">
                      {session.questionCount} answered question{session.questionCount === 1 ? '' : 's'}
                    </p>
                  </div>

                  <div className="flex justify-end border-t border-[var(--color-border)] pt-3">
                    <Button
                      variant="ghost"
                      size="sm"
                      icon={Trash2}
                      aria-label={`Delete session ${session.roleTitle}`}
                      onClick={() => handleDeleteSession(session)}
                    >
                      Delete
                    </Button>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </section>
      </div>

      <ConsentModal
        open={Boolean(pendingConsentAction)}
        onCancel={() => setPendingConsentAction(null)}
        onConfirm={handleConfirmConsent}
      />
    </AppShell>
  );
}
