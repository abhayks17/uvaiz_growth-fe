import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Building2,
  Users,
  Search,
  Plus,
  FileSpreadsheet,
  ArrowLeft,
  Sparkles,
  CheckCircle,
  BarChart3,
  Sliders,
  Filter,
  ChevronLeft,
  ChevronRight,
  RotateCw,
} from 'lucide-react';
import pupaApi, { getOrgCustomTierBadges } from '../services/pupaApi';
import WheelOfLifeChart from '../components/WheelOfLifeChart';
import AddOrganizationModal from '../components/AddOrganizationModal';
import AddEmployeeModal from '../components/AddEmployeeModal';
import BulkImportModal from '../components/BulkImportModal';
import { AdminLoader, AdminTableLoader, MetricValueSkeleton } from '../components/AdminLoadingState';
import '../styles/donezo.css';

export default function AdminPupaDashboard() {
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState('organisations'); // 'organisations' | 'employees' | 'analytics'
  const [organizations, setOrganizations] = useState([]);
  const [selectedOrgId, setSelectedOrgId] = useState('');
  const [employees, setEmployees] = useState([]);
  const [selectedDivision, setSelectedDivision] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);

  // Pagination for Employee Directory tab
  const [empPage, setEmpPage] = useState(1);
  const [empLimit, setEmpLimit] = useState(15);
  const [empTotal, setEmpTotal] = useState(0);
  const [empTotalPages, setEmpTotalPages] = useState(1);
  const [loadingEmployees, setLoadingEmployees] = useState(true);

  // Modals state
  const [showAddOrg, setShowAddOrg] = useState(false);
  const [showAddEmp, setShowAddEmp] = useState(false);
  const [showBulkImport, setShowBulkImport] = useState(false);

  // Analytics & Config state
  const [analyticsData, setAnalyticsData] = useState(null);
  const [evalConfig, setEvalConfig] = useState(null);
  const [loadingAnalytics, setLoadingAnalytics] = useState(false);
  const [updatingConfig, setUpdatingConfig] = useState(false);

  useEffect(() => {
    loadOrganizations();
  }, []);

  useEffect(() => {
    setEmpPage(1);
    loadEmployees(1);
    if (selectedOrgId) {
      loadAnalytics(selectedOrgId);
      loadConfig(selectedOrgId);
    }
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

  const loadAnalytics = async (orgId) => {
    try {
      setLoadingAnalytics(true);
      const res = await pupaApi.getEvaluationAnalytics(orgId);
      if (res.data?.success) {
        setAnalyticsData(res.data.analytics);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingAnalytics(false);
    }
  };

  const loadConfig = async (orgId) => {
    try {
      const res = await pupaApi.getEvaluationConfig(orgId);
      if (res.data?.success) {
        setEvalConfig(res.data.config);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleTogglePhase = async (phaseKey) => {
    if (!selectedOrgId || !evalConfig) return;
    try {
      setUpdatingConfig(true);
      const updated = {
        ...evalConfig,
        [phaseKey]: !evalConfig[phaseKey],
      };
      const res = await pupaApi.updateEvaluationConfig(selectedOrgId, updated);
      if (res.data?.success) {
        setEvalConfig(res.data.config);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setUpdatingConfig(false);
    }
  };

  // Overall metric calculations
  const totalEmployeesCount = organizations.reduce((acc, o) => acc + (o.stats?.totalEmployees || 0), 0);
  const totalEvaluationsCount = organizations.reduce((acc, o) => acc + (o.stats?.evaluationsCount || 0), 0);
  const activeOrg = organizations.find((o) => o._id === selectedOrgId);

  return (
    <div className="donezo-container">
      {/* 1. Header with Donezo styling & Back Button */}
      <header className="donezo-header">


        {/* Global Search */}
        <div className="donezo-search-wrapper">
          <Search size={18} className="donezo-search-icon" />
          <input
            type="text"
            className="donezo-search-input"
            placeholder="Search employees, position, or ID..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>

        {/* Action Buttons */}
        <div className="donezo-actions">
          {/* Back to General Dashboard Button */}
          <button
            type="button"
            className="donezo-btn-back"
            onClick={() => {
              localStorage.removeItem('token');
              localStorage.removeItem('user');
              navigate('/login', { replace: true });
            }}
            title="Sign out"
          >
            <ArrowLeft size={16} /> Logout
          </button>

          <button
            type="button"
            className="donezo-btn-secondary"
            onClick={() => setShowBulkImport(true)}
          >
            <FileSpreadsheet size={16} /> Import Data
          </button>

          <button
            type="button"
            className="donezo-btn-secondary"
            onClick={() => setShowAddEmp(true)}
          >
            <Plus size={16} /> Add Client
          </button>

          <button
            type="button"
            className="donezo-btn-primary"
            onClick={() => setShowAddOrg(true)}
          >
            <Plus size={16} /> Add Organisation
          </button>
        </div>
      </header>

      {/* 2. Donezo Stat Metrics Row */}
      <div className="donezo-metrics-grid">
        {/* Gradient Hero Card */}
        <div className="donezo-card-highlight">
          <div>
            <span className="metric-title">Total Active Participants</span>
            <div className="metric-value">
              {loading ? <MetricValueSkeleton light width={76} height={36} /> : totalEmployeesCount}
            </div>
          </div>
          <span className="metric-badge">
            {loading ? 'Loading data...' : '5% increased from last month'}
          </span>
        </div>

        <div className="donezo-metric-card">
          <span className="metric-title">Corporate Organisations</span>
          <div className="metric-value">
            {loading ? <MetricValueSkeleton width={64} height={36} /> : organizations.length}
          </div>
          <span className="metric-sub">Active Enterprise Clients</span>
        </div>

        <div className="donezo-metric-card">
          <span className="metric-title">Completed Evaluations</span>
          <div className="metric-value">
            {loading ? <MetricValueSkeleton width={64} height={36} /> : totalEvaluationsCount}
          </div>
          <span className="metric-sub">Across Pre, Mid & Post Assessments</span>
        </div>

        <div className="donezo-metric-card">
          <span className="metric-title">Selected Organisation</span>
          <div style={{ fontSize: '1.25rem', fontWeight: 800, color: '#1B4332', margin: '0.75rem 0' }}>
            {loading ? <MetricValueSkeleton width={120} height={24} /> : (activeOrg?.name || 'All')}
          </div>
          <span className="metric-sub">
            {loading
              ? 'Loading organisation...'
              : activeOrg
                ? `${activeOrg.stats?.totalEmployees || 0} participants enrolled`
                : 'No organization selected'}
          </span>
        </div>
      </div>

      {/* 3. Navigation Tabs */}
      <div className="donezo-nav-tabs">
        <button
          className={`donezo-tab-btn ${activeTab === 'organisations' ? 'active' : ''}`}
          onClick={() => setActiveTab('organisations')}
        >
          <Building2 size={16} /> Organisations ({organizations.length})
        </button>
        <button
          className={`donezo-tab-btn ${activeTab === 'employees' ? 'active' : ''}`}
          onClick={() => setActiveTab('employees')}
        >
          <Users size={16} /> Employees Directory ({empTotal || employees.length})
        </button>
        <button
          className={`donezo-tab-btn ${activeTab === 'analytics' ? 'active' : ''}`}
          onClick={() => setActiveTab('analytics')}
        >
          <BarChart3 size={16} /> Wheel of Life Analytics
        </button>
      </div>

      {/* --- TAB 1: Organisations Grid --- */}
      {activeTab === 'organisations' && (
        <section className="donezo-panel">
          <div className="donezo-panel-header">
            <div>
              <h2 className="donezo-panel-title">Corporate Organisations</h2>
              <p className="donezo-panel-subtitle">
                Select an organisation card to filter employees and review transformation metrics
              </p>
            </div>
            <button className="donezo-btn-primary" onClick={() => setShowAddOrg(true)}>
              <Plus size={16} /> Create New Organisation
            </button>
          </div>

          {loading ? (
            <AdminLoader message="Loading programmes..." subtext="Fetching organisations and division statistics" />
          ) : organizations.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '3rem', color: '#9CA3AF' }}>
              No organisations found. Click <strong>"+ Create New Organisation"</strong> to create one.
            </div>
          ) : (
          <div className="donezo-org-grid">
            {organizations.map((org) => {
              const isSelected = selectedOrgId === org._id;
              return (
                <div
                  key={org._id}
                  className={`donezo-org-card ${isSelected ? 'selected' : ''}`}
                  onClick={() => {
                    setSelectedOrgId(org._id);
                    setActiveTab('employees');
                  }}
                >
                  <div className="donezo-org-header">
                    <div className="donezo-org-icon">
                      {org.code.slice(0, 2)}
                    </div>
                    <div>
                      <h3 className="donezo-org-name">{org.name}</h3>
                      <span className="donezo-org-code">{org.code} • {org.industry}</span>
                    </div>
                  </div>

                  <div className="donezo-org-breakdown" style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '0.4rem' }}>
                    <div className="donezo-org-breakdown-item">
                      <span>Sr. Mgr</span>
                      <strong>{org.stats?.seniorManagers || 0}</strong>
                    </div>
                    <div className="donezo-org-breakdown-item">
                      <span>Managers</span>
                      <strong>{org.stats?.managers || 0}</strong>
                    </div>
                    <div className="donezo-org-breakdown-item">
                      <span>Team Lead</span>
                      <strong>{org.stats?.teamLeads || 0}</strong>
                    </div>
                    <div className="donezo-org-breakdown-item">
                      <span>Members</span>
                      <strong>{org.stats?.teamMembers || 0}</strong>
                    </div>
                    {getOrgCustomTierBadges(org).map((ct) => (
                      <div key={ct.name} className="donezo-org-breakdown-item">
                        <span title={ct.name}>{ct.abbr}</span>
                        <strong>{ct.count}</strong>
                      </div>
                    ))}
                  </div>

                  <div style={{ marginTop: '1rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.8rem', color: '#6B7280' }}>
                    <span>Total: <strong>{org.stats?.totalEmployees || 0}</strong> employees</span>
                    {isSelected && (
                      <span style={{ color: '#1B4332', fontWeight: 700, display: 'flex', alignItems: 'center', gap: 4 }}>
                        <CheckCircle size={14} /> Active
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
          )}
        </section>
      )}

      {/* --- TAB 2: Employees Directory --- */}
      {activeTab === 'employees' && (
        <section className="donezo-panel">
          <div className="donezo-panel-header">
            <div>
              <h2 className="donezo-panel-title">
                Employees Directory {activeOrg ? `— ${activeOrg.name}` : ''}
              </h2>
              <p className="donezo-panel-subtitle">
                Manage participants across hardcoded corporate tiers: Senior managers, Managers, Team lead, and Team members
              </p>
            </div>

            {/* Division Filters */}
            <div className="donezo-division-filters">
              <button
                className={`donezo-filter-pill ${selectedDivision === '' ? 'active' : ''}`}
                onClick={() => setSelectedDivision('')}
              >
                All Divisions
              </button>
              {['Senior managers', 'Managers', 'Team lead', 'Team members', ...(activeOrg?.customTiers || [])].map((div) => (
                <button
                  key={div}
                  className={`donezo-filter-pill ${selectedDivision === div ? 'active' : ''}`}
                  onClick={() => setSelectedDivision(div)}
                >
                  {div}
                </button>
              ))}
            </div>
          </div>

          {/* Table */}
          <div style={{ overflowX: 'auto' }}>
            <table className="donezo-table">
              <thead>
                <tr>
                  <th>Participant</th>
                  <th>Work Email</th>
                  <th>Phone</th>
                  <th>Position</th>
                  <th>Division Tier</th>
                  <th>Onboarding Status</th>
                </tr>
              </thead>
              <tbody>
                {loadingEmployees ? (
                  <AdminTableLoader
                    colSpan={6}
                    message="Loading clients..."
                    subtext="Fetching participants for selected filter"
                  />
                ) : employees.length === 0 ? (
                  <tr>
                    <td colSpan={6} style={{ textAlign: 'center', padding: '3rem', color: '#9CA3AF' }}>
                      No clients found for this filter. Use <strong>"Import Data"</strong> or <strong>"+ Add Client"</strong> to get started.
                    </td>
                  </tr>
                ) : (
                  employees.map((emp) => (
                    <tr key={emp._id}>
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
                            {emp.firstName[0]}
                            {emp.lastName[0]}
                          </div>
                          <div>
                            <strong>{emp.firstName} {emp.lastName}</strong>
                            <div style={{ fontSize: '0.75rem', color: '#9CA3AF' }}>
                              {emp.organizationId?.name || 'Organisation'}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td>{emp.email}</td>
                      <td>{emp.phone}</td>
                      <td><strong>{emp.position}</strong></td>
                      <td>
                        <span
                          className={`donezo-badge donezo-badge-${emp.division
                            .toLowerCase()
                            .replace(/[^a-z]/g, '')}`}
                        >
                          {emp.division}
                        </span>
                      </td>
                      <td>
                        {emp.onboardingStatus?.preAssessmentCompleted ? (
                          <span style={{ color: '#059669', fontSize: '0.82rem', fontWeight: 600, display: 'flex', alignItems: 'center', gap: 4 }}>
                            <CheckCircle size={14} /> Pre-Assessed
                          </span>
                        ) : (
                          <span style={{ color: '#D97706', fontSize: '0.82rem', fontWeight: 600 }}>
                            Pending Onboarding
                          </span>
                        )}
                      </td>
                    </tr>
                  ))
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

      {/* --- TAB 3: Wheel of Life Analytics --- */}
      {activeTab === 'analytics' && (
        <div>
          {/* Assessment Unlock Controls */}
          <div className="donezo-panel">
            <div className="donezo-panel-header">
              <div>
                <h3 className="donezo-panel-title">Assessment Publishing Controls</h3>
                <p className="donezo-panel-subtitle">
                  Control which evaluation phases are currently open to participants in {activeOrg?.name}
                </p>
              </div>
            </div>

            <div style={{ display: 'flex', gap: '1.5rem', flexWrap: 'wrap' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer', fontSize: '0.9rem', fontWeight: 600 }}>
                <input
                  type="checkbox"
                  checked={evalConfig?.prePublished ?? true}
                  disabled={updatingConfig}
                  onChange={() => handleTogglePhase('prePublished')}
                />
                Pre-Assessment (Wheel of Life)
              </label>

              <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer', fontSize: '0.9rem', fontWeight: 600 }}>
                <input
                  type="checkbox"
                  checked={evalConfig?.midPublished ?? false}
                  disabled={updatingConfig}
                  onChange={() => handleTogglePhase('midPublished')}
                />
                Mid-Programme Evaluation
              </label>

              <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer', fontSize: '0.9rem', fontWeight: 600 }}>
                <input
                  type="checkbox"
                  checked={evalConfig?.postPublished ?? false}
                  disabled={updatingConfig}
                  onChange={() => handleTogglePhase('postPublished')}
                />
                Post-Programme Evaluation
              </label>
            </div>
          </div>

          {/* Radar Chart Visual */}
          {loading || loadingAnalytics ? (
            <div className="donezo-panel">
              <AdminLoader message="Loading Wheel of Life analytics..." subtext="Computing dimension averages across phases" />
            </div>
          ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(450px, 1fr))', gap: '1.5rem' }}>
            <div className="donezo-panel">
              <WheelOfLifeChart
                preDimensions={analyticsData?.byPhase?.pre?.dimensions}
                midDimensions={analyticsData?.byPhase?.mid?.dimensions}
                postDimensions={analyticsData?.byPhase?.post?.dimensions}
                title={`Aggregated Wheel of Life — ${activeOrg?.name || 'Organisation'}`}
              />
            </div>

            <div className="donezo-panel">
              <h3 className="donezo-panel-title" style={{ marginBottom: '1rem' }}>
                Division Score Benchmarks
              </h3>
              <p className="donezo-panel-subtitle" style={{ marginBottom: '1.5rem' }}>
                Comparison across 8 dimensions for Senior managers, Managers, Team lead, and Team members
              </p>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                {Array.from(new Set(['Senior managers', 'Managers', 'Team lead', 'Team members', ...(activeOrg?.customTiers || []), ...Object.keys(analyticsData?.byDivision || {})])).map((div) => {
                  const data = analyticsData?.byDivision?.[div];
                  const count = data?.count || 0;
                  return (
                    <div
                      key={div}
                      style={{
                        padding: '1rem',
                        background: '#F9FAFB',
                        borderRadius: '12px',
                        border: '1px solid #E5E7EB',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                      }}
                    >
                      <div>
                        <span className={`donezo-badge donezo-badge-${div.toLowerCase().replace(/[^a-z]/g, '')}`}>
                          {div}
                        </span>
                        <div style={{ fontSize: '0.8rem', color: '#6B7280', marginTop: '0.35rem' }}>
                          {count} evaluations submitted
                        </div>
                      </div>
                      <div style={{ textAlign: 'right' }}>
                        <span style={{ fontSize: '0.75rem', color: '#9CA3AF' }}>Status</span>
                        <div style={{ fontWeight: 700, color: '#1B4332' }}>
                          {count > 0 ? 'Active Data' : 'Pending submissions'}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
          )}
        </div>
      )}

      {/* Modals */}
      <AddOrganizationModal
        isOpen={showAddOrg}
        onClose={() => setShowAddOrg(false)}
        onCreated={(newOrg) => {
          setOrganizations([newOrg, ...organizations]);
          setSelectedOrgId(newOrg._id);
        }}
      />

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
    </div>
  );
}
