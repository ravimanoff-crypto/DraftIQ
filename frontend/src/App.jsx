import { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ThemeProvider } from './context/ThemeContext';
import { SettingsProvider } from './context/SettingsContext';
import { AnalysisProvider } from './context/AnalysisContext';
import { Skeleton, ToastProvider } from './components';
import { ErrorBoundary } from './components/ErrorBoundary';

const ResumeUploadPage = lazy(() =>
  import('./pages/ResumeUploadPage').then((m) => ({ default: m.ResumeUploadPage }))
);
const ResultsPage = lazy(() =>
  import('./pages/ResultsPage').then((m) => ({ default: m.ResultsPage }))
);
const SettingsPage = lazy(() =>
  import('./pages/SettingsPage').then((m) => ({ default: m.SettingsPage }))
);

function RouteFallback() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-12 space-y-4">
      <Skeleton variant="text" className="w-48 h-7" label="Loading page" />
      <Skeleton variant="card" label="Loading content" />
    </div>
  );
}

export function AppRoutes() {
  return (
    <Suspense fallback={<RouteFallback />}>
      <Routes>
        <Route path="/" element={<ResumeUploadPage />} />
        <Route path="/results" element={<ResultsPage />} />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <SettingsProvider>
          <AnalysisProvider>
            <ToastProvider>
              <BrowserRouter>
                <AppRoutes />
              </BrowserRouter>
            </ToastProvider>
          </AnalysisProvider>
        </SettingsProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}
