import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { AccountAdminPage } from './pages/AccountAdminPage';
import { AuthPortalPage } from './pages/AuthPortalPage';
import { OnboardingPage } from './pages/OnboardingPage';
import { PublicPortalPage } from './pages/PublicPortalPage';
import { WorkspacePage } from './pages/WorkspacePage';

function ProtectedRoute({ children }: { children: React.ReactElement }) {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="min-h-screen bg-ops-grid flex items-center justify-center text-sm font-medium text-slate-600">
        Verifying session...
      </div>
    );
  }
  if (!user) {
    return <Navigate to="/auth" replace />;
  }
  return children;
}

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<PublicPortalPage />} />
      <Route path="/auth" element={<AuthPortalPage />} />
      <Route
        path="/onboarding"
        element={
          <ProtectedRoute>
            <OnboardingPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/profile"
        element={
          <ProtectedRoute>
            <AccountAdminPage initialTab="profile" />
          </ProtectedRoute>
        }
      />
      <Route
        path="/org-admin"
        element={
          <ProtectedRoute>
            <AccountAdminPage initialTab="org" />
          </ProtectedRoute>
        }
      />
      <Route
        path="/workspace"
        element={
          <ProtectedRoute>
            <WorkspacePage />
          </ProtectedRoute>
        }
      />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </AuthProvider>
  );
}
