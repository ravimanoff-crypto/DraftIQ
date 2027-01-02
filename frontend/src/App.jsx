import { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import { ThemeProvider, useTheme } from './context/ThemeContext';
import { SettingsProvider } from './context/SettingsContext';
import { AnalysisProvider } from './context/AnalysisContext';
import { CareerCoachProvider } from './context/CareerCoachContext';
import { GlassBackground, Skeleton, ToastProvider } from './components';
import { ErrorBoundary } from './components/ErrorBoundary';

const StyleguidePage = lazy(() =>
  import('./pages/StyleguidePage').then((m) => ({ default: m.StyleguidePage }))
);

const LandingPage = lazy(() =>
  import('./pages/LandingPage').then((m) => ({ default: m.LandingPage }))
);
const DashboardPage = lazy(() =>
  import('./pages/DashboardPage').then((m) => ({ default: m.DashboardPage }))
);
const ResumeUploadPage = lazy(() =>
  import('./pages/ResumeUploadPage').then((m) => ({ default: m.ResumeUploadPage }))
);
const ResultsPage = lazy(() =>
  import('./pages/ResultsPage').then((m) => ({ default: m.ResultsPage }))
);
const JobMatchPage = lazy(() =>
  import('./pages/JobMatchPage').then((m) => ({ default: m.JobMatchPage }))
);
const ResumeEditorPage = lazy(() =>
  import('./pages/ResumeEditorPage').then((m) => ({ default: m.ResumeEditorPage }))
);
const CoverLetterPage = lazy(() =>
  import('./pages/CoverLetterPage').then((m) => ({ default: m.CoverLetterPage }))
);
const FindJobsPage = lazy(() =>
  import('./pages/FindJobsPage').then((m) => ({ default: m.FindJobsPage }))
);
const TrackerPage = lazy(() =>
  import('./pages/TrackerPage').then((m) => ({ default: m.TrackerPage }))
);
const MockInterviewPage = lazy(() =>
  import('./pages/MockInterviewPage').then((m) => ({ default: m.MockInterviewPage }))
);
const RoadmapPage = lazy(() =>
  import('./pages/RoadmapPage').then((m) => ({ default: m.RoadmapPage }))
);
const ProgressPage = lazy(() =>
  import('./pages/ProgressPage').then((m) => ({ default: m.ProgressPage }))
);
const CareerCoachPage = lazy(() =>
  import('./pages/CareerCoachPage').then((m) => ({ default: m.CareerCoachPage }))
);
const SettingsPage = lazy(() =>
  import('./pages/SettingsPage').then((m) => ({ default: m.SettingsPage }))
);

function RouteFallback() {
  return (
    <div className="app-canvas">
      <div className="app-shell space-y-5">
        <Skeleton variant="text" className="w-56 h-8" label="Loading page" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Skeleton variant="card" label="Loading content" />
          <Skeleton variant="card" label="Loading content" />
          <Skeleton variant="card" label="Loading content" />
        </div>
      </div>
    </div>
  );
}

export function AppRoutes() {
  return (
    <Suspense fallback={<RouteFallback />}>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/styleguide" element={<StyleguidePage />} />
        <Route path="/dashboard" element={<DashboardPage />} />
        <Route path="/resume" element={<ResumeUploadPage />} />
        <Route path="/analysis" element={<ResultsPage />} />
        <Route path="/results" element={<ResultsPage />} />
        <Route path="/job-match" element={<JobMatchPage />} />
        <Route path="/editor" element={<ResumeEditorPage />} />
        <Route path="/cover-letter" element={<CoverLetterPage />} />
        <Route path="/jobs" element={<FindJobsPage />} />
        <Route path="/tracker" element={<TrackerPage />} />
        <Route path="/interview" element={<MockInterviewPage />} />
        <Route path="/roadmap" element={<RoadmapPage />} />
        <Route path="/progress" element={<ProgressPage />} />
        <Route path="/coach" element={<CareerCoachPage />} />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  );
}

function MotionRoot({ children }) {
  const { reducedMotion } = useTheme();
  return <MotionConfig reducedMotion={reducedMotion ? 'always' : 'user'}>{children}</MotionConfig>;
}

export default function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <GlassBackground />
        <MotionRoot>
          <SettingsProvider>
            <AnalysisProvider>
              <CareerCoachProvider>
                <ToastProvider>
                  <BrowserRouter>
                    <AppRoutes />
                  </BrowserRouter>
                </ToastProvider>
              </CareerCoachProvider>
            </AnalysisProvider>
          </SettingsProvider>
        </MotionRoot>
      </ThemeProvider>
    </ErrorBoundary>
  );
}
