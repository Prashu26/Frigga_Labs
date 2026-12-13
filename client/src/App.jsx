import { lazy, Suspense } from 'react';
import { Route, Routes } from 'react-router-dom';
import AppLayout from './components/layout/AppLayout.jsx';
import ProtectedRoute from './components/layout/ProtectedRoute.jsx';
import PublicOnlyRoute from './components/layout/PublicOnlyRoute.jsx';
import PageLoading from './components/ui/PageLoading.jsx';
import AuthPage from './pages/AuthPage.jsx';
import DashboardPage from './pages/DashboardPage.jsx';
import IncidentsPage from './pages/IncidentsPage.jsx';
import MonitorsPage from './pages/MonitorsPage.jsx';
import NotFoundPage from './pages/NotFoundPage.jsx';

const MonitorDetailPage = lazy(() => import('./pages/MonitorDetailPage.jsx'));

export default function App() {
  return (
    <Routes>
      <Route
        path="/login"
        element={
          <PublicOnlyRoute>
            <AuthPage />
          </PublicOnlyRoute>
        }
      />

      <Route element={<ProtectedRoute />}>
        <Route element={<AppLayout />}>
          <Route index element={<DashboardPage />} />
          <Route path="monitors" element={<MonitorsPage />} />
          <Route
            path="monitors/:monitorId"
            element={
              <Suspense fallback={<PageLoading label="Loading monitor…" />}>
                <MonitorDetailPage />
              </Suspense>
            }
          />
          <Route path="incidents" element={<IncidentsPage />} />
        </Route>
      </Route>

      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
