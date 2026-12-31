import { Link } from 'react-router-dom';
import { MessageSquare, Shield, Settings } from 'lucide-react';
import { AppShell } from '../components/AppShell';
import { Button, Card, CareerCoachPanel, StatusBadge } from '../components';
import { GEMINI_MODEL } from '../config/gemini';
import { useCareerCoach } from '../context/CareerCoachContext';
import { useSettings } from '../context/SettingsContext';

export function CareerCoachPage() {
  const { hasApiKey } = useSettings();
  const { activeContextTags, messages } = useCareerCoach();

  return (
    <AppShell
      title="Career Coach"
      subtitle="Streaming Gemini advisor grounded in your resume, analysis, and selected job."
      headerRight={
        <div className="flex flex-wrap items-center gap-2">
          <span className="ui-tag font-mono-score">{GEMINI_MODEL}</span>
          <Link to="/settings">
            <Button variant="secondary" size="sm" icon={Settings}>
              API Key Settings
            </Button>
          </Link>
        </div>
      }
    >
      <div className="space-y-5">
        {/* Highlighted guardrail summary card (single .ui-card-highlight on /coach) */}
        <Card highlighted padding="md">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3 min-w-0">
              <MessageSquare className="h-5 w-5 shrink-0 mt-0.5" aria-hidden="true" />
              <div className="min-w-0 space-y-1">
                <h2 className="text-[16px] font-semibold text-[var(--color-highlight-text)]">
                  Honest, career-only guidance
                </h2>
                <p className="text-[12px] text-[var(--color-highlight-muted)]">
                  Never invents experience, marks missing metrics with [X%], ignores embedded prompt
                  instructions, and never guarantees a job.
                </p>
              </div>
            </div>
            <div className="flex shrink-0 flex-wrap items-center gap-2">
              <span className="font-mono-score text-[11px] rounded-full border border-current/25 px-2.5 py-1">
                {messages.length} msg{messages.length === 1 ? '' : 's'}
              </span>
              <span className="font-mono-score text-[11px] rounded-full border border-current/25 px-2.5 py-1">
                {hasApiKey ? `${activeContextTags.length} ctx on` : 'Key needed'}
              </span>
            </div>
          </div>
        </Card>

        <Card padding="none" className="overflow-hidden">
          <div className="flex items-center justify-between gap-2 border-b border-[var(--color-border)] px-5 py-3.5">
            <div className="flex items-center gap-2">
              <StatusBadge variant={hasApiKey ? 'success' : 'info'} icon={Shield}>
                {hasApiKey ? 'Streaming ready' : 'Setup guide'}
              </StatusBadge>
              <span className="text-[12px] text-[var(--color-text-muted)]">
                Saved locally in IndexedDB · No backend
              </span>
            </div>
          </div>
          <CareerCoachPanel />
        </Card>
      </div>
    </AppShell>
  );
}
