import React, { useState, useEffect } from 'react';
import {
  Search,
  Plus,
  FileSpreadsheet,
  Building2,
  Users,
  Compass,
  ArrowRight,
  ArrowLeft,
  Sparkles,
  Menu,
  Settings,
  Trash2,
  ExternalLink,
  ChevronLeft,
  ChevronRight,
  CheckCircle,
  Clock,
  Briefcase,
  MessageSquare,
  RotateCw,
  Download,
} from 'lucide-react';
import AdminPupaSidebar from '../components/AdminPupaSidebar';
import PupaWheelOfLifeSection from '../components/PupaWheelOfLifeSection';
import AddOrganizationModal from '../components/AddOrganizationModal';
import AddEmployeeModal from '../components/AddEmployeeModal';
import BulkImportModal from '../components/BulkImportModal';
import OrganizationDetailDrawer from '../components/OrganizationDetailDrawer';
import EmployeeDetailDrawer from '../components/EmployeeDetailDrawer';
import WeeklyTasksAdminManager from '../components/WeeklyTasksAdminManager';
import AdminFeedManager from '../components/AdminFeedManager';
import GeneralClientsAdminTracker from '../components/GeneralClientsAdminTracker';
import GeneralClientSpaceAdmin from '../components/GeneralClientSpaceAdmin';
import { AdminLoader, SkeletonBox } from '../components/AdminLoadingState';
import pupaApi, { getOrgCustomTierBadges, exportOrgEmployeesToExcel } from '../services/pupaApi';
import '../styles/donezo.css';

export default function AdminPupaLayout() {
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
            The PUPA Admin Panel is optimized for larger displays to ensure accuracy and full access to management tools. Mobile view is not supported. Please open this page on a desktop or personal computer.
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

  const [activeSection, setActiveSection] = useState('dashboard'); // 'dashboard' | 'organisations' | 'employees' | 'org-tasks' | 'org-wheel-of-life'
  const [organizations, setOrganizations] = useState([]);
  const [selectedOrgId, setSelectedOrgId] = useState('');
  const [employees, setEmployees] = useState([]);
  const [empPage, setEmpPage] = useState(1);
  const [empLimit, setEmpLimit] = useState(15);
  const [empTotal, setEmpTotal] = useState(0);
  const [empTotalPages, setEmpTotalPages] = useState(1);
  const [loadingEmployees, setLoadingEmployees] = useState(true);

  const [selectedDivision, setSelectedDivision] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [orgSearchQuery, setOrgSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);

  // Mobile sidebar state
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  // Modals & Drawers state
  const [showAddOrg, setShowAddOrg] = useState(false);
  const [showAddEmp, setShowAddEmp] = useState(false);
  const [showBulkImport, setShowBulkImport] = useState(false);

  // Right-side Drawer states
  const [selectedSettingOrg, setSelectedSettingOrg] = useState(null);
  const [selectedEmployeeForDrawer, setSelectedEmployeeForDrawer] = useState(null);

  // Organisation Tasks & Wheel view states
  const [selectedOrgForTasks, setSelectedOrgForTasks] = useState(null);
  const [selectedOrgForWeeklyTasks, setSelectedOrgForWeeklyTasks] = useState(null);
  const [selectedOrgForFeed, setSelectedOrgForFeed] = useState(null);
  const [selectedOrgForGeneralTracker, setSelectedOrgForGeneralTracker] = useState(null);
  const [selectedOrgForClientSpace, setSelectedOrgForClientSpace] = useState(null);
  const [exportingOrgId, setExportingOrgId] = useState(null);

  const handleExportOrgEmployees = async (org) => {
    if (!org?._id || exportingOrgId) return;
    try {
      setExportingOrgId(org._id);
      await exportOrgEmployeesToExcel(org);
    } catch (err) {
      console.error('Error exporting  employees to Excel:', err);
      alert(err.message || 'Failed to export employees to Excel');
    } finally {
      setExportingOrgId(null);
    }
  };

  useEffect(() => {
    loadOrganizations();
  }, []);

  useEffect(() => {
    setEmpPage(1);
    loadEmployees(1);
  }, [selectedOrgId, selectedDivision, searchQuery]);

  const loadOrganizations = async () => {
    try {
      setLoading(true);
      const res = await pupaApi.getOrganizations();
      if (res.data?.success) {
        setOrganizations(res.data.organizations);
        if (res.data.organizations.length > 0 && !selectedOrgId) {
          setSelectedOrgId(res.data.organizations[0]._id);
        }
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const loadEmployees = async (pageToLoad = empPage) => {
    try {
      setLoadingEmployees(true);
      const params = {
        page: pageToLoad,
        limit: empLimit,
      };
      if (selectedOrgId) params.organizationId = selectedOrgId;
      if (selectedDivision) params.division = selectedDivision;
      if (searchQuery) params.search = searchQuery;

      const res = await pupaApi.getEmployees(params);
      if (res.data?.success) {
        setEmployees(res.data.employees || []);
        setEmpTotal(res.data.total ?? res.data.employees?.length ?? 0);
        setEmpTotalPages(res.data.totalPages || 1);
        setEmpPage(res.data.page || pageToLoad);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingEmployees(false);
    }
  };

  const totalEmployeesCount = organizations.reduce((acc, o) => acc + (o.stats?.totalEmployees || 0), 0);
  const totalEvaluationsCount = organizations.reduce((acc, o) => acc + (o.stats?.evaluationsCount || 0), 0);
  const activeOrg = organizations.find((o) => o._id === selectedOrgId);

  const filteredOrganizations = organizations.filter((org) => {
    if (!orgSearchQuery) return true;
    const q = orgSearchQuery.toLowerCase();
    return (
      org.name?.toLowerCase().includes(q) ||
      org.code?.toLowerCase().includes(q) ||
      org.industry?.toLowerCase().includes(q) ||
      org.contactPerson?.name?.toLowerCase().includes(q)
    );
  });

  return (
    <div className="donezo-app-layout">
      {/* 1. Standalone Sidebar */}
      <AdminPupaSidebar
        activeSection={
          activeSection === 'org-tasks' || activeSection === 'org-wheel-of-life'
            ? 'organisations'
            : activeSection
        }
        onSelectSection={(sec) => {
          setActiveSection(sec);
          setMobileSidebarOpen(false);
        }}
        mobileOpen={mobileSidebarOpen}
        onCloseMobile={() => setMobileSidebarOpen(false)}
      />

      {/* 2. Main Content Area */}
      <div className="donezo-main">
        {/* Mobile top bar (only visible on mobile screens <= 768px) */}
        <div className="donezo-mobile-bar">
          <button
            type="button"
            className="donezo-hamburger-btn"
            onClick={() => setMobileSidebarOpen(true)}
            aria-label="Open navigation menu"
          >
            <Menu size={22} />
          </button>
          <span style={{ fontWeight: 900, fontSize: '1.05rem', letterSpacing: '0.02em', color: '#1B4332' }}>
            {(() => {
              try {
                const stored = JSON.parse(localStorage.getItem('user') || '{}');
                return (stored?.name || '').trim() || 'Admin';
              } catch {
                return 'Admin';
              }
            })()}
          </span>
          <div style={{ width: 24 }} />
        </div>

        {/* Content Body */}
        <div className="donezo-content-body">
          {/* ════════════ SECTION 1: DASHBOARD OVERVIEW ════════════ */}
          {activeSection === 'dashboard' && (
            <div>
              <div style={{ marginBottom: '2rem' }}>
                <h1 style={{ fontSize: '1.75rem', fontWeight: 800, color: '#111827', margin: '0 0 0.4rem 0' }}>
                  Transformation Dashboard
                </h1>
                <p style={{ margin: 0, color: '#6B7280', fontSize: '0.9rem' }}>
                  Corporate Personal &amp; Professional Transformation Programme
                </p>
              </div>

              {/* Metrics Grid */}
              <div className="donezo-metrics-grid">
                <div className="donezo-card-highlight">
                  <div>
                    <span className="metric-title">Total Participants</span>
                    <div className="metric-value">
                      {loading ? <SkeletonBox width="78px" height="34px" variant="dark" /> : totalEmployeesCount}
                    </div>
                  </div>
                  <span className="metric-badge">Enrolled in Transformation</span>
                </div>

                <div className="donezo-metric-card">
                  <span className="metric-title">Active programs</span>
                  <div className="metric-value">
                    {loading ? <SkeletonBox width="64px" height="34px" /> : organizations.length}
                  </div>
                  <span className="metric-sub">Enterprise Corporate Clients</span>
                </div>

                <div className="donezo-metric-card">
                  <span className="metric-title">Completed Evaluations</span>
                  <div className="metric-value">
                    {loading ? <SkeletonBox width="72px" height="34px" /> : totalEvaluationsCount}
                  </div>
                  <span className="metric-sub">Across All Phases</span>
                </div>
              </div>

              {/* Quick Navigation Panels */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
                  gap: '1.25rem',
                  marginTop: '1.5rem',
                }}
              >
                <div
                  className="donezo-panel"
                  style={{ cursor: 'pointer', transition: 'all 0.2s ease' }}
                  onClick={() => setActiveSection('organisations')}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '0.75rem' }}>
                    <div className="donezo-org-icon" style={{ width: 44, height: 44, background: '#E8F5E9' }}>
                      <Building2 size={24} color="#1B4332" />
                    </div>
                    <div>
                      <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 700, color: '#111827' }}>
                        Manage Programs
                      </h3>

                    </div>
                  </div>
                  <p style={{ fontSize: '0.85rem', color: '#4B5563', margin: '0 0 1rem' }}>
                    View division breakdowns, settings, and open Wheel of Life tasks for each client.
                  </p>
                  <span style={{ fontSize: '0.85rem', fontWeight: 700, color: '#1B4332', display: 'flex', alignItems: 'center', gap: 6 }}>
                    Open Organisations List <ArrowRight size={16} />
                  </span>
                </div>

                <div
                  className="donezo-panel"
                  style={{ cursor: 'pointer', transition: 'all 0.2s ease' }}
                  onClick={() => setActiveSection('employees')}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '0.75rem' }}>
                    <div className="donezo-org-icon" style={{ width: 44, height: 44, background: '#E8F5E9' }}>
                      <Users size={24} color="#1B4332" />
                    </div>
                    <div>
                      <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 700, color: '#111827' }}>
                        Client Directory
                      </h3>
                      <p style={{ margin: 0, fontSize: '0.82rem', color: '#6B7280' }}>
                        {loading ? <SkeletonBox width="110px" height="14px" radius="5px" /> : `${totalEmployeesCount} Total Participants`}
                      </p>
                    </div>
                  </div>
                  <p style={{ fontSize: '0.85rem', color: '#4B5563', margin: '0 0 1rem' }}>
                    Inspect participant details, reset passwords, deactivate, or delete accounts.
                  </p>
                  <span style={{ fontSize: '0.85rem', fontWeight: 700, color: '#1B4332', display: 'flex', alignItems: 'center', gap: 6 }}>
                    View All Clients <ArrowRight size={16} />
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* ════════════ SECTION 2: ORGANISATIONS LIST / TABLE ════════════ */}
          {activeSection === 'organisations' && (
            <section className="donezo-panel">
              <div className="donezo-panel-header" style={{ flexWrap: 'wrap', gap: '1rem' }}>
                <div>
                  <h2 className="donezo-panel-title">Programs</h2>
                  <p className="donezo-panel-subtitle">
                    Select an Program to view its tasks , or click settings to manage client details.
                  </p>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
                  <div className="donezo-search-wrapper" style={{ width: '260px' }}>
                    <Search size={16} className="donezo-search-icon" />
                    <input
                      type="text"
                      className="donezo-search-input"
                      placeholder="Search organisation or code..."
                      value={orgSearchQuery}
                      onChange={(e) => setOrgSearchQuery(e.target.value)}
                    />
                  </div>

                  {/* Create Organisation button (commented out for now)
                  <button
                    type="button"
                    className="donezo-btn-primary"
                    onClick={() => setShowAddOrg(true)}
                  >
                    <Plus size={16} /> Add Organisation
                  </button>
                  */}
                </div>
              </div>

              {/* Table / List View */}
              <div style={{ overflowX: 'auto', marginTop: '1rem' }}>
                <table className="donezo-table">
                  <thead>
                    <tr>
                      <th>Organisation</th>
                      <th>Industry</th>
                      <th>Contact Person</th>
                      <th>Division Breakdown</th>
                      <th>Total Enrolled</th>
                      <th style={{ textAlign: 'right' }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {loading ? (
                      <tr>
                        <td colSpan={6} style={{ padding: 0 }}>
                          <AdminLoader label="Loading programs..." minHeight="180px" />
                        </td>
                      </tr>
                    ) : filteredOrganizations.length === 0 ? (
                      <tr>
                        <td colSpan={6} style={{ textAlign: 'center', padding: '3rem', color: '#9CA3AF' }}>
                          No programs found.
                        </td>
                      </tr>
                    ) : (
                      filteredOrganizations.map((org) => (
                        <tr
                          key={org._id}
                          style={{ cursor: 'pointer' }}
                          onClick={() => {
                            setSelectedOrgForTasks(org);
                            setActiveSection('org-tasks');
                          }}
                        >
                          <td>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
                              <div
                                className="donezo-org-icon"
                                style={{ width: 38, height: 38, fontSize: '0.85rem', flexShrink: 0 }}
                              >
                                {org.code ? org.code.slice(0, 2) : 'OR'}
                              </div>
                              <div>
                                <strong style={{ color: '#111827', fontSize: '0.92rem' }}>{org.name}</strong>
                                <div style={{ fontSize: '0.75rem', color: '#6B7280', display: 'flex', alignItems: 'center', gap: '4px' }}>
                                  <span>Code: <strong>{org.code}</strong></span>
                                  {org.assignedFaculty?.length > 0 && (
                                    <span style={{ color: '#059669', fontWeight: 600 }}>
                                      • {org.assignedFaculty.length} Faculty
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>
                          </td>
                          <td style={{ fontSize: '0.85rem', color: '#4B5563' }}>
                            {org.industry || 'General Corporate'}
                          </td>
                          <td>
                            {org.contactPerson?.name ? (
                              <div style={{ fontSize: '0.82rem' }}>
                                <strong>{org.contactPerson.name}</strong>
                                <div style={{ color: '#6B7280', fontSize: '0.75rem' }}>
                                  {org.contactPerson.email || org.contactPerson.phone || '—'}
                                </div>
                              </div>
                            ) : (
                              <span style={{ color: '#9CA3AF', fontSize: '0.82rem' }}>—</span>
                            )}
                          </td>
                          <td>
                            {org.organizationType === 'general_clients' ? (
                              <span
                                className="donezo-badge"
                                style={{
                                  fontSize: '0.72rem',
                                  padding: '3px 9px',
                                  background: '#CCFBF1',
                                  color: '#0F766E',
                                  border: '1px solid #99F6E4',
                                  fontWeight: 700,
                                }}
                              >
                                General Clients • Private 1-on-1
                              </span>
                            ) : (
                              <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap' }}>
                                <span
                                  className="donezo-badge donezo-badge-seniormanagers"
                                  style={{ fontSize: '0.7rem', padding: '2px 6px' }}
                                  title="Senior managers"
                                >
                                  SM: {org.stats?.seniorManagers ?? (org.stats?.managerial || 0)}
                                </span>
                                <span
                                  className="donezo-badge donezo-badge-managers"
                                  style={{ fontSize: '0.7rem', padding: '2px 6px' }}
                                  title="Managers"
                                >
                                  M: {org.stats?.managers || 0}
                                </span>
                                <span
                                  className="donezo-badge donezo-badge-teamlead"
                                  style={{ fontSize: '0.7rem', padding: '2px 6px' }}
                                  title="Team lead"
                                >
                                  TL: {org.stats?.teamLeads || 0}
                                </span>
                                <span
                                  className="donezo-badge donezo-badge-teammembers"
                                  style={{ fontSize: '0.7rem', padding: '2px 6px' }}
                                  title="Team members"
                                >
                                  TM: {org.stats?.teamMembers || 0}
                                </span>
                                {getOrgCustomTierBadges(org).map((ct) => (
                                  <span
                                    key={ct.name}
                                    className="donezo-badge"
                                    style={{
                                      fontSize: '0.7rem',
                                      padding: '2px 6px',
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
                            )}
                          </td>
                          <td>
                            <span style={{ fontWeight: 700, color: '#1B4332', fontSize: '0.9rem' }}>
                              {org.stats?.totalEmployees || 0}
                            </span>{' '}
                            <span style={{ fontSize: '0.75rem', color: '#6B7280' }}>participants</span>
                          </td>
                          <td style={{ textAlign: 'right' }}>
                            <div
                              style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem' }}
                              onClick={(e) => e.stopPropagation()}
                            >
                              <button
                                type="button"
                                className="donezo-btn-primary"
                                style={{ padding: '0.4rem 0.9rem', fontSize: '0.82rem', borderRadius: '8px' }}
                                onClick={() => {
                                  setSelectedOrgForTasks(org);
                                  setSelectedOrgId(org._id);
                                  setActiveSection('org-tasks');
                                }}
                              >
                                View
                              </button>
                              <button
                                type="button"
                                style={{
                                  background: '#F3F4F6',
                                  color: '#374151',
                                  border: '1px solid #D1D5DB',
                                  padding: '0.4rem 0.6rem',
                                  borderRadius: '8px',
                                  cursor: 'pointer',
                                }}
                                title="Organisation Settings & Administration"
                                onClick={() => setSelectedSettingOrg(org)}
                              >
                                <Settings size={15} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {/* ════════════ SECTION 3: ORGANISATION TASKS (SHOWS WHEEL OF LIFE CARD) ════════════ */}
          {activeSection === 'org-tasks' && selectedOrgForTasks && (
            <div>
              {/* Top Navigation Bar with Back Button & Client Overview */}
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
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                  <button
                    type="button"
                    className="donezo-btn-secondary"
                    onClick={() => setActiveSection('organisations')}
                    style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}
                  >
                    <ArrowLeft size={16} /> Back to Organisations
                  </button>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
                    <div className="donezo-org-icon" style={{ width: 44, height: 44 }}>
                      {selectedOrgForTasks.code?.slice(0, 2) || 'OR'}
                    </div>
                    <div>
                      <h1 style={{ fontSize: '1.4rem', fontWeight: 800, margin: '0 0 0.2rem', color: '#111827' }}>
                        {selectedOrgForTasks.name}
                      </h1>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.82rem', color: '#6B7280' }}>
                        <span>Code: <strong>{selectedOrgForTasks.code}</strong></span>
                        <span>•</span>
                        <span>{selectedOrgForTasks.industry || 'Corporate'}</span>
                        <span>•</span>
                        <span><strong>{selectedOrgForTasks.stats?.totalEmployees || 0}</strong> Enrolled Participants</span>
                      </div>
                    </div>
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
                  {selectedOrgForTasks.organizationType === 'general_clients' && (
                    <button
                      type="button"
                      className="donezo-btn-primary"
                      onClick={() => {
                        setSelectedOrgId(selectedOrgForTasks._id);
                        setShowAddEmp(true);
                      }}
                      style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}
                    >
                      <Plus size={15} /> Add Client
                    </button>
                  )}

                  <button
                    type="button"
                    className="donezo-btn-secondary"
                    disabled={exportingOrgId === selectedOrgForTasks._id}
                    onClick={() => handleExportOrgEmployees(selectedOrgForTasks)}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.4rem',
                      background: '#ECFDF5',
                      color: '#1B4332',
                      borderColor: '#A7F3D0',
                      fontWeight: 600,
                    }}
                  >
                    <Download size={15} />{' '}
                    {exportingOrgId === selectedOrgForTasks._id
                      ? 'Exporting Excel...'
                      : 'Export Employee List (.xlsx)'}
                  </button>

                  <button
                    type="button"
                    className="donezo-btn-secondary"
                    onClick={() => setSelectedSettingOrg(selectedOrgForTasks)}
                    style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}
                  >
                    <Settings size={15} /> Client Settings
                  </button>
                </div>
              </div>

              {/* Tasks List Section */}
              <section className="donezo-panel">
                <div className="donezo-panel-header" style={{ marginBottom: '1.5rem' }}>
                  <div>
                    <h2 className="donezo-panel-title">Client Programme Tasks</h2>
                    <p className="donezo-panel-subtitle">
                      Active accountability tasks and evaluation checkpoints configured for {selectedOrgForTasks.name}
                    </p>
                  </div>
                </div>

                {/* Task 1: Wheel of Life Assessment Card */}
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
                  onClick={() => {
                    setSelectedOrgId(selectedOrgForTasks._id);
                    setActiveSection('org-wheel-of-life');
                  }}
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
                        style={{ width: 50, height: 50, background: '#E8F5E9' }}
                      >
                        <Compass size={28} color="#1B4332" />
                      </div>
                      <div>
                        <h3 style={{ margin: '0 0 0.25rem 0', fontSize: '1.2rem', fontWeight: 800, color: '#111827' }}>
                          Wheel of Life Assessment
                        </h3>
                        <p style={{ margin: 0, fontSize: '0.85rem', color: '#6B7280' }}>
                          {selectedOrgForTasks.organizationType === 'general_clients'
                            ? '8 Dimensions of Personal & Professional Transformation • Monthly Pre & Post Assessments'
                            : '8 Dimensions of Personal & Professional Transformation • Baseline Pre, Mid & Post Assessments'}
                        </p>
                      </div>
                    </div>

                    <span
                      style={{
                        padding: '0.4rem 0.85rem',
                        background: '#D8F3DC',
                        color: '#1B4332',
                        borderRadius: '9999px',
                        fontSize: '0.82rem',
                        fontWeight: 700,
                      }}
                    >
                      ● Active Assessment Task
                    </span>
                  </div>

                  {/* Task Metrics & Divisions */}
                  <div className="donezo-org-breakdown" style={{ marginBottom: '1.5rem' }}>
                    <div className="donezo-org-breakdown-item">
                      <span>{selectedOrgForTasks.organizationType === 'general_clients' ? 'Total Enrolled Clients' : 'Total Enrolled'}</span>
                      <strong>{selectedOrgForTasks.stats?.totalEmployees || 0}</strong>
                    </div>
                    {selectedOrgForTasks.organizationType !== 'general_clients' && (
                      <>
                        <div className="donezo-org-breakdown-item">
                          <span>Senior Managers</span>
                          <strong style={{ color: '#5B21B6' }}>
                            {selectedOrgForTasks.stats?.seniorManagers ?? (selectedOrgForTasks.stats?.managerial || 0)}
                          </strong>
                        </div>
                        <div className="donezo-org-breakdown-item">
                          <span>Managers</span>
                          <strong style={{ color: '#3730A3' }}>
                            {selectedOrgForTasks.stats?.managers || 0}
                          </strong>
                        </div>
                        <div className="donezo-org-breakdown-item">
                          <span>Team Lead</span>
                          <strong style={{ color: '#92400E' }}>
                            {selectedOrgForTasks.stats?.teamLeads || 0}
                          </strong>
                        </div>
                        <div className="donezo-org-breakdown-item">
                          <span>Team Members</span>
                          <strong style={{ color: '#065F46' }}>
                            {selectedOrgForTasks.stats?.teamMembers || 0}
                          </strong>
                        </div>
                        {getOrgCustomTierBadges(selectedOrgForTasks).map((ct) => (
                          <div key={ct.name} className="donezo-org-breakdown-item">
                            <span>{ct.name}</span>
                            <strong style={{ color: '#B45309' }}>{ct.count}</strong>
                          </div>
                        ))}
                      </>
                    )}
                  </div>

                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      paddingTop: '1rem',
                      borderTop: '1px solid #F3F4F6',
                    }}
                  >
                    <span style={{ fontSize: '0.85rem', color: '#6B7280' }}>
                      Publishing controls, marks import/export, and radar charts
                    </span>
                    <button
                      type="button"
                      className="donezo-btn-primary"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedOrgId(selectedOrgForTasks._id);
                        setActiveSection('org-wheel-of-life');
                      }}
                    >
                      Open Evaluation Details →
                    </button>
                  </div>
                </div>

                {/* Task 2: Daily Tasks & 30-Day Growth (General Clients) OR Group-Wise Weekly Tasks (Corporate) */}
                {selectedOrgForTasks.organizationType === 'general_clients' ? (
                  <div
                    style={{
                      background: '#FFFFFF',
                      border: '2px solid #0F766E',
                      borderRadius: '16px',
                      padding: '1.5rem',
                      boxShadow: '0 4px 16px rgba(15, 118, 110, 0.08)',
                      cursor: 'pointer',
                      transition: 'all 0.2s ease',
                      marginTop: '1.5rem',
                    }}
                    onClick={() => setSelectedOrgForGeneralTracker(selectedOrgForTasks)}
                  >
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'flex-start',
                        marginBottom: '1.1rem',
                        flexWrap: 'wrap',
                        gap: '0.75rem',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                        <div className="donezo-org-icon" style={{ width: 50, height: 50, background: '#CCFBF1' }}>
                          <Sparkles size={28} color="#0F766E" />
                        </div>
                        <div>
                          <h3 style={{ margin: '0 0 0.25rem 0', fontSize: '1.2rem', fontWeight: 800, color: '#111827' }}>
                            Daily Tasks &amp; 30-Day Habit Growth
                          </h3>
                          <p style={{ margin: 0, fontSize: '0.85rem', color: '#6B7280' }}>
                            Select any client to inspect their 1–10 scored daily tasks, category averages &amp; 30-day growth graphs (no leaderboard)
                          </p>
                        </div>
                      </div>

                      <span
                        style={{
                          padding: '0.4rem 0.85rem',
                          background: '#CCFBF1',
                          color: '#0F766E',
                          borderRadius: '9999px',
                          fontSize: '0.82rem',
                          fontWeight: 700,
                        }}
                      >
                        ● Individual Habit Metrics
                      </span>
                    </div>

                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        paddingTop: '1rem',
                        borderTop: '1px solid #F3F4F6',
                        flexWrap: 'wrap',
                        gap: '10px',
                      }}
                    >
                      <span style={{ fontSize: '0.85rem', color: '#6B7280' }}>
                        <strong>{selectedOrgForTasks.stats?.totalEmployees || 0}</strong> enrolled clients • Personal, Professional &amp; custom client tasks
                      </span>
                      <button
                        type="button"
                        className="donezo-btn-primary"
                        style={{ background: '#0F766E', borderColor: '#0F766E' }}
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedOrgForGeneralTracker(selectedOrgForTasks);
                        }}
                      >
                        Select Client &amp; View Growth →
                      </button>
                    </div>
                  </div>
                ) : (
                  <div
                    style={{
                      background: '#FFFFFF',
                      border: '2px solid #2D6A4F',
                      borderRadius: '16px',
                      padding: '1.5rem',
                      boxShadow: '0 4px 16px rgba(45, 106, 79, 0.08)',
                      cursor: 'pointer',
                      transition: 'all 0.2s ease',
                      marginTop: '1.5rem',
                    }}
                    onClick={() => setSelectedOrgForWeeklyTasks(selectedOrgForTasks)}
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
                          style={{ width: 50, height: 50, background: '#E8F5E9' }}
                        >
                          <Sparkles size={28} color="#2D6A4F" />
                        </div>
                        <div>
                          <h3 style={{ margin: '0 0 0.25rem 0', fontSize: '1.2rem', fontWeight: 800, color: '#111827' }}>
                            Group-Wise Weekly Tasks &amp; Performance
                          </h3>
                          <p style={{ margin: 0, fontSize: '0.85rem', color: '#6B7280' }}>
                            Weekly 4-Task Sprints configured per tier • Social proof, streaks, LinkedIn threads &amp; cohorts
                          </p>
                        </div>
                      </div>

                      <span
                        style={{
                          padding: '0.4rem 0.85rem',
                          background: '#EDE9FE',
                          color: '#5B21B6',
                          borderRadius: '9999px',
                          fontSize: '0.82rem',
                          fontWeight: 700,
                        }}
                      >
                        ● Active Social Accountability
                      </span>
                    </div>

                    {/* Task Metrics & Divisions */}
                    <div className="donezo-org-breakdown" style={{ marginBottom: '1.5rem' }}>
                      <div className="donezo-org-breakdown-item">
                        <span>Total Participants</span>
                        <strong>{selectedOrgForTasks.stats?.totalEmployees || 0}</strong>
                      </div>
                      <div className="donezo-org-breakdown-item">
                        <span>Senior Managers</span>
                        <strong style={{ color: '#5B21B6' }}>
                          {selectedOrgForTasks.stats?.seniorManagers ?? (selectedOrgForTasks.stats?.managerial || 0)}
                        </strong>
                      </div>
                      <div className="donezo-org-breakdown-item">
                        <span>Managers</span>
                        <strong style={{ color: '#3730A3' }}>
                          {selectedOrgForTasks.stats?.managers || 0}
                        </strong>
                      </div>
                      <div className="donezo-org-breakdown-item">
                        <span>Team Lead</span>
                        <strong style={{ color: '#92400E' }}>
                          {selectedOrgForTasks.stats?.teamLeads || 0}
                        </strong>
                      </div>
                      <div className="donezo-org-breakdown-item">
                        <span>Team Members</span>
                        <strong style={{ color: '#065F46' }}>
                          {selectedOrgForTasks.stats?.teamMembers || 0}
                        </strong>
                      </div>
                      {getOrgCustomTierBadges(selectedOrgForTasks).map((ct) => (
                        <div key={ct.name} className="donezo-org-breakdown-item">
                          <span>{ct.name}</span>
                          <strong style={{ color: '#B45309' }}>{ct.count}</strong>
                        </div>
                      ))}
                    </div>

                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        paddingTop: '1rem',
                        borderTop: '1px solid #F3F4F6',
                      }}
                    >
                      <span style={{ fontSize: '0.85rem', color: '#6B7280' }}>
                        Configure 4 dynamic tasks (LinkedIn URLs, Selfie photos, Reflections), sub-groups &amp; cadence
                      </span>
                      <button
                        type="button"
                        className="donezo-btn-primary"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedOrgForWeeklyTasks(selectedOrgForTasks);
                        }}
                      >
                        Manage Weekly Tasks &amp; Cohorts →
                      </button>
                    </div>
                  </div>
                )}

                {/* Task 3: Client Space (General Clients) OR Community Feed Management (Corporate) */}
                {selectedOrgForTasks.organizationType === 'general_clients' ? (
                  <div
                    style={{
                      background: '#FFFFFF',
                      border: '2px solid #2563EB',
                      borderRadius: '16px',
                      padding: '1.5rem',
                      boxShadow: '0 4px 16px rgba(37, 99, 235, 0.08)',
                      cursor: 'pointer',
                      transition: 'all 0.2s ease',
                      marginTop: '1.5rem',
                    }}
                    onClick={() => setSelectedOrgForClientSpace(selectedOrgForTasks)}
                  >
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'flex-start',
                        marginBottom: '1.1rem',
                        flexWrap: 'wrap',
                        gap: '0.75rem',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                        <div className="donezo-org-icon" style={{ width: 50, height: 50, background: '#EFF6FF' }}>
                          <MessageSquare size={28} color="#2563EB" />
                        </div>
                        <div>
                          <h3 style={{ margin: '0 0 0.25rem 0', fontSize: '1.2rem', fontWeight: 800, color: '#111827' }}>
                            Client Space
                          </h3>
                          <p style={{ margin: 0, fontSize: '0.85rem', color: '#6B7280' }}>
                            Select a client to view &amp; post in the private feed conversation between Admin and that client
                          </p>
                        </div>
                      </div>

                      <span
                        style={{
                          padding: '0.4rem 0.85rem',
                          background: '#DBEAFE',
                          color: '#1D4ED8',
                          borderRadius: '9999px',
                          fontSize: '0.82rem',
                          fontWeight: 700,
                        }}
                      >
                        ● Private 1-on-1 Space
                      </span>
                    </div>

                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        paddingTop: '1rem',
                        borderTop: '1px solid #F3F4F6',
                        flexWrap: 'wrap',
                        gap: '10px',
                      }}
                    >
                      <span style={{ fontSize: '0.85rem', color: '#6B7280' }}>
                        Direct coaching posts, pinned notices, replies &amp; optional broadcast notices to all clients
                      </span>
                      <button
                        type="button"
                        className="donezo-btn-primary"
                        style={{ background: '#2563EB', borderColor: '#2563EB' }}
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedOrgForClientSpace(selectedOrgForTasks);
                        }}
                      >
                        Open Client Space →
                      </button>
                    </div>
                  </div>
                ) : (
                  <div
                    style={{
                      background: '#FFFFFF',
                      border: '2px solid #3B82F6',
                      borderRadius: '16px',
                      padding: '1.5rem',
                      boxShadow: '0 4px 16px rgba(59, 130, 246, 0.08)',
                      cursor: 'pointer',
                      transition: 'all 0.2s ease',
                      marginTop: '1.5rem',
                    }}
                    onClick={() => setSelectedOrgForFeed(selectedOrgForTasks)}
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
                          style={{ width: 50, height: 50, background: '#EFF6FF' }}
                        >
                          <MessageSquare size={28} color="#2563EB" />
                        </div>
                        <div>
                          <h3 style={{ margin: '0 0 0.25rem 0', fontSize: '1.2rem', fontWeight: 800, color: '#111827' }}>
                            Community Feed &amp; Recognition
                          </h3>
                          <p style={{ margin: 0, fontSize: '0.85rem', color: '#6B7280' }}>
                            Employee homepage social feeds • Coordinator announcements, milestones, wins &amp; discussions
                          </p>
                        </div>
                      </div>

                      <span
                        style={{
                          padding: '0.4rem 0.85rem',
                          background: '#DBEAFE',
                          color: '#1D4ED8',
                          borderRadius: '9999px',
                          fontSize: '0.82rem',
                          fontWeight: 700,
                        }}
                      >
                        ● Active Community Feed
                      </span>
                    </div>

                    {/* Task Metrics & Divisions */}
                    <div className="donezo-org-breakdown" style={{ marginBottom: '1.5rem' }}>
                      <div className="donezo-org-breakdown-item">
                        <span>{selectedOrgForTasks.organizationType === 'general_clients' ? 'Total Enrolled Clients' : 'Total Enrolled'}</span>
                        <strong>{selectedOrgForTasks.stats?.totalEmployees || 0}</strong>
                      </div>
                      {selectedOrgForTasks.organizationType !== 'general_clients' && (
                        <>
                          <div className="donezo-org-breakdown-item">
                            <span>Senior Managers</span>
                            <strong style={{ color: '#5B21B6' }}>
                              {selectedOrgForTasks.stats?.seniorManagers ?? (selectedOrgForTasks.stats?.managerial || 0)}
                            </strong>
                          </div>
                          <div className="donezo-org-breakdown-item">
                            <span>Managers</span>
                            <strong style={{ color: '#3730A3' }}>
                              {selectedOrgForTasks.stats?.managers || 0}
                            </strong>
                          </div>
                          <div className="donezo-org-breakdown-item">
                            <span>Team Lead</span>
                            <strong style={{ color: '#92400E' }}>
                              {selectedOrgForTasks.stats?.teamLeads || 0}
                            </strong>
                          </div>
                          <div className="donezo-org-breakdown-item">
                            <span>Team Members</span>
                            <strong style={{ color: '#065F46' }}>
                              {selectedOrgForTasks.stats?.teamMembers || 0}
                            </strong>
                          </div>
                          {getOrgCustomTierBadges(selectedOrgForTasks).map((ct) => (
                            <div key={ct.name} className="donezo-org-breakdown-item">
                              <span>{ct.name}</span>
                              <strong style={{ color: '#B45309' }}>{ct.count}</strong>
                            </div>
                          ))}
                        </>
                      )}
                    </div>

                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        paddingTop: '1rem',
                        borderTop: '1px solid #F3F4F6',
                        flexWrap: 'wrap',
                        gap: '10px',
                      }}
                    >
                      <span style={{ fontSize: '0.85rem', color: '#6B7280' }}>
                        Publish official updates as Program Coordinator, filter feeds across the 4 employee types &amp; cohorts
                      </span>
                      <button
                        type="button"
                        className="donezo-btn-primary"
                        style={{ background: '#2563EB', borderColor: '#2563EB' }}
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedOrgForFeed(selectedOrgForTasks);
                        }}
                      >
                        Open Feed Management →
                      </button>
                    </div>
                  </div>
                )}
              </section>
            </div>
          )}

          {/* ════════════ SECTION 4: WHEEL OF LIFE ASSESSMENT DETAILS DASHBOARD ════════════ */}
          {activeSection === 'org-wheel-of-life' && (
            <div>
              {/* Top Navigation Bar with Back to Tasks Button */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  marginBottom: '1.5rem',
                  flexWrap: 'wrap',
                  gap: '1rem',
                  background: '#FFFFFF',
                  padding: '1.25rem 1.5rem',
                  borderRadius: '16px',
                  border: '1px solid #E5E7EB',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                  <button
                    type="button"
                    className="donezo-btn-secondary"
                    onClick={() => setActiveSection('org-tasks')}
                    style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}
                  >
                    <ArrowLeft size={16} /> Back to Tasks
                  </button>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
                    <div className="donezo-org-icon" style={{ width: 44, height: 44 }}>
                      {selectedOrgForTasks?.code?.slice(0, 2) || 'OR'}
                    </div>
                    <div>
                      <div style={{ fontSize: '0.78rem', color: '#6B7280', fontWeight: 600 }}>
                        {selectedOrgForTasks?.name || 'Organisation'} / Tasks
                      </div>
                      <h1 style={{ fontSize: '1.35rem', fontWeight: 800, margin: 0, color: '#111827' }}>
                        Wheel of Life Assessment Dashboard
                      </h1>
                    </div>
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
                  {selectedOrgForTasks.organizationType === 'general_clients' && (
                    <button
                      type="button"
                      className="donezo-btn-primary"
                      onClick={() => {
                        setSelectedOrgId(selectedOrgForTasks._id);
                        setShowAddEmp(true);
                      }}
                      style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}
                    >
                      <Plus size={15} /> Add Client
                    </button>
                  )}

                  <button
                    type="button"
                    className="donezo-btn-secondary"
                    disabled={exportingOrgId === selectedOrgForTasks._id}
                    onClick={() => handleExportOrgEmployees(selectedOrgForTasks)}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.4rem',
                      background: '#ECFDF5',
                      color: '#1B4332',
                      borderColor: '#A7F3D0',
                      fontWeight: 600,
                    }}
                  >
                    <Download size={15} />{' '}
                    {exportingOrgId === selectedOrgForTasks._id
                      ? 'Exporting Excel...'
                      : 'Export Employee List (.xlsx)'}
                  </button>

                  <button
                    type="button"
                    className="donezo-btn-secondary"
                    onClick={() => setSelectedSettingOrg(selectedOrgForTasks)}
                    style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}
                  >
                    <Settings size={15} /> Client Settings
                  </button>
                </div>
              </div>

              {/* Directly renders Courseflow-style evaluation UI for this organisation */}
              <PupaWheelOfLifeSection
                organizations={organizations}
                selectedOrgId={selectedOrgForTasks?._id || selectedOrgId}
                onSelectOrgId={(id) => {
                  setSelectedOrgId(id);
                  const matched = organizations.find((o) => o._id === id);
                  if (matched) setSelectedOrgForTasks(matched);
                }}
              />
            </div>
          )}

          {/* ════════════ SECTION 5: EMPLOYEES DIRECTORY ════════════ */}
          {activeSection === 'employees' && (
            <section className="donezo-panel">
              <div className="donezo-panel-header" style={{ flexWrap: 'wrap', gap: '1rem' }}>
                <div>
                  <h2 className="donezo-panel-title">
                    Employees Directory ({empTotal || employees.length})
                  </h2>
                  <p className="donezo-panel-subtitle">
                    Click any participant to view details, reset password, block, or delete their account.
                  </p>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
                  <div className="donezo-search-wrapper" style={{ width: '240px' }}>
                    <Search size={16} className="donezo-search-icon" />
                    <input
                      type="text"
                      className="donezo-search-input"
                      placeholder="Search clients..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                    />
                  </div>

                  <button
                    type="button"
                    className="donezo-btn-secondary"
                    onClick={() => setShowBulkImport(true)}
                  >
                    <FileSpreadsheet size={16} /> Import Data
                  </button>

                  <button
                    type="button"
                    className="donezo-btn-primary"
                    onClick={() => setShowAddEmp(true)}
                  >
                    <Plus size={16} /> Add Client
                  </button>
                </div>
              </div>

              {/* Division Filters & Organisation Dropdown */}
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginBottom: '1.25rem',
                  flexWrap: 'wrap',
                  gap: '0.85rem',
                }}
              >
                {activeOrg?.organizationType !== 'general_clients' && (
                  <div className="donezo-division-filters">
                    <button
                      type="button"
                      className={`donezo-filter-pill ${selectedDivision === '' ? 'active' : ''}`}
                      onClick={() => setSelectedDivision('')}
                    >
                      All Divisions
                    </button>
                    {['Senior managers', 'Managers', 'Team lead', 'Team members', ...(activeOrg?.customTiers || [])].map((div) => (
                      <button
                        key={div}
                        type="button"
                        className={`donezo-filter-pill ${selectedDivision === div ? 'active' : ''}`}
                        onClick={() => setSelectedDivision(div)}
                      >
                        {div}
                      </button>
                    ))}
                  </div>
                )}

                {/* Change Organisation switcher (commented out for now)
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <span style={{ fontSize: '0.82rem', fontWeight: 600, color: '#374151' }}>Organisation:</span>
                  <select
                    style={{
                      padding: '0.45rem 0.85rem',
                      border: '1px solid #D1D5DB',
                      borderRadius: '8px',
                      fontSize: '0.85rem',
                      background: '#ffffff',
                      fontWeight: 600,
                    }}
                    value={selectedOrgId}
                    onChange={(e) => setSelectedOrgId(e.target.value)}
                  >
                    <option value="">All Organisations</option>
                    {organizations.map((org) => (
                      <option key={org._id} value={org._id}>
                        {org.name} ({org.code})
                      </option>
                    ))}
                  </select>
                </div>
                */}
              </div>

              {/* Employees Table (Clicking row opens EmployeeDetailDrawer on the right side) */}
              <div style={{ overflowX: 'auto' }}>
                <table className="donezo-table">
                  <thead>
                    <tr>
                      <th>Participant</th>
                      <th>Work Email</th>
                      <th>Phone</th>
                      <th>Position</th>
                      <th>Division Tier</th>
                      <th>Organisation</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {loading || loadingEmployees ? (
                      <tr>
                        <td colSpan={7} style={{ padding: 0 }}>
                          <AdminLoader label="Loading clients..." minHeight="200px" />
                        </td>
                      </tr>
                    ) : employees.length === 0 ? (
                      <tr>
                        <td colSpan={7} style={{ textAlign: 'center', padding: '3rem', color: '#9CA3AF' }}>
                          No clients found for this selection.
                        </td>
                      </tr>
                    ) : (
                      employees.map((emp) => {
                        const isAccountDisabled = emp.userId?.isDisabled;
                        return (
                          <tr
                            key={emp._id}
                            style={{ cursor: 'pointer' }}
                            onClick={() => setSelectedEmployeeForDrawer(emp)}
                          >
                            <td>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                                <div
                                  style={{
                                    width: 36,
                                    height: 36,
                                    borderRadius: '50%',
                                    background: '#E8F5E9',
                                    color: '#1B4332',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    fontWeight: 700,
                                    fontSize: '0.85rem',
                                  }}
                                >
                                  {emp.firstName ? emp.firstName[0] : ''}
                                  {emp.lastName ? emp.lastName[0] : ''}
                                </div>
                                <div>
                                  <strong style={{ color: '#111827' }}>
                                    {emp.firstName} {emp.lastName}
                                  </strong>
                                </div>
                              </div>
                            </td>
                            <td>{emp.email}</td>
                            <td>{emp.phone}</td>
                            <td>
                              <strong>{emp.position}</strong>
                            </td>
                            <td>
                              <div>
                                <span
                                  className={`donezo-badge donezo-badge-${emp.division
                                    ?.toLowerCase()
                                    .replace(/[^a-z]/g, '')}`}
                                >
                                  {emp.division}
                                </span>
                                {emp.subGroup && (
                                  <div style={{ fontSize: '0.72rem', color: '#6B7280', marginTop: '3px', fontWeight: 600 }}>
                                    {emp.subGroup}
                                  </div>
                                )}
                              </div>
                            </td>
                            <td>{emp.organizationId?.name || 'N/A'}</td>
                            <td>
                              <span
                                style={{
                                  fontSize: '0.75rem',
                                  fontWeight: 700,
                                  padding: '2px 8px',
                                  borderRadius: '9999px',
                                  background: isAccountDisabled ? '#FEE2E2' : '#D1FAE5',
                                  color: isAccountDisabled ? '#DC2626' : '#059669',
                                }}
                              >
                                {isAccountDisabled ? 'Blocked' : 'Active'}
                              </span>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>

              {/* Employee Directory Pagination Footer */}
              {empTotalPages > 1 && (
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '1rem 1.25rem',
                    background: '#F9FAFB',
                    borderTop: '1px solid #E5E7EB',
                    borderRadius: '0 0 12px 12px',
                    flexWrap: 'wrap',
                    gap: '0.75rem',
                  }}
                >
                  <div style={{ fontSize: '0.84rem', color: '#6B7280' }}>
                    Showing <strong>{empTotal === 0 ? 0 : (empPage - 1) * empLimit + 1}</strong> to{' '}
                    <strong>{Math.min(empPage * empLimit, empTotal)}</strong> of{' '}
                    <strong>{empTotal}</strong> employees
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                    <button
                      type="button"
                      onClick={() => loadEmployees(empPage - 1)}
                      disabled={empPage <= 1 || loadingEmployees}
                      style={{
                        padding: '6px 12px',
                        borderRadius: '8px',
                        border: '1px solid #D1D5DB',
                        background: empPage <= 1 ? '#F3F4F6' : '#FFFFFF',
                        color: empPage <= 1 ? '#9CA3AF' : '#374151',
                        cursor: empPage <= 1 ? 'not-allowed' : 'pointer',
                        fontSize: '0.82rem',
                        fontWeight: 600,
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '4px',
                      }}
                    >
                      <ChevronLeft size={15} /> Prev
                    </button>

                    {Array.from({ length: empTotalPages }, (_, i) => i + 1)
                      .filter((p) => p === 1 || p === empTotalPages || (p >= empPage - 1 && p <= empPage + 1))
                      .map((p, idx, arr) => {
                        const prevP = arr[idx - 1];
                        return (
                          <React.Fragment key={p}>
                            {prevP && p - prevP > 1 && (
                              <span style={{ padding: '0 5px', color: '#9CA3AF' }}>...</span>
                            )}
                            <button
                              type="button"
                              onClick={() => loadEmployees(p)}
                              disabled={loadingEmployees}
                              style={{
                                padding: '6px 12px',
                                borderRadius: '8px',
                                border: p === empPage ? '1px solid #15803D' : '1px solid #D1D5DB',
                                background: p === empPage ? '#DCFCE7' : '#FFFFFF',
                                color: p === empPage ? '#15803D' : '#374151',
                                fontWeight: p === empPage ? 800 : 600,
                                fontSize: '0.82rem',
                                cursor: 'pointer',
                                minWidth: '34px',
                              }}
                            >
                              {p}
                            </button>
                          </React.Fragment>
                        );
                      })}

                    <button
                      type="button"
                      onClick={() => loadEmployees(empPage + 1)}
                      disabled={empPage >= empTotalPages || loadingEmployees}
                      style={{
                        padding: '6px 12px',
                        borderRadius: '8px',
                        border: '1px solid #D1D5DB',
                        background: empPage >= empTotalPages ? '#F3F4F6' : '#FFFFFF',
                        color: empPage >= empTotalPages ? '#9CA3AF' : '#374151',
                        cursor: empPage >= empTotalPages ? 'not-allowed' : 'pointer',
                        fontSize: '0.82rem',
                        fontWeight: 600,
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '4px',
                      }}
                    >
                      Next <ChevronRight size={15} />
                    </button>
                  </div>
                </div>
              )}
            </section>
          )}
        </div>
      </div>

      {/* ════════════ DRAWERS & MODALS ════════════ */}

      {/* 1. Employee Detail Right-side Panel (like Student Detail Drawer) */}
      {selectedEmployeeForDrawer && (
        <EmployeeDetailDrawer
          isOpen={!!selectedEmployeeForDrawer}
          onClose={() => setSelectedEmployeeForDrawer(null)}
          employee={selectedEmployeeForDrawer}
          organizations={organizations}
          onUpdated={(updated) => {
            if (!updated?._id) {
              loadEmployees();
              return;
            }
            setEmployees((prev) =>
              prev.map((e) => (e._id === updated._id ? { ...e, ...updated } : e))
            );
            setSelectedEmployeeForDrawer(updated);
          }}
          onDeleted={(deletedId) => {
            setEmployees((prev) => prev.filter((e) => e._id !== deletedId));
            setSelectedEmployeeForDrawer(null);
            loadOrganizations();
          }}
        />
      )}

      {/* 2. Organisation Settings Right-side Panel */}
      {selectedSettingOrg && (
        <OrganizationDetailDrawer
          isOpen={!!selectedSettingOrg}
          onClose={() => setSelectedSettingOrg(null)}
          organization={selectedSettingOrg}
          onUpdated={(updatedOrg) => {
            if (!updatedOrg?._id) {
              loadOrganizations();
              return;
            }
            setOrganizations((prev) =>
              prev.map((o) => (o._id === updatedOrg._id ? { ...o, ...updatedOrg } : o))
            );
            if (selectedOrgForTasks?._id === updatedOrg._id) {
              setSelectedOrgForTasks(updatedOrg);
            }
            setSelectedSettingOrg(updatedOrg);
          }}
          onDeleted={(deletedId) => {
            setOrganizations((prev) => prev.filter((o) => o._id !== deletedId));
            if (selectedOrgId === deletedId) setSelectedOrgId('');
            if (selectedOrgForTasks?._id === deletedId) {
              setSelectedOrgForTasks(null);
              setActiveSection('organisations');
            }
            setSelectedSettingOrg(null);
          }}
        />
      )}

      {/* 3. Add Organization Modal */}
      <AddOrganizationModal
        isOpen={showAddOrg}
        onClose={() => setShowAddOrg(false)}
        onCreated={(newOrg) => {
          setOrganizations([newOrg, ...organizations]);
          setSelectedOrgId(newOrg._id);
        }}
      />

      {/* 4. Add Employee Modal */}
      <AddEmployeeModal
        isOpen={showAddEmp}
        onClose={() => setShowAddEmp(false)}
        organizations={organizations}
        defaultOrgId={selectedOrgId}
        onCreated={(newEmp) => {
          setEmployees([newEmp, ...employees]);
          loadOrganizations();
        }}
      />

      {/* 5. Bulk Import Modal */}
      <BulkImportModal
        isOpen={showBulkImport}
        onClose={() => setShowBulkImport(false)}
        organizations={organizations}
        defaultOrgId={selectedOrgId}
        onImported={() => {
          loadEmployees();
          loadOrganizations();
        }}
      />

      {/* 6. Group-Wise Weekly Tasks & Cohorts Admin Modal */}
      {selectedOrgForWeeklyTasks && (
        <WeeklyTasksAdminManager
          organization={selectedOrgForWeeklyTasks}
          isOpen={Boolean(selectedOrgForWeeklyTasks)}
          onClose={() => {
            setSelectedOrgForWeeklyTasks(null);
            loadOrganizations();
          }}
        />
      )}

      {/* 7. Community Feed Management Modal (Corporate) */}
      {selectedOrgForFeed && (
        <AdminFeedManager
          organization={selectedOrgForFeed}
          isOpen={Boolean(selectedOrgForFeed)}
          onClose={() => {
            setSelectedOrgForFeed(null);
            loadOrganizations();
          }}
        />
      )}

      {/* 8. General Clients: 30-Day Habit Growth Modal */}
      {selectedOrgForGeneralTracker && (
        <GeneralClientsAdminTracker
          organization={selectedOrgForGeneralTracker}
          isOpen={Boolean(selectedOrgForGeneralTracker)}
          onClose={() => {
            setSelectedOrgForGeneralTracker(null);
            loadOrganizations();
          }}
          onAddClient={() => {
            setSelectedOrgId(selectedOrgForGeneralTracker._id);
            setShowAddEmp(true);
          }}
        />
      )}

      {/* 9. General Clients: Private Client Space Modal */}
      {selectedOrgForClientSpace && (
        <GeneralClientSpaceAdmin
          organization={selectedOrgForClientSpace}
          isOpen={Boolean(selectedOrgForClientSpace)}
          onClose={() => {
            setSelectedOrgForClientSpace(null);
            loadOrganizations();
          }}
        />
      )}
    </div>
  );
}
