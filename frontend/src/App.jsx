import { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ThemeProvider } from './context/ThemeContext';
import { AuthProvider } from './context/AuthContext';
import { Skeleton, ToastProvider } from './components';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ProtectedRoute } from './components/ProtectedRoute';

const LandingPage = lazy(() =>
  import('./pages/LandingPage').then((m) => ({ default: m.LandingPage }))
);
const RegisterPage = lazy(() =>
  import('./pages/RegisterPage').then((m) => ({ default: m.RegisterPage }))
);
const LoginPage = lazy(() =>
  import('./pages/LoginPage').then((m) => ({ default: m.LoginPage }))
);
const DashboardPage = lazy(() =>
  import('./pages/DashboardPage').then((m) => ({ default: m.DashboardPage }))
);
const ResumeUploadPage = lazy(() =>
  import('./pages/ResumeUploadPage').then((m) => ({ default: m.ResumeUploadPage }))
);
const ResumeAnalysisPage = lazy(() =>
  import('./pages/ResumeAnalysisPage').then((m) => ({ default: m.ResumeAnalysisPage }))
);
const JobDescriptionPage = lazy(() =>
  import('./pages/JobDescriptionPage').then((m) => ({ default: m.JobDescriptionPage }))
);
const MatchResultsPage = lazy(() =>
  import('./pages/MatchResultsPage').then((m) => ({ default: m.MatchResultsPage }))
);
const SkillGapPage = lazy(() =>
  import('./pages/SkillGapPage').then((m) => ({ default: m.SkillGapPage }))
);
const LearningRecommendationsPage = lazy(() =>
  import('./pages/LearningRecommendationsPage').then((m) => ({
    default: m.LearningRecommendationsPage,
  }))
);
const HistoryPage = lazy(() =>
  import('./pages/HistoryPage').then((m) => ({ default: m.HistoryPage }))
);
const ProfilePage = lazy(() =>
  import('./pages/ProfilePage').then((m) => ({ default: m.ProfilePage }))
);
const SettingsPage = lazy(() =>
  import('./pages/SettingsPage').then((m) => ({ default: m.SettingsPage }))
);

function guard(element) {
  return <ProtectedRoute>{element}</ProtectedRoute>;
}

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
        <Route path="/" element={<LandingPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/dashboard" element={guard(<DashboardPage />)} />
        <Route path="/resumes/upload" element={guard(<ResumeUploadPage />)} />
        <Route path="/resumes/analysis" element={guard(<ResumeAnalysisPage />)} />
        <Route path="/jobs" element={guard(<JobDescriptionPage />)} />
        <Route path="/matches" element={guard(<MatchResultsPage />)} />
        <Route path="/skill-gaps" element={guard(<SkillGapPage />)} />
        <Route path="/learning" element={guard(<LearningRecommendationsPage />)} />
        <Route path="/history" element={guard(<HistoryPage />)} />
        <Route path="/profile" element={guard(<ProfilePage />)} />
        <Route path="/settings" element={guard(<SettingsPage />)} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <AuthProvider>
          <ToastProvider>
            <BrowserRouter>
              <AppRoutes />
            </BrowserRouter>
          </ToastProvider>
        </AuthProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}
