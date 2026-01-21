// client/src/App.tsx
// Main application component with routing

import { Route, Switch, Redirect, useLocation } from 'wouter';
import { useAuthStore } from '@/stores/auth.store';

// Auth pages
import { LoginPage } from '@/pages/auth/LoginPage';
import { RegisterPage } from '@/pages/auth/RegisterPage';
import { ForgotPasswordPage } from '@/pages/auth/ForgotPasswordPage';
import { ResetPasswordPage } from '@/pages/auth/ResetPasswordPage';
import { AcceptInvitePage } from '@/pages/auth/AcceptInvitePage';

// Dashboard pages
import { DashboardPage } from '@/pages/dashboard/DashboardPage';

// Project pages
import { ProjectDetailPage } from '@/pages/projects/ProjectDetailPage';
import { ProjectSettingsPage } from '@/pages/projects/ProjectSettingsPage';
import { SourceListPage } from '@/pages/projects/SourceListPage';
import { SourceUploadPage } from '@/pages/projects/SourceUploadPage';
import { SourceDetailPage } from '@/pages/projects/SourceDetailPage';
import { IntegrationSetupPage } from '@/pages/projects/IntegrationSetupPage';
import { IntegrationDetailPage } from '@/pages/projects/IntegrationDetailPage';
import { SchemaMappingPage } from '@/pages/projects/SchemaMappingPage';
import { ProcessingConfigPage } from '@/pages/projects/ProcessingConfigPage';
import { ProcessingHistoryPage } from '@/pages/projects/ProcessingHistoryPage';
import { ProcessingRunPage } from '@/pages/projects/ProcessingRunPage';
import { OutputPreviewPage } from '@/pages/projects/OutputPreviewPage';
import { NewProjectPage } from '@/pages/projects/NewProjectPage';

// Settings pages
import { ProfileSettingsPage } from '@/pages/settings/ProfileSettingsPage';
import { OrganisationMembersPage } from '@/pages/settings/OrganisationMembersPage';
import { InvitationsPage } from '@/pages/settings/InvitationsPage';

// Error pages
import { NotFoundPage } from '@/pages/NotFoundPage';

// Protected route wrapper
function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { isAuthenticated } = useAuthStore();
  const [location] = useLocation();

  if (!isAuthenticated) {
    return <Redirect to={`/login?redirect=${encodeURIComponent(location)}`} />;
  }

  return <>{children}</>;
}

// Public route wrapper (redirects to dashboard if authenticated)
function PublicRoute({ children }: { children: React.ReactNode }) {
  const { isAuthenticated } = useAuthStore();

  if (isAuthenticated) {
    return <Redirect to="/dashboard" />;
  }

  return <>{children}</>;
}

function App() {
  return (
    <Switch>
      {/* Public auth routes */}
      <Route path="/login">
        <PublicRoute>
          <LoginPage />
        </PublicRoute>
      </Route>
      <Route path="/register">
        <PublicRoute>
          <RegisterPage />
        </PublicRoute>
      </Route>
      <Route path="/forgot-password">
        <PublicRoute>
          <ForgotPasswordPage />
        </PublicRoute>
      </Route>
      <Route path="/reset-password">
        <PublicRoute>
          <ResetPasswordPage />
        </PublicRoute>
      </Route>
      <Route path="/accept-invite">
        <PublicRoute>
          <AcceptInvitePage />
        </PublicRoute>
      </Route>

      {/* Protected dashboard routes */}
      <Route path="/dashboard">
        <ProtectedRoute>
          <DashboardPage />
        </ProtectedRoute>
      </Route>

      {/* Protected project routes */}
      <Route path="/projects/new">
        <ProtectedRoute>
          <NewProjectPage />
        </ProtectedRoute>
      </Route>
      <Route path="/projects/:id/settings">
        {(params) => (
          <ProtectedRoute>
            <ProjectSettingsPage projectId={params.id} />
          </ProtectedRoute>
        )}
      </Route>
      <Route path="/projects/:id/sources/upload">
        {(params) => (
          <ProtectedRoute>
            <SourceUploadPage projectId={params.id} />
          </ProtectedRoute>
        )}
      </Route>
      <Route path="/projects/:id/sources/:sourceId/mapping">
        {(params) => (
          <ProtectedRoute>
            <SchemaMappingPage projectId={params.id} sourceId={params.sourceId} />
          </ProtectedRoute>
        )}
      </Route>
      <Route path="/projects/:id/sources/:sourceId">
        {(params) => (
          <ProtectedRoute>
            <SourceDetailPage projectId={params.id} sourceId={params.sourceId} />
          </ProtectedRoute>
        )}
      </Route>
      <Route path="/projects/:id/sources">
        {(params) => (
          <ProtectedRoute>
            <SourceListPage projectId={params.id} />
          </ProtectedRoute>
        )}
      </Route>
      <Route path="/projects/:id/integrations/new">
        {(params) => (
          <ProtectedRoute>
            <IntegrationSetupPage projectId={params.id} />
          </ProtectedRoute>
        )}
      </Route>
      <Route path="/projects/:id/integrations/:integrationId">
        {(params) => (
          <ProtectedRoute>
            <IntegrationDetailPage projectId={params.id} integrationId={params.integrationId} />
          </ProtectedRoute>
        )}
      </Route>
      <Route path="/projects/:id/processing">
        {(params) => (
          <ProtectedRoute>
            <ProcessingConfigPage projectId={params.id} />
          </ProtectedRoute>
        )}
      </Route>
      <Route path="/projects/:id/runs/:runId/outputs/:outputId/preview">
        {(params) => (
          <ProtectedRoute>
            <OutputPreviewPage projectId={params.id} runId={params.runId} outputId={params.outputId} />
          </ProtectedRoute>
        )}
      </Route>
      <Route path="/projects/:id/runs/:runId">
        {(params) => (
          <ProtectedRoute>
            <ProcessingRunPage projectId={params.id} runId={params.runId} />
          </ProtectedRoute>
        )}
      </Route>
      <Route path="/projects/:id/runs">
        {(params) => (
          <ProtectedRoute>
            <ProcessingHistoryPage projectId={params.id} />
          </ProtectedRoute>
        )}
      </Route>
      <Route path="/projects/:id">
        {(params) => (
          <ProtectedRoute>
            <ProjectDetailPage projectId={params.id} />
          </ProtectedRoute>
        )}
      </Route>

      {/* Protected settings routes */}
      <Route path="/settings/profile">
        <ProtectedRoute>
          <ProfileSettingsPage />
        </ProtectedRoute>
      </Route>
      <Route path="/settings/team">
        <ProtectedRoute>
          <OrganisationMembersPage />
        </ProtectedRoute>
      </Route>
      <Route path="/settings/invitations">
        <ProtectedRoute>
          <InvitationsPage />
        </ProtectedRoute>
      </Route>

      {/* Root redirect */}
      <Route path="/">
        <Redirect to="/login" />
      </Route>

      {/* 404 */}
      <Route>
        <NotFoundPage />
      </Route>
    </Switch>
  );
}

export default App;
