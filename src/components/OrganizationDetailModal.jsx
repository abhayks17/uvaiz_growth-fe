import React, { useState, useEffect } from 'react';
import {
  X,
  Building2,
  Users,
  Compass,
  Settings,
  Save,
  Trash2,
  UserPlus,
  CheckCircle,
  ExternalLink,
  ShieldAlert,
} from 'lucide-react';
import pupaApi from '../services/pupaApi';

export default function OrganizationDetailModal({
  isOpen,
  onClose,
  organization,
  onUpdated,
  onDeleted,
  onOpenEvaluation,
}) {
  const [activeTab, setActiveTab] = useState('settings'); // 'settings' | 'employees' | 'tasks'
  const [form, setForm] = useState({
    name: '',
    code: '',
    industry: '',
    contactPersonName: '',
    contactPersonEmail: '',
    contactPersonPhone: '',
  });

  const [employees, setEmployees] = useState([]);
  const [divisionFilter, setDivisionFilter] = useState('All');
  const [loadingEmployees, setLoadingEmployees] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [message, setMessage] = useState(null);

  useEffect(() => {
    if (organization) {
      setForm({
        name: organization.name || '',
        code: organization.code || '',
        industry: organization.industry || 'Healthcare & Corporate',
        contactPersonName: organization.contactPerson?.name || '',
        contactPersonEmail: organization.contactPerson?.email || '',
        contactPersonPhone: organization.contactPerson?.phone || '',
      });
      loadOrgEmployees(organization._id);
    }
  }, [organization]);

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
      const res = await pupaApi.updateOrganization(organization._id, {
        name: form.name.trim(),
        code: form.code.trim().toUpperCase(),
        industry: form.industry.trim(),
        contactPerson: {
          name: form.contactPersonName.trim(),
          email: form.contactPersonEmail.trim(),
          phone: form.contactPersonPhone.trim(),
        },
      });

      if (res.data?.success) {
        setMessage({ type: 'success', text: 'Organisation details updated successfully!' });
        onUpdated(res.data.organization);
      }
    } catch (err) {
      setMessage({ type: 'error', text: err.response?.data?.message || 'Failed to update organisation' });
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteOrg = async () => {
    const confirmName = window.prompt(
      `Warning: This will delete "${organization.name}" and all associated employee accounts and evaluation data.\n\nType the organisation code "${organization.code}" to confirm:`
    );

    if (confirmName !== organization.code) {
      if (confirmName !== null) alert('Code did not match. Deletion cancelled.');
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
      alert(err.response?.data?.message || 'Failed to delete organisation');
    } finally {
      setDeleting(false);
    }
  };

  const filteredEmployees = divisionFilter === 'All'
    ? employees
    : employees.filter((e) => e.division === divisionFilter);

  return (
    <div className="donezo-modal-backdrop" onClick={onClose}>
      <div
        className="donezo-modal-card"
        style={{ maxWidth: '850px', padding: '1.75rem' }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Top Header */}
        <div className="donezo-modal-header" style={{ marginBottom: '1rem', borderBottom: '1px solid #E5E7EB', paddingBottom: '1rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
            <div className="donezo-org-icon" style={{ width: 46, height: 46 }}>
              {organization.code?.slice(0, 2)}
            </div>
            <div>
              <h3 className="donezo-modal-title" style={{ fontSize: '1.3rem' }}>{organization.name}</h3>
              <p style={{ margin: 0, fontSize: '0.82rem', color: '#6B7280' }}>
                {organization.code} • {organization.industry}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: '#9CA3AF' }}
          >
            <X size={22} />
          </button>
        </div>

        {/* Modal Navigation Tabs */}
        <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1.5rem', background: '#F1F5F9', padding: '4px', borderRadius: '12px' }}>
          <button
            type="button"
            className={`donezo-filter-pill ${activeTab === 'settings' ? 'active' : ''}`}
            onClick={() => setActiveTab('settings')}
            style={{ borderRadius: '8px' }}
          >
            <Settings size={15} /> Details &amp; Rename
          </button>
          <button
            type="button"
            className={`donezo-filter-pill ${activeTab === 'employees' ? 'active' : ''}`}
            onClick={() => setActiveTab('employees')}
            style={{ borderRadius: '8px' }}
          >
            <Users size={15} /> Employees ({employees.length})
          </button>
          <button
            type="button"
            className={`donezo-filter-pill ${activeTab === 'tasks' ? 'active' : ''}`}
            onClick={() => setActiveTab('tasks')}
            style={{ borderRadius: '8px' }}
          >
            <Compass size={15} /> Tasks &amp; Wheel of Life (1)
          </button>
        </div>

        {message && (
          <div
            style={{
              padding: '0.75rem 1rem',
              borderRadius: '10px',
              marginBottom: '1rem',
              fontSize: '0.85rem',
              background: message.type === 'success' ? '#ECFDF5' : '#FEF2F2',
              color: message.type === 'success' ? '#065F46' : '#DC2626',
              border: `1px solid ${message.type === 'success' ? '#A7F3D0' : '#FECACA'}`,
            }}
          >
            {message.text}
          </div>
        )}

        {/* --- TAB 1: DETAILS & SETTINGS --- */}
        {activeTab === 'settings' && (
          <form onSubmit={handleSaveSettings}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '1rem' }}>
              <div className="donezo-form-group">
                <label className="donezo-label">Organisation Name <span className="req">*</span></label>
                <input
                  type="text"
                  className="donezo-input"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  required
                />
              </div>

              <div className="donezo-form-group">
                <label className="donezo-label">Organisation Code <span className="req">*</span></label>
                <input
                  type="text"
                  className="donezo-input"
                  value={form.code}
                  onChange={(e) => setForm({ ...form, code: e.target.value })}
                  required
                />
              </div>
            </div>

            <div className="donezo-form-group">
              <label className="donezo-label">Industry / Sector</label>
              <input
                type="text"
                className="donezo-input"
                value={form.industry}
                onChange={(e) => setForm({ ...form, industry: e.target.value })}
              />
            </div>

            <div style={{ margin: '1.25rem 0 0.5rem', fontWeight: 700, fontSize: '0.9rem', color: '#1B4332' }}>
              Primary Contact Person
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem' }}>
              <div className="donezo-form-group">
                <label className="donezo-label">Contact Name</label>
                <input
                  type="text"
                  className="donezo-input"
                  value={form.contactPersonName}
                  onChange={(e) => setForm({ ...form, contactPersonName: e.target.value })}
                />
              </div>

              <div className="donezo-form-group">
                <label className="donezo-label">Contact Email</label>
                <input
                  type="email"
                  className="donezo-input"
                  value={form.contactPersonEmail}
                  onChange={(e) => setForm({ ...form, contactPersonEmail: e.target.value })}
                />
              </div>

              <div className="donezo-form-group">
                <label className="donezo-label">Contact Phone</label>
                <input
                  type="tel"
                  className="donezo-input"
                  value={form.contactPersonPhone}
                  onChange={(e) => setForm({ ...form, contactPersonPhone: e.target.value })}
                />
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '2rem', paddingTop: '1rem', borderTop: '1px solid #E5E7EB' }}>
              <button
                type="button"
                onClick={handleDeleteOrg}
                disabled={deleting}
                style={{
                  background: '#FEF2F2',
                  color: '#DC2626',
                  border: '1px solid #FECACA',
                  padding: '0.6rem 1.25rem',
                  borderRadius: '9999px',
                  fontSize: '0.85rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                }}
              >
                <Trash2 size={16} /> Delete Organisation
              </button>

              <button type="submit" className="donezo-btn-primary" disabled={saving}>
                <Save size={16} /> {saving ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </form>
        )}

        {/* --- TAB 2: EMPLOYEES --- */}
        {activeTab === 'employees' && (
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', flexWrap: 'wrap', gap: '0.5rem' }}>
              <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                {['All', 'Senior managers', 'Managers', 'Team lead', 'Team members', ...(organization?.customTiers || [])].map((div) => (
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
              <span style={{ fontSize: '0.82rem', color: '#6B7280' }}>
                Showing {filteredEmployees.length} of {employees.length} participants
              </span>
            </div>

            <div style={{ maxHeight: '340px', overflowY: 'auto', border: '1px solid #E5E7EB', borderRadius: '12px' }}>
              <table className="donezo-table" style={{ fontSize: '0.82rem' }}>
                <thead>
                  <tr>
                    <th>Participant</th>
                    <th>Email</th>
                    <th>Position</th>
                    <th>Division</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredEmployees.length === 0 ? (
                    <tr>
                      <td colSpan={5} style={{ textAlign: 'center', padding: '2rem', color: '#9CA3AF' }}>
                        No employees found in this tier.
                      </td>
                    </tr>
                  ) : (
                    filteredEmployees.map((emp) => (
                      <tr key={emp._id}>
                        <td><strong>{emp.firstName} {emp.lastName}</strong></td>
                        <td>{emp.email}</td>
                        <td>{emp.position}</td>
                        <td>
                          <span className={`donezo-badge donezo-badge-${emp.division.toLowerCase().replace(/[^a-z]/g, '')}`}>
                            {emp.division}
                          </span>
                        </td>
                        <td>
                          {emp.onboardingStatus?.preAssessmentCompleted ? (
                            <span style={{ color: '#059669', fontWeight: 600 }}>Pre-Assessed</span>
                          ) : (
                            <span style={{ color: '#D97706', fontWeight: 600 }}>Pending</span>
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

        {/* --- TAB 3: TASKS & WHEEL OF LIFE --- */}
        {activeTab === 'tasks' && (
          <div>
            <p style={{ margin: '0 0 1rem 0', color: '#6B7280', fontSize: '0.85rem' }}>
              Transformation accountability tasks configured for <strong>{organization.name}</strong>
            </p>

            {/* Task 1 Card: Wheel of Life */}
            <div
              style={{
                background: '#FFFFFF',
                border: '1.5px solid #1B4332',
                borderRadius: '16px',
                padding: '1.5rem',
                boxShadow: '0 4px 12px rgba(27, 67, 50, 0.08)',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '1rem', flexWrap: 'wrap', gap: '0.5rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
                  <div className="donezo-org-icon" style={{ width: 44, height: 44, background: '#E8F5E9' }}>
                    <Compass size={24} color="#1B4332" />
                  </div>
                  <div>
                    <h4 style={{ margin: '0 0 0.25rem 0', fontSize: '1.1rem', fontWeight: 800, color: '#111827' }}>
                      Wheel of Life Assessment
                    </h4>
                    <span style={{ fontSize: '0.78rem', color: '#6B7280' }}>
                      Personal &amp; Professional Transformation Programme (8 Dimensions)
                    </span>
                  </div>
                </div>

                <span
                  style={{
                    padding: '0.35rem 0.75rem',
                    background: '#D8F3DC',
                    color: '#1B4332',
                    borderRadius: '9999px',
                    fontSize: '0.78rem',
                    fontWeight: 700,
                  }}
                >
                  ● Active Assessment Task
                </span>
              </div>

              <div className="donezo-org-breakdown" style={{ marginBottom: '1.25rem' }}>
                <div className="donezo-org-breakdown-item">
                  <span>Enrolled</span>
                  <strong>{employees.length}</strong>
                </div>
                <div className="donezo-org-breakdown-item">
                  <span>Pre-Assessed</span>
                  <strong style={{ color: '#1B4332' }}>
                    {employees.filter((e) => e.onboardingStatus?.preAssessmentCompleted).length}
                  </strong>
                </div>
                <div className="donezo-org-breakdown-item">
                  <span>Completion Rate</span>
                  <strong>
                    {employees.length > 0
                      ? Math.round(
                          (employees.filter((e) => e.onboardingStatus?.preAssessmentCompleted).length /
                            employees.length) *
                            100
                        )
                      : 0}
                    %
                  </strong>
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                <button
                  type="button"
                  className="donezo-btn-primary"
                  onClick={() => {
                    onClose();
                    onOpenEvaluation(organization._id);
                  }}
                >
                  Open &amp; Manage Evaluation Dashboard <ExternalLink size={16} />
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
