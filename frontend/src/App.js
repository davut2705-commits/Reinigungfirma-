import "@/App.css";
import { useState } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider, useAuth } from "./lib/auth";
import { Toaster } from "./components/ui/sonner";

// Pages
import LoginPage from "./pages/LoginPage";
import DashboardPage from "./pages/DashboardPage";
import EmployeeDashboard from "./pages/EmployeeDashboard";
import ChecklistPage from "./pages/ChecklistPage";
import OrdersPage from "./pages/OrdersPage";
import NewOrderPage from "./pages/NewOrderPage";
import CustomersPage from "./pages/CustomersPage";
import NewCustomerPage from "./pages/NewCustomerPage";
import PropertiesPage from "./pages/PropertiesPage";
import NewPropertyPage from "./pages/NewPropertyPage";
import InvoicesPage from "./pages/InvoicesPage";
import NewInvoicePage from "./pages/NewInvoicePage";
import PlanningPage from "./pages/PlanningPage";
import EmployeeManagementPage from "./pages/EmployeeManagementPage";
import NotificationsPage from "./pages/NotificationsPage";
import ProfilePage from "./pages/ProfilePage";

// AI & Marketplace Pages
import AIAnalysisPage from "./pages/AIAnalysisPage";
import QualityControlPage from "./pages/QualityControlPage";
import MarketplacePage from "./pages/MarketplacePage";

// Components
import ChatWidget, { ChatButton } from "./components/ChatWidget";

// Protected route wrapper
function ProtectedRoute({ children, allowedRoles }) {
  const { isAuthenticated, user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="spinner" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user?.role)) {
    // Redirect cleaners to their dashboard
    if (user?.role === 'cleaner') {
      return <Navigate to="/mitarbeiter" replace />;
    }
    return <Navigate to="/dashboard" replace />;
  }

  return children;
}

// Public route wrapper (redirects if logged in)
function PublicRoute({ children }) {
  const { isAuthenticated, user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="spinner" />
      </div>
    );
  }

  if (isAuthenticated) {
    // Redirect to appropriate dashboard
    if (user?.role === 'cleaner') {
      return <Navigate to="/mitarbeiter" replace />;
    }
    return <Navigate to="/dashboard" replace />;
  }

  return children;
}

function AppRoutes() {
  return (
    <Routes>
      {/* Public Routes */}
      <Route 
        path="/login" 
        element={
          <PublicRoute>
            <LoginPage />
          </PublicRoute>
        } 
      />

      {/* Admin/Office Routes */}
      <Route 
        path="/dashboard" 
        element={
          <ProtectedRoute allowedRoles={['admin', 'office']}>
            <DashboardPage />
          </ProtectedRoute>
        } 
      />
      <Route 
        path="/auftraege" 
        element={
          <ProtectedRoute allowedRoles={['admin', 'office']}>
            <OrdersPage />
          </ProtectedRoute>
        } 
      />
      <Route 
        path="/auftraege/neu" 
        element={
          <ProtectedRoute allowedRoles={['admin', 'office']}>
            <NewOrderPage />
          </ProtectedRoute>
        } 
      />
      <Route 
        path="/kunden" 
        element={
          <ProtectedRoute allowedRoles={['admin', 'office']}>
            <CustomersPage />
          </ProtectedRoute>
        } 
      />
      <Route 
        path="/kunden/neu" 
        element={
          <ProtectedRoute allowedRoles={['admin', 'office']}>
            <NewCustomerPage />
          </ProtectedRoute>
        } 
      />
      <Route 
        path="/objekte" 
        element={
          <ProtectedRoute allowedRoles={['admin', 'office']}>
            <PropertiesPage />
          </ProtectedRoute>
        } 
      />
      <Route 
        path="/objekte/neu" 
        element={
          <ProtectedRoute allowedRoles={['admin', 'office']}>
            <NewPropertyPage />
          </ProtectedRoute>
        } 
      />
      <Route 
        path="/rechnungen" 
        element={
          <ProtectedRoute allowedRoles={['admin', 'office']}>
            <InvoicesPage />
          </ProtectedRoute>
        } 
      />
      <Route 
        path="/rechnungen/neu" 
        element={
          <ProtectedRoute allowedRoles={['admin', 'office']}>
            <NewInvoicePage />
          </ProtectedRoute>
        } 
      />
      <Route 
        path="/planung" 
        element={
          <ProtectedRoute allowedRoles={['admin', 'office']}>
            <PlanningPage />
          </ProtectedRoute>
        } 
      />
      <Route 
        path="/mitarbeiter-verwaltung" 
        element={
          <ProtectedRoute allowedRoles={['admin']}>
            <EmployeeManagementPage />
          </ProtectedRoute>
        } 
      />

      {/* Employee Routes */}
      <Route 
        path="/mitarbeiter" 
        element={
          <ProtectedRoute>
            <EmployeeDashboard />
          </ProtectedRoute>
        } 
      />
      <Route 
        path="/checkliste/:orderId" 
        element={
          <ProtectedRoute>
            <ChecklistPage />
          </ProtectedRoute>
        } 
      />

      {/* AI & Marketplace Routes */}
      <Route 
        path="/ki-analyse" 
        element={
          <ProtectedRoute allowedRoles={['admin', 'office']}>
            <AIAnalysisPage />
          </ProtectedRoute>
        } 
      />
      <Route 
        path="/qualitaetskontrolle" 
        element={
          <ProtectedRoute>
            <QualityControlPage />
          </ProtectedRoute>
        } 
      />
      <Route 
        path="/marktplatz" 
        element={
          <ProtectedRoute allowedRoles={['admin', 'office']}>
            <MarketplacePage />
          </ProtectedRoute>
        } 
      />

      {/* Shared Routes */}
      <Route 
        path="/benachrichtigungen" 
        element={
          <ProtectedRoute>
            <NotificationsPage />
          </ProtectedRoute>
        } 
      />
      <Route 
        path="/profil" 
        element={
          <ProtectedRoute>
            <ProfilePage />
          </ProtectedRoute>
        } 
      />

      {/* Default Route */}
      <Route path="/" element={<Navigate to="/login" replace />} />
      <Route path="*" element={<Navigate to="/login" replace />} />
    </Routes>
  );
}

function App() {
  const [chatOpen, setChatOpen] = useState(false);

  return (
    <AuthProvider>
      <BrowserRouter>
        <AppRoutes />
        <Toaster position="top-center" richColors />
        
        {/* Global Chat Widget */}
        <ChatButton onClick={() => setChatOpen(true)} />
        <ChatWidget isOpen={chatOpen} onClose={() => setChatOpen(false)} isPublic />
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
