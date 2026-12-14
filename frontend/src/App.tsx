import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { DashboardLayout } from './components/DashboardLayout';
import { ProtectedRoute } from './components/ProtectedRoute';
import { AuthProvider } from './context/AuthContext';
import { FeedbackProvider } from './context/FeedbackContext';
import { CatalogPage } from './pages/CatalogPage';
import { HistoricalAnalyticsPage } from './pages/HistoricalAnalyticsPage';
import { Home } from './pages/Home';
import { LoginPage } from './pages/LoginPage';
import { PublicEvaluatePage } from './pages/PublicEvaluatePage';
import { RoundDetailPage } from './pages/RoundDetailPage';
import { RoundResultsPage } from './pages/RoundResultsPage';
import { RoundsPage } from './pages/RoundsPage';
import { UsersPage } from './pages/UsersPage';

export function App() {
  return (
    <FeedbackProvider>
      <AuthProvider>
        <BrowserRouter>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/evaluate/:token" element={<PublicEvaluatePage />} />

          <Route element={<ProtectedRoute />}>
            <Route element={<DashboardLayout />}>
              <Route path="/catalog" element={<CatalogPage />} />
              <Route path="/rounds/:id/results" element={<RoundResultsPage />} />
              <Route
                path="/analytics/historical"
                element={<HistoricalAnalyticsPage />}
              />

              <Route element={<ProtectedRoute allowedRoles={['ADMIN', 'TEACHER']} />}>
                <Route path="/rounds" element={<RoundsPage />} />
                <Route path="/rounds/:id" element={<RoundDetailPage />} />
              </Route>

              <Route element={<ProtectedRoute allowedRoles={['ADMIN']} />}>
                <Route path="/admin/users" element={<UsersPage />} />
              </Route>
            </Route>
          </Route>

          <Route path="*" element={<Navigate to="/catalog" replace />} />
        </Routes>
        </BrowserRouter>
      </AuthProvider>
    </FeedbackProvider>
  );
}

export default App;
