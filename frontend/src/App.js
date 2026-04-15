import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { Toaster } from './components/ui/sonner';

// Pages
import LandingPage from './pages/LandingPage';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import DashboardPage from './pages/DashboardPage';
import WardrobeGeneratorPage from './pages/WardrobeGeneratorPage';
import GuideViewPage from './pages/GuideViewPage';
import OutfitGeneratorPage from './pages/OutfitGeneratorPage';
import OutfitViewPage from './pages/OutfitViewPage';
import ProfilePage from './pages/ProfilePage';
import ClosetPage from './pages/ClosetPage';
import PricingPage from './pages/PricingPage';
import SubscriptionSuccessPage from './pages/SubscriptionSuccessPage';
import EwiCodeLandingPage from './pages/EwiCodeLandingPage';
import EwiCodeSuccessPage from './pages/EwiCodeSuccessPage';
import EwiCodeBuilderPage from './pages/EwiCodeBuilderPage';
import EwiCodePreviewPage from './pages/EwiCodePreviewPage';
import EwiCodeDashboardPage from './pages/EwiCodeDashboardPage';

import './index.css';

// Protected Route Component
const ProtectedRoute = ({ children }) => {
  const { user, loading } = useAuth();
  
  if (loading) {
    return (
      <div className="min-h-screen bg-[#0a0a0a] flex items-center justify-center">
        <div className="animate-pulse text-[#a3a3a3]">Loading...</div>
      </div>
    );
  }
  
  if (!user) {
    return <Navigate to="/login" replace />;
  }
  
  return children;
};

// Auth Route Component (redirects to dashboard if logged in)
const AuthRoute = ({ children }) => {
  const { user, loading } = useAuth();
  
  if (loading) {
    return (
      <div className="min-h-screen bg-[#0a0a0a] flex items-center justify-center">
        <div className="animate-pulse text-[#a3a3a3]">Loading...</div>
      </div>
    );
  }
  
  if (user) {
    return <Navigate to="/dashboard" replace />;
  }
  
  return children;
};

function AppRoutes() {
  return (
    <Routes>
      {/* Public Routes */}
      <Route path="/" element={<LandingPage />} />
      <Route path="/pricing" element={<PricingPage />} />
      <Route path="/ewi-code" element={<EwiCodeLandingPage />} />
      <Route path="/ewi-code/success" element={
        <ProtectedRoute>
          <EwiCodeSuccessPage />
        </ProtectedRoute>
      } />
      
      {/* Auth Routes */}
      <Route path="/login" element={
        <AuthRoute>
          <LoginPage />
        </AuthRoute>
      } />
      <Route path="/register" element={
        <AuthRoute>
          <RegisterPage />
        </AuthRoute>
      } />
      
      {/* Protected Routes */}
      <Route path="/dashboard" element={
        <ProtectedRoute>
          <DashboardPage />
        </ProtectedRoute>
      } />
      <Route path="/wardrobe-generator" element={
        <ProtectedRoute>
          <WardrobeGeneratorPage />
        </ProtectedRoute>
      } />
      <Route path="/guide/:id" element={
        <ProtectedRoute>
          <GuideViewPage />
        </ProtectedRoute>
      } />
      <Route path="/outfit-generator" element={
        <ProtectedRoute>
          <OutfitGeneratorPage />
        </ProtectedRoute>
      } />
      <Route path="/outfit/:id" element={
        <ProtectedRoute>
          <OutfitViewPage />
        </ProtectedRoute>
      } />
      <Route path="/profile" element={
        <ProtectedRoute>
          <ProfilePage />
        </ProtectedRoute>
      } />
      <Route path="/closet" element={
        <ProtectedRoute>
          <ClosetPage />
        </ProtectedRoute>
      } />
      <Route path="/subscription/success" element={
        <ProtectedRoute>
          <SubscriptionSuccessPage />
        </ProtectedRoute>
      } />
      <Route path="/ewi-code/builder" element={
        <ProtectedRoute>
          <EwiCodeBuilderPage />
        </ProtectedRoute>
      } />
      <Route path="/ewi-code/preview/:id" element={
        <ProtectedRoute>
          <EwiCodePreviewPage />
        </ProtectedRoute>
      } />
      <Route path="/ewi-code/dashboard" element={
        <ProtectedRoute>
          <EwiCodeDashboardPage />
        </ProtectedRoute>
      } />
      
      {/* Catch all */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppRoutes />
        <Toaster position="bottom-right" />
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
