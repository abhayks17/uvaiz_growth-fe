import React, { useState, useEffect } from 'react';
import { X, UserPlus, ShieldCheck } from 'lucide-react';
import pupaApi from '../services/pupaApi';

export default function AddEmployeeModal({ isOpen, onClose, onCreated, organizations, defaultOrgId }) {
  const [form, setForm] = useState({
    organizationId: defaultOrgId || (organizations[0]?._id || ''),
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    position: '',
    division: 'Team members',
    subGroup: '',
    password: '',
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [createdInfo, setCreatedInfo] = useState(null);

  useEffect(() => {
    if (isOpen) {
      setForm((prev) => ({
        ...prev,
        organizationId: defaultOrgId || prev.organizationId || (organizations[0]?._id || ''),
      }));
    }
  }, [isOpen, defaultOrgId, organizations]);

  if (!isOpen) return null;

  const selectedOrg = organizations?.find((o) => o._id === form.organizationId);
  const isGeneralClientsOrg = selectedOrg?.organizationType === 'general_clients';
  const orgCustomTiers = selectedOrg?.customTiers || [];
  const availableDivisions = [
    'Senior managers',
    'Managers',
    'Team lead',
    'Team members',
    ...orgCustomTiers,
  ];

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.organizationId) {
      setError('Please select an Organisation');
      return;
    }
    if (!form.firstName.trim() || !form.lastName.trim() || !form.email.trim()) {
      setError('First Name, Last Name, and Email are mandatory.');
      return;
    }
    if (!isGeneralClientsOrg && !form.position.trim()) {
      setError('Position is mandatory for corporate organisations.');
      return;
    }

    setLoading(true);
    setError('');

    try {
      const res = await pupaApi.createSingleEmployee({
        organizationId: form.organizationId,
        firstName: form.firstName.trim(),
        lastName: form.lastName.trim(),
        email: form.email.trim().toLowerCase(),
        phone: form.phone.trim(),
        position: form.position.trim() || (isGeneralClientsOrg ? 'General Client' : ''),
        division: isGeneralClientsOrg ? 'General Client' : form.division,
        subGroup: isGeneralClientsOrg ? '' : form.subGroup,
        password: form.password.trim() || undefined,
      });

      if (res.data?.success) {
        setCreatedInfo(res.data.credentials);
        onCreated(res.data.employee);
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to add user');
    } finally {
      setLoading(false);
    }
  };

  const handleClose = () => {
    setCreatedInfo(null);
    setError('');
    setForm((prev) => ({
      ...prev,
      firstName: '',
      lastName: '',
      email: '',
      phone: '',
      position: '',
      subGroup: '',
      password: '',
    }));
    onClose();
  };

  return (
    <div className="donezo-modal-backdrop" onClick={handleClose}>
      <div className="donezo-modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="donezo-modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <div className="donezo-org-icon" style={{ width: 40, height: 40, background: '#E8F5E9' }}>
              <UserPlus size={22} color="#1B4332" />
            </div>
            <div>
              <h3 className="donezo-modal-title">
                {isGeneralClientsOrg ? 'Add General Client' : 'Add Employee'}
              </h3>
              <p style={{ margin: 0, fontSize: '0.82rem', color: '#6B7280' }}>
                {isGeneralClientsOrg
                  ? 'Onboard an individual client with personal 30-day Habit Metrics & Client Space'
                  : 'Onboard an individual participant into an organisation tier'}
              </p>
            </div>
          </div>
          <button type="button" onClick={handleClose} style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: '#9CA3AF' }}>
            <X size={20} />
          </button>
        </div>

        {createdInfo ? (
          <div style={{ textAlign: 'center', padding: '1rem 0' }}>
            <div style={{ width: 56, height: 56, background: '#D8F3DC', borderRadius: '50%', margin: '0 auto 1rem', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <ShieldCheck size={32} color="#1B4332" />
            </div>
            <h4 style={{ fontSize: '1.2rem', fontWeight: 700, margin: '0 0 0.5rem', color: '#1B4332' }}>
              {isGeneralClientsOrg ? 'Client Onboarded!' : 'Employee Onboarded!'}
            </h4>
            <p style={{ color: '#4B5563', fontSize: '0.9rem', marginBottom: '1.5rem' }}>
              Login account has been initialized. Share credentials with the user:
            </p>

            <div style={{ background: '#F8F9FA', border: '1px solid #E5E7EB', borderRadius: '12px', padding: '1rem', textAlign: 'left', margin: '0 auto 1.5rem', maxWidth: '380px' }}>
              <div style={{ fontSize: '0.85rem', marginBottom: '0.35rem' }}>
                <strong>Login Portal:</strong> <span style={{ color: '#1B4332' }}>/login</span>
              </div>
              <div style={{ fontSize: '0.85rem', marginBottom: '0.35rem' }}>
                <strong>Email:</strong> {createdInfo.email}
              </div>
              <div style={{ fontSize: '0.85rem' }}>
                <strong>Initial Password:</strong> <code style={{ background: '#E2E8F0', padding: '2px 6px', borderRadius: '4px' }}>{createdInfo.initialPassword}</code>
              </div>
            </div>

            <button type="button" className="donezo-btn-primary" onClick={handleClose}>
              Done
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit}>
            {error && (
              <div style={{ padding: '0.75rem', background: '#FEF2F2', color: '#DC2626', borderRadius: '10px', marginBottom: '1rem', fontSize: '0.85rem' }}>
                {error}
              </div>
            )}

            <div className="donezo-form-group">
              <label className="donezo-label">
                Organisation <span className="req">*</span>
              </label>
              <select
                className="donezo-select"
                value={form.organizationId}
                onChange={(e) => setForm({ ...form, organizationId: e.target.value })}
                required
              >
                <option value="">Select Organisation...</option>
                {organizations.map((org) => (
                  <option key={org._id} value={org._id}>
                    {org.name} ({org.code}){org.organizationType === 'general_clients' ? ' — General Clients' : ''}
                  </option>
                ))}
              </select>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
              <div className="donezo-form-group">
                <label className="donezo-label">
                  First Name <span className="req">*</span>
                </label>
                <input
                  type="text"
                  className="donezo-input"
                  placeholder="First name"
                  value={form.firstName}
                  onChange={(e) => setForm({ ...form, firstName: e.target.value })}
                  required
                />
              </div>
              <div className="donezo-form-group">
                <label className="donezo-label">
                  Last Name <span className="req">*</span>
                </label>
                <input
                  type="text"
                  className="donezo-input"
                  placeholder="Last name"
                  value={form.lastName}
                  onChange={(e) => setForm({ ...form, lastName: e.target.value })}
                  required
                />
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
              <div className="donezo-form-group">
                <label className="donezo-label">
                  Email <span className="req">*</span>
                </label>
                <input
                  type="email"
                  className="donezo-input"
                  placeholder="client@email.com"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  required
                />
              </div>
              <div className="donezo-form-group">
                <label className="donezo-label">
                  Phone Number <span style={{ fontSize: '0.75rem', color: '#6B7280' }}>(Optional)</span>
                </label>
                <input
                  type="tel"
                  className="donezo-input"
                  placeholder="+91 98765 43210"
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                />
              </div>
            </div>

            {isGeneralClientsOrg ? (
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                <div className="donezo-form-group">
                  <label className="donezo-label">
                    Role / Focus <span style={{ fontSize: '0.75rem', color: '#6B7280' }}>(Optional)</span>
                  </label>
                  <input
                    type="text"
                    className="donezo-input"
                    placeholder="e.g. Personal Growth Client"
                    value={form.position}
                    onChange={(e) => setForm({ ...form, position: e.target.value })}
                  />
                </div>
                <div className="donezo-form-group">
                  <label className="donezo-label">
                    Initial Password <span style={{ fontSize: '0.75rem', color: '#6B7280' }}>(Optional — defaults to email)</span>
                  </label>
                  <input
                    type="text"
                    className="donezo-input"
                    placeholder="Leave blank to use email"
                    value={form.password}
                    onChange={(e) => setForm({ ...form, password: e.target.value })}
                  />
                </div>
              </div>
            ) : (
              <>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                  <div className="donezo-form-group">
                    <label className="donezo-label">
                      Position / Designation <span className="req">*</span>
                    </label>
                    <input
                      type="text"
                      className="donezo-input"
                      placeholder="e.g. Senior Nurse / Operations Lead"
                      value={form.position}
                      onChange={(e) => setForm({ ...form, position: e.target.value })}
                      required
                    />
                  </div>

                  <div className="donezo-form-group">
                    <label className="donezo-label">
                      Division (Corporate Tier) <span className="req">*</span>
                    </label>
                    <select
                      className="donezo-select"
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
                </div>

                <div className="donezo-form-grid" style={{ marginTop: '0.75rem' }}>
                  <div className="donezo-form-group">
                    <label className="donezo-label">
                      Cohort / Sub-Group <span style={{ fontSize: '0.75rem', color: '#6B7280' }}>(Optional)</span>
                    </label>
                    <input
                      type="text"
                      className="donezo-input"
                      placeholder="e.g. Squad Alpha, Batch 1"
                      value={form.subGroup || ''}
                      onChange={(e) => setForm({ ...form, subGroup: e.target.value })}
                    />
                  </div>
                </div>
              </>
            )}

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '1.5rem' }}>
              <button type="button" className="donezo-btn-secondary" onClick={handleClose}>
                Cancel
              </button>
              <button type="submit" className="donezo-btn-primary" disabled={loading}>
                {loading ? 'Adding...' : isGeneralClientsOrg ? '+ Add Client' : '+ Add Employee'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
