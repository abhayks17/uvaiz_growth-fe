import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Building2,
  Users,
  Sparkles,
  MessageSquare,
  Eye,
  LogOut,
  ShieldCheck,
  Lock,
  Activity,
  CheckCircle2,
} from 'lucide-react';
import pupaApi from '../services/pupaApi';
import WeeklyTasksAdminManager from '../components/WeeklyTasksAdminManager';
import AdminFeedManager from '../components/AdminFeedManager';
import '../styles/donezo.css';

export default function SpectatorPupaView() {
  const [isMobile, setIsMobile] = useState(() => typeof window !== 'undefined' && window.innerWidth <= 768);

  useEffect(() => {
    const checkMobile = () => {
      setIsMobile(window.innerWidth <= 768);
    };
    checkMobile();
    window.addEventListener('resize', checkMobile);
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  if (isMobile) {
    return (
      <div style={{
        minHeight: '100vh',
        width: '100%',
        backgroundColor: '#ffffff',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '24px',
        textAlign: 'center',
        fontFamily: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
        boxSizing: 'border-box'
      }}>
        <div style={{
          maxWidth: '420px',
          width: '100%',
          padding: '36px 24px',
          backgroundColor: '#ffffff',
          borderRadius: '16px',
          border: '1px solid #e2e8f0',
          boxShadow: '0 4px 20px rgba(0, 0, 0, 0.05)'
        }}>
          <div style={{ fontSize: '48px', marginBottom: '16px' }}>🖥️</div>
          <h2 style={{ fontSize: '20px', fontWeight: '700', color: '#0f172a', marginBottom: '12px' }}>
            Please Use Desktop or Personal PC
          </h2>
          <p style={{ fontSize: '14px', color: '#64748b', lineHeight: '1.6', margin: 0 }}>
            The PUPA Spectator Panel is optimized for larger displays to ensure accuracy and full access to performance analytics. Mobile view is not supported. Please open this page on a desktop or personal computer.
          </p>
          <button
            type="button"
            onClick={() => {
              localStorage.removeItem('token');
              localStorage.removeItem('user');
              window.location.href = '/login';
            }}
            style={{
              marginTop: '20px',
              padding: '10px 22px',
              backgroundColor: '#0f172a',
              color: '#ffffff',
              border: 'none',
              borderRadius: '10px',
              fontSize: '14px',
              fontWeight: '600',
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px'
            }}
          >
            ← Go Back & Logout
          </button>
        </div>
      </div>
    );
  }

  const navigate = useNavigate();
  const [organization, setOrganization] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Active task view: null (overview) | 'dailyTasks' | 'feed'
  const [activeTaskView, setActiveTaskView] = useState(null);

  useEffect(() => {
    loadOrganization();
  }, []);

  const loadOrganization = async () => {
    try {
      setLoading(true);
      setError('');
      const userStr = localStorage.getItem('user');
      const user = userStr ? JSON.parse(userStr) : null;

      if (!user || (user.role !== 'spectator' && !user.isSpectator)) {
        // Fallback or unauthorized
      }

      // Fetch spectator's assigned organization
      const res = await pupaApi.getOrganizations();
      if (res.data?.success && res.data.organizations?.length > 0) {
        setOrganization(res.data.organizations[0]);
      } else if (user?.organizationId) {
        const singleRes = await pupaApi.getOrganizationById(user.organizationId);
        if (singleRes.data?.success && singleRes.data.organization) {
          setOrganization(singleRes.data.organization);
        } else {
          setError('Could not locate organization data for this spectator session.');
        }
      } else {
        setError('No active organization found for your spectator account.');
      }
    } catch (err) {
      console.error('Error fetching spectator organization:', err);
      setError(err.response?.data?.message || 'Failed to load organization data.');
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    navigate('/login', { replace: true });
  };

  if (loading) {
    return (
      <div style={{ minHeight: '80vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '1rem' }}>
        <div className="pupa-spinner" style={{ width: 44, height: 44, border: '4px solid #E2E8F0', borderTopColor: '#1B4332', borderRadius: '50%', animation: 'spin 0.8s linear infinite' }} />
        <p style={{ color: '#64748B', fontWeight: 600, fontSize: '0.95rem' }}>Loading Spectator Observer Dashboard...</p>
        <style>{`@keyframes spin { 0% { transform: rotate(0deg); } 100% { transform: rotate(360deg); } }`}</style>
      </div>
    );
  }

  if (error || !organization) {
    return (
      <div style={{ maxWidth: '600px', margin: '4rem auto', padding: '2rem', background: '#FFFFFF', borderRadius: '16px', border: '1px solid #FECACA', textAlign: 'center' }}>
        <Eye size={40} color="#DC2626" style={{ margin: '0 auto 1rem' }} />
        <h2 style={{ color: '#991B1B', margin: '0 0 0.5rem' }}>Unable to Access Spectator Mode</h2>
        <p style={{ color: '#7F1D1D', fontSize: '0.9rem', marginBottom: '1.5rem' }}>{error || 'Organization details could not be retrieved.'}</p>
        <button
          type="button"
          onClick={handleLogout}
          style={{ padding: '0.6rem 1.25rem', background: '#1B4332', color: '#FFF', border: 'none', borderRadius: '8px', fontWeight: 700, cursor: 'pointer' }}
        >
          Return to Login
        </button>
      </div>
    );
  }

  return (
    <div style={{ minHeight: '100vh', background: '#F8FAFC', padding: '1.5rem 2rem', maxWidth: '1440px', margin: '0 auto', boxSizing: 'border-box' }}>
      {/* ── Top Executive Spectator Banner ── */}
      <div
        style={{
          background: 'linear-gradient(135deg, #064E3B 0%, #1B4332 60%, #0F172A 100%)',
          borderRadius: '16px',
          padding: '1.25rem 1.75rem',
          color: '#FFFFFF',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '1rem',
          boxShadow: '0 8px 24px rgba(6, 78, 59, 0.18)',
          marginBottom: '1.75rem',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', flexWrap: 'wrap' }}>
          <div
            style={{
              width: 50,
              height: 50,
              borderRadius: '12px',
              background: 'rgba(255, 255, 255, 0.15)',
              backdropFilter: 'blur(8px)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              border: '1.5px solid rgba(255, 255, 255, 0.25)',
            }}
          >
            <Eye size={26} color="#6EE7B7" />
          </div>

          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexWrap: 'wrap' }}>
              <h1 style={{ margin: 0, fontSize: '1.35rem', fontWeight: 800, color: '#FFFFFF', letterSpacing: '-0.01em' }}>
                {organization.name}
              </h1>
              <span
                style={{
                  background: 'rgba(110, 231, 183, 0.2)',
                  color: '#6EE7B7',
                  border: '1px solid rgba(110, 231, 183, 0.4)',
                  padding: '2px 9px',
                  borderRadius: '999px',
                  fontSize: '0.72rem',
                  fontWeight: 800,
                  letterSpacing: '0.04em',
                }}
              >
                CODE: {organization.code}
              </span>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginTop: '0.25rem', fontSize: '0.82rem', color: '#D1FAE5', flexWrap: 'wrap' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                <Building2 size={13} /> {organization.industry || 'Corporate'}
              </span>
              <span>•</span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                <Users size={13} /> <strong>{organization.stats?.totalEmployees || 0}</strong> Enrolled Participants
              </span>
              <span>•</span>
              <span style={{ color: '#A7F3D0', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                <Lock size={12} /> Executive Spectator Mode
              </span>
            </div>
          </div>
        </div>

        {/* Right Actions */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <div
            style={{
              padding: '0.45rem 0.95rem',
              borderRadius: '999px',
              background: 'rgba(255, 255, 255, 0.12)',
              border: '1px solid rgba(255, 255, 255, 0.25)',
              fontSize: '0.78rem',
              fontWeight: 700,
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              color: '#F0FDF4',
            }}
          >
            <ShieldCheck size={14} color="#6EE7B7" /> Read-Only Observer
          </div>

          <button
            type="button"
            onClick={handleLogout}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '0.45rem 1rem',
              borderRadius: '10px',
              background: '#DC2626',
              color: '#FFFFFF',
              border: 'none',
              fontWeight: 700,
              fontSize: '0.8rem',
              cursor: 'pointer',
              transition: 'background 0.15s ease',
            }}
          >
            <LogOut size={14} /> Exit Spectator Mode
          </button>
        </div>
      </div>

      {/* ── Corporate Culture & Daily Accountability Observer Overview ── */}
      <div>
        <div style={{ marginBottom: '1.5rem' }}>
          <h2 style={{ fontSize: '1.25rem', fontWeight: 800, color: '#111827', margin: '0 0 0.25rem' }}>
            Corporate Culture &amp; Daily Accountability Observer
          </h2>
          <p style={{ margin: 0, fontSize: '0.85rem', color: '#64748B' }}>
            Real-time read-only inspection of employee daily sprint tasks, habit tracking trajectories, and corporate culture social posts.
          </p>
        </div>

        {/* 2 Modules Cards Grid */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(420px, 1fr))', gap: '1.25rem' }}>
          {/* Module 1: Daily Task Tracking & Growth Trajectory */}
          <div
            style={{
              background: '#FFFFFF',
              border: '2px solid #2D6A4F',
              borderRadius: '16px',
              padding: '1.5rem',
              boxShadow: '0 4px 16px rgba(45, 106, 79, 0.08)',
              cursor: 'pointer',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              transition: 'transform 0.15s ease, box-shadow 0.15s ease',
            }}
            onClick={() => setActiveTaskView('dailyTasks')}
          >
            <div>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'flex-start',
                  marginBottom: '1.25rem',
                  flexWrap: 'wrap',
                  gap: '0.75rem',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                  <div
                    style={{
                      width: 50,
                      height: 50,
                      background: '#EDE9FE',
                      borderRadius: '12px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <Activity size={26} color="#5B21B6" />
                  </div>
                  <div>
                    <h3 style={{ margin: '0 0 0.25rem 0', fontSize: '1.15rem', fontWeight: 800, color: '#111827' }}>
                      Module 1: Daily Task Tracking &amp; Growth Trajectory
                    </h3>
                    <p style={{ margin: 0, fontSize: '0.84rem', color: '#6B7280' }}>
                      Daily 4-Domain Sprints • Habit Trajectories, Proof Photos, Leaderboard &amp; Squad Compliance
                    </p>
                  </div>
                </div>

                <span
                  style={{
                    padding: '0.35rem 0.85rem',
                    background: '#EDE9FE',
                    color: '#5B21B6',
                    borderRadius: '9999px',
                    fontSize: '0.8rem',
                    fontWeight: 700,
                  }}
                >
                  ● Active Daily Sprints
                </span>
              </div>

              {/* Task Metrics & Divisions */}
              <div className="donezo-org-breakdown" style={{ marginBottom: '1.25rem' }}>
                <div className="donezo-org-breakdown-item">
                  <span>Total Participants</span>
                  <strong>{organization.stats?.totalEmployees || 0}</strong>
                </div>
                <div className="donezo-org-breakdown-item">
                  <span>Senior Managers</span>
                  <strong style={{ color: '#5B21B6' }}>
                    {organization.stats?.seniorManagers ?? (organization.stats?.managerial || 0)}
                  </strong>
                </div>
                <div className="donezo-org-breakdown-item">
                  <span>Managers</span>
                  <strong style={{ color: '#3730A3' }}>
                    {organization.stats?.managers || 0}
                  </strong>
                </div>
                <div className="donezo-org-breakdown-item">
                  <span>Team Lead</span>
                  <strong style={{ color: '#92400E' }}>
                    {organization.stats?.teamLeads || 0}
                  </strong>
                </div>
                <div className="donezo-org-breakdown-item">
                  <span>Team Members</span>
                  <strong style={{ color: '#065F46' }}>
                    {organization.stats?.teamMembers || 0}
                  </strong>
                </div>
              </div>
            </div>

            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                paddingTop: '0.85rem',
                borderTop: '1px solid #F3F4F6',
              }}
            >
              <span style={{ fontSize: '0.82rem', color: '#6B7280' }}>
                Inspect daily trajectories, proof photos, and tier accountability
              </span>
              <button
                type="button"
                className="donezo-btn-primary"
                onClick={(e) => {
                  e.stopPropagation();
                  setActiveTaskView('dailyTasks');
                }}
              >
                Open Daily Task Analytics →
              </button>
            </div>
          </div>

          {/* Module 2: Community Social Feed */}
          <div
            style={{
              background: '#FFFFFF',
              border: '2px solid #3B82F6',
              borderRadius: '16px',
              padding: '1.5rem',
              boxShadow: '0 4px 16px rgba(59, 130, 246, 0.08)',
              cursor: 'pointer',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              transition: 'transform 0.15s ease, box-shadow 0.15s ease',
            }}
            onClick={() => setActiveTaskView('feed')}
          >
            <div>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'flex-start',
                  marginBottom: '1.25rem',
                  flexWrap: 'wrap',
                  gap: '0.75rem',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                  <div
                    style={{
                      width: 50,
                      height: 50,
                      background: '#EFF6FF',
                      borderRadius: '12px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <MessageSquare size={26} color="#2563EB" />
                  </div>
                  <div>
                    <h3 style={{ margin: '0 0 0.25rem 0', fontSize: '1.15rem', fontWeight: 800, color: '#111827' }}>
                      Module 2: Corporate Community Feed
                    </h3>
                    <p style={{ margin: 0, fontSize: '0.84rem', color: '#6B7280' }}>
                      Live Company Social Feed • Milestone Celebrations, Videos, Image Proofs &amp; Peer Engagement
                    </p>
                  </div>
                </div>

                <span
                  style={{
                    padding: '0.35rem 0.85rem',
                    background: '#EFF6FF',
                    color: '#1D4ED8',
                    borderRadius: '9999px',
                    fontSize: '0.8rem',
                    fontWeight: 700,
                  }}
                >
                  ● Active Community Channel
                </span>
              </div>

              {/* Community Feed Overview Box */}
              <div
                style={{
                  background: '#F8FAFC',
                  borderRadius: '12px',
                  padding: '1rem',
                  border: '1px solid #E2E8F0',
                  marginBottom: '1.25rem',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.4rem', color: '#1E293B', fontWeight: 700, fontSize: '0.88rem' }}>
                  <Sparkles size={16} color="#2563EB" />
                  <span>Real-Time Corporate Culture Feed</span>
                </div>
                <p style={{ margin: 0, fontSize: '0.82rem', color: '#64748B', lineHeight: '1.5' }}>
                  Explore milestone announcements, transformation reflections, video progress, and peer reactions across all organization divisions.
                </p>
              </div>
            </div>

            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                paddingTop: '0.85rem',
                borderTop: '1px solid #F3F4F6',
              }}
            >
              <span style={{ fontSize: '0.82rem', color: '#6B7280' }}>
                Read announcements, employee shoutouts, and peer reflections
              </span>
              <button
                type="button"
                className="donezo-btn-primary"
                style={{ background: '#2563EB', borderColor: '#2563EB' }}
                onClick={(e) => {
                  e.stopPropagation();
                  setActiveTaskView('feed');
                }}
              >
                Open Live Community Feed →
              </button>
            </div>
          </div>
        </div>

        {/* Read-Only Modals for Daily Tasks and Community Feed */}
        {activeTaskView === 'dailyTasks' && (
          <WeeklyTasksAdminManager
            organization={organization}
            isOpen={true}
            onClose={() => setActiveTaskView(null)}
            readOnly={true}
          />
        )}

        {activeTaskView === 'feed' && (
          <AdminFeedManager
            organization={organization}
            isOpen={true}
            onClose={() => setActiveTaskView(null)}
            readOnly={true}
          />
        )}
      </div>
    </div>
  );
}
