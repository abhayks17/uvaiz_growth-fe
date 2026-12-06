import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Building2,
  Users,
  LogOut,
} from 'lucide-react';
import pupaApi from '../services/pupaApi';

export default function AdminPupaSidebar({ activeSection, onSelectSection, mobileOpen, onCloseMobile }) {
  const navigate = useNavigate();

  const [adminName, setAdminName] = useState(() => {
    try {
      const stored = JSON.parse(localStorage.getItem('user') || '{}');
      return (stored?.name || '').trim() || 'Admin';
    } catch {
      return 'Admin';
    }
  });

  useEffect(() => {
    let mounted = true;
    pupaApi
      .getMe()
      .then((res) => {
        const freshUser = res.data?.user;
        if (!mounted || !freshUser) return;
        const freshName = (freshUser.name || '').trim();
        if (freshName) {
          setAdminName(freshName);
          try {
            const stored = JSON.parse(localStorage.getItem('user') || '{}');
            localStorage.setItem('user', JSON.stringify({ ...stored, name: freshName }));
          } catch {
            // ignore storage errors
          }
        }
      })
      .catch(() => { });
    return () => {
      mounted = false;
    };
  }, []);

  const handleSelect = (sec) => {
    onSelectSection(sec);
    if (onCloseMobile) onCloseMobile();
  };

  const handleLogout = async () => {
    try {
      await pupaApi.logout();
    } catch {
      // proceed with local logout even if network call fails
    }
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    navigate('/login', { replace: true });
  };

  return (
    <>
      {mobileOpen && (
        <div className="donezo-mobile-backdrop" onClick={onCloseMobile} />
      )}
      <aside className={`donezo-sidebar ${mobileOpen ? 'mobile-open' : ''}`}>
        <div>
          {/* Admin Brand Title */}
          <div className="donezo-sidebar-brand" style={{ flexDirection: 'column', alignItems: 'flex-start', gap: '8px', paddingBottom: '1.25rem' }}>
            <div style={{ fontSize: '1.25rem', fontWeight: 900, letterSpacing: '0.02em', color: '#1B4332', wordBreak: 'break-word' }}>
              {adminName}
            </div>
            <div style={{ fontSize: '0.75rem', color: '#1B4332', fontWeight: 800, background: '#D8F3DC', padding: '2px 8px', borderRadius: '6px' }}>
              Admin Transformation Panel
            </div>
          </div>

          {/* Menu Section */}
          <div className="donezo-sidebar-section-title">Menu</div>
          <nav className="donezo-sidebar-nav">
            <button
              type="button"
              className={`donezo-sidebar-item ${activeSection === 'dashboard' ? 'active' : ''}`}
              onClick={() => handleSelect('dashboard')}
            >
              <LayoutDashboard size={18} color={activeSection === 'dashboard' ? '#1B4332' : '#6B7280'} />
              Dashboard
            </button>

            <button
              type="button"
              className={`donezo-sidebar-item ${activeSection === 'organisations' || activeSection === 'org-wheel-of-life' ? 'active' : ''}`}
              onClick={() => handleSelect('organisations')}
            >
              <Building2 size={18} color={activeSection === 'organisations' || activeSection === 'org-wheel-of-life' ? '#1B4332' : '#6B7280'} />
              Programs
            </button>

            <button
              type="button"
              className={`donezo-sidebar-item ${activeSection === 'employees' ? 'active' : ''}`}
              onClick={() => handleSelect('employees')}
            >
              <Users size={18} color={activeSection === 'employees' ? '#1B4332' : '#6B7280'} />
              Clients
            </button>
          </nav>

          {/* General Section */}
          <div className="donezo-sidebar-section-title" style={{ marginTop: '2rem' }}>Account</div>
          <nav className="donezo-sidebar-nav">
            <button
              type="button"
              className="donezo-sidebar-item exit-btn"
              onClick={handleLogout}
              title="Sign out of Admin Panel"
            >
              <LogOut size={18} />
              Logout
            </button>
          </nav>
        </div>
      </aside>
    </>
  );
}
