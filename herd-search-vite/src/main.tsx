import { StrictMode, Suspense, lazy } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import './index.css';
import './utils/iosLocation';
import App from './App';
import TermsOfService from './pages/TermsOfService';
import AboutPage from './pages/AboutPage';
import PrivacyPolicy from './pages/PrivacyPolicy';
import DeleteAccountPage from './pages/DeleteAccountPage';
import InstallInstructionsPage from './pages/InstallInstructionsPage';
import UpgradePage from './pages/UpgradePage';
import { AuthProvider } from './contexts/AuthContext';
import { ChildrenStayInKids } from './kids/ChildrenStayInKids';
import { RequireAuth, RequireAdmin } from './components/RequireAuth';
import { AppErrorBoundary, PageLoader } from './components/AppErrorBoundary';
import ScrollToTop from './components/ScrollToTop';

// Code-split heavy admin routes so regular festival attendees never download them upfront
const AdminSupportPage = lazy(() => import('./pages/AdminSupportPage'));
const AllUsersPage = lazy(() => import('./pages/AllUsersPage'));
const FeedbackPage = lazy(() => import('./pages/FeedbackPage'));
const KidsPage = lazy(() => import('./kids/KidsPage'));

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AppErrorBoundary>
      <BrowserRouter>
        <ScrollToTop />
        <AuthProvider>
          <Suspense fallback={<PageLoader />}>
            <ChildrenStayInKids>
            <Routes>
              <Route path="/" element={<App />} />
              <Route path="/kids" element={<KidsPage />} />
              <Route path="/terms" element={<TermsOfService />} />
              <Route path="/privacypolicy" element={<PrivacyPolicy />} />
              <Route path="/deleteaccount" element={<DeleteAccountPage />} />
              <Route path="/about" element={<AboutPage />} />
              <Route path="/install" element={<InstallInstructionsPage />} />
              <Route path="/upgrade" element={<RequireAuth><UpgradePage /></RequireAuth>} />
              <Route path="/admin/support" element={<RequireAdmin><AdminSupportPage /></RequireAdmin>} />
              <Route path="/all-users" element={<RequireAdmin><AllUsersPage /></RequireAdmin>} />
              <Route path="/feedback" element={<RequireAdmin><FeedbackPage /></RequireAdmin>} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
            </ChildrenStayInKids>
          </Suspense>
        </AuthProvider>
      </BrowserRouter>
    </AppErrorBoundary>
  </StrictMode>
);
