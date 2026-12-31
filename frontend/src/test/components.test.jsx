import { describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import {
  Button,
  Card,
  Drawer,
  Dropzone,
  EmptyState,
  ErrorState,
  Input,
  MacToggle,
  Modal,
  ScoreBreakdownCard,
  ScoreRing,
  Sidebar,
  Skeleton,
  Slider,
  Table,
  TipCard,
  Toast,
  Tooltip,
  ToastProvider,
  useToast,
} from '../components';

describe('Reusable monochrome components', () => {
  it('Button handles click, disabled, and loading states', async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    const { rerender } = render(<Button onClick={onClick}>Save</Button>);

    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(onClick).toHaveBeenCalledTimes(1);

    rerender(
      <Button loading onClick={onClick}>
        Saving
      </Button>
    );
    const loadingBtn = screen.getByRole('button', { name: 'Saving' });
    expect(loadingBtn).toBeDisabled();
    expect(loadingBtn).toHaveAttribute('aria-busy', 'true');
  });

  it('MacToggle exposes role=switch, aria-checked, and keyboard toggling', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <MacToggle checked={false} onChange={onChange} label="Dark theme" showStateText />
    );

    const toggle = screen.getByRole('switch', { name: 'Dark theme' });
    expect(toggle).toHaveAttribute('aria-checked', 'false');

    await user.click(toggle);
    expect(onChange).toHaveBeenCalledWith(true);

    toggle.focus();
    await user.keyboard(' ');
    expect(onChange).toHaveBeenCalledTimes(2);

    await user.keyboard('{Enter}');
    expect(onChange).toHaveBeenCalledTimes(3);
  });

  it('Input binds label and accessible error alert', () => {
    render(<Input label="Email" error="Invalid email address." />);
    const input = screen.getByLabelText('Email');
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByRole('alert')).toHaveTextContent('Invalid email address.');
  });

  it('Card renders title, subtitle, and body content', () => {
    render(
      <Card title="Summary" subtitle="Sample stats">
        <p>Card body</p>
      </Card>
    );
    expect(screen.getByRole('heading', { name: 'Summary' })).toBeInTheDocument();
    expect(screen.getByText('Sample stats')).toBeInTheDocument();
    expect(screen.getByText('Card body')).toBeInTheDocument();
  });

  it('Modal renders accessible dialog and closes on Escape', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    render(
      <Modal open onClose={onClose} title="Confirm action">
        <p>Dialog body</p>
      </Modal>
    );

    const dialog = screen.getByRole('dialog', { name: 'Confirm action' });
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    await user.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('Sidebar renders nav links and mobile drawer', async () => {
    const user = userEvent.setup();
    const onCloseMobile = vi.fn();
    render(
      <MemoryRouter initialEntries={['/']}>
        <Sidebar mobileOpen onCloseMobile={onCloseMobile} />
      </MemoryRouter>
    );

    expect(screen.getAllByRole('link', { name: 'Dashboard' }).length).toBeGreaterThanOrEqual(2);
    expect(screen.getAllByRole('link', { name: 'My Resume' }).length).toBeGreaterThanOrEqual(2);
    expect(screen.getAllByRole('link', { name: 'Analysis' }).length).toBeGreaterThanOrEqual(2);
    expect(screen.getAllByRole('link', { name: 'Settings' }).length).toBeGreaterThanOrEqual(2);
    const mobileDialog = screen.getByRole('dialog', { name: 'Mobile navigation' });
    await user.click(within(mobileDialog).getByRole('button', { name: 'Close navigation' }));
    expect(onCloseMobile).toHaveBeenCalledTimes(1);
  });

  it('Table sorts rows and renders EmptyState when empty', async () => {
    const user = userEvent.setup();
    const cols = [
      { key: 'name', header: 'Name', sortable: true },
      { key: 'score', header: 'Score', sortable: true, numeric: true },
    ];
    const rows = [
      { id: 1, name: 'Beta', score: 60 },
      { id: 2, name: 'Alpha', score: 90 },
    ];
    const { rerender } = render(<Table columns={cols} rows={rows} caption="Scores" />);

    await user.click(screen.getByRole('button', { name: /Score/i }));
    let bodyRows = screen.getAllByRole('row').slice(1);
    expect(bodyRows[0]).toHaveTextContent('Beta');

    await user.click(screen.getByRole('button', { name: /Score/i }));
    bodyRows = screen.getAllByRole('row').slice(1);
    expect(bodyRows[0]).toHaveTextContent('Alpha');

    rerender(<Table columns={cols} rows={[]} emptyTitle="No scores" />);
    expect(screen.getByText('No scores')).toBeInTheDocument();
  });

  it('Toast and ToastProvider show and dismiss notifications', async () => {
    const user = userEvent.setup();
    function Trigger() {
      const { showToast } = useToast();
      return (
        <Button onClick={() => showToast({ variant: 'error', message: 'Boom', duration: 0 })}>
          Fire
        </Button>
      );
    }

    render(
      <ToastProvider>
        <Trigger />
      </ToastProvider>
    );

    await user.click(screen.getByRole('button', { name: 'Fire' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Boom');
    await user.click(screen.getByRole('button', { name: 'Dismiss notification' }));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();

    render(<Toast id="t1" variant="info" message="Inline info" />);
    expect(screen.getByRole('status')).toHaveTextContent('Inline info');
  });

  it('Skeleton, EmptyState, ErrorState, and ScoreRing render accessible semantics', async () => {
    const user = userEvent.setup();
    const onAction = vi.fn();
    const onRetry = vi.fn();

    render(
      <div>
        <Skeleton variant="card" label="Loading card" />
        <EmptyState title="Empty" actionLabel="Reset" onAction={onAction} />
        <ErrorState title="Failed" message="Try later" requestId="req_123" onRetry={onRetry} />
        <ScoreRing score={140} label="Match Score" />
      </div>
    );

    expect(screen.getByRole('status', { name: 'Loading card' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Reset' }));
    expect(onAction).toHaveBeenCalledTimes(1);

    expect(screen.getByRole('alert')).toHaveTextContent('req_123');
    await user.click(screen.getByRole('button', { name: 'Try again' }));
    expect(onRetry).toHaveBeenCalledTimes(1);

    // Clamped to 100
    expect(screen.getByRole('img', { name: 'Match Score: 100 out of 100' })).toBeInTheDocument();
  });

  it('ScoreRing defaults to Resume quality score label', () => {
    render(<ScoreRing score={78} />);
    expect(
      screen.getByRole('img', { name: 'Resume quality score: 78 out of 100' })
    ).toBeInTheDocument();
  });

  it('Dropzone forwards selected files via input', async () => {
    const user = userEvent.setup();
    const onFileSelect = vi.fn();
    render(<Dropzone onFileSelect={onFileSelect} />);

    const file = new File(['%PDF-1.4'], 'resume.pdf', { type: 'application/pdf' });
    const input = screen.getByLabelText('Choose PDF resume file');
    await user.upload(input, file);
    expect(onFileSelect).toHaveBeenCalledWith(file);
  });

  it('ScoreBreakdownCard toggles evidence visibility and exposes progressbar semantics', async () => {
    const user = userEvent.setup();
    render(
      <ScoreBreakdownCard
        isSample
        breakdown={[
          {
            id: 'contact',
            label: 'Contact details',
            earned: 9,
            max: 10,
            status: 'strong',
            reason: 'Email and phone present.',
            evidence: ['jordan@example.com'],
          },
        ]}
      />
    );

    expect(screen.getByText('Sample')).toBeInTheDocument();
    expect(
      screen.getByRole('progressbar', { name: 'Contact details: 9 out of 10 points' })
    ).toHaveAttribute('aria-valuenow', '9');
    expect(screen.queryByText('jordan@example.com')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Show evidence/i }));
    expect(screen.getByText('jordan@example.com')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Hide evidence/i }));
    expect(screen.queryByText('jordan@example.com')).not.toBeInTheDocument();
  });

  it('TipCard displays priority badge and highlights bracketed placeholders safely', () => {
    render(
      <TipCard
        tip={{
          priority: 'high',
          section: 'Experience',
          problem: 'Missing numbers.',
          suggestion: 'Add metrics.',
          example_rewrite: 'Cut latency by [X%] across [N] requests.',
        }}
      />
    );

    expect(screen.getByText('High priority')).toBeInTheDocument();
    expect(screen.getByText('[X%]')).toHaveClass('ui-placeholder');
    expect(screen.getByText('[N]')).toHaveClass('ui-placeholder');
  });

  it('Slider, Drawer, Tooltip, and highlighted Card expose expected semantics', async () => {
    const user = userEvent.setup();
    const onSliderChange = vi.fn();
    const onCloseDrawer = vi.fn();

    render(
      <div>
        <Card highlighted title="Featured">
          <p>Highlight content</p>
        </Card>
        <Slider
          label="Min weight"
          min={0}
          max={25}
          step={5}
          value={10}
          onChange={onSliderChange}
          formatValue={(v) => `${v} pts`}
        />
        <Tooltip label="Quick action">
          <button type="button">Icon button</button>
        </Tooltip>
        <Drawer open onClose={onCloseDrawer} title="Filters">
          <p>Filter panel</p>
        </Drawer>
      </div>
    );

    expect(screen.getByText('Featured').closest('section')).toHaveClass('ui-card-highlight');
    expect(screen.getByText('10 pts')).toBeInTheDocument();
    expect(screen.getByRole('slider', { name: 'Min weight' })).toHaveValue('10');

    const dialog = screen.getByRole('dialog', { name: 'Filters' });
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    await user.keyboard('{Escape}');
    expect(onCloseDrawer).toHaveBeenCalledTimes(1);
  });
});
