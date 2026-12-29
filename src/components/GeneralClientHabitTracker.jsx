import React, { useState, useEffect } from 'react';
import {
  CheckCircle2,
  Circle,
  Plus,
  Trash2,
  TrendingUp,
  ClipboardCheck,
  AlertCircle,
  Sparkles,
  FolderPlus,
  X,
  ArrowRight,
  Gauge,
} from 'lucide-react';
import pupaApi from '../services/pupaApi';
import GeneralHabitMetricsReport, { getScoreCellStyle } from './GeneralHabitMetricsReport';

const CATEGORY_COLORS = ['#2B3A67', '#6B21A8', '#0F766E', '#B45309', '#1D4ED8', '#9D174D'];

function getMeterLabel(score) {
  if (score >= 9) return { label: 'Peak Consistency', color: '#15803D' };
  if (score >= 7) return { label: 'Strong Progress', color: '#059669' };
  if (score >= 5) return { label: 'Moderate Effort', color: '#CA8A04' };
  if (score >= 3) return { label: 'Needs Attention', color: '#EA580C' };
  return { label: 'Low Score', color: '#DC2626' };
}

function ScoreMeterGauge({ value }) {
  const safeVal = Math.max(1, Math.min(10, Number(value) || 5));
  const pct = (safeVal - 1) / 9; // 0 to 1
  const angleDeg = -90 + pct * 180; // -90 (left) to +90 (right)
  const meta = getMeterLabel(safeVal);

  // Arc length for radius 80 semicircle = pi * 80 ≈ 251.33
  const arcLen = Math.PI * 80;
  const dashOffset = arcLen * (1 - pct);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', margin: '0.25rem 0 0.75rem' }}>
      <svg viewBox="0 0 220 130" style={{ width: '220px', height: '130px', overflow: 'visible' }}>
        {/* Background track */}
        <path
          d="M 30 110 A 80 80 0 0 1 190 110"
          fill="none"
          stroke="#E2E8F0"
          strokeWidth="16"
          strokeLinecap="round"
        />
        {/* Active fill arc */}
        <path
          d="M 30 110 A 80 80 0 0 1 190 110"
          fill="none"
          stroke={meta.color}
          strokeWidth="16"
          strokeLinecap="round"
          strokeDasharray={arcLen}
          strokeDashoffset={dashOffset}
          style={{ transition: 'stroke-dashoffset 0.2s ease, stroke 0.2s ease' }}
        />
        {/* Needle */}
        <g transform={`translate(110, 110) rotate(${angleDeg})`} style={{ transition: 'transform 0.2s ease' }}>
          <line x1="0" y1="0" x2="0" y2="-66" stroke="#0F172A" strokeWidth="3.5" strokeLinecap="round" />
          <circle cx="0" cy="0" r="7" fill="#0F172A" />
          <circle cx="0" cy="0" r="3" fill="#FFFFFF" />
        </g>
        {/* Scale end labels */}
        <text x="20" y="126" fontSize="11" fontWeight="700" fill="#64748B">1</text>
        <text x="106" y="20" fontSize="11" fontWeight="700" fill="#64748B">5</text>
        <text x="192" y="126" fontSize="11" fontWeight="700" fill="#64748B">10</text>
      </svg>

      <div style={{ textAlign: 'center', marginTop: '-6px' }}>
        <div style={{ fontSize: '1.75rem', fontWeight: 900, color: meta.color, lineHeight: 1 }}>
          {safeVal} <span style={{ fontSize: '0.95rem', color: '#64748B', fontWeight: 700 }}>/ 10</span>
        </div>
        <div style={{ fontSize: '0.8rem', fontWeight: 700, color: meta.color, marginTop: 3 }}>
          {meta.label}
        </div>
      </div>
    </div>
  );
}

export default function GeneralClientHabitTracker({ initialSubTab = 'daily' }) {
  const [subTab, setSubTab] = useState(initialSubTab); // 'daily' | 'report'
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [dateRangeParams, setDateRangeParams] = useState({});

  // Today's scores state: { [taskKey]: 1..10 }
  const [scores, setScores] = useState({});
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [statusMsg, setStatusMsg] = useState({ type: '', text: '' });

  // Score Meter Popup state
  const [meterTask, setMeterTask] = useState(null); // { key, title, categoryName, categoryColor }
  const [meterDraftValue, setMeterDraftValue] = useState(7);

  // Add Task inline inputs per category: { [catKey]: string }
  const [newTaskInputs, setNewTaskInputs] = useState({});
  const [savingConfig, setSavingConfig] = useState(false);

  // Add Category inline toggle
  const [showAddCategory, setShowAddCategory] = useState(false);
  const [newCatForm, setNewCatForm] = useState({
    name: '',
    subtitle: '',
    initialTaskTitle: '',
    color: CATEGORY_COLORS[0],
  });

  useEffect(() => {
    setSubTab(initialSubTab);
  }, [initialSubTab]);

  const loadTracker = async (range = dateRangeParams) => {
    try {
      setLoading(true);
      const res = await pupaApi.getGeneralTracker(range);
      if (res.data?.success && res.data.report) {
        const rpt = res.data.report;
        setReport(rpt);
        if (rpt.todayLog?.taskScores) {
          setScores({ ...rpt.todayLog.taskScores });
          setNote(rpt.todayLog.note || '');
        }
      }
    } catch (err) {
      console.error('Error loading general client tracker:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTracker({});
  }, []);

  const activeCategories = report?.categories || [];
  const activeTasks = report?.tasks || [];
  const taskLimits = report?.taskLimits || { personal: 5, professional: 5 };
  const isSubmittedToday = Boolean(report?.isSubmittedToday);
  const todayDateStr = report?.todayDateStr || new Date().toISOString().split('T')[0];

  const scoredCount = activeTasks.filter((t) => {
    const v = Number(scores[t.key]);
    return Number.isInteger(v) && v >= 1 && v <= 10;
  }).length;
  const allTasksScored = activeTasks.length > 0 && scoredCount === activeTasks.length;

  const liveOverallAvg =
    scoredCount > 0
      ? (
          activeTasks.reduce((acc, t) => {
            const v = Number(scores[t.key]);
            return acc + (Number.isInteger(v) && v >= 1 && v <= 10 ? v : 0);
          }, 0) / scoredCount
        ).toFixed(1)
      : '—';

  const openMeterForTask = (task, cat) => {
    if (isSubmittedToday) return;
    setMeterTask({
      key: task.key,
      title: task.title,
      categoryName: cat.name,
      categoryColor: cat.color || '#1B4332',
    });
    const existing = Number(scores[task.key]);
    setMeterDraftValue(Number.isInteger(existing) && existing >= 1 && existing <= 10 ? existing : 7);
  };

  const handleSaveMeterScore = (moveToNext = false) => {
    if (!meterTask) return;
    const nextScores = { ...scores, [meterTask.key]: meterDraftValue };
    setScores(nextScores);
    if (statusMsg.type === 'error') setStatusMsg({ type: '', text: '' });

    if (moveToNext) {
      const nextUnscored = activeTasks.find((t) => {
        if (t.key === meterTask.key) return false;
        const v = Number(nextScores[t.key]);
        return !(Number.isInteger(v) && v >= 1 && v <= 10);
      });
      if (nextUnscored) {
        const nextCat = activeCategories.find((c) => c.key === nextUnscored.categoryKey);
        setMeterTask({
          key: nextUnscored.key,
          title: nextUnscored.title,
          categoryName: nextCat?.name || '',
          categoryColor: nextCat?.color || '#1B4332',
        });
        setMeterDraftValue(7);
        return;
      }
    }
    setMeterTask(null);
  };

  const handleSubmitToday = async (e) => {
    e.preventDefault();
    if (isSubmittedToday) return;
    if (!allTasksScored) {
      setStatusMsg({
        type: 'error',
        text: `Please score every active task from 1 to 10 before submitting (${activeTasks.length - scoredCount} remaining).`,
      });
      return;
    }

    try {
      setSubmitting(true);
      setStatusMsg({ type: '', text: '' });
      const res = await pupaApi.submitGeneralDailyLog({
        dateStr: todayDateStr,
        taskScores: scores,
        note,
        ...dateRangeParams,
      });

      if (res.data?.success) {
        setReport(res.data.report);
        setStatusMsg({
          type: 'success',
          text: res.data.message || 'Today’s daily tasks submitted! Your growth charts have been updated.',
        });
      }
    } catch (err) {
      setStatusMsg({
        type: 'error',
        text: err.response?.data?.message || 'Failed to submit today’s tasks.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleAddTask = async (catKey) => {
    const title = (newTaskInputs[catKey] || '').trim();
    if (!title) return;
    try {
      setSavingConfig(true);
      const res = await pupaApi.updateGeneralTrackerConfig({
        addTask: { categoryKey: catKey, title },
        ...dateRangeParams,
      });
      if (res.data?.success) {
        setReport(res.data.report);
        setNewTaskInputs((prev) => ({ ...prev, [catKey]: '' }));
      }
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to add task');
    } finally {
      setSavingConfig(false);
    }
  };

  const handleRemoveTask = async (taskKey, taskTitle, e) => {
    if (e) e.stopPropagation();
    if (!window.confirm(`Remove custom task "${taskTitle}"? Past submitted scores will still remain in your report.`)) return;
    try {
      setSavingConfig(true);
      const res = await pupaApi.updateGeneralTrackerConfig({
        removeTaskKey: taskKey,
        ...dateRangeParams,
      });
      if (res.data?.success) {
        setReport(res.data.report);
      }
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to remove task');
    } finally {
      setSavingConfig(false);
    }
  };

  const handleAddCategory = async (e) => {
    e.preventDefault();
    if (!newCatForm.name.trim()) return;
    try {
      setSavingConfig(true);
      const res = await pupaApi.updateGeneralTrackerConfig({
        addCategory: {
          name: newCatForm.name.trim(),
          subtitle: newCatForm.subtitle.trim() || 'Custom category',
          color: newCatForm.color,
          initialTaskTitle: newCatForm.initialTaskTitle.trim(),
        },
        ...dateRangeParams,
      });
      if (res.data?.success) {
        setReport(res.data.report);
        setNewCatForm({
          name: '',
          subtitle: '',
          initialTaskTitle: '',
          color: CATEGORY_COLORS[(activeCategories.length + 1) % CATEGORY_COLORS.length],
        });
        setShowAddCategory(false);
      }
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to add category');
    } finally {
      setSavingConfig(false);
    }
  };

  const handleRemoveCategory = async (catKey, catName) => {
    if (!window.confirm(`Remove custom category "${catName}" and its tasks? Past submitted scores stay in history.`)) return;
    try {
      setSavingConfig(true);
      const res = await pupaApi.updateGeneralTrackerConfig({
        removeCategoryKey: catKey,
        ...dateRangeParams,
      });
      if (res.data?.success) {
        setReport(res.data.report);
      }
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to remove category');
    } finally {
      setSavingConfig(false);
    }
  };

  const handleChangeDateRange = (newRange) => {
    setDateRangeParams(newRange);
    loadTracker(newRange);
  };

  const handleUpdateStartDate = async (newStartDate) => {
    try {
      setSavingConfig(true);
      const res = await pupaApi.updateGeneralTrackerConfig({
        startDate: newStartDate,
      });
      if (res.data?.success) {
        setDateRangeParams({});
        setReport(res.data.report);
      }
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to update start date');
    } finally {
      setSavingConfig(false);
    }
  };

  if (loading && !report) {
    return (
      <div style={{ padding: '3rem 1rem', textAlign: 'center', color: '#6B7280', fontWeight: 600 }}>
        Loading your daily transformation tasks...
      </div>
    );
  }

  return (
    <div style={{ maxWidth: '1120px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '1.15rem' }}>
      {/* Top Sub-Tab Bar */}
      <div
        style={{
          background: '#FFFFFF',
          borderRadius: '14px',
          border: '1px solid #E2E8F0',
          padding: '0.75rem 1.1rem',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '0.75rem',
        }}
      >
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={() => setSubTab('daily')}
            style={{
              padding: '0.52rem 1rem',
              borderRadius: '10px',
              border: 'none',
              background: subTab === 'daily' ? '#1B4332' : '#F1F5F9',
              color: subTab === 'daily' ? '#FFFFFF' : '#334155',
              fontWeight: 700,
              fontSize: '0.84rem',
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
            }}
          >
            <ClipboardCheck size={16} /> Daily Tasks
          </button>

          <button
            type="button"
            onClick={() => setSubTab('report')}
            style={{
              padding: '0.52rem 1rem',
              borderRadius: '10px',
              border: 'none',
              background: subTab === 'report' ? '#1B4332' : '#F1F5F9',
              color: subTab === 'report' ? '#FFFFFF' : '#334155',
              fontWeight: 700,
              fontSize: '0.84rem',
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
            }}
          >
            <TrendingUp size={16} /> Task Growth Charts ({(report?.taskReports || []).filter((t) => !t.archived).length})
          </button>
        </div>

        <div style={{ fontSize: '0.8rem', color: '#475569', fontWeight: 600 }}>
          Total Days Logged: <strong>{report?.summary?.totalDaysSubmittedAllTime || 0}</strong>
        </div>
      </div>

      {subTab === 'report' ? (
        <GeneralHabitMetricsReport
          report={report}
          isClientView
          onChangeDateRange={handleChangeDateRange}
        />
      ) : (
        /* ── OLDER-STYLE CLEAN DAILY TRANSFORMATION CARD ── */
        <div className="pupa-daily-task-panel" style={{ width: '100%' }}>
          {/* Top Header Bar (matching EmployeeDailyTaskPanel.jsx) */}
          <div
            style={{
              background: '#FFFFFF',
              border: '1px solid #E2E8F0',
              borderRadius: '12px 12px 0 0',
              padding: '1.2rem 1.5rem',
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '12px',
            }}
          >
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Sparkles size={18} color="#059669" />
                <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 700, color: '#0F172A' }}>
                  Daily Transformation Tasks
                </h3>
              </div>
              <p style={{ margin: '3px 0 0', fontSize: '0.8rem', color: '#64748B' }}>
                Today: <strong>{todayDateStr}</strong>
              </p>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <div
                style={{
                  background: isSubmittedToday ? '#ECFDF5' : '#F8FAFC',
                  color: isSubmittedToday ? '#047857' : '#334155',
                  border: `1px solid ${isSubmittedToday ? '#A7F3D0' : '#E2E8F0'}`,
                  padding: '4px 12px',
                  borderRadius: '9999px',
                  fontWeight: 700,
                  fontSize: '0.8rem',
                }}
              >
                {scoredCount} / {activeTasks.length} Scored
              </div>
              <div
                style={{
                  background: '#ECFDF5',
                  color: '#1B4332',
                  border: '1px solid #A7F3D0',
                  padding: '4px 12px',
                  borderRadius: '9999px',
                  fontWeight: 700,
                  fontSize: '0.8rem',
                }}
              >
                Avg: {isSubmittedToday ? `${report?.todayLog?.overallScore ?? liveOverallAvg}/10` : `${liveOverallAvg}/10`}
              </div>
            </div>
          </div>

          {/* Done for Today Banner */}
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
                flexWrap: 'wrap',
                gap: '8px',
                color: '#065F46',
                fontSize: '0.84rem',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <CheckCircle2 size={16} color="#059669" />
                <span>
                  <strong>Done for Today!</strong> Logged {todayDateStr} with an average of <strong>{report?.todayLog?.overallScore}/10</strong>.
                </span>
              </div>
              <button
                type="button"
                onClick={() => setSubTab('report')}
                style={{
                  background: '#1B4332',
                  color: '#FFFFFF',
                  border: 'none',
                  borderRadius: '8px',
                  padding: '5px 12px',
                  fontSize: '0.78rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                View Task Charts →
              </button>
            </div>
          )}

          {/* Main Checklist Body */}
          <div
            style={{
              background: '#FFFFFF',
              border: '1px solid #E2E8F0',
              borderTop: 'none',
              borderRadius: '0 0 12px 12px',
              padding: '1.35rem 1.5rem',
            }}
          >
            <p style={{ margin: '0 0 1.15rem', fontSize: '0.82rem', color: '#64748B' }}>
              Click any task below to open the <strong>1–10 score meter</strong>. Rate every active task from 1 to 10 to submit today&apos;s log and update each task&apos;s growth chart.
            </p>

            {statusMsg.text && (
              <div
                style={{
                  padding: '0.8rem 1rem',
                  borderRadius: '10px',
                  marginBottom: '1rem',
                  background: statusMsg.type === 'success' ? '#ECFDF5' : '#FEF2F2',
                  border: `1px solid ${statusMsg.type === 'success' ? '#A7F3D0' : '#FECACA'}`,
                  color: statusMsg.type === 'success' ? '#065F46' : '#B91C1C',
                  fontSize: '0.84rem',
                  fontWeight: 600,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                }}
              >
                {statusMsg.type === 'success' ? <CheckCircle2 size={16} /> : <AlertCircle size={16} />}
                <span>{statusMsg.text}</span>
              </div>
            )}

            <form onSubmit={handleSubmitToday}>
              {/* 2-Column Clean Domain Cards Grid (Older UI Style) */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))',
                  gap: '1rem',
                  marginBottom: '1.25rem',
                }}
              >
                {activeCategories.map((cat, idx) => {
                  const catTasks = activeTasks.filter((t) => t.categoryKey === cat.key);
                  const domainLimit =
                    cat.key === 'personal'
                      ? (taskLimits.personal || 5)
                      : cat.key === 'professional'
                        ? (taskLimits.professional || 5)
                        : 5;
                  const isLimitReached = catTasks.length >= domainLimit;
                  const remainingSlots = Math.max(0, domainLimit - catTasks.length);
                  const catScored = catTasks
                    .map((t) => Number(scores[t.key]))
                    .filter((v) => Number.isInteger(v) && v >= 1 && v <= 10);
                  const catAvg =
                    catScored.length > 0
                      ? (catScored.reduce((a, b) => a + b, 0) / catScored.length).toFixed(1)
                      : '—';

                  return (
                    <div
                      key={cat.key}
                      style={{
                        border: '1px solid #E2E8F0',
                        borderRadius: '10px',
                        padding: '1rem',
                        background: '#FAFAFA',
                        display: 'flex',
                        flexDirection: 'column',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem', gap: 6, flexWrap: 'wrap' }}>
                        <span style={{ fontWeight: 700, fontSize: '0.88rem', color: '#0F172A', display: 'flex', alignItems: 'center', gap: '6px' }}>
                          <span style={{ color: cat.color || '#059669' }}>●</span> {idx + 1}. {cat.name}
                        </span>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                          <span
                            style={{
                              fontSize: '0.7rem',
                              fontWeight: 700,
                              color: isLimitReached ? '#B45309' : '#475569',
                              background: isLimitReached ? '#FEF3C7' : '#F1F5F9',
                              padding: '2px 8px',
                              borderRadius: '9999px',
                              border: `1px solid ${isLimitReached ? '#FDE68A' : '#E2E8F0'}`,
                            }}
                          >
                            {catTasks.length} / {domainLimit} tasks
                          </span>
                          <span
                            style={{
                              fontSize: '0.72rem',
                              fontWeight: 700,
                              color: '#334155',
                              background: '#FFFFFF',
                              padding: '2px 8px',
                              borderRadius: '9999px',
                              border: '1px solid #E2E8F0',
                            }}
                          >
                            Avg {catAvg}/10
                          </span>
                          {!cat.isDefault && (
                            <button
                              type="button"
                              onClick={() => handleRemoveCategory(cat.key, cat.name)}
                              title="Remove custom category"
                              style={{
                                border: 'none',
                                background: 'transparent',
                                color: '#DC2626',
                                cursor: 'pointer',
                                padding: 2,
                              }}
                            >
                              <Trash2 size={14} />
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Clickable Task Rows */}
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', flex: 1 }}>
                        {catTasks.length === 0 ? (
                          <div
                            style={{
                              padding: '1rem 0.75rem',
                              borderRadius: '8px',
                              border: '1px dashed #CBD5E1',
                              background: '#FFFFFF',
                              textAlign: 'center',
                              color: '#64748B',
                              fontSize: '0.78rem',
                            }}
                          >
                            No tasks yet. Add up to <strong>{domainLimit}</strong> {cat.name.toLowerCase()} tasks below to track daily.
                          </div>
                        ) : (
                          catTasks.map((task) => {
                            const val = Number(scores[task.key]) || 0;
                            const isScored = val >= 1 && val <= 10;
                            const st = isScored ? getScoreCellStyle(val) : null;

                            return (
                              <div
                                key={task.key}
                                onClick={() => openMeterForTask(task, cat)}
                                style={{
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'space-between',
                                  gap: '8px',
                                  padding: '9px 11px',
                                  borderRadius: '8px',
                                  cursor: isSubmittedToday ? 'default' : 'pointer',
                                  background: isScored ? '#ECFDF5' : '#FFFFFF',
                                  border: isScored ? '1px solid #A7F3D0' : '1px solid #E2E8F0',
                                  transition: 'all 0.15s ease',
                                }}
                              >
                                <div style={{ display: 'flex', alignItems: 'center', gap: '9px', minWidth: 0 }}>
                                  {isScored ? (
                                    <CheckCircle2 size={17} color="#059669" style={{ flexShrink: 0 }} />
                                  ) : (
                                    <Circle size={17} color="#94A3B8" style={{ flexShrink: 0 }} />
                                  )}
                                  <span
                                    style={{
                                      fontSize: '0.83rem',
                                      fontWeight: isScored ? 700 : 500,
                                      color: '#0F172A',
                                      overflow: 'hidden',
                                      textOverflow: 'ellipsis',
                                    }}
                                  >
                                    {task.title}
                                  </span>
                                </div>

                                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}>
                                  {isScored ? (
                                    <span
                                      style={{
                                        fontSize: '0.74rem',
                                        fontWeight: 800,
                                        padding: '2px 8px',
                                        borderRadius: '999px',
                                        background: st.background,
                                        color: st.color,
                                        border: `1px solid ${st.borderColor}`,
                                      }}
                                    >
                                      {val}/10
                                    </span>
                                  ) : (
                                    <span
                                      style={{
                                        fontSize: '0.72rem',
                                        fontWeight: 600,
                                        color: '#64748B',
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        gap: 3,
                                      }}
                                    >
                                      <Gauge size={13} /> Rate
                                    </span>
                                  )}

                                  {!task.isDefault && !isSubmittedToday && (
                                    <button
                                      type="button"
                                      onClick={(e) => handleRemoveTask(task.key, task.title, e)}
                                      title="Remove custom task"
                                      style={{
                                        border: 'none',
                                        background: 'transparent',
                                        color: '#DC2626',
                                        cursor: 'pointer',
                                        padding: '2px',
                                        display: 'inline-flex',
                                      }}
                                    >
                                      <Trash2 size={13} />
                                    </button>
                                  )}
                                </div>
                              </div>
                            );
                          })
                        )}
                      </div>

                      {/* Inline Add Custom Task (respects admin-configured domain limit) */}
                      {isLimitReached ? (
                        <div
                          style={{
                            marginTop: '0.75rem',
                            paddingTop: '0.65rem',
                            borderTop: '1px dashed #E2E8F0',
                            fontSize: '0.75rem',
                            color: '#B45309',
                            fontWeight: 600,
                            textAlign: 'center',
                          }}
                        >
                          Limit reached ({catTasks.length} / {domainLimit} tasks). Remove a custom task to add another.
                        </div>
                      ) : (
                        <div style={{ display: 'flex', gap: '6px', marginTop: '0.75rem', paddingTop: '0.65rem', borderTop: '1px dashed #E2E8F0' }}>
                          <input
                            type="text"
                            placeholder={`+ Add task (${remainingSlots} left)...`}
                            value={newTaskInputs[cat.key] || ''}
                            onChange={(e) =>
                              setNewTaskInputs((prev) => ({ ...prev, [cat.key]: e.target.value }))
                            }
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                handleAddTask(cat.key);
                              }
                            }}
                            style={{
                              flex: 1,
                              padding: '6px 9px',
                              borderRadius: '7px',
                              border: '1px solid #CBD5E1',
                              fontSize: '0.78rem',
                              background: '#FFFFFF',
                            }}
                          />
                          <button
                            type="button"
                            disabled={savingConfig || !(newTaskInputs[cat.key] || '').trim()}
                            onClick={() => handleAddTask(cat.key)}
                            style={{
                              padding: '6px 10px',
                              borderRadius: '7px',
                              border: '1px solid #CBD5E1',
                              background: '#FFFFFF',
                              color: '#0F172A',
                              fontSize: '0.76rem',
                              fontWeight: 700,
                              cursor: 'pointer',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 3,
                            }}
                          >
                            <Plus size={13} /> Add
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Custom categories creation disabled for now
              <div
                style={{
                  border: '1px dashed #CBD5E1',
                  borderRadius: '10px',
                  padding: '0.8rem 1rem',
                  marginBottom: '1.25rem',
                  background: '#F8FAFC',
                }}
              >
                {!showAddCategory ? (
                  <button
                    type="button"
                    onClick={() => setShowAddCategory(true)}
                    style={{
                      background: 'transparent',
                      border: 'none',
                      color: '#1B4332',
                      fontWeight: 700,
                      fontSize: '0.83rem',
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 6,
                    }}
                  >
                    <FolderPlus size={16} /> + Add Custom Category (e.g. Learning, Finance, Mindfulness)
                  </button>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                    <div style={{ fontWeight: 700, fontSize: '0.85rem', color: '#0F172A' }}>
                      New Custom Category
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '0.5rem' }}>
                      <input
                        type="text"
                        placeholder="Category Name (e.g. LEARNING)"
                        value={newCatForm.name}
                        onChange={(e) => setNewCatForm({ ...newCatForm, name: e.target.value })}
                        style={{ padding: '6px 9px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '0.8rem' }}
                      />
                      <input
                        type="text"
                        placeholder="Subtitle (optional)"
                        value={newCatForm.subtitle}
                        onChange={(e) => setNewCatForm({ ...newCatForm, subtitle: e.target.value })}
                        style={{ padding: '6px 9px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '0.8rem' }}
                      />
                      <input
                        type="text"
                        placeholder="First task (optional)"
                        value={newCatForm.initialTaskTitle}
                        onChange={(e) => setNewCatForm({ ...newCatForm, initialTaskTitle: e.target.value })}
                        style={{ padding: '6px 9px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '0.8rem' }}
                      />
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <span style={{ fontSize: '0.74rem', color: '#64748B', fontWeight: 600 }}>Color:</span>
                        {CATEGORY_COLORS.map((col) => (
                          <button
                            key={col}
                            type="button"
                            onClick={() => setNewCatForm({ ...newCatForm, color: col })}
                            style={{
                              width: 20,
                              height: 20,
                              borderRadius: '50%',
                              background: col,
                              border: newCatForm.color === col ? '2.5px solid #0F172A' : '2px solid #FFFFFF',
                              cursor: 'pointer',
                            }}
                          />
                        ))}
                      </div>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button
                          type="button"
                          onClick={() => setShowAddCategory(false)}
                          style={{ padding: '5px 10px', borderRadius: '7px', border: '1px solid #CBD5E1', background: '#FFFFFF', fontSize: '0.78rem', cursor: 'pointer' }}
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          disabled={savingConfig || !newCatForm.name.trim()}
                          onClick={handleAddCategory}
                          style={{ padding: '5px 12px', borderRadius: '7px', border: 'none', background: '#1B4332', color: '#FFFFFF', fontSize: '0.78rem', fontWeight: 700, cursor: 'pointer' }}
                        >
                          Create
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
              */}

              {/* Note + Submit Footer */}
              {!isSubmittedToday && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem', paddingTop: '0.5rem', borderTop: '1px solid #F1F5F9' }}>
                  <div>
                    <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 600, color: '#475569', marginBottom: 4 }}>
                      Daily Reflection Note (Optional)
                    </label>
                    <textarea
                      rows={2}
                      placeholder="Short note on today's progress..."
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                      style={{
                        width: '100%',
                        padding: '8px 10px',
                        borderRadius: '8px',
                        border: '1px solid #CBD5E1',
                        fontSize: '0.84rem',
                        fontFamily: 'inherit',
                      }}
                    />
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem' }}>
                    <span style={{ fontSize: '0.82rem', fontWeight: 700, color: allTasksScored ? '#059669' : '#B45309' }}>
                      {allTasksScored
                        ? `All ${activeTasks.length} tasks rated (1–10) — ready to submit!`
                        : `Rate remaining ${activeTasks.length - scoredCount} task(s) from 1 to 10 to submit`}
                    </span>

                    <button
                      type="submit"
                      disabled={submitting || !allTasksScored}
                      style={{
                        background: allTasksScored ? '#1B4332' : '#94A3B8',
                        color: '#FFFFFF',
                        border: 'none',
                        borderRadius: '10px',
                        padding: '0.65rem 1.35rem',
                        fontSize: '0.86rem',
                        fontWeight: 700,
                        cursor: allTasksScored && !submitting ? 'pointer' : 'not-allowed',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 6,
                      }}
                    >
                      <CheckCircle2 size={16} />
                      {submitting ? 'Submitting...' : "Submit Today's Tasks"}
                    </button>
                  </div>
                </div>
              )}
            </form>
          </div>
        </div>
      )}

      {/* ── INTERACTIVE 1–10 SCORE METER POPUP ── */}
      {meterTask && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 1200,
            background: 'rgba(15, 23, 42, 0.5)',
            backdropFilter: 'blur(3px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '1rem',
          }}
          onClick={() => setMeterTask(null)}
        >
          <div
            style={{
              width: '100%',
              maxWidth: '430px',
              background: '#FFFFFF',
              borderRadius: '18px',
              padding: '1.35rem 1.5rem',
              boxShadow: '0 24px 60px rgba(15, 23, 42, 0.25)',
              border: '1px solid #E2E8F0',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.5rem', marginBottom: '0.5rem' }}>
              <div>
                <span
                  style={{
                    fontSize: '0.68rem',
                    fontWeight: 800,
                    textTransform: 'uppercase',
                    letterSpacing: '0.06em',
                    padding: '2px 8px',
                    borderRadius: '999px',
                    background: meterTask.categoryColor,
                    color: '#FFFFFF',
                  }}
                >
                  {meterTask.categoryName}
                </span>
                <h3 style={{ margin: '0.4rem 0 0', fontSize: '1.1rem', fontWeight: 800, color: '#0F172A' }}>
                  {meterTask.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setMeterTask(null)}
                style={{
                  border: '1px solid #E2E8F0',
                  background: '#F8FAFC',
                  borderRadius: '8px',
                  width: 32,
                  height: 32,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#475569',
                }}
              >
                <X size={16} />
              </button>
            </div>

            {/* Visual Semicircular 1–10 Gauge Meter */}
            <ScoreMeterGauge value={meterDraftValue} />

            {/* Range Slider */}
            <div style={{ padding: '0 0.25rem', marginBottom: '0.9rem' }}>
              <input
                type="range"
                min={1}
                max={10}
                step={1}
                value={meterDraftValue}
                onChange={(e) => setMeterDraftValue(Number(e.target.value))}
                style={{ width: '100%', accentColor: getMeterLabel(meterDraftValue).color, cursor: 'pointer' }}
              />
            </div>

            {/* Quick-Tap 1–10 Number Strip */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(10, 1fr)', gap: '5px', marginBottom: '1.25rem' }}>
              {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((num) => {
                const picked = meterDraftValue === num;
                const st = getScoreCellStyle(num);
                return (
                  <button
                    key={num}
                    type="button"
                    onClick={() => setMeterDraftValue(num)}
                    style={{
                      height: 34,
                      borderRadius: '8px',
                      border: picked ? '2px solid #0F172A' : '1px solid #CBD5E1',
                      background: picked ? st.background : '#F8FAFC',
                      color: picked ? st.color : '#334155',
                      fontWeight: picked ? 900 : 700,
                      fontSize: '0.82rem',
                      cursor: 'pointer',
                    }}
                  >
                    {num}
                  </button>
                );
              })}
            </div>

            {/* Save Actions */}
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.55rem' }}>
              <button
                type="button"
                onClick={() => handleSaveMeterScore(false)}
                style={{
                  padding: '0.55rem 1rem',
                  borderRadius: '10px',
                  border: '1px solid #CBD5E1',
                  background: '#FFFFFF',
                  color: '#0F172A',
                  fontSize: '0.84rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                Save Score
              </button>
              <button
                type="button"
                onClick={() => handleSaveMeterScore(true)}
                style={{
                  padding: '0.55rem 1.05rem',
                  borderRadius: '10px',
                  border: 'none',
                  background: '#1B4332',
                  color: '#FFFFFF',
                  fontSize: '0.84rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 5,
                }}
              >
                Save &amp; Next <ArrowRight size={15} />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
