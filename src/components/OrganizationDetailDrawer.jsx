import React, { useState, useEffect } from 'react';
import {
  X,
  Building2,
  Users,
  Settings,
  Trash2,
  Save,
  Phone,
  Mail,
  ShieldAlert,
  GraduationCap,
  Check,
  Search,
  Eye,
  Copy,
  RefreshCw,
  Key,
  CheckCircle,
  Globe,
  Calendar,
  Layers,
  Clock,
  Award,
  Download,
} from 'lucide-react';
import pupaApi, { exportOrgEmployeesToExcel } from '../services/pupaApi';
import { AdminLoader } from './AdminLoadingState';
import '../styles/DetailModal.css';

export default function OrganizationDetailDrawer({
  isOpen,
  onClose,
  organization,
  onUpdated,
  onDeleted,
}) {
  const [activeTab, setActiveTab] = useState('settings'); // 'settings' | 'faculty' | 'employees' | 'spectator' | 'admin'

  const [form, setForm] = useState({
    name: '',
    code: '',
    industry: '',
    programStartDate: '',
    contactPersonName: '',
    contactPersonEmail: '',
    contactPersonPhone: '',
    environmentScope: {
      mode: 'within',
      appliesTo: 'both',
      selectiveClusters: [
        { clusterName: 'Cluster 1', tiers: ['Team members', 'Team lead'] },
      ],
    },
    leaderboardConfig: {
      timeframe: 'all_time',
      customStartDate: '',
      customEndDate: '',
    },
  });

  const [employees, setEmployees] = useState([]);
  const [divisionFilter, setDivisionFilter] = useState('All');
  const [loadingEmployees, setLoadingEmployees] = useState(false);
  const [exportingExcel, setExportingExcel] = useState(false);

  const handleExportEmployeesExcel = async () => {
    if (!organization?._id || exportingExcel) return;
    try {
      setExportingExcel(true);
      await exportOrgEmployeesToExcel(organization, employees, customTiers);
    } catch (err) {
      console.error('Error exporting employees to Excel:', err);
      setMessage({ type: 'error', text: err.message || 'Failed to export employees to Excel' });
    } finally {
      setExportingExcel(false);
    }
  };
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [message, setMessage] = useState(null);
  const [deleteConfirmCode, setDeleteConfirmCode] = useState('');

  // Spectator state
  const [spectatorAccess, setSpectatorAccess] = useState({
    enabled: true,
    code: '',
  });
  const [copiedCode, setCopiedCode] = useState(false);
  const [generatingCode, setGeneratingCode] = useState(false);
  const [togglingSpectator, setTogglingSpectator] = useState(false);

  // Faculty assignment state
  const [facultyList, setFacultyList] = useState([]);
  const [selectedFacultyIds, setSelectedFacultyIds] = useState([]);
  const [loadingFaculty, setLoadingFaculty] = useState(false);
  const [savingFaculty, setSavingFaculty] = useState(false);
  const [facultySearch, setFacultySearch] = useState('');

  // Corporate Custom Tiers state
  const [customTiers, setCustomTiers] = useState([]);
  const [newTierName, setNewTierName] = useState('');
  const [tierCounts, setTierCounts] = useState({});
  const [addingTier, setAddingTier] = useState(false);
  const [deletingTier, setDeletingTier] = useState(null);
  const [tierMessage, setTierMessage] = useState(null);

  const isGeneralClients = organization?.organizationType === 'general_clients';

  useEffect(() => {
    if (organization) {
      if (organization.organizationType === 'general_clients') {
        setActiveTab('settings');
      }
      const pStartDate = organization.programStartDate
        ? new Date(organization.programStartDate).toISOString().split('T')[0]
        : (organization.createdAt ? new Date(organization.createdAt).toISOString().split('T')[0] : '');

      const toDateInputStr = (val) => (val ? new Date(val).toISOString().split('T')[0] : '');

      setForm({
        name: organization.name || '',
        code: organization.code || '',
        industry: organization.industry || 'Corporate',
        programStartDate: pStartDate,
        tierStartDates: {
          seniorManagers: toDateInputStr(organization.tierStartDates?.seniorManagers) || pStartDate,
          managers: toDateInputStr(organization.tierStartDates?.managers) || pStartDate,
          teamLead: toDateInputStr(organization.tierStartDates?.teamLead) || pStartDate,
          teamMembers: toDateInputStr(organization.tierStartDates?.teamMembers) || pStartDate,
        },
        contactPersonName: organization.contactPerson?.name || '',
        contactPersonEmail: organization.contactPerson?.email || '',
        contactPersonPhone: organization.contactPerson?.phone || '',
        environmentScope: {
          mode: organization.environmentScope?.mode || 'within',
          appliesTo: organization.environmentScope?.appliesTo || 'both',
          selectiveClusters: organization.environmentScope?.selectiveClusters?.filter((c) => c.tiers?.length > 0)?.length > 0
            ? organization.environmentScope.selectiveClusters.filter((c) => c.tiers?.length > 0)
            : [
                { clusterName: 'Cluster 1', tiers: ['Team members', 'Team lead'] },
              ],
        },
        leaderboardConfig: {
          timeframe: organization.leaderboardConfig?.timeframe || 'all_time',
          customStartDate: toDateInputStr(organization.leaderboardConfig?.customStartDate),
          customEndDate: toDateInputStr(organization.leaderboardConfig?.customEndDate),
        },
      });
      setMessage(null);
      setDeleteConfirmCode('');
      loadOrgEmployees(organization._id);
      loadOrganizationTiers(organization._id);

      // Initialize spectator access state
      setSpectatorAccess({
        enabled: organization.spectatorAccess?.enabled ?? true,
        code: organization.spectatorAccess?.code || '',
        generatedAt: organization.spectatorAccess?.generatedAt || null,
      });

      // Initialize selected faculty IDs
      const initialFacultyIds = (organization.assignedFaculty || []).map((f) =>
        typeof f === 'string' ? f : f._id
      );
      setSelectedFacultyIds(initialFacultyIds);
      loadFacultyList();
    }
  }, [organization]);

  const loadOrganizationTiers = async (orgId) => {
    try {
      const res = await pupaApi.getOrganizationTiers(orgId);
      if (res.data?.success) {
        setCustomTiers(res.data.customTiers || []);
        setTierCounts(res.data.counts || {});
      }
    } catch (err) {
      console.error('Error loading organization tiers:', err);
    }
  };

  const handleAddTier = async (e) => {
    e.preventDefault();
    if (!newTierName.trim() || !organization?._id) return;
    setAddingTier(true);
    setTierMessage(null);
    try {
      const res = await pupaApi.addOrganizationTier(organization._id, newTierName.trim());
      if (res.data?.success) {
        const updatedOrg = res.data.organization || { ...organization, customTiers: res.data.customTiers };
        setCustomTiers(res.data.customTiers || []);
        setNewTierName('');
        setTierMessage({ type: 'success', text: res.data.message });
        loadOrganizationTiers(organization._id);
        if (onUpdated) onUpdated(updatedOrg);
      }
    } catch (err) {
      setTierMessage({
        type: 'error',
        text: err.response?.data?.message || 'Failed to add tier',
      });
    } finally {
      setAddingTier(false);
    }
  };

  const handleDeleteTier = async (tierName) => {
    if (!window.confirm(`Are you sure you want to remove the custom tier "${tierName}"?`)) return;
    setDeletingTier(tierName);
    setTierMessage(null);
    try {
      const res = await pupaApi.deleteOrganizationTier(organization._id, tierName);
      if (res.data?.success) {
        const updatedOrg = res.data.organization || { ...organization, customTiers: res.data.customTiers };
        setCustomTiers(res.data.customTiers || []);
        setTierMessage({ type: 'success', text: res.data.message });
        loadOrganizationTiers(organization._id);
        if (onUpdated) onUpdated(updatedOrg);
      }
    } catch (err) {
      setTierMessage({
        type: 'error',
        text: err.response?.data?.message || 'Failed to delete tier',
      });
    } finally {
      setDeletingTier(null);
    }
  };

  const handleCopyCode = () => {
    if (!spectatorAccess.code) return;
    navigator.clipboard.writeText(spectatorAccess.code);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  const handleGenerateSpectatorCode = async () => {
    if (!organization?._id) return;
    try {
      setGeneratingCode(true);
      const res = await pupaApi.generateSpectatorCode(organization._id);
      if (res.data?.success && res.data.spectatorAccess) {
        setSpectatorAccess(res.data.spectatorAccess);
        setMessage({ type: 'success', text: `New Spectator Code generated: ${res.data.spectatorAccess.code}` });
        if (onUpdated) onUpdated(res.data.organization);
      }
    } catch (err) {
      setMessage({ type: 'error', text: err.response?.data?.message || 'Failed to generate spectator code.' });
    } finally {
      setGeneratingCode(false);
    }
  };

  const handleToggleSpectatorAccess = async () => {
    if (!organization?._id) return;
    try {
      setTogglingSpectator(true);
      const targetState = !spectatorAccess.enabled;
      const res = await pupaApi.toggleSpectatorAccess(organization._id, targetState);
      if (res.data?.success && res.data.spectatorAccess) {
        setSpectatorAccess(res.data.spectatorAccess);
        setMessage({
          type: 'success',
          text: `Spectator Access is now ${res.data.spectatorAccess.enabled ? 'Enabled' : 'Disabled'}.`,
        });
        if (onUpdated) onUpdated(res.data.organization);
      }
    } catch (err) {
      setMessage({ type: 'error', text: err.response?.data?.message || 'Failed to toggle spectator access.' });
    } finally {
      setTogglingSpectator(false);
    }
  };

  const loadFacultyList = async () => {
    try {
      setLoadingFaculty(true);
      const res = await pupaApi.getFacultyList();
      if (res.data?.success) {
        setFacultyList(res.data.faculty || []);
      }
    } catch (err) {
      console.error('Error loading faculty list:', err);
    } finally {
      setLoadingFaculty(false);
    }
  };

  const handleToggleFaculty = (facultyId) => {
    setSelectedFacultyIds((prev) =>
      prev.includes(facultyId) ? prev.filter((id) => id !== facultyId) : [...prev, facultyId]
    );
  };

  const handleSaveAssignedFaculty = async (e) => {
    e?.preventDefault();
    if (!organization?._id) return;
    setSavingFaculty(true);
    setMessage(null);
    try {
      const res = await pupaApi.assignFaculty(organization._id, selectedFacultyIds);
      if (res.data?.success) {
        setMessage({ type: 'success', text: 'Faculty assignments updated successfully!' });
        if (onUpdated) {
          onUpdated(res.data.organization);
        }
        setTimeout(() => setMessage(null), 3500);
      }
    } catch (err) {
      setMessage({
        type: 'error',
        text: err.response?.data?.message || 'Failed to update faculty assignments',
      });
    } finally {
      setSavingFaculty(false);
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

  const loadOrgEmployees = async (orgId) => {
    try {
      setLoadingEmployees(true);
      const res = await pupaApi.getEmployees({ organizationId: orgId });
      if (res.data?.success) {
        setEmployees(res.data.employees);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingEmployees(false);
    }
  };

  if (!isOpen || !organization) return null;

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    setSaving(true);
    setMessage(null);
    try {
      const payload = isGeneralClients
        ? {
            name: form.name.trim(),
            code: form.code.trim().toUpperCase(),
            industry: form.industry.trim(),
            contactPerson: {
              name: form.contactPersonName.trim(),
              email: form.contactPersonEmail.trim(),
              phone: form.contactPersonPhone.trim(),
            },
          }
        : {
            name: form.name.trim(),
            code: form.code.trim().toUpperCase(),
            industry: form.industry.trim(),
            programStartDate: form.programStartDate ? new Date(form.programStartDate).toISOString() : null,
            tierStartDates: {
              seniorManagers: form.tierStartDates?.seniorManagers ? new Date(form.tierStartDates.seniorManagers).toISOString() : null,
              managers: form.tierStartDates?.managers ? new Date(form.tierStartDates.managers).toISOString() : null,
              teamLead: form.tierStartDates?.teamLead ? new Date(form.tierStartDates.teamLead).toISOString() : null,
              teamMembers: form.tierStartDates?.teamMembers ? new Date(form.tierStartDates.teamMembers).toISOString() : null,
            },
            contactPerson: {
              name: form.contactPersonName.trim(),
              email: form.contactPersonEmail.trim(),
              phone: form.contactPersonPhone.trim(),
            },
            environmentScope: {
              mode: form.environmentScope?.mode || 'within',
              appliesTo: form.environmentScope?.appliesTo || 'both',
              selectiveClusters: (form.environmentScope?.selectiveClusters || [])
                .filter((c) => c.clusterName?.trim() && Array.isArray(c.tiers) && c.tiers.length > 0)
                .map((c) => ({
                  clusterName: c.clusterName.trim(),
                  tiers: c.tiers,
                })),
            },
            leaderboardConfig: {
              timeframe: form.leaderboardConfig?.timeframe || 'all_time',
              customStartDate: form.leaderboardConfig?.customStartDate
                ? new Date(form.leaderboardConfig.customStartDate).toISOString()
                : null,
              customEndDate: form.leaderboardConfig?.customEndDate
                ? new Date(form.leaderboardConfig.customEndDate).toISOString()
                : null,
            },
          };

      const res = await pupaApi.updateOrganization(organization._id, payload);

      if (res.data?.success) {
        setMessage({ type: 'success', text: 'Organisation details saved successfully!' });
        onUpdated(res.data.organization);
        setTimeout(() => setMessage(null), 3500);
      }
    } catch (err) {
      setMessage({
        type: 'error',
        text: err.response?.data?.message || 'Failed to update organisation',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteOrg = async (e) => {
    e.preventDefault();
    const expected = (form.code || organization.code || '').trim().toUpperCase();
    if (deleteConfirmCode.trim().toUpperCase() !== expected) {
      setMessage({ type: 'error', text: 'Organisation code does not match. Please verify.' });
      return;
    }

    setDeleting(true);
    try {
      const res = await pupaApi.deleteOrganization(organization._id);
      if (res.data?.success) {
        alert(`Organisation "${organization.name}" was successfully deleted.`);
        onDeleted(organization._id);
        onClose();
      }
    } catch (err) {
      setMessage({
        type: 'error',
        text: err.response?.data?.message || 'Failed to delete organisation',
      });
    } finally {
      setDeleting(false);
    }
  };

  const filteredEmployees =
    divisionFilter === 'All'
      ? employees
      : employees.filter((e) => e.division === divisionFilter);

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
            {organization.code ? organization.code.slice(0, 2) : 'OR'}
          </div>

          <div className="dm-header-info">
            <h2 className="dm-header-name">{organization.name}</h2>
            <div className="dm-stat-pills" style={{ marginTop: '0.35rem' }}>
              <span className="dm-stat-pill" style={{ background: 'rgba(27, 67, 50, 0.1)', color: '#1B4332', fontWeight: 700 }}>
                Code: {organization.code}
              </span>
              <span className="dm-stat-pill">
                <Building2 size={10} /> {organization.industry || 'Corporate'}
              </span>
              <span className="dm-stat-pill">
                <Users size={10} /> {employees.length} Enrolled Participants
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={handleExportEmployeesExcel}
            disabled={exportingExcel}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.4rem',
              padding: '0.45rem 0.9rem',
              borderRadius: '8px',
              background: '#1B4332',
              color: '#FFFFFF',
              border: 'none',
              fontSize: '0.78rem',
              fontWeight: 700,
              cursor: exportingExcel ? 'not-allowed' : 'pointer',
              marginRight: '0.5rem',
              whiteSpace: 'nowrap',
            }}
            title="Export all employees divided into separate Excel sheets by division"
          >
            <Download size={14} />
            {exportingExcel ? 'Exporting...' : 'Export Employee List (.xlsx)'}
          </button>

          <button className="dm-close-btn" onClick={onClose} aria-label="Close panel">
            <X size={16} />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="dm-tabs">
          <button
            className={`dm-tab ${activeTab === 'settings' ? 'active' : ''}`}
            onClick={() => setActiveTab('settings')}
            style={activeTab === 'settings' ? { color: '#1B4332', borderBottomColor: '#1B4332' } : {}}
          >
            <Settings size={14} /> Details &amp; Rename
          </button>
          {!isGeneralClients && (
            <>
              <button
                className={`dm-tab ${activeTab === 'faculty' ? 'active' : ''}`}
                onClick={() => setActiveTab('faculty')}
                style={activeTab === 'faculty' ? { color: '#1B4332', borderBottomColor: '#1B4332' } : {}}
              >
                <GraduationCap size={14} /> Assigned Faculty ({selectedFacultyIds.length})
              </button>
              <button
                className={`dm-tab ${activeTab === 'employees' ? 'active' : ''}`}
                onClick={() => setActiveTab('employees')}
                style={activeTab === 'employees' ? { color: '#1B4332', borderBottomColor: '#1B4332' } : {}}
              >
                <Users size={14} /> Employees ({employees.length})
              </button>
              <button
                className={`dm-tab ${activeTab === 'tiers' ? 'active' : ''}`}
                onClick={() => setActiveTab('tiers')}
                style={activeTab === 'tiers' ? { color: '#1B4332', borderBottomColor: '#1B4332' } : {}}
              >
                <Layers size={14} /> Corporate Tiers ({4 + (customTiers?.length || 0)})
              </button>
              <button
                className={`dm-tab ${activeTab === 'spectator' ? 'active' : ''}`}
                onClick={() => setActiveTab('spectator')}
                style={activeTab === 'spectator' ? { color: '#1B4332', borderBottomColor: '#1B4332' } : {}}
              >
                <Eye size={14} /> Spectator Access
              </button>
              <button
                className={`dm-tab ${activeTab === 'admin' ? 'active' : ''}`}
                onClick={() => setActiveTab('admin')}
                style={activeTab === 'admin' ? { color: '#1B4332', borderBottomColor: '#1B4332' } : {}}
              >
                <ShieldAlert size={14} /> Administration
              </button>
            </>
          )}
        </div>

        {/* Panel Body */}
        <div className="dm-body">
          {message && (
            <div
              className={`dm-inline-msg ${message.type}`}
              style={{
                padding: '0.65rem 1rem',
                borderRadius: '8px',
                fontSize: '0.85rem',
                background: message.type === 'success' ? '#ECFDF5' : '#FEF2F2',
                color: message.type === 'success' ? '#065F46' : '#DC2626',
                border: `1px solid ${message.type === 'success' ? '#A7F3D0' : '#FECACA'}`,
              }}
            >
              {message.text}
            </div>
          )}

          {/* ════════════ TAB 1: DETAILS & SETTINGS ════════════ */}
          {activeTab === 'settings' && (
            <form onSubmit={handleSaveSettings}>
              <p className="dm-section-title">Client Information</p>
              <div className="dm-form-grid">
                <div className="dm-field span2">
                  <label>Organisation Name *</label>
                  <input
                    type="text"
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    required
                  />
                </div>

                <div className="dm-field">
                  <label>Organisation Code *</label>
                  <input
                    type="text"
                    value={form.code}
                    onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
                    required
                  />
                </div>

                <div className="dm-field">
                  <label>Industry / Sector</label>
                  <input
                    type="text"
                    value={form.industry}
                    onChange={(e) => setForm({ ...form, industry: e.target.value })}
                    placeholder="e.g. Healthcare, IT, Financial"
                  />
                </div>

                {!isGeneralClients && (
                <>
                <div className="dm-field span2" style={{ background: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: '12px', padding: '1rem', marginTop: '0.25rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem', flexWrap: 'wrap', gap: '0.5rem' }}>
                    <div>
                      <div style={{ fontWeight: 700, fontSize: '0.88rem', color: '#0F172A' }}>
                        Group Kickoff Dates (4 Program Tracks)
                      </div>
                      <small style={{ fontSize: '0.74rem', color: '#64748B' }}>
                        Each group has its own Day 1 start date. Dashboard banners and counters calculate &ldquo;Day X&rdquo; based on the employee&apos;s tier.
                      </small>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        const baseDate = form.programStartDate || new Date().toISOString().split('T')[0];
                        setForm({
                          ...form,
                          tierStartDates: {
                            seniorManagers: baseDate,
                            managers: baseDate,
                            teamLead: baseDate,
                            teamMembers: baseDate,
                          },
                        });
                      }}
                      style={{
                        fontSize: '0.74rem',
                        padding: '4px 10px',
                        background: '#EEF2FF',
                        color: '#4F46E5',
                        border: '1px solid #C7D2FE',
                        borderRadius: '6px',
                        cursor: 'pointer',
                        fontWeight: 600,
                      }}
                    >
                      Set Same Date For All 4
                    </button>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '0.75rem' }}>
                    {/* Senior Managers */}
                    <div style={{ background: '#FFFFFF', padding: '0.65rem 0.75rem', borderRadius: '8px', border: '1px solid #CBD5E1' }}>
                      <label style={{ display: 'block', fontSize: '0.76rem', fontWeight: 700, color: '#334155', marginBottom: '4px' }}>
                        👔 Senior managers
                      </label>
                      <input
                        type="date"
                        value={form.tierStartDates?.seniorManagers || ''}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            tierStartDates: {
                              ...form.tierStartDates,
                              seniorManagers: e.target.value,
                            },
                          })
                        }
                        style={{ width: '100%', padding: '5px 8px', borderRadius: '6px', border: '1px solid #D1D5DB', fontSize: '0.8rem', boxSizing: 'border-box' }}
                      />
                    </div>

                    {/* Managers */}
                    <div style={{ background: '#FFFFFF', padding: '0.65rem 0.75rem', borderRadius: '8px', border: '1px solid #CBD5E1' }}>
                      <label style={{ display: 'block', fontSize: '0.76rem', fontWeight: 700, color: '#334155', marginBottom: '4px' }}>
                        💼 Managers
                      </label>
                      <input
                        type="date"
                        value={form.tierStartDates?.managers || ''}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            tierStartDates: {
                              ...form.tierStartDates,
                              managers: e.target.value,
                            },
                          })
                        }
                        style={{ width: '100%', padding: '5px 8px', borderRadius: '6px', border: '1px solid #D1D5DB', fontSize: '0.8rem', boxSizing: 'border-box' }}
                      />
                    </div>

                    {/* Team lead */}
                    <div style={{ background: '#FFFFFF', padding: '0.65rem 0.75rem', borderRadius: '8px', border: '1px solid #CBD5E1' }}>
                      <label style={{ display: 'block', fontSize: '0.76rem', fontWeight: 700, color: '#334155', marginBottom: '4px' }}>
                        🎖️ Team lead
                      </label>
                      <input
                        type="date"
                        value={form.tierStartDates?.teamLead || ''}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            tierStartDates: {
                              ...form.tierStartDates,
                              teamLead: e.target.value,
                            },
                          })
                        }
                        style={{ width: '100%', padding: '5px 8px', borderRadius: '6px', border: '1px solid #D1D5DB', fontSize: '0.8rem', boxSizing: 'border-box' }}
                      />
                    </div>

                    {/* Team members */}
                    <div style={{ background: '#FFFFFF', padding: '0.65rem 0.75rem', borderRadius: '8px', border: '1px solid #CBD5E1' }}>
                      <label style={{ display: 'block', fontSize: '0.76rem', fontWeight: 700, color: '#334155', marginBottom: '4px' }}>
                        👥 Team members
                      </label>
                      <input
                        type="date"
                        value={form.tierStartDates?.teamMembers || ''}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            tierStartDates: {
                              ...form.tierStartDates,
                              teamMembers: e.target.value,
                            },
                          })
                        }
                        style={{ width: '100%', padding: '5px 8px', borderRadius: '6px', border: '1px solid #D1D5DB', fontSize: '0.8rem', boxSizing: 'border-box' }}
                      />
                    </div>
                  </div>
                </div>

                {/* ════════════ DYNAMIC ENVIRONMENT & VISIBILITY SCOPE ════════════ */}
                <div
                  className="dm-field span2"
                  style={{
                    background: '#F0FDF4',
                    border: '1.5px solid #BBF7D0',
                    borderRadius: '14px',
                    padding: '1.15rem',
                    marginTop: '0.5rem',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.4rem' }}>
                    <Globe size={18} color="#15803D" />
                    <span style={{ fontWeight: 800, fontSize: '0.92rem', color: '#14532D' }}>
                      Environment & Visibility Scope (Feed & Leaderboard)
                    </span>
                  </div>
                  <p style={{ margin: '0 0 1rem', fontSize: '0.78rem', color: '#166534', lineHeight: 1.4 }}>
                    Controls how community feed posts, leaderboards, and squad rankings are scoped. By default, environments are isolated (senior managers separate, team members separate).
                  </p>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '0.75rem', marginBottom: '1rem' }}>
                    {/* Option 1: Within */}
                    <div
                      onClick={() =>
                        setForm({
                          ...form,
                          environmentScope: { ...form.environmentScope, mode: 'within' },
                        })
                      }
                      style={{
                        padding: '0.85rem',
                        borderRadius: '10px',
                        border: `2px solid ${form.environmentScope?.mode === 'within' ? '#15803D' : '#E2E8F0'}`,
                        background: form.environmentScope?.mode === 'within' ? '#DCFCE7' : '#FFFFFF',
                        cursor: 'pointer',
                        transition: 'all 0.2s',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '4px' }}>
                        <span style={{ fontWeight: 700, fontSize: '0.84rem', color: '#0F172A' }}>
                          🔒 Within Environment
                        </span>
                        {form.environmentScope?.mode === 'within' && (
                          <span style={{ fontSize: '0.68rem', fontWeight: 800, color: '#15803D', background: '#FFFFFF', padding: '1px 6px', borderRadius: '4px' }}>
                            ACTIVE
                          </span>
                        )}
                      </div>
                      <small style={{ display: 'block', fontSize: '0.72rem', color: '#475569', lineHeight: 1.35 }}>
                        (Default) Isolated strictly to their own tier. Senior managers remain completely separate.
                      </small>
                    </div>

                    {/* Option 2: Across All */}
                    <div
                      onClick={() =>
                        setForm({
                          ...form,
                          environmentScope: { ...form.environmentScope, mode: 'across_all' },
                        })
                      }
                      style={{
                        padding: '0.85rem',
                        borderRadius: '10px',
                        border: `2px solid ${form.environmentScope?.mode === 'across_all' ? '#15803D' : '#E2E8F0'}`,
                        background: form.environmentScope?.mode === 'across_all' ? '#DCFCE7' : '#FFFFFF',
                        cursor: 'pointer',
                        transition: 'all 0.2s',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '4px' }}>
                        <span style={{ fontWeight: 700, fontSize: '0.84rem', color: '#0F172A' }}>
                          🌐 Across All (Org-Wide)
                        </span>
                        {form.environmentScope?.mode === 'across_all' && (
                          <span style={{ fontSize: '0.68rem', fontWeight: 800, color: '#15803D', background: '#FFFFFF', padding: '1px 6px', borderRadius: '4px' }}>
                            ACTIVE
                          </span>
                        )}
                      </div>
                      <small style={{ display: 'block', fontSize: '0.72rem', color: '#475569', lineHeight: 1.35 }}>
                        Whole organisation shares feed & leaderboards together across all 4 tiers.
                      </small>
                    </div>

                    {/* Option 3: Selective */}
                    <div
                      onClick={() =>
                        setForm({
                          ...form,
                          environmentScope: { ...form.environmentScope, mode: 'selective' },
                        })
                      }
                      style={{
                        padding: '0.85rem',
                        borderRadius: '10px',
                        border: `2px solid ${form.environmentScope?.mode === 'selective' ? '#15803D' : '#E2E8F0'}`,
                        background: form.environmentScope?.mode === 'selective' ? '#DCFCE7' : '#FFFFFF',
                        cursor: 'pointer',
                        transition: 'all 0.2s',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '4px' }}>
                        <span style={{ fontWeight: 700, fontSize: '0.84rem', color: '#0F172A' }}>
                          🔀 Selective Clusters
                        </span>
                        {form.environmentScope?.mode === 'selective' && (
                          <span style={{ fontSize: '0.68rem', fontWeight: 800, color: '#15803D', background: '#FFFFFF', padding: '1px 6px', borderRadius: '4px' }}>
                            ACTIVE
                          </span>
                        )}
                      </div>
                      <small style={{ display: 'block', fontSize: '0.72rem', color: '#475569', lineHeight: 1.35 }}>
                        Custom group combinations (e.g. Team members + Team lead together).
                      </small>
                    </div>
                  </div>

                  {/* Scope Application Customization: Both, Leaderboards Only, or Feed Only */}
                  <div style={{ marginTop: '0.85rem', paddingTop: '0.85rem', borderTop: '1px solid #DCFCE7' }}>
                    <div style={{ fontWeight: 700, fontSize: '0.82rem', color: '#14532D', marginBottom: '0.45rem' }}>
                      Scope Customization (Apply Scope To):
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '0.6rem' }}>
                      {/* Option: Both */}
                      <div
                        onClick={() =>
                          setForm({
                            ...form,
                            environmentScope: { ...form.environmentScope, appliesTo: 'both' },
                          })
                        }
                        style={{
                          padding: '0.65rem 0.85rem',
                          borderRadius: '8px',
                          border: `1.5px solid ${(form.environmentScope?.appliesTo || 'both') === 'both' ? '#15803D' : '#CBD5E1'}`,
                          background: (form.environmentScope?.appliesTo || 'both') === 'both' ? '#DCFCE7' : '#FFFFFF',
                          cursor: 'pointer',
                          transition: 'all 0.15s ease',
                        }}
                      >
                        <div style={{ fontWeight: 700, fontSize: '0.8rem', color: (form.environmentScope?.appliesTo || 'both') === 'both' ? '#14532D' : '#0F172A', marginBottom: '2px' }}>
                          🌟 Both (Feed &amp; Leaderboards)
                        </div>
                        <div style={{ fontSize: '0.7rem', color: '#475569', lineHeight: 1.3 }}>
                          Merges community feed &amp; streak leaderboards together.
                        </div>
                      </div>

                      {/* Option: Leaderboards Only */}
                      <div
                        onClick={() =>
                          setForm({
                            ...form,
                            environmentScope: { ...form.environmentScope, appliesTo: 'leaderboards_only' },
                          })
                        }
                        style={{
                          padding: '0.65rem 0.85rem',
                          borderRadius: '8px',
                          border: `1.5px solid ${form.environmentScope?.appliesTo === 'leaderboards_only' ? '#15803D' : '#CBD5E1'}`,
                          background: form.environmentScope?.appliesTo === 'leaderboards_only' ? '#DCFCE7' : '#FFFFFF',
                          cursor: 'pointer',
                          transition: 'all 0.15s ease',
                        }}
                      >
                        <div style={{ fontWeight: 700, fontSize: '0.8rem', color: form.environmentScope?.appliesTo === 'leaderboards_only' ? '#14532D' : '#0F172A', marginBottom: '2px' }}>
                          🏆 Leaderboards Only
                        </div>
                        <div style={{ fontSize: '0.7rem', color: '#475569', lineHeight: 1.3 }}>
                          Merges streak leaderboards; Feed remains isolated to member tier.
                        </div>
                      </div>

                      {/* Option: Feed Only */}
                      <div
                        onClick={() =>
                          setForm({
                            ...form,
                            environmentScope: { ...form.environmentScope, appliesTo: 'feed_only' },
                          })
                        }
                        style={{
                          padding: '0.65rem 0.85rem',
                          borderRadius: '8px',
                          border: `1.5px solid ${form.environmentScope?.appliesTo === 'feed_only' ? '#15803D' : '#CBD5E1'}`,
                          background: form.environmentScope?.appliesTo === 'feed_only' ? '#DCFCE7' : '#FFFFFF',
                          cursor: 'pointer',
                          transition: 'all 0.15s ease',
                        }}
                      >
                        <div style={{ fontWeight: 700, fontSize: '0.8rem', color: form.environmentScope?.appliesTo === 'feed_only' ? '#14532D' : '#0F172A', marginBottom: '2px' }}>
                          💬 Feed Only
                        </div>
                        <div style={{ fontSize: '0.7rem', color: '#475569', lineHeight: 1.3 }}>
                          Merges social feed; Streak leaderboards stay isolated to member tier.
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Selective Clusters Configuration */}
                  {form.environmentScope?.mode === 'selective' && (
                    <div style={{ background: '#FFFFFF', padding: '0.85rem', borderRadius: '10px', border: '1px solid #CBD5E1' }}>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.65rem' }}>
                        <div style={{ fontWeight: 700, fontSize: '0.82rem', color: '#0F172A' }}>
                          Configure Custom Clusters:
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            const nextNum = (form.environmentScope?.selectiveClusters?.length || 0) + 1;
                            const newClusters = [
                              ...(form.environmentScope?.selectiveClusters || []),
                              { clusterName: `Cluster ${nextNum}`, tiers: [] },
                            ];
                            setForm({
                              ...form,
                              environmentScope: { ...form.environmentScope, selectiveClusters: newClusters },
                            });
                          }}
                          style={{
                            border: '1px dashed #3B82F6',
                            background: '#EFF6FF',
                            color: '#1D4ED8',
                            fontSize: '0.72rem',
                            fontWeight: 700,
                            padding: '3px 8px',
                            borderRadius: '6px',
                            cursor: 'pointer',
                          }}
                        >
                          + Add Cluster
                        </button>
                      </div>

                      {(form.environmentScope.selectiveClusters || []).map((cluster, cIdx) => (
                        <div
                          key={cIdx}
                          style={{
                            marginBottom: '0.75rem',
                            paddingBottom: '0.75rem',
                            borderBottom: cIdx < (form.environmentScope.selectiveClusters || []).length - 1 ? '1px dashed #E2E8F0' : 'none',
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.4rem' }}>
                            <input
                              type="text"
                              value={cluster.clusterName}
                              onChange={(e) => {
                                const newClusters = [...form.environmentScope.selectiveClusters];
                                newClusters[cIdx].clusterName = e.target.value;
                                setForm({
                                  ...form,
                                  environmentScope: { ...form.environmentScope, selectiveClusters: newClusters },
                                });
                              }}
                              placeholder="Cluster Name"
                              style={{ fontWeight: 700, fontSize: '0.82rem', padding: '3px 8px', borderRadius: '6px', border: '1px solid #D1D5DB', width: '65%' }}
                            />
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                              <span style={{ fontSize: '0.7rem', color: '#64748B' }}>Cluster #{cIdx + 1}</span>
                              {(form.environmentScope.selectiveClusters || []).length > 1 && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    const newClusters = form.environmentScope.selectiveClusters.filter((_, idx) => idx !== cIdx);
                                    setForm({
                                      ...form,
                                      environmentScope: { ...form.environmentScope, selectiveClusters: newClusters },
                                    });
                                  }}
                                  style={{
                                    border: 'none',
                                    background: 'transparent',
                                    color: '#DC2626',
                                    fontSize: '0.72rem',
                                    cursor: 'pointer',
                                    fontWeight: 700,
                                    padding: '2px 4px',
                                  }}
                                  title="Remove this cluster"
                                >
                                  Delete
                                </button>
                              )}
                            </div>
                          </div>

                          <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                            {['Senior managers', 'Managers', 'Team lead', 'Team members', ...(customTiers || [])].map((tName) => {
                              const isChecked = cluster.tiers?.includes(tName);
                              return (
                                <button
                                  key={tName}
                                  type="button"
                                  onClick={() => {
                                    const newClusters = [...form.environmentScope.selectiveClusters];
                                    if (isChecked) {
                                      newClusters[cIdx].tiers = newClusters[cIdx].tiers.filter((t) => t !== tName);
                                    } else {
                                      newClusters[cIdx].tiers = [...(newClusters[cIdx].tiers || []), tName];
                                    }
                                    setForm({
                                      ...form,
                                      environmentScope: { ...form.environmentScope, selectiveClusters: newClusters },
                                    });
                                  }}
                                  style={{
                                    fontSize: '0.73rem',
                                    padding: '4px 10px',
                                    borderRadius: '9999px',
                                    border: `1.5px solid ${isChecked ? '#15803D' : '#CBD5E1'}`,
                                    background: isChecked ? '#DCFCE7' : '#F8FAFC',
                                    color: isChecked ? '#14532D' : '#475569',
                                    fontWeight: isChecked ? 700 : 500,
                                    cursor: 'pointer',
                                    transition: 'all 0.15s ease',
                                  }}
                                >
                                  {tName}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* ════════════ LEADERBOARD & ANALYTICS TIMEFRAME ════════════ */}
                <div
                  className="dm-field span2"
                  style={{
                    background: '#F8FAFC',
                    border: '1.5px solid #E2E8F0',
                    borderRadius: '14px',
                    padding: '1.15rem',
                    marginTop: '0.5rem',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.4rem' }}>
                    <Calendar size={18} color="#2563EB" />
                    <span style={{ fontWeight: 800, fontSize: '0.92rem', color: '#1E3A8A' }}>
                      Leaderboard & Analytics Filter (Admin Enforced Default)
                    </span>
                  </div>
                  <p style={{ margin: '0 0 1rem', fontSize: '0.78rem', color: '#475569', lineHeight: 1.4 }}>
                    Define the default calculation window for employee leaderboards, Max Streak rankings, and squad analytics.
                  </p>

                  <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginBottom: '0.85rem' }}>
                    {[
                      { key: 'all_time', label: '🌐 All-Time Record' },
                      { key: 'weekly', label: '📅 Current Week' },
                      { key: '21_days', label: '⚡ 21-Day Challenge' },
                      { key: '30_days', label: '🗓️ 30-Day Window' },
                      { key: 'custom_date', label: '📆 Specific Custom Range' },
                    ].map((opt) => {
                      const isSelected = form.leaderboardConfig?.timeframe === opt.key;
                      return (
                        <button
                          key={opt.key}
                          type="button"
                          onClick={() =>
                            setForm({
                              ...form,
                              leaderboardConfig: { ...form.leaderboardConfig, timeframe: opt.key },
                            })
                          }
                          style={{
                            fontSize: '0.76rem',
                            padding: '6px 12px',
                            borderRadius: '9999px',
                            border: `1.5px solid ${isSelected ? '#2563EB' : '#CBD5E1'}`,
                            background: isSelected ? '#EFF6FF' : '#FFFFFF',
                            color: isSelected ? '#1D4ED8' : '#475569',
                            fontWeight: isSelected ? 800 : 500,
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            gap: 4,
                          }}
                        >
                          {isSelected && <Check size={12} />}
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>

                  {form.leaderboardConfig?.timeframe === 'custom_date' && (
                    <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', background: '#FFFFFF', padding: '0.75rem', borderRadius: '10px', border: '1px solid #E2E8F0' }}>
                      <div style={{ flex: '1 1 140px' }}>
                        <label style={{ display: 'block', fontSize: '0.74rem', fontWeight: 700, color: '#334155', marginBottom: '3px' }}>
                          Start Date
                        </label>
                        <input
                          type="date"
                          value={form.leaderboardConfig?.customStartDate || ''}
                          onChange={(e) =>
                            setForm({
                              ...form,
                              leaderboardConfig: {
                                ...form.leaderboardConfig,
                                customStartDate: e.target.value,
                              },
                            })
                          }
                          style={{ width: '100%', padding: '5px 8px', borderRadius: '6px', border: '1px solid #CBD5E1', fontSize: '0.8rem' }}
                        />
                      </div>
                      <div style={{ flex: '1 1 140px' }}>
                        <label style={{ display: 'block', fontSize: '0.74rem', fontWeight: 700, color: '#334155', marginBottom: '3px' }}>
                          End Date
                        </label>
                        <input
                          type="date"
                          value={form.leaderboardConfig?.customEndDate || ''}
                          onChange={(e) =>
                            setForm({
                              ...form,
                              leaderboardConfig: {
                                ...form.leaderboardConfig,
                                customEndDate: e.target.value,
                              },
                            })
                          }
                          style={{ width: '100%', padding: '5px 8px', borderRadius: '6px', border: '1px solid #CBD5E1', fontSize: '0.8rem' }}
                        />
                      </div>
                    </div>
                  )}
                </div>
                </>
                )}

                <div className="dm-field span2" style={{ marginTop: '0.75rem' }}>
                  <p className="dm-section-title" style={{ margin: '0 0 0.5rem' }}>Primary Contact Person</p>
                </div>

                <div className="dm-field">
                  <label>Contact Name</label>
                  <input
                    type="text"
                    value={form.contactPersonName}
                    onChange={(e) => setForm({ ...form, contactPersonName: e.target.value })}
                    placeholder="Full name"
                  />
                </div>

                <div className="dm-field">
                  <label>Contact Phone</label>
                  <input
                    type="tel"
                    value={form.contactPersonPhone}
                    onChange={(e) => setForm({ ...form, contactPersonPhone: e.target.value })}
                    placeholder="+91 9876543210"
                  />
                </div>

                <div className="dm-field span2">
                  <label>Contact Email</label>
                  <input
                    type="email"
                    value={form.contactPersonEmail}
                    onChange={(e) => setForm({ ...form, contactPersonEmail: e.target.value })}
                    placeholder="hr@client.com"
                  />
                </div>
              </div>

              <div style={{ marginTop: '1.75rem', display: 'flex', justifyContent: 'flex-end' }}>
                <button
                  type="submit"
                  disabled={saving}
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
                  <Save size={15} /> {saving ? 'Saving...' : 'Save Settings'}
                </button>
              </div>
            </form>
          )}

          {/* ════════════ TAB: ASSIGNED FACULTY ════════════ */}
          {activeTab === 'faculty' && (
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '1.25rem', flexWrap: 'wrap', gap: '0.75rem' }}>
                <div>
                  <h3 style={{ margin: '0 0 0.25rem', fontSize: '1.05rem', fontWeight: 800, color: '#1B4332' }}>
                    Program Faculty Assignment
                  </h3>
                  <p style={{ margin: 0, fontSize: '0.82rem', color: '#6B7280' }}>
                    Assign faculty members to supervise this corporate cohort. Assigned faculty will see this organisation, its 3 tasks, and manage its feed.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleSaveAssignedFaculty}
                  disabled={savingFaculty}
                  className="dm-action-btn primary"
                  style={{
                    background: '#1B4332',
                    borderColor: '#1B4332',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 6,
                    padding: '0.55rem 1.25rem',
                    borderRadius: '9999px',
                    fontWeight: 700,
                    cursor: savingFaculty ? 'not-allowed' : 'pointer',
                  }}
                >
                  <Save size={15} /> {savingFaculty ? 'Saving...' : 'Save Assignments'}
                </button>
              </div>

              {/* Faculty Search */}
              <div style={{ position: 'relative', marginBottom: '1rem' }}>
                <Search size={16} style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: '#9CA3AF' }} />
                <input
                  type="text"
                  placeholder="Search faculty by name, email or qualification..."
                  value={facultySearch}
                  onChange={(e) => setFacultySearch(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '0.65rem 0.75rem 0.65rem 2.25rem',
                    borderRadius: '10px',
                    border: '1px solid #D1D5DB',
                    fontSize: '0.86rem',
                    outline: 'none',
                    boxSizing: 'border-box',
                  }}
                />
              </div>

              {loadingFaculty ? (
                <AdminLoader label="Loading faculty list..." minHeight="140px" />
              ) : facultyList.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '2.5rem 1rem', background: '#F9FAFB', borderRadius: '12px', border: '1px dashed #D1D5DB', color: '#6B7280' }}>
                  <GraduationCap size={36} color="#9CA3AF" style={{ marginBottom: '0.5rem' }} />
                  <p style={{ margin: '0 0 0.25rem', fontWeight: 600 }}>No faculty members found</p>
                  <p style={{ margin: 0, fontSize: '0.8rem' }}>Create faculty accounts in LMS to assign them here.</p>
                </div>
              ) : (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '0.75rem' }}>
                  {facultyList
                    .filter((f) => {
                      if (!facultySearch) return true;
                      const q = facultySearch.toLowerCase();
                      return (
                        f.name?.toLowerCase().includes(q) ||
                        f.email?.toLowerCase().includes(q) ||
                        f.qualification?.toLowerCase().includes(q)
                      );
                    })
                    .map((fac) => {
                      const isAssigned = selectedFacultyIds.includes(fac._id);
                      return (
                        <div
                          key={fac._id}
                          onClick={() => handleToggleFaculty(fac._id)}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            padding: '0.85rem 1rem',
                            borderRadius: '12px',
                            border: isAssigned ? '2px solid #10B981' : '1px solid #E5E7EB',
                            background: isAssigned ? '#ECFDF5' : '#FFFFFF',
                            cursor: 'pointer',
                            transition: 'all 0.15s ease',
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', minWidth: 0 }}>
                            <div
                              style={{
                                width: 38,
                                height: 38,
                                borderRadius: '50%',
                                background: isAssigned ? '#10B981' : '#E5E7EB',
                                color: isAssigned ? '#FFFFFF' : '#374151',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                fontWeight: 700,
                                fontSize: '0.9rem',
                                flexShrink: 0,
                              }}
                            >
                              {(fac.name?.[0] || 'F').toUpperCase()}
                            </div>
                            <div style={{ minWidth: 0 }}>
                              <div style={{ fontWeight: 700, fontSize: '0.9rem', color: '#111827', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                {fac.name}
                              </div>
                              <div style={{ fontSize: '0.76rem', color: '#6B7280', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                {fac.email}
                              </div>
                              {fac.qualification && (
                                <div style={{ fontSize: '0.72rem', color: '#059669', fontWeight: 600, marginTop: '2px' }}>
                                  {fac.qualification}
                                </div>
                              )}
                            </div>
                          </div>

                          <div
                            style={{
                              width: 22,
                              height: 22,
                              borderRadius: '6px',
                              border: isAssigned ? 'none' : '2px solid #D1D5DB',
                              background: isAssigned ? '#10B981' : 'transparent',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              color: '#FFFFFF',
                              flexShrink: 0,
                              marginLeft: '0.5rem',
                            }}
                          >
                            {isAssigned && <Check size={14} strokeWidth={3} />}
                          </div>
                        </div>
                      );
                    })}
                </div>
              )}
            </div>
          )}

          {/* ════════════ TAB 2: ENROLLED EMPLOYEES ════════════ */}
          {activeTab === 'employees' && (
            <div>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginBottom: '1rem',
                  flexWrap: 'wrap',
                  gap: '0.5rem',
                }}
              >
                <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                  {['All', 'Senior managers', 'Managers', 'Team lead', 'Team members', ...(customTiers || [])].map((div) => (
                    <button
                      key={div}
                      type="button"
                      className={`donezo-filter-pill ${divisionFilter === div ? 'active' : ''}`}
                      onClick={() => setDivisionFilter(div)}
                      style={{ fontSize: '0.78rem', padding: '0.35rem 0.85rem' }}
                    >
                      {div}
                    </button>
                  ))}
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
                  <span style={{ fontSize: '0.82rem', color: '#6B7280' }}>
                    Showing {filteredEmployees.length} of {employees.length} participants
                  </span>
                  <button
                    type="button"
                    onClick={handleExportEmployeesExcel}
                    disabled={exportingExcel}
                    className="donezo-btn-primary"
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.4rem',
                      fontSize: '0.78rem',
                      padding: '0.4rem 0.9rem',
                      borderRadius: '8px',
                    }}
                  >
                    <Download size={14} />
                    {exportingExcel ? 'Exporting...' : 'Export Employee List (.xlsx)'}
                  </button>
                </div>
              </div>

              <div style={{ maxHeight: '420px', overflowY: 'auto', border: '1px solid #E5E7EB', borderRadius: '12px' }}>
                <table className="donezo-table" style={{ fontSize: '0.82rem' }}>
                  <thead>
                    <tr>
                      <th>Participant</th>
                      <th>Email</th>
                      <th>Position</th>
                      <th>Division</th>
                      <th>Pre-Assessment</th>
                    </tr>
                  </thead>
                  <tbody>
                    {loadingEmployees ? (
                      <tr>
                        <td colSpan={5} style={{ padding: 0 }}>
                          <AdminLoader label="Loading participants..." minHeight="150px" />
                        </td>
                      </tr>
                    ) : filteredEmployees.length === 0 ? (
                      <tr>
                        <td colSpan={5} style={{ textAlign: 'center', padding: '2.5rem', color: '#9CA3AF' }}>
                          No participants found in this tier.
                        </td>
                      </tr>
                    ) : (
                      filteredEmployees.map((emp) => (
                        <tr key={emp._id}>
                          <td>
                            <strong>
                              {emp.firstName} {emp.lastName}
                            </strong>
                          </td>
                          <td>{emp.email}</td>
                          <td>{emp.position}</td>
                          <td>
                            <span
                              className={`donezo-badge donezo-badge-${emp.division
                                ?.toLowerCase()
                                .replace(/[^a-z]/g, '')}`}
                            >
                              {emp.division}
                            </span>
                          </td>
                          <td>
                            {emp.onboardingStatus?.preAssessmentCompleted ? (
                              <span style={{ color: '#059669', fontWeight: 700 }}>● Completed</span>
                            ) : (
                              <span style={{ color: '#D97706', fontWeight: 600 }}>● Pending</span>
                            )}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ════════════ TAB: CORPORATE TIERS ════════════ */}
          {activeTab === 'tiers' && (
            <div>
              <div style={{ marginBottom: '1.25rem' }}>
                <h4 style={{ fontSize: '0.95rem', fontWeight: 700, color: '#111827', margin: 0 }}>
                  Corporate Tiers &amp; Hierarchy
                </h4>
                <p style={{ fontSize: '0.8rem', color: '#6B7280', margin: '4px 0 0 0' }}>
                  Manage the preset and dynamic corporate divisions for this organization. The 4 system presets are permanent, while custom tiers can be added or deleted dynamically.
                </p>
              </div>

              {tierMessage && (
                <div
                  style={{
                    padding: '0.75rem 1rem',
                    borderRadius: '8px',
                    fontSize: '0.82rem',
                    marginBottom: '1rem',
                    background: tierMessage.type === 'success' ? '#DEF7EC' : '#FDE8E8',
                    color: tierMessage.type === 'success' ? '#03543F' : '#9B1C1C',
                    border: `1px solid ${tierMessage.type === 'success' ? '#BCF0DA' : '#F8B4B4'}`,
                  }}
                >
                  {tierMessage.text}
                </div>
              )}

              {/* Add New Tier Form */}
              <form
                onSubmit={handleAddTier}
                style={{
                  display: 'flex',
                  gap: '0.5rem',
                  marginBottom: '1.25rem',
                  background: '#F9FAFB',
                  padding: '0.85rem',
                  borderRadius: '10px',
                  border: '1px solid #E5E7EB',
                }}
              >
                <input
                  type="text"
                  placeholder="Enter custom tier name (e.g. Directors, Interns, Specialists)"
                  value={newTierName}
                  onChange={(e) => setNewTierName(e.target.value)}
                  style={{
                    flex: 1,
                    padding: '0.55rem 0.85rem',
                    borderRadius: '8px',
                    border: '1px solid #D1D5DB',
                    fontSize: '0.82rem',
                  }}
                />
                <button
                  type="submit"
                  disabled={addingTier || !newTierName.trim()}
                  className="donezo-btn-primary"
                  style={{
                    fontSize: '0.82rem',
                    padding: '0.55rem 1.1rem',
                    whiteSpace: 'nowrap',
                    opacity: addingTier || !newTierName.trim() ? 0.6 : 1,
                  }}
                >
                  {addingTier ? 'Adding...' : '+ Add Tier'}
                </button>
              </form>

              {/* Tiers List */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                {/* 4 Permanent Presets */}
                {['Senior managers', 'Managers', 'Team lead', 'Team members'].map((t) => (
                  <div
                    key={t}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '0.75rem 1rem',
                      background: '#FFFFFF',
                      borderRadius: '10px',
                      border: '1px solid #E5E7EB',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                      <span
                        style={{
                          fontSize: '0.7rem',
                          background: '#E0F2FE',
                          color: '#0369A1',
                          padding: '2px 8px',
                          borderRadius: '9999px',
                          fontWeight: 600,
                        }}
                      >
                        Permanent Preset
                      </span>
                      <strong style={{ fontSize: '0.88rem', color: '#1F2937' }}>{t}</strong>
                    </div>
                    <span style={{ fontSize: '0.8rem', color: '#6B7280' }}>
                      {tierCounts[t] || 0} participants
                    </span>
                  </div>
                ))}

                {/* Custom Tiers */}
                {customTiers.map((t) => (
                  <div
                    key={t}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '0.75rem 1rem',
                      background: '#FFFFFF',
                      borderRadius: '10px',
                      border: '1px solid #D1D5DB',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                      <span
                        style={{
                          fontSize: '0.7rem',
                          background: '#FEF3C7',
                          color: '#92400E',
                          padding: '2px 8px',
                          borderRadius: '9999px',
                          fontWeight: 600,
                        }}
                      >
                        Custom Tier
                      </span>
                      <strong style={{ fontSize: '0.88rem', color: '#1F2937' }}>{t}</strong>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.8rem' }}>
                      <span style={{ fontSize: '0.8rem', color: '#6B7280' }}>
                        {tierCounts[t] || 0} participants
                      </span>
                      <button
                        type="button"
                        onClick={() => handleDeleteTier(t)}
                        disabled={deletingTier === t}
                        style={{
                          background: 'none',
                          border: 'none',
                          color: '#DC2626',
                          cursor: 'pointer',
                          padding: '4px',
                          borderRadius: '4px',
                          display: 'flex',
                          alignItems: 'center',
                        }}
                        title="Remove custom tier"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ════════════ TAB 4: SPECTATOR ACCESS ════════════ */}
          {activeTab === 'spectator' && (
            <div className="dm-spectator-settings" style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem' }}>
                <div>
                  <p className="dm-section-title" style={{ margin: 0 }}>Executive Observer &amp; Spectator Access</p>
                  <p style={{ fontSize: '0.825rem', color: '#64748B', marginTop: '0.2rem' }}>
                    Grant corporate leadership or observers secure read-only visibility into all 3 accountability tasks.
                  </p>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <span style={{
                    fontSize: '0.75rem',
                    fontWeight: 700,
                    textTransform: 'uppercase',
                    letterSpacing: '0.04em',
                    padding: '0.3rem 0.75rem',
                    borderRadius: '999px',
                    background: spectatorAccess.enabled ? '#DCFCE7' : '#FEE2E2',
                    color: spectatorAccess.enabled ? '#15803D' : '#B91C1C',
                    border: `1px solid ${spectatorAccess.enabled ? '#86EFAC' : '#FCA5A5'}`,
                  }}>
                    {spectatorAccess.enabled ? '● Active / Enabled' : '● Inactive / Disabled'}
                  </span>
                  <button
                    type="button"
                    onClick={handleToggleSpectatorAccess}
                    disabled={togglingSpectator}
                    style={{
                      padding: '0.4rem 0.85rem',
                      borderRadius: '8px',
                      fontSize: '0.8rem',
                      fontWeight: 600,
                      cursor: togglingSpectator ? 'not-allowed' : 'pointer',
                      border: '1px solid #CBD5E1',
                      background: spectatorAccess.enabled ? '#F8FAFC' : '#1B4332',
                      color: spectatorAccess.enabled ? '#475569' : '#FFFFFF',
                      transition: 'all 0.15s ease',
                    }}
                  >
                    {togglingSpectator ? 'Updating...' : (spectatorAccess.enabled ? 'Disable Access' : 'Enable Access')}
                  </button>
                </div>
              </div>

              {/* Code Card */}
              <div style={{
                background: '#F8FAFC',
                border: '1px solid #E2E8F0',
                borderRadius: '12px',
                padding: '1.25rem',
                display: 'flex',
                flexDirection: 'column',
                gap: '1rem',
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <Key size={16} color="#1B4332" />
                    <span style={{ fontSize: '0.85rem', fontWeight: 600, color: '#334155' }}>
                      Organization Spectator Code
                    </span>
                  </div>
                  {spectatorAccess.generatedAt && (
                    <span style={{ fontSize: '0.75rem', color: '#94A3B8' }}>
                      Generated: {new Date(spectatorAccess.generatedAt).toLocaleDateString()}
                    </span>
                  )}
                </div>

                <div style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.75rem',
                  background: '#FFFFFF',
                  padding: '0.75rem 1rem',
                  borderRadius: '10px',
                  border: '1.5px dashed #CBD5E1',
                  flexWrap: 'wrap',
                }}>
                  <div style={{
                    fontFamily: 'monospace',
                    fontSize: '1.15rem',
                    fontWeight: 700,
                    color: spectatorAccess.enabled ? '#1B4332' : '#94A3B8',
                    letterSpacing: '0.08em',
                    flex: 1,
                  }}>
                    {spectatorAccess.code || 'NO-CODE-GENERATED'}
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <button
                      type="button"
                      onClick={handleCopyCode}
                      disabled={!spectatorAccess.code}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.4rem',
                        padding: '0.45rem 0.85rem',
                        background: copiedCode ? '#DCFCE7' : '#F1F5F9',
                        color: copiedCode ? '#15803D' : '#334155',
                        border: '1px solid #CBD5E1',
                        borderRadius: '6px',
                        fontSize: '0.8rem',
                        fontWeight: 600,
                        cursor: 'pointer',
                        transition: 'all 0.15s ease',
                      }}
                    >
                      {copiedCode ? <CheckCircle size={14} /> : <Copy size={14} />}
                      {copiedCode ? 'Copied!' : 'Copy Code'}
                    </button>

                    <button
                      type="button"
                      onClick={handleGenerateSpectatorCode}
                      disabled={generatingCode}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.4rem',
                        padding: '0.45rem 0.85rem',
                        background: '#1B4332',
                        color: '#FFFFFF',
                        border: 'none',
                        borderRadius: '6px',
                        fontSize: '0.8rem',
                        fontWeight: 600,
                        cursor: generatingCode ? 'not-allowed' : 'pointer',
                        transition: 'all 0.15s ease',
                      }}
                    >
                      <RefreshCw size={14} className={generatingCode ? 'spin' : ''} />
                      {generatingCode ? 'Generating...' : 'Regenerate'}
                    </button>
                  </div>
                </div>

                <div style={{
                  background: '#EFF6FF',
                  border: '1px solid #BFDBFE',
                  borderRadius: '8px',
                  padding: '0.85rem 1rem',
                  fontSize: '0.8rem',
                  color: '#1E40AF',
                  lineHeight: '1.45',
                }}>
                  <strong style={{ display: 'block', marginBottom: '0.25rem', color: '#1E3A8A' }}>
                    How to use Spectator Access:
                  </strong>
                  1. Provide the Spectator Code above to client management or stakeholders.<br />
                  2. They visit the participant login page and enter this code as <strong>both Employee ID and Password</strong>.<br />
                  3. They gain instant read-only visibility into the <strong>3 Tasks</strong> (Wheel of Life radar charts, weekly sprints &amp; trajectory, and community feed).<br />
                  4. All modifications, comments, reactions, and submissions are strictly locked.
                </div>
              </div>
            </div>
          )}

          {/* ════════════ TAB 5: ADMINISTRATION ════════════ */}
          {activeTab === 'admin' && (
            <div className="dm-account-settings">
              <p className="dm-section-title">Dangerous Actions</p>

              <div className="dm-settings-card danger">
                <div className="dm-card-icon">
                  <Trash2 size={18} />
                </div>
                <div className="dm-card-body">
                  <h4 className="dm-card-title">Permanently Delete Organisation</h4>
                  <p className="dm-card-desc text-danger">
                    Deleting <strong>{organization.name}</strong> will permanently remove all enrolled employees,
                    their accounts, login credentials, and all Wheel of Life evaluations and scores.
                    This action cannot be undone.
                  </p>
                  <form onSubmit={handleDeleteOrg} className="dm-settings-form delete-form">
                    <label className="dm-confirm-label">
                      To confirm deletion, type the organisation code (
                      <strong>{organization.code}</strong>):
                    </label>
                    <div className="dm-input-group">
                      <input
                        type="text"
                        value={deleteConfirmCode}
                        onChange={(e) => setDeleteConfirmCode(e.target.value.toUpperCase())}
                        placeholder="Type code to confirm"
                        className="dm-inline-input confirm-input"
                      />
                      <button
                        type="submit"
                        className="dm-action-btn danger"
                        disabled={
                          deleting ||
                          deleteConfirmCode.trim().toUpperCase() !== (organization.code || '').trim().toUpperCase()
                        }
                      >
                        {deleting ? 'Deleting...' : 'Delete Organisation'}
                      </button>
                    </div>
                  </form>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
