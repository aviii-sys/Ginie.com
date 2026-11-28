import { lazy, Suspense, useEffect } from "react";
import { BrowserRouter, Navigate, Route, Routes, useLocation } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider } from "@/contexts/AuthContext";
import GuestActionProvider from "@/components/auth/GuestActionProvider";
import ProtectedRoute from "@/components/ProtectedRoute";
import AdminRoute from "@/components/AdminRoute";
import { PageLoader } from "@/components/ginie/States";
import ErrorBoundary from "@/components/ginie/ErrorBoundary";
import EnvironmentBanner from "@/components/ginie/EnvironmentBanner";

// Public pages: open to everyone, no account needed.
const HomePage = lazy(() => import("./pages/HomePage"));
const ExploreJobsPage = lazy(() => import("./pages/ExploreJobsPage"));
const JobDetailPage = lazy(() => import("./pages/JobDetailPage"));
const HelpersPage = lazy(() => import("./pages/HelpersPage"));
const HelperProfilePage = lazy(() => import("./pages/HelperProfilePage"));
const HowItWorksPage = lazy(() => import("./pages/HowItWorksPage"));
const AboutPage = lazy(() => import("./pages/AboutPage"));
const PrivacyPage = lazy(() => import("./pages/PrivacyPage"));
const PhotoCreditsPage = lazy(() => import("./pages/PhotoCreditsPage"));
const TermsPage = lazy(() => import("./pages/TermsPage"));
const ServiceCategoryPage = lazy(() => import("./pages/ServiceCategoryPage"));
const SubcategoryPage = lazy(() => import("./pages/SubcategoryPage"));
const AuthPage = lazy(() => import("./pages/AuthPage"));
const AuthCallback = lazy(() => import("./pages/AuthCallback"));
const ResetPassword = lazy(() => import("./pages/ResetPassword"));
const NotFound = lazy(() => import("./pages/NotFound"));

// Member pages: private data, sign-in required.
const ModeSelect = lazy(() => import("./pages/ModeSelect"));
const Dashboard = lazy(() => import("./pages/Dashboard"));
const ProfilePage = lazy(() => import("./pages/ProfilePage"));
const WalletPage = lazy(() => import("./pages/WalletPage"));
const PostJobPage = lazy(() => import("./pages/PostJobPage"));
const ChatPage = lazy(() => import("./pages/ChatPage"));
const RatePage = lazy(() => import("./pages/RatePage"));

// Admin only.
const AdminPage = lazy(() => import("./pages/AdminPage"));

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { staleTime: 30_000, refetchOnWindowFocus: false, retry: 1 },
  },
});

function ScrollToTop() {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    if (!hash) window.scrollTo(0, 0);
  }, [pathname, hash]);
  return null;
}

const member = (page: React.ReactNode, requireMode = false) => (
  <ProtectedRoute requireMode={requireMode}>{page}</ProtectedRoute>
);

export function AppRoutes() {
  const { pathname } = useLocation();
  return (
    // Keyed on the path: an error on one page clears when you navigate away.
    <ErrorBoundary resetKey={pathname}>
      <Suspense fallback={<PageLoader />}>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/jobs" element={<ExploreJobsPage />} />
          <Route path="/job/:id" element={<JobDetailPage />} />
          <Route path="/helpers" element={<HelpersPage />} />
          <Route path="/helpers/:userId" element={<HelperProfilePage />} />
          <Route path="/nearby" element={<Navigate to="/helpers?view=map" replace />} />
          <Route path="/how-it-works" element={<HowItWorksPage />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="/privacy" element={<PrivacyPage />} />
          <Route path="/terms" element={<TermsPage />} />
          <Route path="/credits" element={<PhotoCreditsPage />} />
          <Route path="/services" element={<ServiceCategoryPage />} />
          <Route path="/services/:categoryKey" element={<SubcategoryPage />} />
          <Route path="/auth" element={<AuthPage />} />
          <Route path="/auth/callback" element={<AuthCallback />} />
          <Route path="/reset-password" element={<ResetPassword />} />

          <Route path="/mode-select" element={member(<ModeSelect />)} />
          <Route path="/dashboard" element={member(<Dashboard />, true)} />
          <Route path="/profile" element={member(<ProfilePage />)} />
          <Route path="/wallet" element={member(<WalletPage />)} />
          <Route path="/post-job" element={member(<PostJobPage />)} />
          <Route path="/chat/:jobId" element={member(<ChatPage />)} />
          <Route path="/rate/:jobId" element={member(<RatePage />)} />

          <Route
            path="/admin"
            element={
              <AdminRoute>
                <AdminPage />
              </AdminRoute>
            }
          />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </Suspense>
    </ErrorBoundary>
  );
}

const App = () => (
  <ErrorBoundary>
    <QueryClientProvider client={queryClient}>
      <TooltipProvider delayDuration={200}>
        <Toaster />
        <EnvironmentBanner />
        <BrowserRouter>
          <AuthProvider>
            <GuestActionProvider>
              <ScrollToTop />
              <AppRoutes />
            </GuestActionProvider>
          </AuthProvider>
        </BrowserRouter>
      </TooltipProvider>
    </QueryClientProvider>
  </ErrorBoundary>
);

export default App;
