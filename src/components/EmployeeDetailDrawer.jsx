import React, { useState, useEffect } from 'react';
import {
  X,
  User,
  Compass,
  Settings,
  Key,
  ShieldAlert,
  Trash2,
  Building2,
  Phone,
  Briefcase,
  Layers,
  Calendar,
  Save,
  CheckCircle,
  Clock,
  Users,
  TrendingUp,
  Flame,
} from 'lucide-react';
import pupaApi from '../services/pupaApi';
import MonthlyGrowthTrajectoryChart from './MonthlyGrowthTrajectoryChart';
import GeneralHabitMetricsReport from './GeneralHabitMetricsReport';
import '../styles/DetailModal.css';

const VALID_DIVISIONS = ['Senior managers', 'Managers', 'Team lead', 'Team members'];

const normalizeDivForDrawer = (div) => {
  if (!div) return 'Team members';
  const match = VALID_DIVISIONS.find((v) => v.toLowerCase() === div.trim().toLowerCase());
  return match || div.trim();
};

export default function EmployeeDetailDrawer({
  isOpen,
  onClose,
  employee,
  organizations = [],
  onUpdated,
  onDeleted,
}) {
  const [activeTab, setActiveTab] = useState('profile'); // 'profile' | 'evaluations' | 'account'

  // Profile Form state
  const [form, setForm] = useState({
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    position: '',
    division: 'Team members',
    subGroup: '',
    organizationId: '',
  });
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileMsg, setProfileMsg] = useState(null);
  const [fetchedTiers, setFetchedTiers] = useState([]);

  const activeOrgId = form.organizationId || employee?.organizationId?._id || employee?.organizationId;
  const currentOrg = organizations?.find((o) => o._id === activeOrgId);
  const isGeneralClient =
    currentOrg?.organizationType === 'general_clients' ||
    employee?.organizationId?.organizationType === 'general_clients';
  const orgCustomTiers = currentOrg?.customTiers || [];
  const availableDivisions = Array.from(
    new Set([
      ...VALID_DIVISIONS,
      ...orgCustomTiers,
      ...fetchedTiers,
      ...(employee?.division ? [employee.division] : []),
    ])
  );

  useEffect(() => {
    if (!activeOrgId) {
      setFetchedTiers([]);
      return;
    }
    pupaApi
      .getOrganizationTiers(activeOrgId)
      .then((res) => {
        if (res.data?.success && Array.isArray(res.data.tiers)) {
          setFetchedTiers(res.data.tiers);
        }
      })
      .catch(() => {
        setFetchedTiers([]);
      });
  }, [activeOrgId]);

  // Account Settings state
  const [newPassword, setNewPassword] = useState('');
  const [passLoading, setPassLoading] = useState(false);
  const [passMsg, setPassMsg] = useState(null);

  const [isDisabled, setIsDisabled] = useState(false);
  const [statusLoading, setStatusLoading] = useState(false);
  const [statusMsg, setStatusMsg] = useState(null);

  const [deleteConfirmInput, setDeleteConfirmInput] = useState('');
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [deleteMsg, setDeleteMsg] = useState(null);

  // Daily Transformation & Trajectory State
  const [trajectoryData, setTrajectoryData] = useState(null);
  const [generalReport, setGeneralReport] = useState(null);
  const [trajectoryLoading, setTrajectoryLoading] = useState(false);

  useEffect(() => {
    if (employee) {
      setForm({
        firstName: employee.firstName || '',
        lastName: employee.lastName || '',
        email: employee.email || '',
        phone: employee.phone || '',
        position: employee.position || '',
        division: normalizeDivForDrawer(employee.division),
        subGroup: employee.subGroup || '',
        organizationId: employee.organizationId?._id || employee.organizationId || '',
      });
      setIsDisabled(employee.userId?.isDisabled || false);
      setProfileMsg(null);
      setPassMsg(null);
      setStatusMsg(null);
      setDeleteMsg(null);
      setDeleteConfirmInput('');
      setTrajectoryData(null);
      setGeneralReport(null);
    }
  }, [employee]);

  useEffect(() => {
    if (activeTab === 'trajectory' && employee) {
      if (isGeneralClient && !generalReport) {
        loadGeneralClientReport();
      } else if (!isGeneralClient && !trajectoryData) {
        loadEmployeeTrajectory();
      }
    }
  }, [activeTab, employee, isGeneralClient]);

  const loadGeneralClientReport = async (range = {}) => {
    const orgId = employee?.organizationId?._id || employee?.organizationId;
    if (!orgId || !employee?._id) return;
    try {
      setTrajectoryLoading(true);
      const res = await pupaApi.getAdminGeneralClientTracker(
        orgId,
        employee._id,
        range
      );
      if (res.data?.success) {
        setGeneralReport(res.data.report);
      }
    } catch (err) {
      console.error('Error loading general client report:', err);
    } finally {
      setTrajectoryLoading(false);
    }
  };

  const handleUpdateClientStartDate = async (newStartDate) => {
    const orgId = employee?.organizationId?._id || employee?.organizationId;
    if (!orgId || !employee?._id || !newStartDate) return;
    try {
      setTrajectoryLoading(true);
      const res = await pupaApi.updateAdminGeneralClientStartDate(orgId, employee._id, {
        startDate: newStartDate,
      });
      if (res.data?.success) {
        setGeneralReport(res.data.report);
      }
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to update start date');
    } finally {
      setTrajectoryLoading(false);
    }
  };

  const loadEmployeeTrajectory = async () => {
    const orgId = employee?.organizationId?._id || employee?.organizationId;
    if (!orgId || !employee?._id) return;
    try {
      setTrajectoryLoading(true);
      const res = await pupaApi.getAdminMonthlyTrajectory(orgId, {
        employeeId: employee._id,
      });
      if (res.data?.success) {
        setTrajectoryData(res.data);
      }
    } catch (err) {
      console.error('Error loading employee trajectory:', err);
    } finally {
      setTrajectoryLoading(false);
    }
  };

  // Keyboard close
  useEffect(() => {
    const handler = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [onClose]);

  if (!isOpen || !employee) return null;

  const getInitials = (first, last) => {
    return `${(first?.[0] || '').toUpperCase()}${(last?.[0] || '').toUpperCase()}`;
  };

  const formatDate = (dateStr) => {
    if (!dateStr) return '—';
    try {
      return new Date(dateStr).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      });
    } catch {
      return dateStr;
    }
  };

  // 1. Save Profile
  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSavingProfile(true);
    setProfileMsg(null);
    try {
      const res = await pupaApi.updateEmployee(employee._id, form);
      if (res.data?.success) {
        setProfileMsg({ type: 'success', text: 'Employee details updated successfully!' });
        onUpdated(res.data.employee);
        setTimeout(() => setProfileMsg(null), 3500);
      }
    } catch (err) {
      setProfileMsg({
        type: 'error',
        text: err.response?.data?.message || 'Failed to update employee profile',
      });
    } finally {
      setSavingProfile(false);
    }
  };

  // 2. Change Password
  const handlePasswordChange = async (e) => {
    e.preventDefault();
    if (!newPassword || newPassword.length < 6) {
      setPassMsg({ type: 'error', text: 'Password must be at least 6 characters long.' });
      return;
    }
    setPassLoading(true);
    setPassMsg(null);
    try {
      const res = await pupaApi.changeEmployeePassword(employee._id, newPassword);
      if (res.data?.success) {
        setPassMsg({ type: 'success', text: 'Employee password updated successfully!' });
        setNewPassword('');
        setTimeout(() => setPassMsg(null), 3500);
      }
    } catch (err) {
      setPassMsg({
        type: 'error',
        text: err.response?.data?.message || 'Failed to change password',
      });
    } finally {
      setPassLoading(false);
    }
  };

  // 3. Toggle Status (Block / Unblock)
  const handleToggleStatus = async () => {
    setStatusLoading(true);
    setStatusMsg(null);
    try {
      const res = await pupaApi.toggleEmployeeStatus(employee._id);
      if (res.data?.success) {
        setIsDisabled(res.data.isDisabled);
        setStatusMsg({ type: 'success', text: res.data.message });
        const updatedEmployee = {
          ...employee,
          userId: {
            ...(employee.userId || {}),
            isDisabled: res.data.isDisabled,
          },
        };
        onUpdated(updatedEmployee);
        setTimeout(() => setStatusMsg(null), 3500);
      }
    } catch (err) {
      setStatusMsg({
        type: 'error',
        text: err.response?.data?.message || 'Failed to change account status',
      });
    } finally {
      setStatusLoading(false);
    }
  };

  // 4. Delete Employee
  const handleDeleteEmployee = async (e) => {
    e.preventDefault();
    const expected = (form.firstName || employee.firstName || '').trim().toLowerCase();
    if (deleteConfirmInput.trim().toLowerCase() !== expected) {
      setDeleteMsg({ type: 'error', text: 'First name does not match. Please verify.' });
      return;
    }

    setDeleteLoading(true);
    setDeleteMsg(null);
    try {
      const res = await pupaApi.deleteEmployee(employee._id);
      if (res.data?.success) {
        alert(res.data.message);
        onDeleted(employee._id);
        onClose();
      }
    } catch (err) {
      setDeleteMsg({
        type: 'error',
        text: err.response?.data?.message || 'Failed to delete employee account',
      });
    } finally {
      setDeleteLoading(false);
    }
  };

  const orgName =
    organizations.find((o) => o._id === form.organizationId)?.name ||
    employee.organizationId?.name ||
    'Corporate Client';

  return (
    <div className="dm-overlay" onClick={onClose}>
      <div className="dm-panel" onClick={(e) => e.stopPropagation()}>
        {/* Panel Header */}
        <div className="dm-header" style={{ background: 'linear-gradient(135deg, #E8F5E9 0%, #FFFFFF 100%)' }}>
          <div
            className="dm-avatar"
            style={{
              background: '#1B4332',
              color: '#52B788',
              border: '2px solid #D8F3DC',
              fontSize: '1.1rem',
            }}
          >
            {getInitials(employee.firstName, employee.lastName)}
          </div>

          <div className="dm-header-info">
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
              <h2 className="dm-header-name">
                {employee.firstName} {employee.lastName}
              </h2>
              <span
                style={{
                  fontSize: '0.72rem',
                  padding: '2px 8px',
                  borderRadius: '9999px',
                  fontWeight: 700,
                  background: isDisabled ? '#FEE2E2' : '#D1FAE5',
                  color: isDisabled ? '#DC2626' : '#059669',
                }}
              >
                {isDisabled ? '● Disabled' : '● Active'}
              </span>
            </div>

            <div className="dm-stat-pills" style={{ marginTop: '0.35rem' }}>
              {employee.phone && (
                <span className="dm-stat-pill">
                  <Phone size={10} /> {employee.phone}
                </span>
              )}
              {employee.position && (
                <span className="dm-stat-pill">
                  <Briefcase size={10} /> {employee.position}
                </span>
              )}
              {!isGeneralClient && (
                <>
                  <span
                    className="dm-stat-pill"
                    style={{ background: 'rgba(27, 67, 50, 0.1)', color: '#1B4332', fontWeight: 700 }}
                  >
                    <Layers size={10} /> {normalizeDivForDrawer(employee.division)}
                  </span>
                  {employee.subGroup && (
                    <span
                      className="dm-stat-pill"
                      style={{ background: '#EDE9FE', color: '#5B21B6', fontWeight: 700 }}
                    >
                      <Users size={10} /> {employee.subGroup}
                    </span>
                  )}
                </>
              )}
              <span className="dm-stat-pill">
                <Building2 size={10} /> {orgName}
              </span>
              <span className="dm-stat-pill">
                <Calendar size={10} /> Enrolled {formatDate(employee.createdAt)}
              </span>
            </div>
          </div>

          <button className="dm-close-btn" onClick={onClose} aria-label="Close panel">
            <X size={16} />
          </button>
        </div>

        {/* Panel Navigation Tabs */}
        <div className="dm-tabs">
          <button
            className={`dm-tab ${activeTab === 'profile' ? 'active' : ''}`}
            onClick={() => setActiveTab('profile')}
            style={activeTab === 'profile' ? { color: '#1B4332', borderBottomColor: '#1B4332' } : {}}
          >
            <User size={14} /> Profile &amp; Role
          </button>
          <button
            className={`dm-tab ${activeTab === 'evaluations' ? 'active' : ''}`}
            onClick={() => setActiveTab('evaluations')}
            style={activeTab === 'evaluations' ? { color: '#1B4332', borderBottomColor: '#1B4332' } : {}}
          >
            <Compass size={14} /> Wheel of Life Tasks
          </button>
          <button
            className={`dm-tab ${activeTab === 'trajectory' ? 'active' : ''}`}
            onClick={() => setActiveTab('trajectory')}
            style={activeTab === 'trajectory' ? { color: '#1B4332', borderBottomColor: '#1B4332' } : {}}
          >
            <TrendingUp size={14} /> Daily Trajectory
          </button>
          <button
            className={`dm-tab ${activeTab === 'account' ? 'active' : ''}`}
            onClick={() => setActiveTab('account')}
            style={activeTab === 'account' ? { color: '#1B4332', borderBottomColor: '#1B4332' } : {}}
          >
            <Settings size={14} /> Account Settings
          </button>
        </div>

        {/* Panel Body */}
        <div className="dm-body">
          {/* ════════════ TAB 1: PROFILE ════════════ */}
          {activeTab === 'profile' && (
            <form onSubmit={handleSaveProfile}>
              <p className="dm-section-title">Participant Information</p>
              <div className="dm-form-grid">
                <div className="dm-field">
                  <label>First Name *</label>
                  <input
                    name="firstName"
                    value={form.firstName}
                    onChange={(e) => setForm({ ...form, firstName: e.target.value })}
                    required
                  />
                </div>
                <div className="dm-field">
                  <label>Last Name *</label>
                  <input
                    name="lastName"
                    value={form.lastName}
                    onChange={(e) => setForm({ ...form, lastName: e.target.value })}
                    required
                  />
                </div>

                <div className="dm-field span2">
                  <label>Work Email (Login ID) *</label>
                  <input
                    name="email"
                    type="email"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    required
                  />
                </div>

                <div className="dm-field">
                  <label>Phone Number (Optional)</label>
                  <input
                    name="phone"
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    placeholder="e.g. +91 98765 43210"
                  />
                </div>

                <div className="dm-field">
                  <label>{isGeneralClient ? 'Role / Focus (Optional)' : 'Corporate Position / Designation *'}</label>
                  <input
                    name="position"
                    value={form.position}
                    onChange={(e) => setForm({ ...form, position: e.target.value })}
                    placeholder={isGeneralClient ? 'e.g. Leadership Growth Client' : 'e.g. Senior Project Manager'}
                    required={!isGeneralClient}
                  />
                </div>

                {!isGeneralClient && (
                  <>
                    <div className="dm-field">
                      <label>Corporate Division Tier *</label>
                      <select
                        name="division"
                        value={form.division}
                        onChange={(e) => setForm({ ...form, division: e.target.value })}
                        required
                      >
                        {availableDivisions.map((div) => (
                          <option key={div} value={div}>
                            {div}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="dm-field">
                      <label>Cohort / Sub-Group (Optional)</label>
                      <input
                        name="subGroup"
                        value={form.subGroup || ''}
                        onChange={(e) => setForm({ ...form, subGroup: e.target.value })}
                        placeholder="e.g. Squad Alpha, Batch 1"
                      />
                    </div>

                    <div className="dm-field">
                      <label>Assigned Organisation *</label>
                      <select
                        name="organizationId"
                        value={form.organizationId}
                        onChange={(e) => setForm({ ...form, organizationId: e.target.value })}
                        required
                      >
                        <option value="">Select Organisation</option>
                        {organizations.map((org) => (
                          <option key={org._id} value={org._id}>
                            {org.name} ({org.code})
                          </option>
                        ))}
                      </select>
                    </div>
                  </>
                )}
              </div>

              {profileMsg && (
                <div
                  className={`dm-inline-msg ${profileMsg.type}`}
                  style={{
                    marginTop: '1rem',
                    padding: '0.65rem 1rem',
                    borderRadius: '8px',
                    fontSize: '0.85rem',
                    background: profileMsg.type === 'success' ? '#ECFDF5' : '#FEF2F2',
                    color: profileMsg.type === 'success' ? '#065F46' : '#DC2626',
                    border: `1px solid ${profileMsg.type === 'success' ? '#A7F3D0' : '#FECACA'}`,
                  }}
                >
                  {profileMsg.text}
                </div>
              )}

              <div style={{ marginTop: '1.75rem', display: 'flex', justifyContent: 'flex-end' }}>
                <button
                  type="submit"
                  disabled={savingProfile}
                  className="dm-action-btn primary"
                  style={{
                    background: '#1B4332',
                    borderColor: '#1B4332',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 6,
                    padding: '0.6rem 1.4rem',
                    borderRadius: '9999px',
                    fontWeight: 700,
                  }}
                >
                  <Save size={15} /> {savingProfile ? 'Saving...' : 'Save Profile Changes'}
                </button>
              </div>

              {/* Direct Quick Password Change inside Profile View */}
              <div style={{ marginTop: '2rem', paddingTop: '1.5rem', borderTop: '1px solid #E5E7EB' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '0.35rem' }}>
                  <Key size={16} color="#1B4332" />
                  <h4 style={{ margin: 0, fontSize: '0.95rem', fontWeight: 700, color: '#111827' }}>Change Account Password</h4>
                </div>
                <p style={{ margin: '0 0 0.85rem', fontSize: '0.8rem', color: '#6B7280' }}>
                  Set a new password for portal login. Initial password is their email: <strong style={{ color: '#1B4332' }}>{employee.email}</strong>
                </p>
                <div style={{ display: 'flex', gap: '0.6rem', maxWidth: '480px' }}>
                  <input
                    type="password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Enter new password (min. 6 chars)"
                    className="dm-inline-input"
                    style={{ flex: 1, padding: '0.55rem 0.85rem', borderRadius: '8px', border: '1px solid #D1D5DB', fontSize: '0.85rem' }}
                  />
                  <button
                    type="button"
                    onClick={handlePasswordChange}
                    className="dm-action-btn primary"
                    style={{ background: '#1B4332', borderColor: '#1B4332', whiteSpace: 'nowrap', borderRadius: '8px', padding: '0.55rem 1.1rem', fontSize: '0.85rem', fontWeight: 600 }}
                    disabled={passLoading}
                  >
                    {passLoading ? 'Updating...' : 'Change Password'}
                  </button>
                </div>
                {passMsg && (
                  <div
                    className={`dm-inline-msg ${passMsg.type}`}
                    style={{
                      marginTop: '0.6rem',
                      fontSize: '0.82rem',
                      color: passMsg.type === 'success' ? '#059669' : '#DC2626',
                    }}
                  >
                    {passMsg.text}
                  </div>
                )}
              </div>
            </form>
          )}

          {/* ════════════ TAB 2: WHEEL OF LIFE / EVALUATIONS ════════════ */}
          {activeTab === 'evaluations' && (
            <div>
              <p className="dm-section-title">Transformation Programme Progress</p>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem', marginBottom: '1.5rem' }}>
                {/* Pre Assessment Card */}
                <div
                  style={{
                    padding: '1rem 1.25rem',
                    border: '1px solid #E5E7EB',
                    borderRadius: '12px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    background: employee.onboardingStatus?.preAssessmentCompleted ? '#F0FDF4' : '#FFFBEB',
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 700, fontSize: '0.95rem', color: '#111827' }}>
                      Pre-Programme Wheel of Life
                    </div>
                    <div style={{ fontSize: '0.8rem', color: '#6B7280', marginTop: 2 }}>
                      Baseline evaluation across 8 dimensions of life
                    </div>
                  </div>
                  <div>
                    {employee.onboardingStatus?.preAssessmentCompleted ? (
                      <span
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 4,
                          fontSize: '0.8rem',
                          fontWeight: 700,
                          color: '#059669',
                        }}
                      >
                        <CheckCircle size={15} /> Submitted
                      </span>
                    ) : (
                      <span
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 4,
                          fontSize: '0.8rem',
                          fontWeight: 700,
                          color: '#D97706',
                        }}
                      >
                        <Clock size={15} /> Pending Submission
                      </span>
                    )}
                  </div>
                </div>

                {/* Mid Assessment Card (Corporate Only) */}
                {!isGeneralClient && (
                <div
                  style={{
                    padding: '1rem 1.25rem',
                    border: '1px solid #E5E7EB',
                    borderRadius: '12px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    background: '#FAFAFA',
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 700, fontSize: '0.95rem', color: '#111827' }}>
                      Mid-Programme Transformation Checkpoint
                    </div>
                    <div style={{ fontSize: '0.8rem', color: '#6B7280', marginTop: 2 }}>
                      Progress assessment mid-way through workshops
                    </div>
                  </div>
                  <div>
                    <span style={{ fontSize: '0.8rem', color: '#9CA3AF', fontWeight: 600 }}>
                      Scheduled Phase
                    </span>
                  </div>
                </div>
                )}

                {/* Post Assessment Card */}
                <div
                  style={{
                    padding: '1rem 1.25rem',
                    border: '1px solid #E5E7EB',
                    borderRadius: '12px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    background: '#FAFAFA',
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 700, fontSize: '0.95rem', color: '#111827' }}>
                      Post-Programme Graduation Assessment
                    </div>
                    <div style={{ fontSize: '0.8rem', color: '#6B7280', marginTop: 2 }}>
                      Final outcomes &amp; transformation progression review
                    </div>
                  </div>
                  <div>
                    <span style={{ fontSize: '0.8rem', color: '#9CA3AF', fontWeight: 600 }}>
                      Scheduled Phase
                    </span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ════════════ TAB 3: ACCOUNT SETTINGS ════════════ */}
          {activeTab === 'account' && (
            <div className="dm-account-settings">
              <p className="dm-section-title">Account Administration</p>

              {/* Password Section */}
              <div className="dm-settings-card">
                <div className="dm-card-icon" style={{ background: 'rgba(27, 67, 50, 0.1)', color: '#1B4332' }}>
                  <Key size={18} />
                </div>
                <div className="dm-card-body">
                  <h4 className="dm-card-title">Change Account Password</h4>
                  <p className="dm-card-desc">
                    Set a new password for this employee's portal login.
                    <br />
                    <span style={{ fontSize: '0.78rem', color: '#6B7280' }}>
                      (Initial password upon employee creation is their email: <strong>{employee.email}</strong>)
                    </span>
                  </p>
                  <form onSubmit={handlePasswordChange} className="dm-settings-form">
                    <div className="dm-input-group">
                      <input
                        type="password"
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder="Enter new password (min. 6 chars)"
                        className="dm-inline-input"
                      />
                      <button
                        type="submit"
                        className="dm-action-btn primary"
                        style={{ background: '#1B4332', borderColor: '#1B4332' }}
                        disabled={passLoading}
                      >
                        {passLoading ? 'Updating...' : 'Change Password'}
                      </button>
                    </div>
                  </form>
                  {passMsg && (
                    <div
                      className={`dm-inline-msg ${passMsg.type}`}
                      style={{
                        marginTop: '0.5rem',
                        fontSize: '0.82rem',
                        color: passMsg.type === 'success' ? '#059669' : '#DC2626',
                      }}
                    >
                      {passMsg.text}
                    </div>
                  )}
                </div>
              </div>

              {/* Enable / Disable Section */}
              <div className="dm-settings-card">
                <div
                  className="dm-card-icon"
                  style={{
                    background: isDisabled ? '#FEE2E2' : '#FEF3C7',
                    color: isDisabled ? '#DC2626' : '#D97706',
                  }}
                >
                  <ShieldAlert size={18} />
                </div>
                <div className="dm-card-body">
                  <h4 className="dm-card-title">Deactivate / Block Account</h4>
                  <p className="dm-card-desc">
                    Temporarily restrict this employee from logging into their Pupa portal.
                  </p>
                  <div className="dm-status-row">
                    <div className="dm-status-indicator">
                      Status:{' '}
                      <span className={`dm-status-badge ${isDisabled ? 'disabled' : 'active'}`}>
                        {isDisabled ? 'Blocked / Disabled' : 'Active'}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={handleToggleStatus}
                      className={`dm-action-btn ${isDisabled ? 'success' : 'warning'}`}
                      disabled={statusLoading}
                    >
                      {statusLoading
                        ? 'Processing...'
                        : isDisabled
                        ? 'Enable Account'
                        : 'Block / Disable Account'}
                    </button>
                  </div>
                  {statusMsg && (
                    <div
                      className={`dm-inline-msg ${statusMsg.type}`}
                      style={{
                        marginTop: '0.75rem',
                        fontSize: '0.82rem',
                        color: statusMsg.type === 'success' ? '#059669' : '#DC2626',
                      }}
                    >
                      {statusMsg.text}
                    </div>
                  )}
                </div>
              </div>

              {/* Deletion Section */}
              <div className="dm-settings-card danger">
                <div className="dm-card-icon">
                  <Trash2 size={18} />
                </div>
                <div className="dm-card-body">
                  <h4 className="dm-card-title">Permanently Delete Employee Account</h4>
                  <p className="dm-card-desc text-danger">
                    This will permanently remove the employee's profile, credentials, and Wheel of Life
                    assessment submissions from the system. This action cannot be reversed.
                  </p>
                  <form onSubmit={handleDeleteEmployee} className="dm-settings-form delete-form">
                    <label className="dm-confirm-label">
                      To confirm, type this employee's first name (
                      <strong>{form.firstName || employee.firstName}</strong>):
                    </label>
                    <div className="dm-input-group">
                      <input
                        type="text"
                        value={deleteConfirmInput}
                        onChange={(e) => setDeleteConfirmInput(e.target.value)}
                        placeholder="Type first name to confirm"
                        className="dm-inline-input confirm-input"
                      />
                      <button
                        type="submit"
                        className="dm-action-btn danger"
                        disabled={
                          deleteLoading ||
                          deleteConfirmInput.trim().toLowerCase() !==
                            (form.firstName || employee.firstName || '').trim().toLowerCase()
                        }
                      >
                        {deleteLoading ? 'Deleting...' : 'Delete Permanently'}
                      </button>
                    </div>
                  </form>
                  {deleteMsg && (
                    <div
                      className={`dm-inline-msg ${deleteMsg.type}`}
                      style={{
                        marginTop: '0.5rem',
                        fontSize: '0.82rem',
                        color: '#DC2626',
                      }}
                    >
                      {deleteMsg.text}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* ════════════ TAB: DAILY TRANSFORMATION & TRAJECTORY ════════════ */}
          {activeTab === 'trajectory' && (
            isGeneralClient ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1.15rem' }}>
                <p className="dm-section-title">Client Habit Domains, Custom Tasks &amp; 30-Day Growth</p>

                {trajectoryLoading ? (
                  <div style={{ padding: '2.5rem 1rem', textAlign: 'center', color: '#6B7280', fontWeight: 600 }}>
                    Loading client habit domains &amp; tasks...
                  </div>
                ) : !generalReport ? (
                  <div style={{ padding: '2rem 1rem', textAlign: 'center', color: '#9CA3AF' }}>
                    No habit tracker data available yet.
                  </div>
                ) : (
                  <>
                    {/* Summary KPIs */}
                    <div
                      style={{
                        display: 'grid',
                        gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
                        gap: '10px',
                      }}
                    >
                      <div style={{ background: '#ECFDF5', border: '1px solid #A7F3D0', padding: '10px 12px', borderRadius: '12px' }}>
                        <div style={{ fontSize: '0.7rem', fontWeight: 700, color: '#065F46', textTransform: 'uppercase' }}>Overall Average</div>
                        <div style={{ fontSize: '1.25rem', fontWeight: 900, color: '#1B4332', marginTop: 2 }}>
                          {generalReport.summary?.overallAverage !== null && generalReport.summary?.overallAverage !== undefined
                            ? `${generalReport.summary.overallAverage} / 10`
                            : '—'}
                        </div>
                      </div>
                      <div style={{ background: '#F0FDF4', border: '1px solid #BBF7D0', padding: '10px 12px', borderRadius: '12px' }}>
                        <div style={{ fontSize: '0.7rem', fontWeight: 700, color: '#166534', textTransform: 'uppercase' }}>Days Logged</div>
                        <div style={{ fontSize: '1.25rem', fontWeight: 900, color: '#14532D', marginTop: 2 }}>
                          {generalReport.summary?.daysSubmitted || 0} / {generalReport.dateRange?.totalDays || 0}
                        </div>
                      </div>
                      <div style={{ background: '#EFF6FF', border: '1px solid #BFDBFE', padding: '10px 12px', borderRadius: '12px' }}>
                        <div style={{ fontSize: '0.7rem', fontWeight: 700, color: '#1E40AF', textTransform: 'uppercase' }}>Active Tasks</div>
                        <div style={{ fontSize: '1.25rem', fontWeight: 900, color: '#1E3A8A', marginTop: 2 }}>
                          {generalReport.tasks?.length || 0}
                        </div>
                      </div>
                    </div>

                    {/* Client-Specific Domains & Tasks Balance (Personal, Professional + Client-Added Custom Categories & Tasks) */}
                    <div
                      style={{
                        background: '#FFFFFF',
                        border: '1px solid #E5E7EB',
                        borderRadius: '14px',
                        padding: '1rem 1.15rem',
                      }}
                    >
                      <div style={{ fontWeight: 800, fontSize: '0.95rem', color: '#111827', marginBottom: '0.85rem' }}>
                        Habit Domains &amp; Tasks Balance
                      </div>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                        {(generalReport.categoryReports || []).map((cat) => {
                          const avgPct = cat.average !== null && cat.average !== undefined ? Math.min(100, Math.round((cat.average / 10) * 100)) : 0;
                          return (
                            <div
                              key={cat.key}
                              style={{
                                border: '1px solid #E5E7EB',
                                borderRadius: '12px',
                                padding: '0.85rem 1rem',
                                background: '#FAFAFA',
                              }}
                            >
                              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.45rem', gap: '0.5rem', flexWrap: 'wrap' }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                                  <span style={{ width: 9, height: 9, borderRadius: '50%', background: cat.color || '#1B4332', display: 'inline-block' }} />
                                  <strong style={{ fontSize: '0.88rem', color: '#111827' }}>{cat.name}</strong>
                                  {cat.subtitle && (
                                    <span style={{ fontSize: '0.75rem', color: '#6B7280' }}>({cat.subtitle})</span>
                                  )}
                                  {!cat.isDefault && (
                                    <span style={{ fontSize: '0.66rem', fontWeight: 800, padding: '1px 6px', borderRadius: '999px', background: '#EEF2FF', color: '#4338CA' }}>
                                      Client Added
                                    </span>
                                  )}
                                </div>
                                <strong style={{ fontSize: '0.85rem', color: '#1B4332' }}>
                                  {cat.average !== null && cat.average !== undefined ? `${cat.average.toFixed(1)} / 10` : 'No logs'}
                                </strong>
                              </div>

                              <div style={{ height: 7, background: '#E5E7EB', borderRadius: '999px', overflow: 'hidden', marginBottom: '0.65rem' }}>
                                <div style={{ width: `${avgPct}%`, height: '100%', background: cat.color || '#1B4332', borderRadius: '999px' }} />
                              </div>

                              {/* Tasks inside this domain (including client-added custom tasks) */}
                              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem' }}>
                                {(cat.tasks || []).map((t) => (
                                  <div
                                    key={t.key}
                                    style={{
                                      display: 'inline-flex',
                                      alignItems: 'center',
                                      gap: '0.35rem',
                                      padding: '4px 9px',
                                      borderRadius: '8px',
                                      background: '#FFFFFF',
                                      border: t.isDefault ? '1px solid #E2E8F0' : '1px solid #C7D2FE',
                                      fontSize: '0.74rem',
                                    }}
                                  >
                                    <span style={{ fontWeight: 700, color: '#1F2937' }}>{t.title}</span>
                                    {!t.isDefault && (
                                      <span style={{ fontSize: '0.64rem', fontWeight: 800, color: '#4338CA', background: '#EEF2FF', padding: '1px 5px', borderRadius: '999px' }}>
                                        Custom
                                      </span>
                                    )}
                                    <span style={{ fontWeight: 800, color: '#0F766E' }}>
                                      {t.average !== null && t.average !== undefined ? `${t.average.toFixed(1)}/10` : '—'}
                                    </span>
                                  </div>
                                ))}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {/* Individual Per-Task Habit Metrics Strips & Graphs */}
                    <GeneralHabitMetricsReport
                      report={generalReport}
                      editableStartDate
                      onUpdateStartDate={handleUpdateClientStartDate}
                      onChangeDateRange={(newRange) => loadGeneralClientReport(newRange)}
                    />
                  </>
                )}
              </div>
            ) : (
            <div>
              <p className="dm-section-title">Daily Transformation Habits &amp; Monthly Trajectory</p>

              {/* Employee Streak Badges */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
                  gap: '12px',
                  marginBottom: '1.25rem',
                }}
              >
                <div style={{ background: '#FFFBEB', border: '1px solid #FDE68A', padding: '12px 14px', borderRadius: '12px', display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <Flame size={24} color="#D97706" />
                  <div>
                    <div style={{ fontSize: '0.72rem', fontWeight: 700, color: '#92400E', textTransform: 'uppercase' }}>Current Daily Streak</div>
                    <div style={{ fontSize: '1.3rem', fontWeight: 900, color: '#78350F' }}>
                      {employee.streak?.current || 0} <span style={{ fontSize: '0.8rem', fontWeight: 600 }}>Days</span>
                    </div>
                  </div>
                </div>

                <div style={{ background: '#F0FDF4', border: '1px solid #BBF7D0', padding: '12px 14px', borderRadius: '12px', display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <TrendingUp size={24} color="#166534" />
                  <div>
                    <div style={{ fontSize: '0.72rem', fontWeight: 700, color: '#166534', textTransform: 'uppercase' }}>Longest Streak</div>
                    <div style={{ fontSize: '1.3rem', fontWeight: 900, color: '#14532D' }}>
                      {employee.streak?.longest || 0} <span style={{ fontSize: '0.8rem', fontWeight: 600 }}>Days</span>
                    </div>
                  </div>
                </div>

                <div style={{ background: '#EFF6FF', border: '1px solid #BFDBFE', padding: '12px 14px', borderRadius: '12px', display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <Clock size={24} color="#1E40AF" />
                  <div>
                    <div style={{ fontSize: '0.72rem', fontWeight: 700, color: '#1E40AF', textTransform: 'uppercase' }}>Last Active Date</div>
                    <div style={{ fontSize: '1.1rem', fontWeight: 800, color: '#1E3A8A' }}>
                      {employee.streak?.lastActiveDate || 'No submissions yet'}
                    </div>
                  </div>
                </div>
              </div>

              {/* Trajectory Chart */}
              <MonthlyGrowthTrajectoryChart
                trajectoryData={trajectoryData}
                isLoading={trajectoryLoading}
                title={`${employee.firstName}'s Monthly Points Trajectory`}
              />
            </div>
            )
          )}
        </div>
      </div>
    </div>
  );
}
