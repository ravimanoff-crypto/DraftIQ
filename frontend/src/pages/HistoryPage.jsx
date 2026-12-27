import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Download, Search, Trash2 } from 'lucide-react';
import { AppShell } from '../components/AppShell';
import {
  Button,
  Card,
  ErrorState,
  Input,
  Modal,
  Skeleton,
  Table,
  useToast,
} from '../components';
import { analysisApi } from '../api/services';
import { normalizeApiError } from '../api/client';

export function HistoryPage() {
  const { showToast } = useToast();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [rows, setRows] = useState([]);
  const [query, setQuery] = useState('');
  const [confirmRow, setConfirmRow] = useState(null);

  const loadHistory = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await analysisApi.list();
      setRows(data || []);
    } catch (err) {
      setError(normalizeApiError(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((r) => {
      const jobTitle = (r.explanation_json?.job_title || '').toLowerCase();
      const resumeName = (r.explanation_json?.resume_filename || '').toLowerCase();
      return jobTitle.includes(q) || resumeName.includes(q);
    });
  }, [rows, query]);

  const handleExport = async (row) => {
    try {
      const blob = await analysisApi.exportReport(row.id, 'md');
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `draftiq-analysis-${row.id}.md`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      showToast({ variant: 'error', title: 'Export failed', message: normalizeApiError(err).message });
    }
  };

  const handleConfirmDelete = async () => {
    if (!confirmRow) return;
    try {
      await analysisApi.remove(confirmRow.id);
      setConfirmRow(null);
      await loadHistory();
      showToast({ variant: 'success', title: 'Deleted', message: 'Match run removed.' });
    } catch (err) {
      showToast({ variant: 'error', title: 'Delete failed', message: normalizeApiError(err).message });
    }
  };

  const columns = [
    {
      key: 'created_at',
      header: 'Date',
      sortable: true,
      render: (r) => new Date(r.created_at).toLocaleDateString(),
    },
    {
      key: 'job_title',
      header: 'Job Description',
      render: (r) => r.explanation_json?.job_title || 'Job',
    },
    {
      key: 'resume_filename',
      header: 'Resume',
      render: (r) => r.explanation_json?.resume_filename || 'Resume',
    },
    {
      key: 'overall_score',
      header: 'Score',
      sortable: true,
      numeric: true,
      render: (r) => <span className="font-semibold tabular-nums">{Math.round(Number(r.overall_score))}/100</span>,
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (r) => (
        <div className="inline-flex items-center gap-2">
          <Link to={`/matches?id=${r.id}`}>
            <Button variant="secondary" size="sm">Open</Button>
          </Link>
          <Button variant="ghost" size="sm" icon={Download} onClick={() => handleExport(r)} aria-label="Export Markdown" />
          <Button variant="ghost" size="sm" icon={Trash2} onClick={() => setConfirmRow(r)} aria-label="Delete match run">
            Delete
          </Button>
        </div>
      ),
    },
  ];

  return (
    <AppShell title="History" subtitle="Search, export, and manage your saved match runs.">
      {loading ? (
        <Skeleton variant="card" label="Loading match history" />
      ) : error ? (
        <ErrorState title="Could not load history" message={error.message} onRetry={loadHistory} />
      ) : (
        <Card
          title="Match History"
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
            caption="Saved job match history"
            initialSortKey="created_at"
            initialSortDir="desc"
            emptyTitle="No match history yet"
            emptyDescription="Run your first resume-to-job match to track progress here."
          />
        </Card>
      )}

      <Modal
        open={Boolean(confirmRow)}
        onClose={() => setConfirmRow(null)}
        title="Delete match run?"
        description="This permanently deletes the analysis result and its linked recommendations."
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirmRow(null)}>Cancel</Button>
            <Button variant="primary" onClick={handleConfirmDelete}>Delete Permanently</Button>
          </>
        }
      >
        <p className="text-sm">{confirmRow?.explanation_json?.job_title}</p>
      </Modal>
    </AppShell>
  );
}
