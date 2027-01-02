import { useMemo, useState } from 'react';
import {
  ClipboardList,
  ExternalLink,
  Plus,
  Trash2,
} from 'lucide-react';
import { AppShell } from '../components/AppShell';
import {
  Button,
  Card,
  EmptyState,
  Input,
  Modal,
  useToast,
} from '../components';
import { useAnalysis } from '../context/AnalysisContext';
import { isSafeHttpUrl } from '../utils/jobFeeds';

const STAGES = [
  { id: 'saved', label: 'Saved' },
  { id: 'applied', label: 'Applied' },
  { id: 'interview', label: 'Interview' },
  { id: 'offer', label: 'Offer' },
  { id: 'rejected', label: 'Rejected' },
];

export function TrackerPage() {
  const { applications, addApplication, changeApplication, removeApplication, logActivity } =
    useAnalysis();
  const { showToast } = useToast();

  const [addOpen, setAddOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [company, setCompany] = useState('');
  const [location, setLocation] = useState('');
  const [url, setUrl] = useState('');
  const [status, setStatus] = useState('saved');
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);

  const grouped = useMemo(() => {
    const map = Object.fromEntries(STAGES.map((s) => [s.id, []]));
    for (const app of applications) {
      const bucket = map[app.status] ? app.status : 'saved';
      map[bucket].push(app);
    }
    return map;
  }, [applications]);

  const handleAdd = async (e) => {
    e.preventDefault();
    if (!title.trim()) {
      setFormError('Enter a job title before adding.');
      return;
    }
    setFormError('');
    const saved = await addApplication({
      title,
      company,
      location,
      url: isSafeHttpUrl(url) ? url.trim() : '',
      source: 'Manual',
      status,
      notes,
    });
    if (saved) {
      logActivity('Added application', `${saved.title} (${saved.status})`);
      showToast({
        variant: 'success',
        title: 'Application added',
        message: `Tracked "${saved.title}" under ${saved.status}.`,
      });
    }
    setTitle('');
    setCompany('');
    setLocation('');
    setUrl('');
    setStatus('saved');
    setNotes('');
    setAddOpen(false);
  };

  const handleMoveStage = async (app, nextStatus) => {
    await changeApplication(app.id, { status: nextStatus });
    logActivity('Moved application', `${app.title} → ${nextStatus}`);
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    await removeApplication(deleteTarget.id);
    logActivity('Deleted application', deleteTarget.title);
    showToast({
      variant: 'success',
      title: 'Application removed',
      message: `Removed "${deleteTarget.title}".`,
    });
    setDeleteTarget(null);
  };

  return (
    <AppShell
      title="Application Tracker"
      subtitle="Local IndexedDB board tracking every stage from Saved through Offer or Rejected."
      headerRight={
        <Button variant="primary" size="sm" icon={Plus} onClick={() => setAddOpen(true)}>
          Add application
        </Button>
      }
    >
      <div className="space-y-5">
        {/* Highlighted summary row (single .ui-card-highlight per view) */}
        <Card highlighted padding="md">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <ClipboardList className="h-5 w-5 shrink-0 mt-0.5" aria-hidden="true" />
              <div className="space-y-0.5">
                <h2 className="text-[18px] font-semibold text-[var(--color-highlight-text)]">
                  <span className="font-mono-score">{applications.length}</span> tracked{' '}
                  {applications.length === 1 ? 'application' : 'applications'}
                </h2>
                <p className="text-[12px] text-[var(--color-highlight-muted)]">
                  Stored locally in your browser — save roles directly from Find Jobs or add them
                  manually.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-2 font-mono-score text-[11px]">
              {STAGES.map((st) => (
                <span
                  key={st.id}
                  className="rounded-full border border-current/25 px-2.5 py-1 text-[var(--color-highlight-text)]"
                >
                  {st.label}: {grouped[st.id].length}
                </span>
              ))}
            </div>
          </div>
        </Card>

        {applications.length === 0 ? (
          <Card>
            <EmptyState
              icon={ClipboardList}
              title="No applications tracked yet"
              description="Save listings from Find Jobs or add a role manually to start tracking your progress across stages."
              actionLabel="Add application"
              onAction={() => setAddOpen(true)}
            />
          </Card>
        ) : (
          <div
            aria-label="Application stages board"
            className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-5"
          >
            {STAGES.map((stage) => {
              const items = grouped[stage.id];
              return (
                <section
                  key={stage.id}
                  aria-label={`${stage.label} (${items.length})`}
                  className="flex min-w-0 flex-col gap-3 rounded-[18px] border border-[var(--color-border)] bg-[var(--color-surface)] p-3"
                >
                  <div className="flex items-center justify-between gap-2 px-1">
                    <h2 className="text-[13px] font-semibold text-[var(--color-text)]">
                      {stage.label}
                    </h2>
                    <span className="ui-tag font-mono-score text-[11px]">{items.length}</span>
                  </div>

                  {items.length === 0 ? (
                    <p className="rounded-[12px] border border-dashed border-[var(--color-border)] px-3 py-5 text-center text-[11px] text-[var(--color-text-muted)]">
                      Empty
                    </p>
                  ) : (
                    <ul className="space-y-2.5 list-none m-0 p-0">
                      {items.map((app) => (
                        <li
                          key={app.id}
                          className="rounded-[14px] border border-[var(--color-border)] bg-[var(--color-card)] p-3 space-y-2 shadow-sm"
                        >
                          <div className="space-y-0.5 min-w-0">
                            <p className="text-[13px] font-semibold leading-snug text-[var(--color-text)] break-words">
                              {app.title}
                            </p>
                            {app.company && (
                              <p className="truncate text-[12px] text-[var(--color-text-muted)]">
                                {app.company}
                              </p>
                            )}
                            {app.salary && (
                              <p className="font-mono-score text-[11px] font-semibold text-[var(--color-text)]">
                                {app.salary}
                              </p>
                            )}
                          </div>

                          <div className="flex items-center justify-between gap-1 text-[11px] text-[var(--color-text-muted)]">
                            <span>{app.source}</span>
                            {isSafeHttpUrl(app.url) && (
                              <a
                                href={app.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-0.5 text-[var(--color-link)] underline underline-offset-2"
                              >
                                Link
                                <ExternalLink className="h-3 w-3" aria-hidden="true" />
                              </a>
                            )}
                          </div>

                          <div className="flex items-center gap-1.5 border-t border-[var(--color-border)] pt-2">
                            <label htmlFor={`stage-${app.id}`} className="sr-only">
                              Stage for {app.title}
                            </label>
                            <select
                              id={`stage-${app.id}`}
                              value={app.status}
                              onChange={(e) => handleMoveStage(app, e.target.value)}
                              className="ui-input min-h-[32px] h-8 py-0 text-[11px] flex-1"
                            >
                              {STAGES.map((opt) => (
                                <option key={opt.id} value={opt.id}>
                                  {opt.label}
                                </option>
                              ))}
                            </select>
                            <button
                              type="button"
                              aria-label={`Delete ${app.title}`}
                              onClick={() => setDeleteTarget(app)}
                              className="ui-icon-btn h-8 w-8 shrink-0"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              );
            })}
          </div>
        )}
      </div>

      <Modal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title="Add application"
        description="Track a role locally in your browser’s IndexedDB."
        footer={
          <>
            <Button variant="secondary" size="sm" onClick={() => setAddOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" size="sm" onClick={handleAdd}>
              Save application
            </Button>
          </>
        }
      >
        <form onSubmit={handleAdd} className="space-y-3.5">
          <Input
            id="tracker-title"
            label="Role title"
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              if (formError) setFormError('');
            }}
            placeholder="e.g., Frontend Engineer"
            error={formError}
          />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Input
              id="tracker-company"
              label="Company"
              value={company}
              onChange={(e) => setCompany(e.target.value)}
              placeholder="e.g., Northstar Labs"
            />
            <Input
              id="tracker-location"
              label="Location"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="e.g., Remote / Bengaluru"
            />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Input
              id="tracker-url"
              label="Job posting URL (optional)"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://..."
            />
            <div className="flex flex-col gap-1.5 min-w-0">
              <label htmlFor="tracker-status" className="text-sm font-medium text-[var(--color-text)]">
                Stage
              </label>
              <select
                id="tracker-status"
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="ui-input"
              >
                {STAGES.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <Input
            id="tracker-notes"
            as="textarea"
            rows={3}
            label="Notes (optional)"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Referral contact, interview prep notes, follow-up date..."
          />
        </form>
      </Modal>

      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        maxWidth="max-w-md"
        title="Delete application?"
        description="This removes the application from IndexedDB on this browser."
        footer={
          <>
            <Button variant="secondary" size="sm" onClick={() => setDeleteTarget(null)}>
              Cancel
            </Button>
            <Button variant="primary" size="sm" icon={Trash2} onClick={handleConfirmDelete}>
              Confirm delete
            </Button>
          </>
        }
      >
        <p className="text-sm text-[var(--color-text-muted)]">
          Application: <strong className="text-[var(--color-text)]">{deleteTarget?.title}</strong>
        </p>
      </Modal>
    </AppShell>
  );
}
