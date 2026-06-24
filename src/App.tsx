import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { AuthProvider } from "@/contexts/AuthContext";
import ProtectedRoute from "@/components/ProtectedRoute";
import AdminRoute from "@/components/AdminRoute";
import Index from "./pages/Index";
import AdminPage from "./pages/AdminPage";
import ModeSelect from "./pages/ModeSelect";
import Dashboard from "./pages/Dashboard";
import ProfilePage from "./pages/ProfilePage";
import WalletPage from "./pages/WalletPage";
import ResetPassword from "./pages/ResetPassword";
import ServiceCategoryPage from "./pages/ServiceCategoryPage";
import SubcategoryPage from "./pages/SubcategoryPage";
import PostJobPage from "./pages/PostJobPage";
import BrowseJobsPage from "./pages/BrowseJobsPage";
import JobDetailPage from "./pages/JobDetailPage";
import ChatPage from "./pages/ChatPage";
import RatePage from "./pages/RatePage";
import AuthCallback from "./pages/AuthCallback";
import NearbyHelpersPage from "./pages/NearbyHelpersPage";
import NotFound from "./pages/NotFound";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <AuthProvider>
          <Routes>
            <Route path="/" element={<Index />} />
            <Route path="/auth/callback" element={<AuthCallback />} />
            <Route path="/reset-password" element={<ResetPassword />} />
            <Route path="/mode-select" element={<ProtectedRoute><ModeSelect /></ProtectedRoute>} />
            <Route path="/dashboard" element={<ProtectedRoute requireMode><Dashboard /></ProtectedRoute>} />
            <Route path="/profile" element={<ProtectedRoute requireMode><ProfilePage /></ProtectedRoute>} />
            <Route path="/wallet" element={<ProtectedRoute requireMode><WalletPage /></ProtectedRoute>} />
            <Route path="/services" element={<ProtectedRoute requireMode><ServiceCategoryPage /></ProtectedRoute>} />
            <Route path="/services/:categoryKey" element={<ProtectedRoute requireMode><SubcategoryPage /></ProtectedRoute>} />
            <Route path="/post-job" element={<ProtectedRoute requireMode><PostJobPage /></ProtectedRoute>} />
            <Route path="/jobs" element={<ProtectedRoute requireMode><BrowseJobsPage /></ProtectedRoute>} />
            <Route path="/job/:id" element={<ProtectedRoute requireMode><JobDetailPage /></ProtectedRoute>} />
            <Route path="/chat/:jobId" element={<ProtectedRoute requireMode><ChatPage /></ProtectedRoute>} />
            <Route path="/rate/:jobId" element={<ProtectedRoute requireMode><RatePage /></ProtectedRoute>} />
            <Route path="/nearby" element={<ProtectedRoute requireMode><NearbyHelpersPage /></ProtectedRoute>} />
            <Route path="/admin" element={<AdminRoute><AdminPage /></AdminRoute>} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </AuthProvider>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
