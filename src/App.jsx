import React, { useState, useEffect } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import PupaLogin from './pages/PupaLogin';
import AdminPupaLayout from './layouts/AdminPupaLayout';
import EmployeePupaDashboard from './pages/EmployeePupaDashboard';
import FacultyPupaView from './pages/FacultyPupaView';
import SpectatorPupaView from './pages/SpectatorPupaView';
import pupaApi from './services/pupaApi';

function clearStoredAuth() {
  localStorage.removeItem('token');
  localStorage.removeItem('user');
}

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
      return '/admin';
    case 'employee':
      return '/home';
    case 'faculty':
      return '/faculty';
    case 'spectator':
      return '/spectator';
    default:
      return '/login';
  }
}

function ProtectedRoute({ allowedRoles, children }) {
  const [authState, setAuthState] = useState({ status: 'checking', user: null });

  useEffect(() => {
    let active = true;
    const token = localStorage.getItem('token');
    if (!token) {
      clearStoredAuth();
      setAuthState({ status: 'unauthenticated', user: null });
      return () => {
        active = false;
      };
    }

    pupaApi
      .getMe()
      .then((res) => {
        if (!active) return;
        const freshUser = res.data?.user;
        if (freshUser && freshUser.role) {
          localStorage.setItem('user', JSON.stringify(freshUser));
          setAuthState({ status: 'authenticated', user: freshUser });
        } else {
          clearStoredAuth();
          setAuthState({ status: 'unauthenticated', user: null });
        }
      })
      .catch(() => {
        if (!active) return;
        clearStoredAuth();
        setAuthState({ status: 'unauthenticated', user: null });
      });

    return () => {
      active = false;
    };
  }, []);

  if (authState.status === 'checking') {
    return (
      <div
        style={{
          minHeight: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: '#F8FAFC',
          color: '#1B4332',
          fontWeight: 700,
          fontSize: '0.92rem',
        }}
      >
        Verifying session...
      </div>
    );
  }

  if (authState.status !== 'authenticated' || !authState.user) {
    return <Navigate to="/login" replace />;
  }

  if (allowedRoles && !allowedRoles.includes(authState.user.role)) {
    return <Navigate to={getHomePathForRole(authState.user.role)} replace />;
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

      <Route
        path="/admin"
        element={
          <ProtectedRoute allowedRoles={['admin']}>
            <AdminPupaLayout />
          </ProtectedRoute>
        }
      />

      <Route
        path="/home"
        element={
          <ProtectedRoute allowedRoles={['employee', 'admin']}>
            <EmployeePupaDashboard />
          </ProtectedRoute>
        }
      />

      <Route
        path="/faculty"
        element={
          <ProtectedRoute allowedRoles={['faculty', 'admin']}>
            <FacultyPupaView />
          </ProtectedRoute>
        }
      />

      <Route
        path="/spectator"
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
