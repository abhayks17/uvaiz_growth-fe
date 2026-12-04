import React, { useState, useEffect } from 'react';
import {
  Building2,
  Users,
  Compass,
  Sparkles,
  MessageSquare,
  ArrowLeft,
  Search,
  ExternalLink,
  ChevronRight,
  ShieldCheck,
  Award,
} from 'lucide-react';
import pupaApi, { getOrgCustomTierBadges } from '../services/pupaApi';
import PupaWheelOfLifeSection from '../components/PupaWheelOfLifeSection';
import WeeklyTasksAdminManager from '../components/WeeklyTasksAdminManager';
import AdminFeedManager from '../components/AdminFeedManager';
import '../styles/donezo.css';

export default function FacultyPupaView() {
  const [organizations, setOrganizations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedOrg, setSelectedOrg] = useState(null);

  // Active task modal/view: null | 'wheel' | 'weekly' | 'feed'
  const [activeTaskView, setActiveTaskView] = useState(null);

  useEffect(() => {
    loadAssignedOrganizations();
  }, []);

  const loadAssignedOrganizations = async () => {
    try {
      setLoading(true);
      const res = await pupaApi.getFacultyAssignedOrganizations();
      if (res.data?.success) {
        setOrganizations(res.data.organizations || []);
      }
    } catch (err) {
      console.error('Error fetching assigned organizations for faculty:', err);
    } finally {
      setLoading(false);
    }
  };

  const filteredOrgs = organizations.filter((org) => {
    if (!searchQuery) return true;
    const q = searchQuery.toLowerCase();
    return (
      org.name?.toLowerCase().includes(q) ||
      org.code?.toLowerCase().includes(q) ||
      org.industry?.toLowerCase().includes(q)
    );
  });

  return (
    <div style={{ padding: '1.75rem 2rem', maxWidth: '1400px', margin: '0 auto', width: '100%', boxSizing: 'border-box' }}>
      {/* ── View 1: If in Wheel of Life task view ── */}
      {selectedOrg && activeTaskView === 'wheel' ? (
        <div>
          <div style={{ marginBottom: '1.25rem' }}>
            <button
              type="button"
              className="donezo-btn-secondary"
              onClick={() => setActiveTaskView(null)}
              style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', marginBottom: '1rem' }}
            >
              <ArrowLeft size={16} /> Back to {selectedOrg.name} Tasks
            </button>
          </div>
          <PupaWheelOfLifeSection
            organizations={[selectedOrg]}
            selectedOrgId={selectedOrg._id}
            onSelectOrgId={() => {}}
          />
        </div>
      ) : selectedOrg ? (
        /* ── View 2: Selected Organization Overview & 3 Tasks ── */
        <div>
          {/* Top Bar with Back Navigation */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginBottom: '1.75rem',
              flexWrap: 'wrap',
              gap: '1rem',
              background: '#FFFFFF',
              padding: '1.25rem 1.5rem',
              borderRadius: '16px',
              border: '1px solid #E5E7EB',
              boxShadow: '0 2px 8px rgba(0, 0, 0, 0.04)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
              <button
                type="button"
                className="donezo-btn-secondary"
                onClick={() => setSelectedOrg(null)}
                style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}
              >
                <ArrowLeft size={16} /> Back to Organisations
              </button>

              <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
                <div
                  className="donezo-org-icon"
                  style={{
                    width: 48,
                    height: 48,
                    background: '#1B4332',
                    color: '#52B788',
                    borderRadius: '12px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontWeight: 800,
                    fontSize: '1.1rem',
                  }}
                >
                  {selectedOrg.code?.slice(0, 2) || 'OR'}
                </div>
                <div>
                  <h1 style={{ fontSize: '1.35rem', fontWeight: 800, margin: '0 0 0.2rem', color: '#111827' }}>
                    {selectedOrg.name}
                  </h1>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.82rem', color: '#6B7280', flexWrap: 'wrap' }}>
                    <span>Code: <strong>{selectedOrg.code}</strong></span>
                    <span>•</span>
                    <span>{selectedOrg.industry || 'Corporate'}</span>
                    <span>•</span>
                    <span><strong>{selectedOrg.stats?.totalEmployees || 0}</strong> Enrolled Participants</span>
                  </div>
                </div>
              </div>
            </div>

            <span
              style={{
                padding: '0.4rem 0.9rem',
                background: '#ECFDF5',
                color: '#065F46',
                border: '1px solid #A7F3D0',
                borderRadius: '9999px',
                fontSize: '0.82rem',
                fontWeight: 700,
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.35rem',
              }}
            >
              <ShieldCheck size={14} /> Assigned Program Faculty
            </span>
          </div>

          {/* Client Tasks Header */}
          <div style={{ marginBottom: '1.25rem' }}>
            <h2 style={{ fontSize: '1.2rem', fontWeight: 800, color: '#111827', margin: '0 0 0.25rem' }}>
              Programme Management &amp; Accountability Tasks
            </h2>
            <p style={{ margin: 0, fontSize: '0.84rem', color: '#6B7280' }}>
              Select any of the 3 transformation modules below to evaluate submissions, manage weekly sprints, or interact on the community feed.
            </p>
          </div>

          {/* 3 Tasks Cards Grid */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
            {/* Task 1: Wheel of Life Assessment */}
            <div
              style={{
                background: '#FFFFFF',
                border: '2px solid #1B4332',
                borderRadius: '16px',
                padding: '1.5rem',
                boxShadow: '0 4px 16px rgba(27, 67, 50, 0.08)',
                cursor: 'pointer',
                transition: 'all 0.2s ease',
              }}
              onClick={() => setActiveTaskView('wheel')}
            >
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
                    className="donezo-org-icon"
                    style={{ width: 50, height: 50, background: '#E8F5E9', borderRadius: '12px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                  >
                    <Compass size={28} color="#1B4332" />
                  </div>
                  <div>
                    <h3 style={{ margin: '0 0 0.25rem 0', fontSize: '1.15rem', fontWeight: 800, color: '#111827' }}>
                      Task 1: Wheel of Life Assessment
                    </h3>
                    <p style={{ margin: 0, fontSize: '0.84rem', color: '#6B7280' }}>
                      8 Dimensions of Personal &amp; Professional Transformation • Baseline Pre, Mid &amp; Post Assessments
                    </p>
                  </div>
                </div>

                <span
                  style={{
                    padding: '0.35rem 0.85rem',
                    background: '#D8F3DC',
                    color: '#1B4332',
                    borderRadius: '9999px',
                    fontSize: '0.8rem',
                    fontWeight: 700,
                  }}
                >
                  ● Active Assessment Task
                </span>
              </div>

              {/* Task Metrics & Divisions */}
              <div className="donezo-org-breakdown" style={{ marginBottom: '1.25rem' }}>
                <div className="donezo-org-breakdown-item">
                  <span>Total Enrolled</span>
                  <strong>{selectedOrg.stats?.totalEmployees || 0}</strong>
                </div>
                <div className="donezo-org-breakdown-item">
                  <span>Senior Managers</span>
                  <strong style={{ color: '#5B21B6' }}>
                    {selectedOrg.stats?.seniorManagers ?? (selectedOrg.stats?.managerial || 0)}
                  </strong>
                </div>
                <div className="donezo-org-breakdown-item">
                  <span>Managers</span>
                  <strong style={{ color: '#3730A3' }}>
                    {selectedOrg.stats?.managers || 0}
                  </strong>
                </div>
                <div className="donezo-org-breakdown-item">
                  <span>Team Lead</span>
                  <strong style={{ color: '#92400E' }}>
                    {selectedOrg.stats?.teamLeads || 0}
                  </strong>
                </div>
                <div className="donezo-org-breakdown-item">
                  <span>Team Members</span>
                  <strong style={{ color: '#065F46' }}>
                    {selectedOrg.stats?.teamMembers || 0}
                  </strong>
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
                  Review baseline evaluations, radar charts, and score trends
                </span>
                <button
                  type="button"
                  className="donezo-btn-primary"
                  onClick={(e) => {
                    e.stopPropagation();
                    setActiveTaskView('wheel');
                  }}
                >
                  Open Evaluation Details →
                </button>
              </div>
            </div>

            {/* Task 2: Group-Wise Weekly Transformation Tasks */}
            <div
              style={{
                background: '#FFFFFF',
                border: '2px solid #2D6A4F',
                borderRadius: '16px',
                padding: '1.5rem',
                boxShadow: '0 4px 16px rgba(45, 106, 79, 0.08)',
                cursor: 'pointer',
                transition: 'all 0.2s ease',
              }}
              onClick={() => setActiveTaskView('weekly')}
            >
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
                    className="donezo-org-icon"
                    style={{ width: 50, height: 50, background: '#EDE9FE', borderRadius: '12px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                  >
                    <Sparkles size={28} color="#5B21B6" />
                  </div>
                  <div>
                    <h3 style={{ margin: '0 0 0.25rem 0', fontSize: '1.15rem', fontWeight: 800, color: '#111827' }}>
                      Task 2: Group-Wise Weekly Tasks &amp; Performance
                    </h3>
                    <p style={{ margin: 0, fontSize: '0.84rem', color: '#6B7280' }}>
                      Weekly 4-Task Sprints configured per tier • Social proof, daily trajectory &amp; submissions, sub-groups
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
                  ● Active Social Accountability
                </span>
              </div>

              {/* Task Metrics & Divisions */}
              <div className="donezo-org-breakdown" style={{ marginBottom: '1.25rem' }}>
                <div className="donezo-org-breakdown-item">
                  <span>Total Participants</span>
                  <strong>{selectedOrg.stats?.totalEmployees || 0}</strong>
                </div>
                <div className="donezo-org-breakdown-item">
                  <span>Senior Managers</span>
                  <strong style={{ color: '#5B21B6' }}>
                    {selectedOrg.stats?.seniorManagers ?? (selectedOrg.stats?.managerial || 0)}
                  </strong>
                </div>
                <div className="donezo-org-breakdown-item">
                  <span>Managers</span>
                  <strong style={{ color: '#3730A3' }}>
                    {selectedOrg.stats?.managers || 0}
                  </strong>
                </div>
                <div className="donezo-org-breakdown-item">
                  <span>Team Lead</span>
                  <strong style={{ color: '#92400E' }}>
                    {selectedOrg.stats?.teamLeads || 0}
                  </strong>
                </div>
                <div className="donezo-org-breakdown-item">
                  <span>Team Members</span>
                  <strong style={{ color: '#065F46' }}>
                    {selectedOrg.stats?.teamMembers || 0}
                  </strong>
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
                  Manage weekly accountability tasks, daily task monitor, and review proof photos
                </span>
                <button
                  type="button"
                  className="donezo-btn-primary"
                  onClick={(e) => {
                    e.stopPropagation();
                    setActiveTaskView('weekly');
                  }}
                >
                  Manage Weekly Tasks &amp; Cohorts →
                </button>
              </div>
            </div>

            {/* Task 3: Community Feed Management */}
            <div
              style={{
                background: '#FFFFFF',
                border: '2px solid #3B82F6',
                borderRadius: '16px',
                padding: '1.5rem',
                boxShadow: '0 4px 16px rgba(59, 130, 246, 0.08)',
                cursor: 'pointer',
                transition: 'all 0.2s ease',
              }}
              onClick={() => setActiveTaskView('feed')}
            >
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
                    className="donezo-org-icon"
                    style={{ width: 50, height: 50, background: '#EFF6FF', borderRadius: '12px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                  >
                    <MessageSquare size={28} color="#2563EB" />
                  </div>
                  <div>
                    <h3 style={{ margin: '0 0 0.25rem 0', fontSize: '1.15rem', fontWeight: 800, color: '#111827' }}>
                      Task 3: Community Feed Management
                    </h3>
                    <p style={{ margin: 0, fontSize: '0.84rem', color: '#6B7280' }}>
                      Publish official announcements, cheer milestone submissions, and moderate division feeds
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
                  Author announcements as Program Faculty with verified badge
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
                  Open Community Feed →
                </button>
              </div>
            </div>
          </div>

          {/* Modals for Task 2 and Task 3 */}
          {activeTaskView === 'weekly' && (
            <WeeklyTasksAdminManager
              organization={selectedOrg}
              isOpen={true}
              onClose={() => setActiveTaskView(null)}
            />
          )}

          {activeTaskView === 'feed' && (
            <AdminFeedManager
              organization={selectedOrg}
              isOpen={true}
              onClose={() => setActiveTaskView(null)}
            />
          )}
        </div>
      ) : (
        /* ── View 3: Organisations List View ── */
        <div>
          <div style={{ marginBottom: '1.75rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.4rem' }}>
              <Sparkles size={24} color="#10B981" />
              <h1 style={{ fontSize: '1.65rem', fontWeight: 800, color: '#111827', margin: 0 }}>
                PUPA Transformation Faculty Portal
              </h1>
            </div>
            <p style={{ margin: 0, color: '#6B7280', fontSize: '0.9rem' }}>
              Assigned Corporate Organizations • Oversee participant transformation cohorts and the 3 programme tasks
            </p>
          </div>

          {/* Search bar */}
          <div style={{ position: 'relative', marginBottom: '1.5rem', maxWidth: '480px' }}>
            <Search size={16} style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', color: '#9CA3AF' }} />
            <input
              type="text"
              placeholder="Search by organisation name, code or industry..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              style={{
                width: '100%',
                padding: '0.7rem 0.85rem 0.7rem 2.4rem',
                borderRadius: '12px',
                border: '1px solid #D1D5DB',
                fontSize: '0.88rem',
                outline: 'none',
                boxSizing: 'border-box',
                background: '#FFFFFF',
              }}
            />
          </div>

          {loading ? (
            <div style={{ textAlign: 'center', padding: '4rem 1rem', color: '#6B7280' }}>
              <div style={{ fontSize: '1.1rem', fontWeight: 600 }}>Loading assigned organisations...</div>
            </div>
          ) : filteredOrgs.length === 0 ? (
            <div
              style={{
                textAlign: 'center',
                padding: '4rem 2rem',
                background: '#FFFFFF',
                borderRadius: '16px',
                border: '1px dashed #D1D5DB',
              }}
            >
              <Building2 size={44} color="#9CA3AF" style={{ marginBottom: '0.75rem' }} />
              <h3 style={{ margin: '0 0 0.4rem', fontSize: '1.15rem', color: '#111827', fontWeight: 700 }}>
                {searchQuery ? 'No matching organisations found' : 'No organisations assigned yet'}
              </h3>
              <p style={{ margin: 0, color: '#6B7280', fontSize: '0.86rem', maxWidth: '420px', marginLeft: 'auto', marginRight: 'auto' }}>
                {searchQuery
                  ? 'Try searching with a different term.'
                  : 'You have not been assigned to any corporate cohorts yet. Please contact the program administrator.'}
              </p>
            </div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(360px, 1fr))', gap: '1.25rem' }}>
              {filteredOrgs.map((org) => (
                <div
                  key={org._id}
                  onClick={() => setSelectedOrg(org)}
                  style={{
                    background: '#FFFFFF',
                    borderRadius: '16px',
                    border: '1px solid #E5E7EB',
                    padding: '1.5rem',
                    boxShadow: '0 2px 8px rgba(0, 0, 0, 0.04)',
                    cursor: 'pointer',
                    transition: 'all 0.2s ease',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.borderColor = '#10B981';
                    e.currentTarget.style.boxShadow = '0 6px 20px rgba(16, 185, 129, 0.12)';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.borderColor = '#E5E7EB';
                    e.currentTarget.style.boxShadow = '0 2px 8px rgba(0, 0, 0, 0.04)';
                  }}
                >
                  <div>
                    {/* Header */}
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1rem' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
                        <div
                          style={{
                            width: 44,
                            height: 44,
                            borderRadius: '12px',
                            background: '#1B4332',
                            color: '#52B788',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontWeight: 800,
                            fontSize: '1rem',
                          }}
                        >
                          {org.code?.slice(0, 2) || 'OR'}
                        </div>
                        <div>
                          <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 800, color: '#111827' }}>
                            {org.name}
                          </h3>
                          <span style={{ fontSize: '0.78rem', color: '#6B7280' }}>
                            Code: <strong>{org.code}</strong> • {org.industry || 'Corporate'}
                          </span>
                        </div>
                      </div>
                      <span
                        style={{
                          fontSize: '0.72rem',
                          fontWeight: 700,
                          padding: '3px 8px',
                          borderRadius: '999px',
                          background: '#ECFDF5',
                          color: '#065F46',
                        }}
                      >
                        Active
                      </span>
                    </div>

                    {/* Participant Stats */}
                    <div
                      style={{
                        background: '#F9FAFB',
                        borderRadius: '10px',
                        padding: '0.75rem 1rem',
                        marginBottom: '1.25rem',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', color: '#374151', fontSize: '0.84rem' }}>
                        <Users size={16} color="#10B981" />
                        <span>Enrolled Participants:</span>
                      </div>
                      <strong style={{ fontSize: '1.05rem', color: '#1B4332' }}>
                        {org.stats?.totalEmployees || 0}
                      </strong>
                    </div>

                    {/* Division Breakdown */}
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem', marginBottom: '1.25rem' }}>
                      <span className="donezo-badge donezo-badge-seniormanagers" style={{ fontSize: '0.7rem' }}>
                        SM: {org.stats?.seniorManagers ?? (org.stats?.managerial || 0)}
                      </span>
                      <span className="donezo-badge donezo-badge-managers" style={{ fontSize: '0.7rem' }}>
                        M: {org.stats?.managers || 0}
                      </span>
                      <span className="donezo-badge donezo-badge-teamlead" style={{ fontSize: '0.7rem' }}>
                        TL: {org.stats?.teamLeads || 0}
                      </span>
                      <span className="donezo-badge donezo-badge-teammembers" style={{ fontSize: '0.7rem' }}>
                        TM: {org.stats?.teamMembers || 0}
                      </span>
                      {getOrgCustomTierBadges(org).map((ct) => (
                        <span
                          key={ct.name}
                          className="donezo-badge"
                          style={{
                            fontSize: '0.7rem',
                            background: '#FEF3C7',
                            color: '#92400E',
                            border: '1px solid #FDE68A',
                          }}
                          title={ct.name}
                        >
                          {ct.abbr}: {ct.count}
                        </span>
                      ))}
                    </div>
                  </div>

                  {/* Footer Action */}
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      paddingTop: '0.85rem',
                      borderTop: '1px solid #F3F4F6',
                    }}
                  >
                    <span style={{ fontSize: '0.78rem', color: '#059669', fontWeight: 600 }}>
                      3 Programme Tasks Available
                    </span>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', color: '#1B4332', fontWeight: 700, fontSize: '0.84rem' }}>
                      <span>Open Cohort</span>
                      <ChevronRight size={16} />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
