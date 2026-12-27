import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ThemeProvider } from './context/ThemeContext';
import { AuthProvider } from './context/AuthContext';
import { ToastProvider } from './components';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ProtectedRoute } from './components/ProtectedRoute';
import { LandingPage } from './pages/LandingPage';
import { RegisterPage } from './pages/RegisterPage';
import { LoginPage } from './pages/LoginPage';
import { DashboardPage } from './pages/DashboardPage';
import { ResumeUploadPage } from './pages/ResumeUploadPage';
import { ResumeAnalysisPage } from './pages/ResumeAnalysisPage';
import { JobDescriptionPage } from './pages/JobDescriptionPage';
import { MatchResultsPage } from './pages/MatchResultsPage';
import { SkillGapPage } from './pages/SkillGapPage';
import { LearningRecommendationsPage } from './pages/LearningRecommendationsPage';
import { HistoryPage } from './pages/HistoryPage';
import { ProfilePage } from './pages/ProfilePage';
import { SettingsPage } from './pages/SettingsPage';

function guard(element) {
  return <ProtectedRoute>{element}</ProtectedRoute>;
}

export function AppRoutes() {
  return (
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
