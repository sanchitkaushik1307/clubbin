import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { ToastProvider } from './contexts/ToastContext';
import {
  AdminAnalyticsPage,
  AdminOverviewPage,
  AdminPlansPage,
  AdminReportsPage,
  AdminUsersPage,
  AdminVenuesPage,
} from './pages/AdminPages';
import {
  ForgotPasswordPage,
  ResetPasswordPage,
  VerifyEmailPage,
} from './pages/AuthUtilityPages';
import { ChatPage } from './pages/ChatPage';
import { CreatePlanPage } from './pages/CreatePlanPage';
import { DiscoverPage } from './pages/DiscoverPage';
import { LandingPage } from './pages/LandingPage';
import {
  NotFoundPage,
  PrivacyPolicyPage,
  SafetySharePage,
  TermsPage,
} from './pages/LegalAndSafetySharePages';
import { LoginPage } from './pages/LoginPage';
import { MatchesAndGroupsPage } from './pages/MatchesAndGroupsPage';
import { OnboardingPage } from './pages/OnboardingPage';
import { ProfilePage, SettingsPage } from './pages/ProfileAndSettingsPages';
import {
  ExplorePage,
  PlanDetailPage,
  TonightPage,
  VenueDetailPage,
  VenuesPage,
} from './pages/PublicDiscoveryPages';
import { RegisterPage } from './pages/RegisterPage';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

function FullPageLoader() {
  return (
    <div className="min-h-screen bg-[#101014] flex items-center justify-center">
      <div className="w-7 h-7 border-2 border-[#9B6BFF] border-t-[#D7FF64] rounded-full animate-spin" />
    </div>
  );
}

function RequireAuth({
  children,
  requireOnboarded = true,
}: {
  children: React.ReactNode;
  requireOnboarded?: boolean;
}) {
  const { user, loading } = useAuth();
  if (loading) return <FullPageLoader />;
  if (!user) return <Navigate to="/login" replace />;
  if (requireOnboarded && !user.onboardingCompleted) {
    return <Navigate to="/onboarding" replace />;
  }
  return <>{children}</>;
}

function RequireAdmin({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) return <FullPageLoader />;
  if (!user) return <Navigate to="/login" replace />;
  if (user.role !== 'ADMIN' && user.role !== 'MODERATOR') {
    return <Navigate to="/discover" replace />;
  }
  return <>{children}</>;
}

class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#101014] text-[#FAF8FF] flex flex-col items-center justify-center p-6 text-center space-y-4">
          <h1 className="font-display text-2xl font-semibold">Something went wrong</h1>
          <p className="text-sm text-[#A7A5B5]">Please refresh the page to continue.</p>
          <button
            onClick={() => window.location.reload()}
            className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#9B6BFF] to-[#FF5E9C] text-[#FAF8FF] text-sm font-medium"
          >
            Reload
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

export function App() {
  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <ToastProvider>
            <BrowserRouter>
              <Routes>
                {/* Public Routes */}
                <Route path="/" element={<LandingPage />} />
                <Route path="/login" element={<LoginPage />} />
                <Route path="/register" element={<RegisterPage />} />
                <Route path="/verify-email" element={<VerifyEmailPage />} />
                <Route path="/forgot-password" element={<ForgotPasswordPage />} />
                <Route path="/reset-password" element={<ResetPasswordPage />} />
                <Route path="/explore" element={<ExplorePage />} />
                <Route path="/tonight" element={<TonightPage />} />
                <Route path="/venues" element={<VenuesPage />} />
                <Route path="/venues/:id" element={<VenueDetailPage />} />
                <Route path="/plans/:id" element={<PlanDetailPage />} />
                <Route path="/privacy" element={<PrivacyPolicyPage />} />
                <Route path="/terms" element={<TermsPage />} />
                <Route path="/safety-share/:token" element={<SafetySharePage />} />

                {/* Onboarding */}
                <Route
                  path="/onboarding"
                  element={
                    <RequireAuth requireOnboarded={false}>
                      <OnboardingPage />
                    </RequireAuth>
                  }
                />

                {/* Authenticated Routes — Opens directly into Swipe Discovery */}
                <Route path="/home" element={<Navigate to="/discover" replace />} />
                <Route
                  path="/discover"
                  element={
                    <RequireAuth>
                      <DiscoverPage />
                    </RequireAuth>
                  }
                />
                <Route
                  path="/matches"
                  element={
                    <RequireAuth>
                      <MatchesAndGroupsPage />
                    </RequireAuth>
                  }
                />
                <Route
                  path="/chat"
                  element={
                    <RequireAuth>
                      <ChatPage />
                    </RequireAuth>
                  }
                />
                <Route
                  path="/chat/:id"
                  element={
                    <RequireAuth>
                      <ChatPage />
                    </RequireAuth>
                  }
                />
                <Route
                  path="/create-plan"
                  element={
                    <RequireAuth>
                      <CreatePlanPage />
                    </RequireAuth>
                  }
                />
                <Route
                  path="/profile"
                  element={
                    <RequireAuth>
                      <ProfilePage />
                    </RequireAuth>
                  }
                />
                <Route
                  path="/settings"
                  element={
                    <RequireAuth>
                      <SettingsPage />
                    </RequireAuth>
                  }
                />

                {/* Admin Routes */}
                <Route
                  path="/admin"
                  element={
                    <RequireAdmin>
                      <AdminOverviewPage />
                    </RequireAdmin>
                  }
                />
                <Route
                  path="/admin/users"
                  element={
                    <RequireAdmin>
                      <AdminUsersPage />
                    </RequireAdmin>
                  }
                />
                <Route
                  path="/admin/reports"
                  element={
                    <RequireAdmin>
                      <AdminReportsPage />
                    </RequireAdmin>
                  }
                />
                <Route
                  path="/admin/venues"
                  element={
                    <RequireAdmin>
                      <AdminVenuesPage />
                    </RequireAdmin>
                  }
                />
                <Route
                  path="/admin/plans"
                  element={
                    <RequireAdmin>
                      <AdminPlansPage />
                    </RequireAdmin>
                  }
                />
                <Route
                  path="/admin/analytics"
                  element={
                    <RequireAdmin>
                      <AdminAnalyticsPage />
                    </RequireAdmin>
                  }
                />

                <Route path="*" element={<NotFoundPage />} />
              </Routes>
            </BrowserRouter>
          </ToastProvider>
        </AuthProvider>
      </QueryClientProvider>
    </ErrorBoundary>
  );
}

export default App;
