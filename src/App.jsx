import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import PupaLogin from './pages/PupaLogin';
import AdminPupaLayout from './layouts/AdminPupaLayout';
import EmployeePupaDashboard from './pages/EmployeePupaDashboard';
import FacultyPupaView from './pages/FacultyPupaView';
import SpectatorPupaView from './pages/SpectatorPupaView';

function getStoredAuth() {
  const token = localStorage.getItem('token');
  if (!token) return null;
  try {
    const user = JSON.parse(localStorage.getItem('user') || 'null');
    if (!user || !user.role) return null;
    return { token, user };
  } catch {
    return null;
  }
}

export function getHomePathForRole(role) {
  switch (role) {
    case 'admin':
      return '/admin/pupa';
    case 'employee':
      return '/pupa/dashboard';
    case 'faculty':
      return '/faculty/pupa';
    case 'spectator':
      return '/pupa/spectator';
    default:
      return '/login';
  }
}

function ProtectedRoute({ allowedRoles, children }) {
  const auth = getStoredAuth();
  if (!auth) {
    return <Navigate to="/login" replace />;
  }
  if (allowedRoles && !allowedRoles.includes(auth.user.role)) {
    return <Navigate to={getHomePathForRole(auth.user.role)} replace />;
  }
  return children;
}

function RootRedirect() {
  const auth = getStoredAuth();
  if (auth) {
    return <Navigate to={getHomePathForRole(auth.user.role)} replace />;
  }
  return <Navigate to="/login" replace />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<RootRedirect />} />
      <Route path="/login" element={<PupaLogin />} />
      <Route path="/pupa/login" element={<PupaLogin />} />

      <Route
        path="/admin/pupa"
        element={
          <ProtectedRoute allowedRoles={['admin']}>
            <AdminPupaLayout />
          </ProtectedRoute>
        }
      />

      <Route
        path="/pupa/dashboard"
        element={
          <ProtectedRoute allowedRoles={['employee', 'admin']}>
            <EmployeePupaDashboard />
          </ProtectedRoute>
        }
      />

      <Route
        path="/faculty/pupa"
        element={
          <ProtectedRoute allowedRoles={['faculty', 'admin']}>
            <FacultyPupaView />
          </ProtectedRoute>
        }
      />

      <Route
        path="/pupa/spectator"
        element={
          <ProtectedRoute allowedRoles={['spectator', 'admin']}>
            <SpectatorPupaView />
          </ProtectedRoute>
        }
      />

      <Route path="*" element={<RootRedirect />} />
    </Routes>
  );
}
