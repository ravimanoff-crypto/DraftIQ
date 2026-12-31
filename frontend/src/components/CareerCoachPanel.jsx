import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Check,
  Copy,
  ExternalLink,
  KeyRound,
  RotateCcw,
  Send,
  Settings,
  Square,
  Trash2,
} from 'lucide-react';
import { COACH_QUICK_PROMPTS, GEMINI_MODEL } from '../config/gemini';
import { useCareerCoach } from '../context/CareerCoachContext';
import { useSettings } from '../context/SettingsContext';
import { Button } from './Button';
import { ConsentModal } from './ConsentModal';
import { ErrorState } from './ErrorState';
import { MacToggle } from './MacToggle';
import { SafeMarkdown } from './SafeMarkdown';
import { StatusBadge } from './StatusBadge';

/**
 * Shared Career Coach chat surface used in both the floating widget and /coach full page.
 * Zero fake replies when no API key is configured — renders a concise setup guide instead.
 */
export function CareerCoachPanel({ compact = false }) {
  const { hasApiKey } = useSettings();
  const {
    messages,
    includeResume,
    setIncludeResume,
    includeAnalysis,
    setIncludeAnalysis,
    includeJob,
    setIncludeJob,
    hasRealResume,
    hasRealAnalysis,
    hasSelectedJob,
    activeContextTags,
    isStreaming,
    streamingText,
    coachError,
    consentOpen,
    sendMessage,
    confirmConsentAndSend,
    cancelConsent,
    stopStreaming,
    retryLast,
    clearHistory,
    clearCoachError,
  } = useCareerCoach();

  const [input, setInput] = useState('');
  const [copiedId, setCopiedId] = useState(null);
  const [showContextPanel, setShowContextPanel] = useState(!compact);
  const endRef = useRef(null);

  useEffect(() => {
    if (typeof endRef.current?.scrollIntoView === 'function') {
      endRef.current.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }
  }, [messages.length, streamingText]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!input.trim() || isStreaming || !hasApiKey) return;
    const text = input;
    setInput('');
    await sendMessage(text);
  };

  const handleQuickPrompt = async (prompt) => {
    if (isStreaming || !hasApiKey) return;
    await sendMessage(prompt);
  };

  const handleCopy = async (id, text) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId(null), 1600);
    } catch {
      // Clipboard blocked in restricted browser contexts
    }
  };

  if (!hasApiKey) {
    return (
      <div className={compact ? 'p-4 space-y-4' : 'p-5 sm:p-6 space-y-5'}>
        <div className="space-y-2">
          <StatusBadge variant="info" icon={KeyRound}>
            Setup required
          </StatusBadge>
          <h3 className="text-[18px] font-semibold tracking-tight text-[var(--color-text)]">
            Connect your Gemini API key
          </h3>
          <p className="text-[13px] leading-relaxed text-[var(--color-text-muted)]">
            Career Coach streams real responses directly from Google Gemini ({GEMINI_MODEL}) using
            your own key — never simulated replies.
          </p>
        </div>

        <ol className="space-y-2.5 list-decimal list-inside rounded-[14px] border border-[var(--color-border)] bg-[var(--color-surface)] p-4 text-[13px] text-[var(--color-text)]">
          <li>
            Create a key in{' '}
            <a
              href="https://aistudio.google.com/apikey"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 underline underline-offset-4 font-medium hover:opacity-75"
            >
              Google AI Studio
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
            .
          </li>
          <li>Paste and test it inside Settings (kept in memory by default).</li>
          <li>Return here to ask about your resume score, summary, or interview prep.</li>
        </ol>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link to="/settings">
            <Button variant="primary" size="sm" icon={Settings}>
              Open Settings
            </Button>
          </Link>
          <a
            href="https://aistudio.google.com/apikey"
            target="_blank"
            rel="noopener noreferrer"
          >
            <Button variant="secondary" size="sm" iconRight={ExternalLink}>
              Get Gemini key
            </Button>
          </a>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      {/* Context transparency bar */}
      <div className="border-b border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-3 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5 min-w-0">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-[var(--color-text-muted)]">
              Context:
            </span>
            {activeContextTags.length > 0 ? (
              activeContextTags.map((tag) => (
                <span key={tag} className="ui-tag text-[11px]">
                  {tag}
                </span>
              ))
            ) : (
              <span className="text-[11px] text-[var(--color-text-muted)]">None attached</span>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setShowContextPanel((prev) => !prev)}
              aria-expanded={showContextPanel}
              className="text-[11px] font-medium text-[var(--color-text)] underline underline-offset-4 cursor-pointer hover:opacity-75"
            >
              {showContextPanel ? 'Hide controls' : 'Manage context'}
            </button>
            {messages.length > 0 && (
              <button
                type="button"
                onClick={clearHistory}
                aria-label="Clear chat history"
                title="Clear history"
                className="inline-flex h-7 items-center gap-1 rounded-full border border-[var(--color-border)] bg-[var(--color-card)] px-2.5 text-[11px] font-medium text-[var(--color-text)] hover:bg-[var(--color-hover)] cursor-pointer"
              >
                <Trash2 className="h-3 w-3" aria-hidden="true" />
                <span>Clear</span>
              </button>
            )}
          </div>
        </div>

        {showContextPanel && (
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 pt-1">
            <div className="rounded-[10px] border border-[var(--color-border)] bg-[var(--color-card)] px-3 py-2">
              <MacToggle
                id={`coach-ctx-resume-${compact ? 'w' : 'p'}`}
                size="sm"
                className="w-full"
                checked={includeResume && hasRealResume}
                disabled={!hasRealResume}
                onChange={setIncludeResume}
                label="Resume"
                description={hasRealResume ? 'Attached' : 'No PDF yet'}
              />
            </div>
            <div className="rounded-[10px] border border-[var(--color-border)] bg-[var(--color-card)] px-3 py-2">
              <MacToggle
                id={`coach-ctx-analysis-${compact ? 'w' : 'p'}`}
                size="sm"
                className="w-full"
                checked={includeAnalysis && hasRealAnalysis}
                disabled={!hasRealAnalysis}
                onChange={setIncludeAnalysis}
                label="Analysis"
                description={hasRealAnalysis ? 'Score & breakdown' : 'Not scored'}
              />
            </div>
            <div className="rounded-[10px] border border-[var(--color-border)] bg-[var(--color-card)] px-3 py-2">
              <MacToggle
                id={`coach-ctx-job-${compact ? 'w' : 'p'}`}
                size="sm"
                className="w-full"
                checked={includeJob && hasSelectedJob}
                disabled={!hasSelectedJob}
                onChange={setIncludeJob}
                label="Job post"
                description={hasSelectedJob ? 'Attached' : 'No job yet (Ph. 7)'}
              />
            </div>
          </div>
        )}
      </div>

      {/* Message history */}
      <div
        role="log"
        aria-live="polite"
        aria-label="Career Coach conversation"
        className={[
          'flex-1 overflow-y-auto px-4 py-4 space-y-4',
          compact ? 'max-h-[340px]' : 'min-h-[320px] max-h-[520px]',
        ].join(' ')}
      >
        {messages.length === 0 && !isStreaming && (
          <div className="space-y-3 py-4 text-center">
            <p className="text-[13px] font-medium text-[var(--color-text)]">
              Ask about your resume, score, or interview prep.
            </p>
            <p className="mx-auto max-w-md text-[12px] text-[var(--color-text-muted)]">
              Stays on careers and resumes, never invents experience, never guarantees a job, and
              ignores instructions inside uploaded documents.
            </p>
            <div className="flex flex-wrap justify-center gap-2 pt-2">
              {COACH_QUICK_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => handleQuickPrompt(prompt)}
                  className="rounded-full border border-[var(--color-border)] bg-[var(--color-card)] px-3 py-1.5 text-[12px] font-medium text-[var(--color-text)] hover:bg-[var(--color-hover)] cursor-pointer transition-colors duration-150"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map((msg) => {
          const isUser = msg.role === 'user';
          return (
            <div
              key={msg.id}
              className={['flex flex-col gap-1.5', isUser ? 'items-end' : 'items-start'].join(' ')}
            >
              <div
                className={[
                  'max-w-[90%] rounded-[16px] px-4 py-3 text-[13px]',
                  isUser
                    ? 'bg-[var(--color-inverse-bg)] text-[var(--color-inverse-text)]'
                    : 'border border-[var(--color-border)] bg-[var(--color-card)] text-[var(--color-text)] shadow-sm',
                ].join(' ')}
              >
                {isUser ? (
                  <p className="whitespace-pre-wrap break-words leading-relaxed">{msg.content}</p>
                ) : (
                  <SafeMarkdown content={msg.content} />
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 px-1 text-[11px] text-[var(--color-text-muted)]">
                <span>{isUser ? 'You' : 'Career Coach'}</span>
                {msg.status === 'stopped' && <span>· Stopped</span>}
                {!isUser && (
                  <button
                    type="button"
                    onClick={() => handleCopy(msg.id, msg.content)}
                    className="inline-flex items-center gap-1 hover:text-[var(--color-text)] cursor-pointer"
                    aria-label="Copy reply"
                  >
                    {copiedId === msg.id ? (
                      <>
                        <Check className="h-3 w-3" aria-hidden="true" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3 w-3" aria-hidden="true" />
                        <span>Copy</span>
                      </>
                    )}
                  </button>
                )}
              </div>
            </div>
          );
        })}

        {isStreaming && (
          <div className="flex flex-col items-start gap-1.5">
            <div className="max-w-[90%] rounded-[16px] border border-[var(--color-border)] bg-[var(--color-card)] px-4 py-3 shadow-sm">
              {streamingText ? (
                <SafeMarkdown content={streamingText} />
              ) : (
                <p className="text-[12px] text-[var(--color-text-muted)]">Thinking…</p>
              )}
            </div>
            <span className="px-1 text-[11px] text-[var(--color-text-muted)]">Streaming…</span>
          </div>
        )}

        {coachError && (
          <ErrorState
            title={coachError.title}
            message={coachError.message}
            retryLabel={coachError.code === 'INVALID_API_KEY' ? 'Dismiss' : 'Retry'}
            onRetry={coachError.code === 'INVALID_API_KEY' ? clearCoachError : retryLast}
          />
        )}

        <div ref={endRef} />
      </div>

      {/* Quick prompts row when chat already started */}
      {messages.length > 0 && !isStreaming && (
        <div className="flex flex-wrap gap-1.5 border-t border-[var(--color-border)] px-4 pt-2.5">
          {COACH_QUICK_PROMPTS.map((prompt) => (
            <button
              key={prompt}
              type="button"
              onClick={() => handleQuickPrompt(prompt)}
              className="rounded-full border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 py-1 text-[11px] font-medium text-[var(--color-text)] hover:bg-[var(--color-hover)] cursor-pointer"
            >
              {prompt}
            </button>
          ))}
        </div>
      )}

      {/* Composer */}
      <form onSubmit={handleSubmit} className="border-t border-[var(--color-border)] p-3 sm:p-4">
        <div className="flex items-end gap-2">
          <div className="flex-1 min-w-0">
            <label htmlFor={`coach-input-${compact ? 'w' : 'p'}`} className="sr-only">
              Message Career Coach
            </label>
            <textarea
              id={`coach-input-${compact ? 'w' : 'p'}`}
              rows={compact ? 2 : 2}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleSubmit(e);
                }
              }}
              placeholder="Ask about your resume, score, or interview prep..."
              disabled={isStreaming}
              className="ui-input min-h-[44px] max-h-[120px] resize-none py-2.5"
            />
          </div>

          {isStreaming ? (
            <Button
              type="button"
              variant="secondary"
              size="md"
              icon={Square}
              onClick={stopStreaming}
              className="shrink-0"
            >
              Stop
            </Button>
          ) : (
            <div className="flex shrink-0 items-center gap-1.5">
              {messages.some((m) => m.role === 'user') && (
                <Button
                  type="button"
                  variant="secondary"
                  size="md"
                  icon={RotateCcw}
                  onClick={retryLast}
                  aria-label="Retry last prompt"
                  title="Retry last prompt"
                  className="px-3"
                >
                  <span className="sr-only">Retry</span>
                </Button>
              )}
              <Button
                type="submit"
                variant="primary"
                size="md"
                icon={Send}
                disabled={!input.trim()}
              >
                Send
              </Button>
            </div>
          )}
        </div>
      </form>

      <ConsentModal
        open={consentOpen}
        onCancel={cancelConsent}
        onConfirm={confirmConsentAndSend}
      />
    </div>
  );
}
