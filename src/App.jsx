import { lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import Navbar from './components/Navbar';
import AccountStatusBanner from './components/AccountStatusBanner';
import { ApprovalGateProvider } from './context/ApprovalGate';
import { CmsProvider } from './lib/cms';
import ErrorBoundary from './components/ErrorBoundary';
import { LoadingState } from './components/ui';
import HomePage from './pages/HomePage';

// Route-level code splitting: every page except Home is its own chunk.
const named = (loader, name) => lazy(() => loader().then(m => ({ default: m[name] })));
const LoginModal = named(() => import('./components/auth/AuthModals'), 'LoginModal');
const RegisterModal = named(() => import('./components/auth/AuthModals'), 'RegisterModal');
const ForgotPasswordModal = named(() => import('./components/auth/AuthModals'), 'ForgotPasswordModal');
const MarketplacePage  = lazy(() => import('./pages/MarketplacePage'));
const ProductDetailPage = lazy(() => import('./pages/ProductDetailPage'));
const SellerProfilePage = lazy(() => import('./pages/SellerProfilePage'));
const ProviderProfilePage = lazy(() => import('./pages/ProviderProfilePage'));
const TestingPage   = named(() => import('./pages/ServicePages'), 'TestingPage');
const TransportPage = named(() => import('./pages/ServicePages'), 'TransportPage');
const WarehousePage = lazy(() => import('./pages/WarehousePage'));
const SellerDashboard = lazy(() => import('./pages/SellerDashboard'));
const BuyerDashboard  = lazy(() => import('./pages/BuyerDashboard'));
const AdminDashboard  = lazy(() => import('./pages/AdminDashboard'));
const AccountPage     = lazy(() => import('./pages/AccountPage'));
const WarehouseOperatorDashboard = lazy(() => import('./pages/WarehouseOperatorDashboard'));
const TestingAgencyDashboard     = lazy(() => import('./pages/TestingAgencyDashboard'));
const TransportProviderDashboard = lazy(() => import('./pages/TransportProviderDashboard'));
const LoansPage = lazy(() => import('./pages/LoansPage'));
const AuctionsPage = lazy(() => import('./pages/AuctionsPage'));
const AuctionPage = lazy(() => import('./pages/AuctionPage'));
const InsurancePage = lazy(() => import('./pages/InsurancePage'));
const RiceAnalyzerPage = lazy(() => import('./pages/RiceAnalyzerPage'));
const InsurerPortal = lazy(() => import('./pages/InsurerPortal'));
const BankPortal = lazy(() => import('./pages/BankPortal'));
const TrackingPage = lazy(() => import('./pages/TrackingPage'));
const NotificationsPage = lazy(() => import('./pages/NotificationsPage'));
const HelpPage     = named(() => import('./pages/InfoPages'), 'HelpPage');
const DisputesPage = named(() => import('./pages/InfoPages'), 'DisputesPage');
const ContactPage  = named(() => import('./pages/InfoPages'), 'ContactPage');
const TermsPage    = named(() => import('./pages/InfoPages'), 'TermsPage');
import ProtectedRoute from './components/ProtectedRoute';
import NoticeHost from './components/ui/NoticeHost';

// Inner app — needs auth context available
function AppInner() {
  const { authModal } = useAuth();
  return (
    <>
      <NoticeHost />
      <Navbar />
      <AccountStatusBanner />
      <main id="main" tabIndex={-1} style={{ outline: 'none' }}>
      <Suspense fallback={<LoadingState />}>
      <Routes>
        <Route path="/"            element={<HomePage />} />
        <Route path="/marketplace" element={<MarketplacePage />} />
        <Route path="/product/:id" element={<ProductDetailPage />} />
        <Route path="/seller/:id" element={<SellerProfilePage />} />
        <Route path="/lab/:id" element={<ProviderProfilePage kind="lab" />} />
        <Route path="/transporter/:id" element={<ProviderProfilePage kind="transporter" />} />
        <Route path="/testing"     element={<TestingPage />} />
        <Route path="/transport"   element={<TransportPage />} />
        <Route path="/warehouse"   element={<WarehousePage />} />
        <Route path="/loans"       element={<LoansPage />} />
        <Route path="/auctions"    element={<AuctionsPage />} />
        <Route path="/auctions/:id" element={<AuctionPage />} />
        <Route path="/insurance"   element={<InsurancePage />} />
        <Route path="/rice-analyzer" element={<RiceAnalyzerPage />} />
        <Route path="/seller"      element={<ProtectedRoute requireSeller><SellerDashboard /></ProtectedRoute>} />
        <Route path="/buyer"       element={<ProtectedRoute><BuyerDashboard /></ProtectedRoute>} />
        <Route path="/admin"       element={<ProtectedRoute requireAdmin><AdminDashboard /></ProtectedRoute>} />
        <Route path="/account"     element={<ProtectedRoute><AccountPage /></ProtectedRoute>} />
        <Route path="/warehouse-portal" element={<ProtectedRoute requireRole="warehouse"><WarehouseOperatorDashboard /></ProtectedRoute>} />
        <Route path="/testing-portal"   element={<ProtectedRoute requireRole="testing_agency"><TestingAgencyDashboard /></ProtectedRoute>} />
        <Route path="/transport-portal" element={<ProtectedRoute requireRole="transporter"><TransportProviderDashboard /></ProtectedRoute>} />
        <Route path="/bank-portal"      element={<ProtectedRoute requireRole="bank"><BankPortal /></ProtectedRoute>} />
        <Route path="/insurer-portal"   element={<ProtectedRoute requireRole="insurance"><InsurerPortal /></ProtectedRoute>} />
        <Route path="/notifications" element={<ProtectedRoute><NotificationsPage /></ProtectedRoute>} />
        <Route path="/help"        element={<HelpPage />} />
        <Route path="/disputes"    element={<DisputesPage />} />
        <Route path="/contact"     element={<ContactPage />} />
        <Route path="/terms"       element={<TermsPage />} />
        <Route path="/track/:id"   element={<TrackingPage />} />
        <Route path="*"            element={<Navigate to="/" replace />} />
      </Routes>
      </Suspense>
      </main>

      {/* Global auth modals */}
      <Suspense fallback={null}>
        {authModal === 'login'    && <LoginModal />}
        {authModal === 'register' && <RegisterModal />}
        {authModal === 'forgot'   && <ForgotPasswordModal />}
      </Suspense>
    </>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <BrowserRouter>
        <AuthProvider>
          <CmsProvider>
            <ApprovalGateProvider>
              <AppInner />
            </ApprovalGateProvider>
          </CmsProvider>
        </AuthProvider>
      </BrowserRouter>
    </ErrorBoundary>
  );
}
