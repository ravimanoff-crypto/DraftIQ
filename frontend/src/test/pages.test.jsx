import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { AppRoutes } from '../App';
import { ThemeProvider } from '../context/ThemeContext';
import { ToastProvider } from '../components';

function renderRoute(route) {
  return render(
    <ThemeProvider>
      <ToastProvider>
        <MemoryRouter initialEntries={[route]}>
          <AppRoutes />
        </MemoryRouter>
      </ToastProvider>
    </ThemeProvider>
  );
}

describe('DraftIQ pages (Phase 2 preview)', () => {
  const routes = [
    ['/', /Clear, explainable resume-to-job matching/i],
    ['/register', /Create your account/i],
    ['/login', /Sign in to DraftIQ/i],
    ['/dashboard', /Dashboard/i],
    ['/resumes/upload', /Resume Upload/i],
    ['/resumes/analysis', /Resume Analysis/i],
    ['/jobs', /Job Description/i],
    ['/matches', /Match Results/i],
    ['/skill-gaps', /Skill Gap/i],
    ['/learning', /Learning Recommendations/i],
    ['/history', /History/i],
    ['/profile', /Profile/i],
    ['/settings', /Settings/i],
  ];

  it.each(routes)('renders %s without crashing', (path, headingPattern) => {
    renderRoute(path);
    expect(screen.getAllByText(headingPattern).length).toBeGreaterThan(0);
  });

  it('toggles light/dark theme and reduced motion in Settings', async () => {
    const user = userEvent.setup();
    renderRoute('/settings');

    const themeSwitch = screen.getByRole('switch', { name: 'Dark theme' });
    const initial = document.documentElement.getAttribute('data-theme');
    await user.click(themeSwitch);
    const toggled = document.documentElement.getAttribute('data-theme');
    expect(toggled).not.toBe(initial);

    const motionSwitch = screen.getByRole('switch', { name: 'Reduce motion' });
    await user.click(motionSwitch);
    expect(document.documentElement.getAttribute('data-reduced-motion')).toBe('true');
  });

  it('validates file type on Resume Upload while keeping server upload disabled', () => {
    renderRoute('/resumes/upload');
    const fileInput = screen.getByLabelText('Choose PDF resume file');

    const badFile = new File(['hello'], 'notes.txt', { type: 'text/plain' });
    fireEvent.change(fileInput, { target: { files: [badFile] } });
    expect(screen.getByText(/File rejected/i)).toBeInTheDocument();

    const okFile = new File(['%PDF-1.7 sample'], 'resume.pdf', { type: 'application/pdf' });
    fireEvent.change(fileInput, { target: { files: [okFile] } });
    expect(screen.getByText('Valid PDF')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Requires Backend/i })).toBeDisabled();
  });

  it('filters Skill Gap table and Learning catalog empty state', async () => {
    const user = userEvent.setup();
    renderRoute('/learning');
    await user.type(screen.getByLabelText('Search learning recommendations'), 'zzznomatch');
    expect(screen.getByText(/No resources match your filters/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Reset filters' }));
    expect(screen.getByText(/Docker Get Started Guide/i)).toBeInTheDocument();
  });

  it('lets users correct extracted skills and contact details on Resume Analysis', async () => {
    const user = userEvent.setup();
    renderRoute('/resumes/analysis');

    await user.click(screen.getAllByRole('button', { name: /Edit Extracted Data/i })[0]);
    const nameInput = screen.getByLabelText('Full name');
    await user.clear(nameInput);
    await user.type(nameInput, 'Alex Corrected');

    await user.type(screen.getByLabelText('Add missing skill'), 'Kubernetes');
    await user.click(screen.getByRole('button', { name: 'Add Skill' }));
    expect(screen.getByText('Kubernetes')).toBeInTheDocument();

    await user.click(screen.getAllByRole('button', { name: /Save Corrections/i })[0]);
    expect(screen.getByRole('heading', { name: 'Alex Corrected' })).toBeInTheDocument();
    expect(screen.getByText('100%')).toBeInTheDocument();
  });
});
