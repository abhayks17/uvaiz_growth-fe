import React, { useState, useEffect } from 'react';
import { X, Search, Users, TrendingUp, RotateCw, UserPlus } from 'lucide-react';
import pupaApi from '../services/pupaApi';
import GeneralHabitMetricsReport from './GeneralHabitMetricsReport';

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

  const loadClients = async () => {
    if (!organization?._id) return;
    try {
      setLoadingClients(true);
      const res = await pupaApi.getAdminGeneralClients(organization._id);
      if (res.data?.success) {
        const list = res.data.clients || [];
        setClients(list);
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

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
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
                {filteredClients.length} {filteredClients.length === 1 ? 'Client' : 'Clients'}
              </div>
            </div>

            <div style={{ flex: 1, overflowY: 'auto', padding: '0.6rem' }}>
              {loadingClients ? (
                <div style={{ padding: '2rem 1rem', textAlign: 'center', color: '#6B7280', fontSize: '0.85rem' }}>
                  Loading clients...
                </div>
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
            {!selectedClientId ? (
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
            ) : loadingReport ? (
              <div style={{ padding: '4rem 1rem', textAlign: 'center', color: '#6B7280', fontWeight: 600 }}>
                Loading client growth report...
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
