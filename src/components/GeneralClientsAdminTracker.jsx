import React, { useState, useEffect } from 'react';
import { X, Search, Users, TrendingUp, RotateCw, UserPlus, Settings, Check } from 'lucide-react';
import pupaApi from '../services/pupaApi';
import GeneralHabitMetricsReport from './GeneralHabitMetricsReport';
import { AdminLoader, SkeletonBox } from './AdminLoadingState';

export default function GeneralClientsAdminTracker({
  organization,
  isOpen,
  onClose,
  onAddClient,
}) {
  const [clients, setClients] = useState([]);
  const [loadingClients, setLoadingClients] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedClientId, setSelectedClientId] = useState('');
  const [dateRange, setDateRange] = useState({});
  const [report, setReport] = useState(null);
  const [loadingReport, setLoadingReport] = useState(false);

  // Daily Task Settings (max tasks per domain)
  const [showTaskSettings, setShowTaskSettings] = useState(false);
  const [taskLimits, setTaskLimits] = useState({ personal: 5, professional: 5 });
  const [limitsDraft, setLimitsDraft] = useState({ personal: 5, professional: 5 });
  const [savingLimits, setSavingLimits] = useState(false);
  const [limitsSavedMsg, setLimitsSavedMsg] = useState('');

  const loadClients = async () => {
    if (!organization?._id) return;
    try {
      setLoadingClients(true);
      const res = await pupaApi.getAdminGeneralClients(organization._id);
      if (res.data?.success) {
        const list = res.data.clients || [];
        setClients(list);
        if (res.data.taskLimits) {
          setTaskLimits(res.data.taskLimits);
          setLimitsDraft(res.data.taskLimits);
        }
        if (list.length > 0 && (!selectedClientId || !list.some((c) => c._id === selectedClientId))) {
          setSelectedClientId(list[0]._id);
        }
      }
    } catch (err) {
      console.error('Error loading general clients:', err);
    } finally {
      setLoadingClients(false);
    }
  };

  const handleSaveTaskLimits = async (e) => {
    e.preventDefault();
    if (!organization?._id || savingLimits) return;
    const personal = Math.max(2, Math.min(30, Number(limitsDraft.personal) || 5));
    const professional = Math.max(1, Math.min(30, Number(limitsDraft.professional) || 5));
    try {
      setSavingLimits(true);
      setLimitsSavedMsg('');
      const res = await pupaApi.updateAdminGeneralDailyTaskSettings(organization._id, {
        personal,
        professional,
      });
      if (res.data?.success && res.data.taskLimits) {
        setTaskLimits(res.data.taskLimits);
        setLimitsDraft(res.data.taskLimits);
        setLimitsSavedMsg('Saved!');
        setTimeout(() => setLimitsSavedMsg(''), 2500);
      }
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to save daily task settings');
    } finally {
      setSavingLimits(false);
    }
  };

  const loadClientTracker = async (empId, range = {}) => {
    if (!organization?._id || !empId) return;
    try {
      setLoadingReport(true);
      const res = await pupaApi.getAdminGeneralClientTracker(
        organization._id,
        empId,
        range
      );
      if (res.data?.success) {
        setReport(res.data.report);
      }
    } catch (err) {
      console.error('Error loading selected client tracker:', err);
    } finally {
      setLoadingReport(false);
    }
  };

  const handleUpdateClientStartDate = async (newStartDate) => {
    if (!organization?._id || !selectedClientId || !newStartDate) return;
    try {
      setLoadingReport(true);
      const res = await pupaApi.updateAdminGeneralClientStartDate(
        organization._id,
        selectedClientId,
        { startDate: newStartDate }
      );
      if (res.data?.success) {
        setDateRange({});
        setReport(res.data.report);
        loadClients();
      }
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to update client start date');
    } finally {
      setLoadingReport(false);
    }
  };

  useEffect(() => {
    if (isOpen && organization?._id) {
      loadClients();
    }
  }, [isOpen, organization?._id]);

  useEffect(() => {
    if (isOpen && selectedClientId) {
      setDateRange({});
      loadClientTracker(selectedClientId, {});
    } else {
      setReport(null);
    }
  }, [isOpen, selectedClientId]);

  if (!isOpen || !organization) return null;

  const filteredClients = clients.filter((c) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      c.fullName?.toLowerCase().includes(q) ||
      c.email?.toLowerCase().includes(q)
    );
  });

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 1100,
        background: 'rgba(15, 23, 42, 0.55)',
        backdropFilter: 'blur(4px)',
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        padding: '1rem',
      }}
      onClick={onClose}
    >
      <div
        style={{
          width: '100%',
          maxWidth: '1420px',
          height: '92vh',
          background: '#F4F7F5',
          borderRadius: '20px',
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
          boxShadow: '0 24px 64px rgba(15, 23, 42, 0.28)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Modal Bar */}
        <div
          style={{
            background: '#FFFFFF',
            padding: '1rem 1.5rem',
            borderBottom: '1px solid #E5E7EB',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '1rem',
            flexWrap: 'wrap',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
            <div
              style={{
                width: 42,
                height: 42,
                borderRadius: '12px',
                background: '#ECFDF5',
                color: '#1B4332',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <TrendingUp size={22} />
            </div>
            <div>
              <h2 style={{ margin: 0, fontSize: '1.15rem', fontWeight: 800, color: '#111827' }}>
                {organization.name} — Daily Tasks &amp; Client Growth
              </h2>
              <p style={{ margin: 0, fontSize: '0.8rem', color: '#6B7280' }}>
                Select a client to set their start date, filter any date range, and inspect individual task growth charts
              </p>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
            <button
              type="button"
              className="donezo-btn-secondary"
              onClick={() => setShowTaskSettings((prev) => !prev)}
              style={{
                padding: '0.45rem 0.85rem',
                fontSize: '0.82rem',
                background: showTaskSettings ? '#ECFDF5' : undefined,
                borderColor: showTaskSettings ? '#059669' : undefined,
                color: showTaskSettings ? '#047857' : undefined,
              }}
            >
              <Settings size={15} /> Task Settings ({taskLimits.personal}/{taskLimits.professional})
            </button>
            {onAddClient && (
              <button
                type="button"
                className="donezo-btn-primary"
                onClick={onAddClient}
                style={{ padding: '0.45rem 0.9rem', fontSize: '0.82rem' }}
              >
                <UserPlus size={15} /> Add Client
              </button>
            )}
            <button
              type="button"
              className="donezo-btn-secondary"
              onClick={() => {
                loadClients();
                if (selectedClientId) loadClientTracker(selectedClientId, dateRange);
              }}
              style={{ padding: '0.45rem 0.75rem', fontSize: '0.82rem' }}
            >
              <RotateCw size={15} /> Refresh
            </button>
            <button
              type="button"
              onClick={onClose}
              style={{
                width: 36,
                height: 36,
                borderRadius: '10px',
                border: '1px solid #E5E7EB',
                background: '#FFFFFF',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#4B5563',
              }}
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Collapsible Daily Task Settings Bar */}
        {showTaskSettings && (
          <form
            onSubmit={handleSaveTaskLimits}
            style={{
              background: '#F0FDF4',
              borderBottom: '1px solid #BBF7D0',
              padding: '0.9rem 1.5rem',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '1rem',
            }}
          >
            <div>
              <div style={{ fontSize: '0.88rem', fontWeight: 800, color: '#065F46' }}>
                Daily Task Domain Limits (applies to all clients)
              </div>
              <div style={{ fontSize: '0.76rem', color: '#047857', marginTop: '2px' }}>
                Personal always includes hardcoded <strong>READ</strong> &amp; <strong>HEALTH</strong> (so max {limitsDraft.personal || 5} allows up to {Math.max(0, (Number(limitsDraft.personal) || 5) - 2)} custom tasks). Professional allows up to {limitsDraft.professional || 5} custom tasks.
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', flexWrap: 'wrap' }}>
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '0.8rem', fontWeight: 700, color: '#0F172A' }}>
                <span>Personal Max:</span>
                <input
                  type="number"
                  min={2}
                  max={30}
                  value={limitsDraft.personal}
                  onChange={(e) => setLimitsDraft((prev) => ({ ...prev, personal: e.target.value }))}
                  style={{
                    width: '64px',
                    padding: '5px 8px',
                    borderRadius: '8px',
                    border: '1px solid #86EFAC',
                    background: '#FFFFFF',
                    fontWeight: 700,
                    fontSize: '0.84rem',
                    textAlign: 'center',
                  }}
                />
              </label>

              <label style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '0.8rem', fontWeight: 700, color: '#0F172A' }}>
                <span>Professional Max:</span>
                <input
                  type="number"
                  min={1}
                  max={30}
                  value={limitsDraft.professional}
                  onChange={(e) => setLimitsDraft((prev) => ({ ...prev, professional: e.target.value }))}
                  style={{
                    width: '64px',
                    padding: '5px 8px',
                    borderRadius: '8px',
                    border: '1px solid #86EFAC',
                    background: '#FFFFFF',
                    fontWeight: 700,
                    fontSize: '0.84rem',
                    textAlign: 'center',
                  }}
                />
              </label>

              <button
                type="submit"
                disabled={savingLimits}
                className="donezo-btn-primary"
                style={{ padding: '0.45rem 1rem', fontSize: '0.8rem' }}
              >
                {savingLimits ? 'Saving...' : 'Save Limits'}
              </button>

              {limitsSavedMsg && (
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: '0.78rem', fontWeight: 800, color: '#047857' }}>
                  <Check size={14} /> {limitsSavedMsg}
                </span>
              )}
            </div>
          </form>
        )}

        {/* 2-Column Body: Left Client List | Right Growth Graphs */}
        <div style={{ flex: 1, display: 'grid', gridTemplateColumns: '310px 1fr', minHeight: 0 }}>
          {/* Left Client Selector Sidebar */}
          <aside
            style={{
              background: '#FFFFFF',
              borderRight: '1px solid #E5E7EB',
              display: 'flex',
              flexDirection: 'column',
              minHeight: 0,
            }}
          >
            <div style={{ padding: '0.9rem', borderBottom: '1px solid #F1F5F9' }}>
              <div style={{ position: 'relative' }}>
                <Search
                  size={15}
                  color="#9CA3AF"
                  style={{ position: 'absolute', left: 11, top: '50%', transform: 'translateY(-50%)' }}
                />
                <input
                  type="text"
                  placeholder="Search clients..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '0.55rem 0.75rem 0.55rem 2.1rem',
                    borderRadius: '10px',
                    border: '1px solid #D1D5DB',
                    fontSize: '0.84rem',
                    outline: 'none',
                  }}
                />
              </div>
              <div style={{ fontSize: '0.73rem', color: '#6B7280', fontWeight: 600, marginTop: '0.5rem' }}>
                {loadingClients ? (
                  <SkeletonBox width="70px" height="12px" radius="4px" />
                ) : (
                  `${filteredClients.length} ${filteredClients.length === 1 ? 'Client' : 'Clients'}`
                )}
              </div>
            </div>

            <div style={{ flex: 1, overflowY: 'auto', padding: '0.6rem' }}>
              {loadingClients ? (
                <AdminLoader label="Loading clients..." compact minHeight="140px" />
              ) : filteredClients.length === 0 ? (
                <div style={{ padding: '2rem 1rem', textAlign: 'center', color: '#9CA3AF', fontSize: '0.84rem' }}>
                  <Users size={28} style={{ marginBottom: 8, opacity: 0.4 }} />
                  <div>No clients added yet.</div>
                </div>
              ) : (
                filteredClients.map((client) => {
                  const isActive = client._id === selectedClientId;
                  const initials = `${client.firstName?.[0] || ''}${client.lastName?.[0] || ''}`.toUpperCase() || 'C';
                  return (
                    <button
                      key={client._id}
                      type="button"
                      onClick={() => setSelectedClientId(client._id)}
                      style={{
                        width: '100%',
                        textAlign: 'left',
                        padding: '0.75rem',
                        marginBottom: '0.45rem',
                        borderRadius: '12px',
                        border: isActive ? '2px solid #1B4332' : '1px solid #E5E7EB',
                        background: isActive ? '#ECFDF5' : '#FFFFFF',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.7rem',
                        transition: 'all 0.15s ease',
                      }}
                    >
                      <div
                        style={{
                          width: 38,
                          height: 38,
                          borderRadius: '10px',
                          background: isActive ? '#1B4332' : '#E5E7EB',
                          color: isActive ? '#FFFFFF' : '#374151',
                          fontWeight: 800,
                          fontSize: '0.82rem',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          flexShrink: 0,
                        }}
                      >
                        {initials}
                      </div>
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <div
                          style={{
                            fontWeight: 700,
                            fontSize: '0.88rem',
                            color: '#111827',
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                          }}
                        >
                          {client.fullName}
                        </div>
                        <div
                          style={{
                            fontSize: '0.74rem',
                            color: '#6B7280',
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                          }}
                        >
                          {client.email}
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', marginTop: 4 }}>
                          <span
                            style={{
                              fontSize: '0.68rem',
                              fontWeight: 700,
                              padding: '1px 6px',
                              borderRadius: '999px',
                              background: '#E2E8F0',
                              color: '#334155',
                            }}
                          >
                            {client.daysSubmitted || 0} days
                          </span>
                          <span
                            style={{
                              fontSize: '0.68rem',
                              fontWeight: 700,
                              padding: '1px 6px',
                              borderRadius: '999px',
                              background: client.overallAverage ? '#D8F3DC' : '#F3F4F6',
                              color: client.overallAverage ? '#1B4332' : '#6B7280',
                            }}
                          >
                            Avg: {client.overallAverage !== null && client.overallAverage !== undefined ? `${client.overallAverage}/10` : '—'}
                          </span>
                        </div>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </aside>

          {/* Right Panel: Selected Client 30-Day Habit Metrics & Line Graphs */}
          <div style={{ overflowY: 'auto', padding: '1.35rem' }}>
            {loadingClients && !selectedClientId ? (
              <div style={{ background: '#FFFFFF', borderRadius: '16px', border: '1px solid #E5E7EB' }}>
                <AdminLoader label="Loading clients & growth data..." minHeight="320px" />
              </div>
            ) : !selectedClientId ? (
              <div
                style={{
                  height: '100%',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#6B7280',
                }}
              >
                <Users size={40} style={{ opacity: 0.4, marginBottom: 10 }} />
                <div style={{ fontWeight: 700, fontSize: '1rem', color: '#374151' }}>
                  Select a client from the left list
                </div>
                <p style={{ fontSize: '0.85rem', margin: '0.3rem 0 0' }}>
                  Their 30-day Habit Metrics strips, averages, and growth line graphs will appear here.
                </p>
              </div>
            ) : loadingReport || !report ? (
              <div style={{ background: '#FFFFFF', borderRadius: '16px', border: '1px solid #E5E7EB' }}>
                <AdminLoader label="Loading client growth report..." minHeight="320px" />
              </div>
            ) : (
              <GeneralHabitMetricsReport
                report={report}
                editableStartDate
                onUpdateStartDate={handleUpdateClientStartDate}
                onChangeDateRange={(newRange) => {
                  setDateRange(newRange);
                  loadClientTracker(selectedClientId, newRange);
                }}
              />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
