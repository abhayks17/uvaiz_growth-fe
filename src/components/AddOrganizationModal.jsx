import React, { useState } from 'react';
import { X, Building2, Users } from 'lucide-react';
import pupaApi from '../services/pupaApi';

export default function AddOrganizationModal({ isOpen, onClose, onCreated }) {
  const today = new Date().toISOString().split('T')[0];
  const [form, setForm] = useState({
    organizationType: 'corporate',
    name: '',
    code: '',
    industry: 'Healthcare & Corporate',
    programStartDate: today,
    tierStartDates: {
      seniorManagers: today,
      managers: today,
      teamLead: today,
      teamMembers: today,
    },
    contactPersonName: '',
    contactPersonEmail: '',
    contactPersonPhone: '',
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  if (!isOpen) return null;

  const isGeneral = form.organizationType === 'general_clients';

  const handleSelectType = (type) => {
    setForm((prev) => {
      if (type === 'general_clients') {
        return {
          ...prev,
          organizationType: 'general_clients',
          name: prev.name.trim() ? prev.name : 'General Clients',
          code: prev.code.trim() ? prev.code : 'GEN-CLIENTS',
          industry: prev.industry === 'Healthcare & Corporate' ? 'Individual Coaching' : prev.industry,
        };
      }
      return {
        ...prev,
        organizationType: 'corporate',
        name: prev.name === 'General Clients' ? '' : prev.name,
        code: prev.code === 'GEN-CLIENTS' ? '' : prev.code,
        industry: prev.industry === 'Individual Coaching' ? 'Healthcare & Corporate' : prev.industry,
      };
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.name.trim() || !form.code.trim()) {
      setError('Organisation Name and Code are required');
      return;
    }

    setLoading(true);
    setError('');

    try {
      const payload = {
        organizationType: form.organizationType,
        name: form.name.trim(),
        code: form.code.trim().toUpperCase(),
        industry: form.industry,
        programStartDate: form.programStartDate ? new Date(form.programStartDate).toISOString() : new Date().toISOString(),
        contactPerson: {
          name: form.contactPersonName.trim(),
          email: form.contactPersonEmail.trim(),
          phone: form.contactPersonPhone.trim(),
        },
      };

      if (!isGeneral) {
        payload.tierStartDates = {
          seniorManagers: form.tierStartDates?.seniorManagers ? new Date(form.tierStartDates.seniorManagers).toISOString() : null,
          managers: form.tierStartDates?.managers ? new Date(form.tierStartDates.managers).toISOString() : null,
          teamLead: form.tierStartDates?.teamLead ? new Date(form.tierStartDates.teamLead).toISOString() : null,
          teamMembers: form.tierStartDates?.teamMembers ? new Date(form.tierStartDates.teamMembers).toISOString() : null,
        };
      }

      const res = await pupaApi.createOrganization(payload);

      if (res.data?.success) {
        onCreated(res.data.organization);
        onClose();
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to create organisation');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="donezo-modal-backdrop" onClick={onClose}>
      <div className="donezo-modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="donezo-modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <div className="donezo-org-icon" style={{ width: 40, height: 40 }}>
              {isGeneral ? <Users size={22} /> : <Building2 size={22} />}
            </div>
            <div>
              <h3 className="donezo-modal-title">
                {isGeneral ? 'Create General Clients Group' : 'Create New Organisation'}
              </h3>
              <p style={{ margin: 0, fontSize: '0.82rem', color: '#6B7280' }}>
                {isGeneral
                  ? 'Private 1-on-1 coaching clients — 30-day habit graphs, Wheel of Life & Client Space'
                  : 'Set up a corporate client with divisions, cohorts & leaderboards'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: '#9CA3AF' }}
          >
            <X size={20} />
          </button>
        </div>

        {error && (
          <div style={{ padding: '0.75rem', background: '#FEF2F2', color: '#DC2626', borderRadius: '10px', marginBottom: '1rem', fontSize: '0.85rem' }}>
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit}>
          {/* Organisation Type Selector */}
          <div className="donezo-form-group" style={{ marginBottom: '1rem' }}>
            <label className="donezo-label">
              Organisation Mode <span className="req">*</span>
            </label>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
              <button
                type="button"
                onClick={() => handleSelectType('corporate')}
                style={{
                  textAlign: 'left',
                  padding: '0.85rem 1rem',
                  borderRadius: '12px',
                  border: !isGeneral ? '2px solid #1B4332' : '1px solid #D1D5DB',
                  background: !isGeneral ? '#ECFDF5' : '#FFFFFF',
                  cursor: 'pointer',
                  transition: 'all 0.15s ease',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', fontWeight: 700, fontSize: '0.88rem', color: '#111827', marginBottom: 3 }}>
                  <Building2 size={16} color={!isGeneral ? '#1B4332' : '#6B7280'} />
                  Corporate Organisation
                </div>
                <div style={{ fontSize: '0.74rem', color: '#6B7280', lineHeight: 1.35 }}>
                  Divisions, cohorts, group leaderboards & community feed
                </div>
              </button>

              <button
                type="button"
                onClick={() => handleSelectType('general_clients')}
                style={{
                  textAlign: 'left',
                  padding: '0.85rem 1rem',
                  borderRadius: '12px',
                  border: isGeneral ? '2px solid #0F766E' : '1px solid #D1D5DB',
                  background: isGeneral ? '#F0FDFA' : '#FFFFFF',
                  cursor: 'pointer',
                  transition: 'all 0.15s ease',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', fontWeight: 700, fontSize: '0.88rem', color: '#111827', marginBottom: 3 }}>
                  <Users size={16} color={isGeneral ? '#0F766E' : '#6B7280'} />
                  General Clients
                </div>
                <div style={{ fontSize: '0.74rem', color: '#6B7280', lineHeight: 1.35 }}>
                  Individual clients, 1–10 daily habit graphs, Wheel of Life & private Client Space
                </div>
              </button>
            </div>
          </div>

          <div className="donezo-form-group">
            <label className="donezo-label">
              {isGeneral ? 'Group Name' : 'Organisation Name'} <span className="req">*</span>
            </label>
            <input
              type="text"
              className="donezo-input"
              placeholder={isGeneral ? 'e.g. General Clients' : 'e.g. Acme Health Corp'}
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              required
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
            <div className="donezo-form-group">
              <label className="donezo-label">
                Code <span className="req">*</span>
              </label>
              <input
                type="text"
                className="donezo-input"
                placeholder={isGeneral ? 'e.g. GEN-CLIENTS' : 'e.g. ACME-01'}
                value={form.code}
                onChange={(e) => setForm({ ...form, code: e.target.value })}
                required
              />
            </div>
            <div className="donezo-form-group">
              <label className="donezo-label">{isGeneral ? 'Category / Label' : 'Industry / Sector'}</label>
              <input
                type="text"
                className="donezo-input"
                placeholder={isGeneral ? 'e.g. Individual Coaching' : 'e.g. Hospital / Fintech'}
                value={form.industry}
                onChange={(e) => setForm({ ...form, industry: e.target.value })}
              />
            </div>
          </div>

          {isGeneral ? (
            <div className="donezo-form-group" style={{ marginTop: '0.5rem' }}>
              <label className="donezo-label">Default Program Start Date</label>
              <input
                type="date"
                className="donezo-input"
                value={form.programStartDate || ''}
                onChange={(e) => setForm({ ...form, programStartDate: e.target.value })}
              />
              <small style={{ fontSize: '0.74rem', color: '#64748B', display: 'block', marginTop: 4 }}>
                No leaderboards or peer comparisons will be shown. Each client gets their own private Client Space and 30-day Habit Metrics tracker.
              </small>
            </div>
          ) : (
            <div className="donezo-form-group" style={{ marginTop: '0.75rem', background: '#F8FAFC', padding: '0.85rem', borderRadius: '10px', border: '1px solid #E2E8F0' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem', flexWrap: 'wrap', gap: '0.5rem' }}>
                <div>
                  <label className="donezo-label" style={{ marginBottom: 2 }}>
                    Group Kickoff Dates (4 Program Tracks)
                  </label>
                  <small style={{ fontSize: '0.72rem', color: '#64748B', display: 'block' }}>
                    Each group can have a distinct Day 1 start date.
                  </small>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const base = form.programStartDate || today;
                    setForm({
                      ...form,
                      tierStartDates: {
                        seniorManagers: base,
                        managers: base,
                        teamLead: base,
                        teamMembers: base,
                      },
                    });
                  }}
                  style={{
                    fontSize: '0.72rem',
                    padding: '3px 8px',
                    background: '#EEF2FF',
                    color: '#4F46E5',
                    border: '1px solid #C7D2FE',
                    borderRadius: '5px',
                    cursor: 'pointer',
                    fontWeight: 600,
                  }}
                >
                  Sync All 4 Dates
                </button>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.6rem' }}>
                <div>
                  <label style={{ fontSize: '0.72rem', fontWeight: 600, color: '#475569', display: 'block', marginBottom: 2 }}>
                    Senior managers
                  </label>
                  <input
                    type="date"
                    className="donezo-input"
                    style={{ padding: '0.4rem 0.6rem', fontSize: '0.78rem' }}
                    value={form.tierStartDates?.seniorManagers || ''}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        tierStartDates: { ...form.tierStartDates, seniorManagers: e.target.value },
                      })
                    }
                  />
                </div>

                <div>
                  <label style={{ fontSize: '0.72rem', fontWeight: 600, color: '#475569', display: 'block', marginBottom: 2 }}>
                    Managers
                  </label>
                  <input
                    type="date"
                    className="donezo-input"
                    style={{ padding: '0.4rem 0.6rem', fontSize: '0.78rem' }}
                    value={form.tierStartDates?.managers || ''}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        tierStartDates: { ...form.tierStartDates, managers: e.target.value },
                      })
                    }
                  />
                </div>

                <div>
                  <label style={{ fontSize: '0.72rem', fontWeight: 600, color: '#475569', display: 'block', marginBottom: 2 }}>
                    Team lead
                  </label>
                  <input
                    type="date"
                    className="donezo-input"
                    style={{ padding: '0.4rem 0.6rem', fontSize: '0.78rem' }}
                    value={form.tierStartDates?.teamLead || ''}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        tierStartDates: { ...form.tierStartDates, teamLead: e.target.value },
                      })
                    }
                  />
                </div>

                <div>
                  <label style={{ fontSize: '0.72rem', fontWeight: 600, color: '#475569', display: 'block', marginBottom: 2 }}>
                    Team members
                  </label>
                  <input
                    type="date"
                    className="donezo-input"
                    style={{ padding: '0.4rem 0.6rem', fontSize: '0.78rem' }}
                    value={form.tierStartDates?.teamMembers || ''}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        tierStartDates: { ...form.tierStartDates, teamMembers: e.target.value },
                      })
                    }
                  />
                </div>
              </div>
            </div>
          )}

          {!isGeneral && (
            <>
              <div style={{ margin: '1rem 0 0.5rem 0', fontWeight: 600, fontSize: '0.88rem', color: '#374151' }}>
                Primary Contact Person (Optional)
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                <div className="donezo-form-group">
                  <label className="donezo-label">Contact Name</label>
                  <input
                    type="text"
                    className="donezo-input"
                    placeholder="e.g. Sarah Jenkins"
                    value={form.contactPersonName}
                    onChange={(e) => setForm({ ...form, contactPersonName: e.target.value })}
                  />
                </div>
                <div className="donezo-form-group">
                  <label className="donezo-label">Contact Email</label>
                  <input
                    type="email"
                    className="donezo-input"
                    placeholder="sarah@acme.com"
                    value={form.contactPersonEmail}
                    onChange={(e) => setForm({ ...form, contactPersonEmail: e.target.value })}
                  />
                </div>
              </div>
            </>
          )}

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '1.5rem' }}>
            <button type="button" className="donezo-btn-secondary" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="donezo-btn-primary" disabled={loading}>
              {loading ? 'Creating...' : isGeneral ? '+ Create General Clients' : '+ Create Organisation'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
