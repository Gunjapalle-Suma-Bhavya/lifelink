import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { LifeLinkProvider, useLifeLink } from './context/LifeLinkContext';
import { ToastContainer } from './components/common/ToastContainer';
import { LandingPage } from './pages/LandingPage';
import { LoginPage } from './pages/LoginPage';
import { AdminAuthPage } from './pages/AdminAuthPage';
import { DonorRegisterPage } from './pages/DonorRegisterPage';
import { HospitalRegisterPage } from './pages/HospitalRegisterPage';
import { DonorDashboard } from './pages/donor/DonorDashboard';
import { HospitalDashboard } from './pages/hospital/HospitalDashboard';
import { AdminDashboard } from './pages/admin/AdminDashboard';

function ProtectedRoute({ allowedRole, children }) {
  const { currentUser, loading } = useLifeLink();
  if (loading) {
    return (
      <div className="min-h-screen bg-[#F4F2EC] flex items-center justify-center text-sm font-semibold text-[#525866]">
        Loading LifeLink workspace...
      </div>
    );
  }
  if (!currentUser) {
    return <Navigate to="/login" replace />;
  }
  if (allowedRole && currentUser.role !== allowedRole) {
    const redirectPath =
      currentUser.role === 'donor'
        ? '/donor'
        : currentUser.role === 'hospital'
        ? '/hospital'
        : '/admin';
    return <Navigate to={redirectPath} replace />;
  }
  return children;
}

function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/admin/login" element={<AdminAuthPage />} />
      <Route path="/register/donor" element={<DonorRegisterPage />} />
      <Route path="/register/hospital" element={<HospitalRegisterPage />} />
      <Route
        path="/donor"
        element={
          <ProtectedRoute allowedRole="donor">
            <DonorDashboard />
          </ProtectedRoute>
        }
      />
      <Route
        path="/hospital"
        element={
          <ProtectedRoute allowedRole="hospital">
            <HospitalDashboard />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin"
        element={
          <ProtectedRoute allowedRole="admin">
            <AdminDashboard />
          </ProtectedRoute>
        }
      />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <LifeLinkProvider>
      <BrowserRouter>
        <AppRoutes />
        <ToastContainer />
      </BrowserRouter>
    </LifeLinkProvider>
  );
}
