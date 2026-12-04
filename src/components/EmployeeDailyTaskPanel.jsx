import React, { useState, useEffect } from 'react';
import {
  CheckCircle2,
  Circle,
  Flame,
  Clock,
  Sparkles,
  Lock,
  PauseCircle,
  TrendingUp,
  AlertCircle,
  ChevronDown,
  ChevronUp,
  Award,
  Layers,
  Calendar,
} from 'lucide-react';
import pupaApi from '../services/pupaApi';
import MonthlyGrowthTrajectoryChart from './MonthlyGrowthTrajectoryChart';
import MonthCalendarPicker from './MonthCalendarPicker';

const DOMAIN_KEYS = ['personal', 'professional', 'financial', 'habitTime'];
const DOMAIN_LABELS = { personal: 'Personal', professional: 'Professional', financial: 'Financial', habitTime: 'Habit / Time' };

export default function EmployeeDailyTaskPanel({ employee, onDataUpdated }) {
  const [loading, setLoading] = useState(true);
  const [statusData, setStatusData] = useState(null);
  const [checklist, setChecklist] = useState({
    personal: { healthGym: false, reading: false, journaling: false },
    professional: { linkedin: false, professionalLearning: false },
    financial: { financialTracking: false },
    habitTime: { dailyScheduleHabitCalendar: false },
  });
  const [notes, setNotes] = useState('');
  const [proofUrl, setProofUrl] = useState('');
  const [proofImages, setProofImages] = useState({ personal: [], professional: [], financial: [], habitTime: [] });
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [submitSuccess, setSubmitSuccess] = useState('');
  const [showTrajectory, setShowTrajectory] = useState(false);
  const [trajectoryMonth, setTrajectoryMonth] = useState(new Date().toISOString().slice(0, 7));
  const [trajectoryData, setTrajectoryData] = useState(null);
  const [trajectoryLoading, setTrajectoryLoading] = useState(false);

  useEffect(() => {
    loadDailyStatus();
  }, []);

  const loadDailyStatus = async () => {
    try {
      setLoading(true);
      const res = await pupaApi.getEmployeeDailyTaskStatus();
      if (res.data?.success) {
        setStatusData(res.data);
        if (res.data.todayDateStr) {
          setTrajectoryMonth(res.data.todayDateStr.slice(0, 7));
        }
        if (res.data.todaySubmission) {
          setChecklist(res.data.todaySubmission.items || checklist);
          setNotes(res.data.todaySubmission.notes || '');
          setProofUrl(res.data.todaySubmission.proofUrl || '');
        }
      }
    } catch (err) {
      console.error('Error loading employee daily task status:', err);
    } finally {
      setLoading(false);
    }
  };

  const loadTrajectory = async (m = trajectoryMonth) => {
    if (!employee?.organizationId?._id && !employee?.organizationId) return;
    const orgId = employee.organizationId?._id || employee.organizationId;
    try {
      setTrajectoryLoading(true);
      const res = await pupaApi.getEmployeeMonthlyTrajectory(orgId, {
        employeeId: employee._id,
        month: m,
      });
      if (res.data?.success) {
        setTrajectoryData(res.data.trajectory || res.data);
      }
    } catch (err) {
      console.error('Error loading trajectory data:', err);
    } finally {
      setTrajectoryLoading(false);
    }
  };

  const handleToggleTrajectory = () => {
    if (!showTrajectory && !trajectoryData) {
      loadTrajectory(trajectoryMonth);
    }
    setShowTrajectory(!showTrajectory);
  };

  const handleCheck = (domain, itemKey) => {
    if (statusData?.isSubmittedToday || statusData?.isFrozen || statusData?.isNotStarted) return;
    setChecklist((prev) => ({
      ...prev,
      [domain]: {
        ...prev[domain],
        [itemKey]: !prev[domain]?.[itemKey],
      },
    }));
  };

  // Calculate live score (0 to 7)
  const currentPoints = [
    checklist.personal.healthGym,
    checklist.personal.reading,
    checklist.personal.journaling,
    checklist.professional.linkedin,
    checklist.professional.professionalLearning,
    checklist.financial.financialTracking,
    checklist.habitTime.dailyScheduleHabitCalendar,
  ].filter(Boolean).length;

  // ── Image proofs: required only if requireImageProof is enabled by admin ──
  const isImageProofRequired = statusData?.requireImageProof !== false;
  const domainHasTask = (d) => Object.values(checklist[d] || {}).some(Boolean);
  const missingDomains = isImageProofRequired
    ? DOMAIN_KEYS.filter((d) => domainHasTask(d) && (proofImages[d] || []).length === 0)
    : [];

  const handleAddImages = (domain, fileList) => {
    const valid = Array.from(fileList || []).filter((f) => f.type.startsWith('image/') && f.size <= 5 * 1024 * 1024);
    if (valid.length < (fileList?.length || 0)) {
      setSubmitError('Only image files up to 5MB each are allowed.');
    } else {
      setSubmitError('');
    }
    if (!valid.length) return;
    setProofImages((prev) => ({
      ...prev,
      [domain]: [...(prev[domain] || []), ...valid.map((file) => ({ file, preview: URL.createObjectURL(file) }))].slice(0, 5),
    }));
  };

  const handleRemoveImage = (domain, idx) => {
    setProofImages((prev) => {
      const list = [...(prev[domain] || [])];
      const [removed] = list.splice(idx, 1);
      if (removed) URL.revokeObjectURL(removed.preview);
      return { ...prev, [domain]: list };
    });
  };

  const renderProofPicker = (domain) => {
    const submitted = statusData?.isSubmittedToday;
    const saved = (statusData?.todaySubmission?.imageProofs || []).filter((p) => p.domain === domain);
    const picked = proofImages[domain] || [];
    const required = isImageProofRequired && domainHasTask(domain);
    const showError = required && picked.length === 0 && !submitted;
    if (submitted && saved.length === 0) return null;
    return (
      <div style={{ marginTop: '0.75rem', borderTop: '1px dashed #E2E8F0', paddingTop: '0.65rem' }}>
        <div style={{ fontSize: '0.76rem', fontWeight: 600, color: showError ? '#DC2626' : '#334155', marginBottom: '6px' }}>
          Image proof {required && !submitted ? '(required – at least 1)' : !submitted ? '(optional)' : ''}
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
          {submitted && saved.map((p, i) => (
            <a key={i} href={p.url} target="_blank" rel="noreferrer">
              <img src={p.url} alt={`${domain} proof ${i + 1}`} style={{ width: 64, height: 64, objectFit: 'cover', borderRadius: 8, border: '1px solid #E2E8F0' }} />
            </a>
          ))}
          {!submitted && picked.map((p, i) => (
            <div key={i} style={{ position: 'relative' }}>
              <img src={p.preview} alt={`${domain} upload ${i + 1}`} style={{ width: 64, height: 64, objectFit: 'cover', borderRadius: 8, border: '1px solid #A7F3D0' }} />
              <button
                type="button"
                onClick={() => handleRemoveImage(domain, i)}
                aria-label="Remove image"
                style={{ position: 'absolute', top: -6, right: -6, width: 20, height: 20, borderRadius: '50%', border: 'none', background: '#DC2626', color: '#fff', fontSize: 12, lineHeight: '20px', padding: 0, cursor: 'pointer' }}
              >
                ×
              </button>
            </div>
          ))}
          {!submitted && picked.length < 5 && !isFrozen && !isNotStarted && (
            <label
              style={{ width: 64, height: 64, borderRadius: 8, border: `1.5px dashed ${showError ? '#FCA5A5' : '#94A3B8'}`, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: '#64748B', fontSize: '1.4rem', background: '#fff' }}
            >
              +
              <input
                type="file"
                accept="image/*"
                multiple
                style={{ display: 'none' }}
                onChange={(e) => { handleAddImages(domain, e.target.files); e.target.value = ''; }}
              />
            </label>
          )}
        </div>
      </div>
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (statusData?.isSubmittedToday || statusData?.isFrozen) return;

    if (isImageProofRequired && missingDomains.length > 0) {
      setSubmitError(`Please attach at least one image for: ${missingDomains.map((d) => DOMAIN_LABELS[d]).join(', ')}.`);
      return;
    }

    try {
      setSubmitting(true);
      setSubmitError('');
      setSubmitSuccess('');

      const formData = new FormData();
      formData.append('items', JSON.stringify(checklist));
      formData.append('notes', notes);
      formData.append('proofUrl', proofUrl);
      DOMAIN_KEYS.forEach((d) => {
        (proofImages[d] || []).forEach((p) => formData.append(`${d}Images`, p.file));
      });

      const res = await pupaApi.submitEmployeeDailyTask(formData);

      if (res.data?.success) {
        setSubmitSuccess(`✓ Submitted successfully! You earned ${res.data.totalPoints}/8 points.`);
        await loadDailyStatus();
        if (onDataUpdated) onDataUpdated();
      }
    } catch (err) {
      setSubmitError(err.response?.data?.message || 'Error submitting daily transformation.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div style={{ padding: '2rem', textAlign: 'center', color: '#6B7280' }}>
        <Clock size={24} className="animate-spin" style={{ margin: '0 auto 8px', color: '#1B4332' }} />
        <p style={{ margin: 0, fontSize: '0.88rem' }}>Loading today's transformation checklist...</p>
      </div>
    );
  }

  const isFrozen = statusData?.isFrozen;
  const isNotStarted = statusData?.isNotStarted;
  const isSubmittedToday = statusData?.isSubmittedToday;
  const streak = statusData?.streak || { current: 0, longest: 0 };
  const todayDateStr = statusData?.todayDateStr || new Date().toISOString().split('T')[0];

  return (
    <div className="pupa-daily-task-panel" style={{ width: '100%', marginBottom: '1.75rem' }}>
      {/* ── Top Header / Streak Bar ── */}
      <div
        style={{
          background: '#FFFFFF',
          border: '1px solid #E2E8F0',
          borderRadius: '12px 12px 0 0',
          padding: '1.25rem 1.5rem',
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '12px',
          borderBottom: '1px solid #E2E8F0',
        }}
      >
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Sparkles size={18} color="#059669" />
            <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 600, color: '#0F172A', letterSpacing: '-0.01em' }}>
              Daily 4-Domain Transformation
            </h3>
          </div>
          <p style={{ margin: '3px 0 0', fontSize: '0.8rem', color: '#64748B' }}>
            Fixed Daily Framework • Today: <strong>{todayDateStr}</strong>
          </p>
        </div>

        {/* Streak & Score Counter */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <div
            style={{
              background: '#FFFBEB',
              border: '1px solid #FDE68A',
              padding: '4px 12px',
              borderRadius: '9999px',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
            }}
          >
            <Flame size={15} color="#D97706" />
            <span style={{ fontWeight: 600, fontSize: '0.82rem', color: '#92400E' }}>{streak.current || 0} Day Streak</span>
          </div>

          <div
            style={{
              background: isSubmittedToday ? '#ECFDF5' : '#F8FAFC',
              color: isSubmittedToday ? '#047857' : '#334155',
              border: `1px solid ${isSubmittedToday ? '#A7F3D0' : '#E2E8F0'}`,
              padding: '4px 12px',
              borderRadius: '9999px',
              fontWeight: 600,
              fontSize: '0.82rem',
            }}
          >
            {isSubmittedToday ? `${statusData.todaySubmission?.totalPoints || currentPoints}/8 Pts Done` : `${currentPoints}/8 Pts Ready`}
          </div>
        </div>
      </div>

      {/* ── Status Banner (Freeze / Not Started / Completed) ── */}
      {isFrozen && (
        <div
          style={{
            background: '#EFF6FF',
            border: '1px solid #BFDBFE',
            borderTop: 'none',
            padding: '10px 1.5rem',
            display: 'flex',
            alignItems: 'center',
            gap: '10px',
            color: '#1E40AF',
            fontSize: '0.84rem',
          }}
        >
          <PauseCircle size={16} color="#2563EB" />
          <span>
            <strong>Program Frozen (Paused):</strong> The daily transformation program is currently on hold by administration. Your streak of <strong>{streak.current || 0} days</strong> is protected.
          </span>
        </div>
      )}

      {isNotStarted && (
        <div
          style={{
            background: '#FFFBEB',
            border: '1px solid #FDE68A',
            borderTop: 'none',
            padding: '10px 1.5rem',
            display: 'flex',
            alignItems: 'center',
            gap: '10px',
            color: '#92400E',
            fontSize: '0.84rem',
          }}
        >
          <Clock size={16} color="#D97706" />
          <span>
            <strong>Program Scheduled:</strong> The daily transformation program will start soon once initiated by your organization administrator.
          </span>
        </div>
      )}

      {isSubmittedToday && (
        <div
          style={{
            background: '#ECFDF5',
            border: '1px solid #A7F3D0',
            borderTop: 'none',
            padding: '10px 1.5rem',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            color: '#065F46',
            fontSize: '0.84rem',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <CheckCircle2 size={16} color="#059669" />
            <span>
              <strong>Done for Today!</strong> You have logged today's transformation and earned <strong>{statusData.todaySubmission?.totalPoints || 0} / 8 points</strong>.
            </span>
          </div>
          <span style={{ fontSize: '0.78rem', color: '#047857', fontWeight: 500 }}>
            Next daily checklist unlocks tomorrow at 00:00
          </span>
        </div>
      )}

      {/* ── Main Checklist Form Body ── */}
      <div
        style={{
          background: '#FFFFFF',
          border: '1px solid #E2E8F0',
          borderTop: 'none',
          borderRadius: '0 0 12px 12px',
          padding: '1.5rem',
          boxShadow: 'none',
        }}
      >
        <p style={{ margin: '0 0 1.25rem', fontSize: '0.82rem', color: '#64748B' }}>
          Check each item you completed today. Every completed item awards <strong>1 point</strong> (8 points max). Unchecked items reduce your day's potential score by 1 point.
        </p>

        <form onSubmit={handleSubmit}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '1rem', marginBottom: '1.5rem' }}>
            {/* Domain 1: Personal (3 items) */}
            <div
              style={{
                border: '1px solid #E2E8F0',
                borderRadius: '10px',
                padding: '1rem',
                background: '#FAFAFA',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
                <span style={{ fontWeight: 600, fontSize: '0.88rem', color: '#0F172A', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <span style={{ color: '#059669' }}>●</span> 1. Personal Domain
                </span>
                <span style={{ fontSize: '0.72rem', fontWeight: 500, color: '#64748B', background: '#FFFFFF', padding: '2px 8px', borderRadius: '9999px', border: '1px solid #E2E8F0' }}>
                  Max 3 pts
                </span>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <div
                  onClick={() => handleCheck('personal', 'healthGym')}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '10px',
                    padding: '8px 10px',
                    borderRadius: '8px',
                    cursor: isSubmittedToday || isFrozen ? 'default' : 'pointer',
                    background: checklist.personal.healthGym ? '#ECFDF5' : '#FFFFFF',
                    border: checklist.personal.healthGym ? '1px solid #A7F3D0' : '1px solid #E2E8F0',
                    transition: 'all 0.15s ease',
                  }}
                >
                  {checklist.personal.healthGym ? <CheckCircle2 size={17} color="#059669" /> : <Circle size={17} color="#94A3B8" />}
                  <span style={{ fontSize: '0.83rem', fontWeight: checklist.personal.healthGym ? 600 : 400, color: '#0F172A' }}>
                    Gym / Physical Exercise Done
                  </span>
                </div>

                <div
                  onClick={() => handleCheck('personal', 'reading')}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '10px',
                    padding: '8px 10px',
                    borderRadius: '8px',
                    cursor: isSubmittedToday || isFrozen ? 'default' : 'pointer',
                    background: checklist.personal.reading ? '#ECFDF5' : '#FFFFFF',
                    border: checklist.personal.reading ? '1px solid #A7F3D0' : '1px solid #E2E8F0',
                    transition: 'all 0.15s ease',
                  }}
                >
                  {checklist.personal.reading ? <CheckCircle2 size={17} color="#059669" /> : <Circle size={17} color="#94A3B8" />}
                  <span style={{ fontSize: '0.83rem', fontWeight: checklist.personal.reading ? 600 : 400, color: '#0F172A' }}>
                    Reading
                  </span>
                </div>

                <div
                  onClick={() => handleCheck('personal', 'journaling')}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '10px',
                    padding: '8px 10px',
                    borderRadius: '8px',
                    cursor: isSubmittedToday || isFrozen ? 'default' : 'pointer',
                    background: checklist.personal.journaling ? '#ECFDF5' : '#FFFFFF',
                    border: checklist.personal.journaling ? '1px solid #A7F3D0' : '1px solid #E2E8F0',
                    transition: 'all 0.15s ease',
                  }}
                >
                  {checklist.personal.journaling ? <CheckCircle2 size={17} color="#059669" /> : <Circle size={17} color="#94A3B8" />}
                  <span style={{ fontSize: '0.83rem', fontWeight: checklist.personal.journaling ? 600 : 400, color: '#0F172A' }}>
                    Journaling
                  </span>
                </div>
              </div>
              {renderProofPicker('personal')}
            </div>

            {/* Domain 2: Professional (3 items) */}
            <div
              style={{
                border: '1px solid #E2E8F0',
                borderRadius: '10px',
                padding: '1rem',
                background: '#FAFAFA',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
                <span style={{ fontWeight: 600, fontSize: '0.88rem', color: '#0F172A', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <span style={{ color: '#059669' }}>●</span> 2. Professional Domain
                </span>
                <span style={{ fontSize: '0.72rem', fontWeight: 500, color: '#64748B', background: '#FFFFFF', padding: '2px 8px', borderRadius: '9999px', border: '1px solid #E2E8F0' }}>
                  Max 2 pts
                </span>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <div
                  onClick={() => handleCheck('professional', 'linkedin')}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '10px',
                    padding: '8px 10px',
                    borderRadius: '8px',
                    cursor: isSubmittedToday || isFrozen ? 'default' : 'pointer',
                    background: checklist.professional.linkedin ? '#ECFDF5' : '#FFFFFF',
                    border: checklist.professional.linkedin ? '1px solid #A7F3D0' : '1px solid #E2E8F0',
                    transition: 'all 0.15s ease',
                  }}
                >
                  {checklist.professional.linkedin ? <CheckCircle2 size={17} color="#059669" /> : <Circle size={17} color="#94A3B8" />}
                  <span style={{ fontSize: '0.83rem', fontWeight: checklist.professional.linkedin ? 600 : 400, color: '#0F172A' }}>
                    LinkedIn
                  </span>
                </div>

                <div
                  onClick={() => handleCheck('professional', 'professionalLearning')}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '10px',
                    padding: '8px 10px',
                    borderRadius: '8px',
                    cursor: isSubmittedToday || isFrozen ? 'default' : 'pointer',
                    background: checklist.professional.professionalLearning ? '#ECFDF5' : '#FFFFFF',
                    border: checklist.professional.professionalLearning ? '1px solid #A7F3D0' : '1px solid #E2E8F0',
                    transition: 'all 0.15s ease',
                  }}
                >
                  {checklist.professional.professionalLearning ? <CheckCircle2 size={17} color="#059669" /> : <Circle size={17} color="#94A3B8" />}
                  <span style={{ fontSize: '0.83rem', fontWeight: checklist.professional.professionalLearning ? 600 : 400, color: '#0F172A' }}>
                    Professional Learning
                  </span>
                </div>
              </div>
              {renderProofPicker('professional')}
            </div>

            {/* Domain 3: Financial (1 item) */}
            <div
              style={{
                border: '1px solid #E2E8F0',
                borderRadius: '10px',
                padding: '1rem',
                background: '#FAFAFA',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
                <span style={{ fontWeight: 600, fontSize: '0.88rem', color: '#0F172A', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <span style={{ color: '#059669' }}>●</span> 3. Financial Domain
                </span>
                <span style={{ fontSize: '0.72rem', fontWeight: 500, color: '#64748B', background: '#FFFFFF', padding: '2px 8px', borderRadius: '9999px', border: '1px solid #E2E8F0' }}>
                  Max 1 pt
                </span>
              </div>

              <div
                onClick={() => handleCheck('financial', 'financialTracking')}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '10px',
                  padding: '9px 10px',
                  borderRadius: '8px',
                  cursor: isSubmittedToday || isFrozen ? 'default' : 'pointer',
                  background: checklist.financial.financialTracking ? '#ECFDF5' : '#FFFFFF',
                  border: checklist.financial.financialTracking ? '1px solid #A7F3D0' : '1px solid #E2E8F0',
                  transition: 'all 0.15s ease',
                }}
              >
                {checklist.financial.financialTracking ? <CheckCircle2 size={17} color="#059669" /> : <Circle size={17} color="#94A3B8" />}
                <span style={{ fontSize: '0.83rem', fontWeight: checklist.financial.financialTracking ? 600 : 400, color: '#0F172A' }}>
                  Financial Tracking
                </span>
              </div>
              {renderProofPicker('financial')}
            </div>

            {/* Domain 4: Habit / Time (1 item) */}
            <div
              style={{
                border: '1px solid #E2E8F0',
                borderRadius: '10px',
                padding: '1rem',
                background: '#FAFAFA',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
                <span style={{ fontWeight: 600, fontSize: '0.88rem', color: '#0F172A', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <span style={{ color: '#059669' }}>●</span> 4. Habit / Time Domain
                </span>
                <span style={{ fontSize: '0.72rem', fontWeight: 500, color: '#64748B', background: '#FFFFFF', padding: '2px 8px', borderRadius: '9999px', border: '1px solid #E2E8F0' }}>
                  Max 1 pt
                </span>
              </div>

              <div
                onClick={() => handleCheck('habitTime', 'dailyScheduleHabitCalendar')}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '10px',
                  padding: '9px 10px',
                  borderRadius: '8px',
                  cursor: isSubmittedToday || isFrozen ? 'default' : 'pointer',
                  background: checklist.habitTime.dailyScheduleHabitCalendar ? '#ECFDF5' : '#FFFFFF',
                  border: checklist.habitTime.dailyScheduleHabitCalendar ? '1px solid #A7F3D0' : '1px solid #E2E8F0',
                  transition: 'all 0.15s ease',
                }}
              >
                {checklist.habitTime.dailyScheduleHabitCalendar ? <CheckCircle2 size={17} color="#059669" /> : <Circle size={17} color="#94A3B8" />}
                <span style={{ fontSize: '0.83rem', fontWeight: checklist.habitTime.dailyScheduleHabitCalendar ? 600 : 400, color: '#0F172A' }}>
                  Daily Schedule / Habit Calendar
                </span>
              </div>
              {renderProofPicker('habitTime')}
            </div>
          </div>

          {/* Optional Notes or Proof Link - Styled simply like Reference Image 1 */}
          {!isSubmittedToday && (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '1rem', marginBottom: '1.25rem' }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 500, color: '#334155', marginBottom: '5px' }}>
                  Daily Reflection / Notes (Optional)
                </label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="e.g. Completed morning gym session, 15 pages of leadership book..."
                  style={{
                    width: '100%',
                    padding: '8px 12px',
                    borderRadius: '8px',
                    border: '1px solid #E2E8F0',
                    fontSize: '0.84rem',
                    color: '#0F172A',
                    background: '#FFFFFF',
                    outline: 'none',
                    boxSizing: 'border-box',
                    transition: 'border-color 0.15s',
                  }}
                  onFocus={(e) => (e.target.style.borderColor = '#10B981')}
                  onBlur={(e) => (e.target.style.borderColor = '#E2E8F0')}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 500, color: '#334155', marginBottom: '5px' }}>
                  Proof / Post Link (Optional)
                </label>
                <input
                  type="url"
                  value={proofUrl}
                  onChange={(e) => setProofUrl(e.target.value)}
                  placeholder="https://linkedin.com/posts/... or calendar link"
                  style={{
                    width: '100%',
                    padding: '8px 12px',
                    borderRadius: '8px',
                    border: '1px solid #E2E8F0',
                    fontSize: '0.84rem',
                    color: '#0F172A',
                    background: '#FFFFFF',
                    outline: 'none',
                    boxSizing: 'border-box',
                    transition: 'border-color 0.15s',
                  }}
                  onFocus={(e) => (e.target.style.borderColor = '#10B981')}
                  onBlur={(e) => (e.target.style.borderColor = '#E2E8F0')}
                />
              </div>
            </div>
          )}

          {submitError && (
            <div style={{ padding: '8px 12px', background: '#FEF2F2', border: '1px solid #FECACA', borderRadius: '8px', color: '#DC2626', fontSize: '0.82rem', marginBottom: '1rem' }}>
              {submitError}
            </div>
          )}

          {submitSuccess && (
            <div style={{ padding: '8px 12px', background: '#ECFDF5', border: '1px solid #A7F3D0', borderRadius: '8px', color: '#065F46', fontSize: '0.82rem', marginBottom: '1rem' }}>
              {submitSuccess}
            </div>
          )}

          {/* Action Row */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: '1px solid #F1F5F9', paddingTop: '1rem' }}>
            <button
              type="button"
              onClick={handleToggleTrajectory}
              style={{
                background: 'none',
                border: 'none',
                color: '#059669',
                fontSize: '0.84rem',
                fontWeight: 600,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                padding: '4px 0',
              }}
            >
              <TrendingUp size={15} />
              <span>{showTrajectory ? 'Hide Monthly Growth Trajectory' : 'View Monthly Growth Trajectory'}</span>
              {showTrajectory ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
            </button>

            {!isSubmittedToday && (
              <button
                type="submit"
                disabled={submitting || isFrozen || isNotStarted || missingDomains.length > 0}
                title={missingDomains.length > 0 ? 'Attach at least one image for each completed domain' : undefined}
                style={{
                  background: isFrozen || isNotStarted || missingDomains.length > 0 ? '#94A3B8' : '#059669',
                  color: '#FFFFFF',
                  border: 'none',
                  padding: '8px 20px',
                  borderRadius: '8px',
                  fontWeight: 600,
                  fontSize: '0.86rem',
                  cursor: isFrozen || isNotStarted || missingDomains.length > 0 ? 'not-allowed' : 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  boxShadow: 'none',
                  transition: 'background 0.15s ease',
                }}
                onMouseEnter={(e) => {
                  if (!isFrozen && !isNotStarted && !submitting) e.currentTarget.style.background = '#047857';
                }}
                onMouseLeave={(e) => {
                  if (!isFrozen && !isNotStarted && !submitting) e.currentTarget.style.background = '#059669';
                }}
              >
                {submitting ? 'Submitting...' : `Submit Today's Task (${currentPoints}/8 Points)`}
              </button>
            )}
          </div>
        </form>

        {/* Collapsible Monthly Growth Trajectory View */}
        {showTrajectory && (
          <div style={{ marginTop: '1.5rem', paddingTop: '1.5rem', borderTop: '1px dashed #E2E8F0' }}>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: '1rem',
                flexWrap: 'wrap',
                gap: '12px',
                background: '#F8FAFC',
                padding: '10px 14px',
                borderRadius: '10px',
                border: '1px solid #E2E8F0',
              }}
            >
              <span style={{ fontSize: '0.86rem', fontWeight: 600, color: '#0F172A', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <TrendingUp size={16} color="#059669" /> Monthly Trajectory Breakdown
              </span>
              <MonthCalendarPicker
                value={trajectoryMonth}
                onChange={(newMonth) => {
                  setTrajectoryMonth(newMonth);
                  loadTrajectory(newMonth);
                }}
                label="Month:"
              />
            </div>
            <MonthlyGrowthTrajectoryChart
              trajectoryData={trajectoryData}
              isLoading={trajectoryLoading}
              title="Your Personal Monthly Transformation Trajectory"
            />
          </div>
        )}
      </div>
    </div>
  );
}
