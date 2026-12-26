import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, Trash2 } from 'lucide-react';
import { AppShell } from '../components/AppShell';
import {
  Button,
  Card,
  Input,
  Modal,
  StatusBadge,
  Table,
  useToast,
} from '../components';
import { SAMPLE_MATCHES } from '../utils/sampleData';

export function HistoryPage() {
  const [query, setQuery] = useState('');
  const [confirmRow, setConfirmRow] = useState(null);
  const { showToast } = useToast();

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return SAMPLE_MATCHES;
    return SAMPLE_MATCHES.filter(
      (m) =>
        m.jobTitle.toLowerCase().includes(q) ||
        m.company.toLowerCase().includes(q) ||
        m.resumeFilename.toLowerCase().includes(q)
    );
  }, [query]);

  const columns = [
    { key: 'matchedAt', header: 'Date', sortable: true },
    { key: 'jobTitle', header: 'Job Description', sortable: true },
    { key: 'resumeFilename', header: 'Resume' },
    {
      key: 'overallScore',
      header: 'Score',
      sortable: true,
      numeric: true,
      render: (r) => <span className="font-semibold tabular-nums">{r.overallScore}/100</span>,
    },
    {
      key: 'sample',
      header: 'Source',
      render: () => <StatusBadge variant="sample">Sample</StatusBadge>,
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (r) => (
        <div className="inline-flex items-center gap-2">
          <Link to="/matches">
            <Button variant="secondary" size="sm">
              Open
            </Button>
          </Link>
          <Button
            variant="ghost"
            size="sm"
            icon={Trash2}
            aria-label={`Delete sample match ${r.jobTitle}`}
            onClick={() => setConfirmRow(r)}
          >
            Delete
          </Button>
        </div>
      ),
    },
  ];

  return (
    <AppShell
      title="History"
      subtitle="Search and review past job match runs (sample data)."
      isSample
    >
      <Card
        title="Match History"
        subtitle="Deletion is disabled until backend persistence connects in Phase 5."
        actions={
          <div className="w-56 sm:w-64">
            <Input
              icon={Search}
              placeholder="Search history..."
              aria-label="Search match history"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
        }
      >
        <Table
          columns={columns}
          rows={filtered}
          caption="Sample job match history"
          initialSortKey="overallScore"
          initialSortDir="desc"
          emptyTitle="No history matches your search"
          emptyDescription="Clear the search query to inspect all sample runs."
        />
      </Card>

      <Modal
        open={Boolean(confirmRow)}
        onClose={() => setConfirmRow(null)}
        title="Delete match run?"
        description="This row is read-only sample data. Real deletion connects to DELETE /api/v1/matches/{id} in Phase 5."
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirmRow(null)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              onClick={() => {
                setConfirmRow(null);
                showToast({
                  variant: 'info',
                  title: 'Preview mode',
                  message: 'No record was deleted because backend persistence is not connected yet.',
                });
              }}
            >
              Acknowledge (Preview)
            </Button>
          </>
        }
      >
        {confirmRow && (
          <p className="text-sm text-[var(--color-text)]">
            Selected sample entry: <strong>{confirmRow.jobTitle}</strong> ({confirmRow.overallScore}/100).
          </p>
        )}
      </Modal>
    </AppShell>
  );
}
