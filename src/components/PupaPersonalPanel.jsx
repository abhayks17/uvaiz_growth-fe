import React, { useState } from 'react';
import {
  Flame,
  Award,
  CheckCircle2,
  Clock,
  ExternalLink,
  Upload,
  Compass,
  TrendingUp,
  Sparkles,
  ArrowRight,
  Shield,
  Layers,
  ChevronRight,
  Image as ImageIcon,
  Link as LinkIcon,
  FileText,
  AlertCircle,
} from 'lucide-react';
import WheelOfLifeChart from './WheelOfLifeChart';
import ProgressionChart from './ProgressionChart';
import EmployeeDailyTaskPanel from './EmployeeDailyTaskPanel';
import MonthlyWheelComparisonPanel, { formatMonthLong, formatMonthShort } from './MonthlyWheelComparisonPanel';
import { wheelOfLifeDimensions } from '../data/qns.js';
import pupaApi from '../services/pupaApi';

export default function PupaPersonalPanel({
  employee,
  submissions,
  monthlySubmissions = {},
  allSubmissions = [],
  monthlyCycles = [],
  availableMonths = [],
  activeMonth = '',
  sprintData,
  analyticsData,
  onOpenAssessment,
  activePendingPhase,
  activePendingMonth = null,
  onRefreshData,
  onGoToSettings,
  onGoToTrajectory,
  isGeneralClient = false,
}) {
  // Task submission modal state
  const [submittingTask, setSubmittingTask] = useState(null);
  const [submissionType, setSubmissionType] = useState('link');
  const [linkInput, setLinkInput] = useState('');
  const [textInput, setTextInput] = useState('');
  const [selectedImageFile, setSelectedImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [submitSuccess, setSubmitSuccess] = useState('');
  const [localCompletedTasks, setLocalCompletedTasks] = useState([]);

  // Active sub-tab for Wheel of Life views
  const [wheelView, setWheelView] = useState('radar'); // 'radar' | 'progression'

  const preSub = submissions?.pre;
  const midSub = submissions?.mid;
  const postSub = submissions?.post;
  const latestSub = postSub || midSub || preSub;

  const currentStreak = employee?.streak?.current || analyticsData?.userStats?.currentStreak || 0;
  const longestStreak = employee?.streak?.longest || analyticsData?.userStats?.longestStreak || 0;
  const totalTasksDone = employee?.streak?.totalTasksDone || analyticsData?.userStats?.totalTasksDone || 0;
  // XP = 1 per task completed, no base bonus
  const calculatedXP = analyticsData?.userStats?.xp ?? totalTasksDone;

  // Active sprint & tasks
  const activeSprint = sprintData?.activeSprint;
  const sprintTasks = activeSprint?.tasks || [];
  const completedTaskIndices = Array.from(new Set([
    ...(sprintData?.completedTaskIndices || []),
    ...((sprintData?.mySubmissions || sprintData?.submissions || []).map((s) => s.taskIndex)),
    ...localCompletedTasks,
  ]));

  const handleOpenTaskSubmit = (task) => {
    setSubmittingTask(task);
    setSubmissionType(task.submissionType || 'link');
    setLinkInput('');
    setTextInput('');
    setSelectedImageFile(null);
    setImagePreview(null);
    setSubmitError('');
    setSubmitSuccess('');
  };

  const handleImageFileChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      if (file.size > 15 * 1024 * 1024) {
        setSubmitError('File must be smaller than 15MB');
        return;
      }
      setSelectedImageFile(file);
      setImagePreview(URL.createObjectURL(file));
      setSubmitError('');
    }
  };

  const handleTaskSubmit = async (e) => {
    e.preventDefault();
    if (!submittingTask || !activeSprint) return;

    if (submissionType === 'link' && (!linkInput || !linkInput.startsWith('http'))) {
      setSubmitError('Please enter a valid link starting with http:// or https://');
      return;
    }
    if (submissionType === 'text' && !textInput.trim()) {
      setSubmitError('Please enter your written reflection.');
      return;
    }
    if (submissionType === 'image' && !selectedImageFile) {
      setSubmitError('Please select a photo or screenshot proof.');
      return;
    }

    setIsSubmitting(true);
    setSubmitError('');
    setSubmitSuccess('');

    try {
      const formData = new FormData();
      formData.append('taskSetId', activeSprint._id);
      formData.append('taskIndex', submittingTask.taskIndex);
      formData.append('submissionType', submissionType);

      if (submissionType === 'link') formData.append('linkUrl', linkInput.trim());
      if (submissionType === 'text') formData.append('textValue', textInput.trim());
      if (submissionType === 'image') formData.append('imageFile', selectedImageFile);

      const res = await pupaApi.submitTask(formData);
      if (res.data?.success) {
        const submittedIdx = Number(submittingTask.taskIndex);
        setLocalCompletedTasks((prev) => Array.from(new Set([...prev, submittedIdx])));
        setSubmitSuccess('Task completed and shared to the cohort feed!');
        setTimeout(() => {
          setSubmittingTask(null);
          if (onRefreshData) onRefreshData();
        }, 1000);
      }
    } catch (err) {
      console.error('Task submission error:', err);
      setSubmitError(err.response?.data?.message || 'Failed to submit task proof.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="pupa-personal-panel">
      {/* ── 1. Top Profile & Gamification Banner ── */}
      <div className="pupa-profile-banner">
        <div className="pupa-profile-left">
          <div className="pupa-profile-avatar-container" onClick={onGoToSettings} title="Click to edit profile photo">
            {employee?.avatar ? (
              <img src={employee.avatar} alt={employee.firstName} className="pupa-profile-avatar-img" />
            ) : (
              <div className="pupa-profile-avatar-fallback">
                {employee?.firstName?.charAt(0) || 'U'}
              </div>
            )}
            <div className="pupa-avatar-edit-badge">✏️</div>
          </div>

          <div className="pupa-profile-meta">
            <div className="pupa-profile-name-row">
              <h2>{employee?.firstName} {employee?.lastName}</h2>
              {!isGeneralClient && <span className="pupa-tier-badge">{employee?.division}</span>}
              {!isGeneralClient && employee?.subGroup && <span className="pupa-squad-badge">#{employee.subGroup}</span>}
            </div>
            <p className="pupa-profile-role">
              {isGeneralClient
                ? employee?.email || ''
                : `${employee?.position} • ${employee?.organizationId?.name || 'Organization'}`}
            </p>
          </div>
        </div>

        {!isGeneralClient && (
          <div className="pupa-profile-stats-strip">
            <div className="pupa-stat-box fire">
              <span className="pupa-stat-icon"><Flame size={20} /></span>
              <div className="pupa-stat-values">
                <span className="pupa-stat-num">{currentStreak}</span>
                <span className="pupa-stat-desc">Current Streak (Best: {longestStreak})</span>
              </div>
            </div>

            <div className="pupa-stat-box xp">
              <span className="pupa-stat-icon">⭐</span>
              <div className="pupa-stat-values">
                <span className="pupa-stat-num">{calculatedXP.toLocaleString()}</span>
                <span className="pupa-stat-desc">XP ({totalTasksDone} tasks × 1)</span>
              </div>
            </div>

            <div className="pupa-stat-box tasks">
              <span className="pupa-stat-icon"><CheckCircle2 size={20} /></span>
              <div className="pupa-stat-values">
                <span className="pupa-stat-num">{totalTasksDone}</span>
                <span className="pupa-stat-desc">Tasks Accomplished</span>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* ── 2. Pending Assessment Alert Banner (if applicable) ── */}
      {activePendingPhase && (
        <div className="pupa-assessment-alert-card">
          <div className="pupa-alert-left">
            <Sparkles size={24} color="#10b981" />
            <div>
              <h4>
                {isGeneralClient && activePendingMonth ? `${formatMonthShort(activePendingMonth)} • ` : ''}
                {activePendingPhase.toUpperCase()} Wheel of Life Assessment is Open
              </h4>
              <p>Complete your {activePendingPhase} self-reflection to unlock growth scores and trajectory comparisons.</p>
            </div>
          </div>
          <button
            type="button"
            className="pupa-alert-cta-btn"
            onClick={() => onOpenAssessment(activePendingPhase, activePendingMonth)}
          >
            <span>Take {activePendingPhase.toUpperCase()} Assessment</span>
            <ArrowRight size={16} />
          </button>
        </div>
      )}

      {/* ── 2B. Published Monthly Wheel of Life Panels (General Clients Only — Pre & Post Only) ── */}
      {isGeneralClient && monthlyCycles.length > 0 && (
        <div className="pupa-card" style={{ marginBottom: '1.25rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem', marginBottom: '1rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
              <Compass size={20} color="#10b981" />
              <div>
                <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 800, color: '#0F172A' }}>
                  Monthly Wheel of Life Assessments
                </h3>
                <p style={{ margin: '2px 0 0', fontSize: '0.78rem', color: '#64748B' }}>
                  Each published month includes Pre &amp; Post self-assessments
                </p>
              </div>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 260px), 1fr))', gap: '0.85rem' }}>
            {monthlyCycles.map((mc) => {
              const mSubs = monthlySubmissions?.[mc.month] || { pre: null, post: null };
              const preSubM = mSubs.pre;
              const postSubM = mSubs.post;
              const canTakePre = mc.preUnlocked && !preSubM;
              const canTakePost = mc.postUnlocked && !!preSubM && !postSubM;

              return (
                <div
                  key={mc.month}
                  style={{
                    border: '1px solid #E2E8F0',
                    borderRadius: '12px',
                    padding: '0.95rem 1rem',
                    background: '#F8FAFC',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '0.7rem',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontWeight: 800, fontSize: '0.92rem', color: '#0F172A' }}>
                      {formatMonthLong(mc.month)}
                    </span>
                    <span style={{ fontSize: '0.72rem', fontWeight: 700, color: '#64748B' }}>
                      {preSubM && postSubM ? 'Completed' : preSubM ? '1 / 2 Done' : '0 / 2 Done'}
                    </span>
                  </div>

                  {/* Pre Row */}
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#FFFFFF', padding: '0.55rem 0.7rem', borderRadius: '8px', border: '1px solid #E2E8F0' }}>
                    <div>
                      <div style={{ fontSize: '0.8rem', fontWeight: 700, color: '#1E293B' }}>Pre-Assessment</div>
                      {preSubM && (
                        <div style={{ fontSize: '0.72rem', color: '#059669', fontWeight: 700 }}>
                          Avg {Number(preSubM.totalAverage || 0).toFixed(1)} / 10
                        </div>
                      )}
                    </div>
                    {preSubM ? (
                      <button
                        type="button"
                        onClick={() => onOpenAssessment('pre', mc.month)}
                        style={{
                          border: '1px solid #A7F3D0',
                          background: '#ECFDF5',
                          color: '#047857',
                          padding: '4px 10px',
                          borderRadius: '7px',
                          fontSize: '0.74rem',
                          fontWeight: 700,
                          cursor: 'pointer',
                        }}
                      >
                        ✓ Review
                      </button>
                    ) : canTakePre ? (
                      <button
                        type="button"
                        onClick={() => onOpenAssessment('pre', mc.month)}
                        style={{
                          border: 'none',
                          background: '#1B4332',
                          color: '#FFFFFF',
                          padding: '5px 11px',
                          borderRadius: '7px',
                          fontSize: '0.74rem',
                          fontWeight: 700,
                          cursor: 'pointer',
                        }}
                      >
                        Take Pre →
                      </button>
                    ) : (
                      <span style={{ fontSize: '0.72rem', color: '#94A3B8', fontWeight: 700 }}>Locked</span>
                    )}
                  </div>

                  {/* Post Row */}
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#FFFFFF', padding: '0.55rem 0.7rem', borderRadius: '8px', border: '1px solid #E2E8F0' }}>
                    <div>
                      <div style={{ fontSize: '0.8rem', fontWeight: 700, color: '#1E293B' }}>Post-Assessment</div>
                      {postSubM && (
                        <div style={{ fontSize: '0.72rem', color: '#059669', fontWeight: 700 }}>
                          Avg {Number(postSubM.totalAverage || 0).toFixed(1)} / 10
                        </div>
                      )}
                    </div>
                    {postSubM ? (
                      <button
                        type="button"
                        onClick={() => onOpenAssessment('post', mc.month)}
                        style={{
                          border: '1px solid #A7F3D0',
                          background: '#ECFDF5',
                          color: '#047857',
                          padding: '4px 10px',
                          borderRadius: '7px',
                          fontSize: '0.74rem',
                          fontWeight: 700,
                          cursor: 'pointer',
                        }}
                      >
                        ✓ Review
                      </button>
                    ) : canTakePost ? (
                      <button
                        type="button"
                        onClick={() => onOpenAssessment('post', mc.month)}
                        style={{
                          border: 'none',
                          background: '#1B4332',
                          color: '#FFFFFF',
                          padding: '5px 11px',
                          borderRadius: '7px',
                          fontSize: '0.74rem',
                          fontWeight: 700,
                          cursor: 'pointer',
                        }}
                      >
                        Take Post →
                      </button>
                    ) : mc.postUnlocked && !preSubM ? (
                      <span style={{ fontSize: '0.7rem', color: '#D97706', fontWeight: 700 }}>Pre first</span>
                    ) : (
                      <span style={{ fontSize: '0.72rem', color: '#94A3B8', fontWeight: 700 }}>Locked</span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ── 3. Fixed Daily 4-Domain Transformation & Habit Tracker (Corporate only) ── */}
      {!isGeneralClient && (
        <EmployeeDailyTaskPanel
          employee={employee}
          onDataUpdated={onRefreshData}
        />
      )}

      {/* Quick CTA to Daily Tasks / Growth Trajectory */}
      {onGoToTrajectory && (
        <div
          style={{
            background: '#F0FDF4',
            border: '1px solid #BBF7D0',
            borderRadius: '10px',
            padding: '1rem 1.25rem',
            marginBottom: '1.25rem',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '1rem',
            flexWrap: 'wrap',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <div style={{ width: '38px', height: '38px', borderRadius: '8px', background: '#ECFDF5', color: '#059669', border: '1px solid #A7F3D0', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
              <TrendingUp size={18} />
            </div>
            <div>
              <div style={{ fontWeight: 600, color: '#065F46', fontSize: '0.92rem' }}>
                {isGeneralClient ? '30-Day Daily Tasks & Habit Metrics Graphs' : 'Monthly Growth Trajectory & Consistency Curves'}
              </div>
              <div style={{ color: '#047857', fontSize: '0.8rem', marginTop: '2px' }}>
                {isGeneralClient
                  ? 'Score your Personal, Professional & custom daily tasks (1–10) to generate your 30-day growth curves'
                  : 'Analyze your personal & squad consistency score, daily habit trends, and adherence rates'}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onGoToTrajectory}
            style={{
              background: '#059669',
              color: '#FFFFFF',
              border: 'none',
              padding: '7px 16px',
              borderRadius: '8px',
              fontWeight: 600,
              fontSize: '0.82rem',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              transition: 'background 0.15s ease',
            }}
            onMouseEnter={(e) => (e.currentTarget.style.background = '#047857')}
            onMouseLeave={(e) => (e.currentTarget.style.background = '#059669')}
          >
            <span>{isGeneralClient ? 'Open Daily Tracker' : 'View Trajectory'}</span>
            <ArrowRight size={14} />
          </button>
        </div>
      )}

      {/* ── 3. Wheel of Life Growth Graphs & Data ── */}
      <div className="pupa-card pupa-wol-card">
        <div className="pupa-card-header">
          <div className="pupa-card-title-group">
            <Compass size={22} color="#10b981" />
            <div>
              <h3>Wheel of Life • 8-Dimensional Holistic Growth</h3>
              <p>
                {isGeneralClient
                  ? 'Compare Pre vs Post within any month or track your month-wise progression across life domains'
                  : 'Compare baseline vs progress across life & leadership domains'}
              </p>
            </div>
          </div>

          {!isGeneralClient && (
            <div className="pupa-toggle-group">
              <button
                type="button"
                className={`pupa-toggle-btn ${wheelView === 'radar' ? 'active' : ''}`}
                onClick={() => setWheelView('radar')}
              >
                Radar Comparison
              </button>
              <button
                type="button"
                className={`pupa-toggle-btn ${wheelView === 'progression' ? 'active' : ''}`}
                onClick={() => setWheelView('progression')}
              >
                Progression Trajectory
              </button>
            </div>
          )}
        </div>

        {isGeneralClient ? (
          <MonthlyWheelComparisonPanel
            monthlySubmissions={monthlySubmissions}
            allSubmissions={allSubmissions}
            defaultMonth={activeMonth}
          />
        ) : (
        /* Corporate Charts Container (Pre / Mid / Post) */
        <div className="pupa-wol-charts-grid">
          <div className="pupa-chart-render-box">
            {wheelView === 'radar' ? (
              <WheelOfLifeChart
                preDimensions={preSub?.dimensionScores || preSub?.dimensions}
                midDimensions={midSub?.dimensionScores || midSub?.dimensions}
                postDimensions={postSub?.dimensionScores || postSub?.dimensions}
                preSubmission={preSub}
                midSubmission={midSub}
                postSubmission={postSub}
              />
            ) : (
              <ProgressionChart
                preDimensions={preSub?.dimensionScores || preSub?.dimensions}
                midDimensions={midSub?.dimensionScores || midSub?.dimensions}
                postDimensions={postSub?.dimensionScores || postSub?.dimensions}
                preSubmission={preSub}
                midSubmission={midSub}
                postSubmission={postSub}
              />
            )}
          </div>

          {/* Dimension Breakdown Metrics Table */}
          <div className="pupa-dimensions-breakdown">
            <h4>Dimension Growth Scores</h4>
            <div className="pupa-dimensions-list">
              {Object.keys(wheelOfLifeDimensions).map((dimKey) => {
                const dimMeta = wheelOfLifeDimensions[dimKey];
                const preScore = preSub?.dimensionScores?.[dimKey] ?? preSub?.dimensions?.[dimKey] ?? null;
                const midScore = midSub?.dimensionScores?.[dimKey] ?? midSub?.dimensions?.[dimKey] ?? null;
                const postScore = postSub?.dimensionScores?.[dimKey] ?? postSub?.dimensions?.[dimKey] ?? null;
                const hasScore = postScore !== null || midScore !== null || preScore !== null;
                const currentScore = postScore ?? midScore ?? preScore ?? 0;

                return (
                  <div key={dimKey} className="pupa-dim-item">
                    <div className="pupa-dim-top">
                      <span className="pupa-dim-name">{dimMeta?.name || dimKey}</span>
                      <span className="pupa-dim-score" style={{ color: hasScore ? 'inherit' : '#9CA3AF' }}>
                        {hasScore ? `${Number(currentScore).toFixed(1)} / 10` : '—'}
                      </span>
                    </div>
                    <div className="pupa-dim-progress-track">
                      <div
                        className="pupa-dim-progress-fill"
                        style={{
                          width: hasScore ? `${Math.min(100, Math.max(5, currentScore * 10))}%` : '0%',
                          backgroundColor: dimMeta?.color || '#10b981',
                        }}
                      />
                    </div>
                    <div className="pupa-dim-stages-row">
                      <span>Pre: {preScore !== null ? Number(preScore).toFixed(1) : '—'}</span>
                      <span>Mid: {midScore !== null ? Number(midScore).toFixed(1) : '—'}</span>
                      <span>Post: {postScore !== null ? Number(postScore).toFixed(1) : '—'}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
        )}
      </div>

      {/* ── 4–6. Corporate Sprint Roadmap, Cohort Streak Pace & Streak Leaderboard (Hidden for General Clients) ── */}
      {!isGeneralClient && (
      <>
      <div className="pupa-card pupa-roadmap-card">
        <div className="pupa-card-header">
          <div className="pupa-card-title-group">
            <TrendingUp size={22} color="#6366f1" />
            <div>
              <h3>My Active Sprint Roadmap &amp; Tasks</h3>
              <p>{activeSprint?.title || 'Current Weekly Challenge Sprint'}</p>
            </div>
          </div>

          <div className="pupa-roadmap-badge">
            {completedTaskIndices.length} / {sprintTasks.length || 4} Completed
          </div>
        </div>

        {/* Roadmap Progress Bar */}
        <div className="pupa-sprint-progress-bar">
          <div
            className="pupa-sprint-progress-fill"
            style={{
              width: `${sprintTasks.length > 0 ? (completedTaskIndices.length / sprintTasks.length) * 100 : 0}%`,
            }}
          />
        </div>

        {/* Task Cards Grid */}
        <div className="pupa-tasks-grid">
          {sprintTasks.map((task) => {
            const isCompleted = completedTaskIndices.includes(task.taskIndex);
            return (
              <div
                key={task.taskIndex}
                className={`pupa-task-card ${isCompleted ? 'completed' : ''}`}
              >
                <div className="pupa-task-card-top">
                  <span className="pupa-task-num-pill">Task {task.taskIndex}</span>
                  <span className={`pupa-task-status-tag ${isCompleted ? 'done' : 'pending'}`}>
                    {isCompleted ? '✓ Completed' : 'Pending'}
                  </span>
                </div>

                <h4 className="pupa-task-card-title">{task.title}</h4>
                <p className="pupa-task-card-desc">{task.description}</p>

                <div className="pupa-task-card-footer">
                  <span className="pupa-task-type-indicator">
                    {task.submissionType === 'image' && <ImageIcon size={14} />}
                    {task.submissionType === 'link' && <LinkIcon size={14} />}
                    {task.submissionType === 'text' && <FileText size={14} />}
                    <span>{task.submissionType.toUpperCase()} Submission</span>
                  </span>

                  {isCompleted ? (
                    <span className="pupa-done-text">Submitted to Feed</span>
                  ) : (
                    <button
                      type="button"
                      className="pupa-task-submit-cta"
                      onClick={() => handleOpenTaskSubmit(task)}
                    >
                      {submittingTask?.taskIndex === task.taskIndex ? 'Close Form ✕' : 'Complete & Submit'}
                    </button>
                  )}
                </div>

                {/* Inline Task Submission Form (Near the Task Card) */}
                {submittingTask?.taskIndex === task.taskIndex && (
                  <div className="pupa-task-inline-submission-box">
                    <div className="pupa-inline-form-header">
                      <span className="pupa-inline-form-badge">
                        Deliverable: {task.submissionType.toUpperCase()} Proof
                      </span>
                      <button
                        type="button"
                        className="pupa-inline-close-btn"
                        onClick={() => setSubmittingTask(null)}
                        title="Cancel"
                      >
                        ✕
                      </button>
                    </div>

                    <form onSubmit={handleTaskSubmit} className="pupa-inline-form">
                      {submissionType === 'link' && (
                        <div className="pupa-form-group">
                          <label>Resource / Deliverable URL:</label>
                          <input
                            type="url"
                            required
                            placeholder="https://..."
                            value={linkInput}
                            onChange={(e) => setLinkInput(e.target.value)}
                            className="pupa-input"
                            autoFocus
                          />
                        </div>
                      )}

                      {submissionType === 'text' && (
                        <div className="pupa-form-group">
                          <label>Written Reflection / Answer:</label>
                          <textarea
                            required
                            rows={4}
                            placeholder="Share what you learned or summarize your work..."
                            value={textInput}
                            onChange={(e) => setTextInput(e.target.value)}
                            className="pupa-textarea"
                            autoFocus
                          />
                        </div>
                      )}

                      {submissionType === 'image' && (
                        <div className="pupa-form-group">
                          <label>Upload Screenshot / Photo Proof:</label>
                          <input
                            type="file"
                            accept="image/*"
                            required
                            onChange={handleImageFileChange}
                            className="pupa-file-input"
                          />
                          {imagePreview && (
                            <div className="pupa-modal-image-preview">
                              <img src={imagePreview} alt="Preview" />
                            </div>
                          )}
                        </div>
                      )}

                      {submitError && <div className="pupa-error-banner">{submitError}</div>}
                      {submitSuccess && <div className="pupa-success-banner">{submitSuccess}</div>}

                      <div className="pupa-modal-actions" style={{ marginTop: '0.85rem' }}>
                        <button
                          type="button"
                          className="pupa-btn-secondary"
                          onClick={() => setSubmittingTask(null)}
                          disabled={isSubmitting}
                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          disabled={isSubmitting}
                          className="pupa-btn-primary"
                        >
                          {isSubmitting ? 'Submitting…' : 'Submit Task Proof'}
                        </button>
                      </div>
                    </form>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* ── 5. Streak Growth Pace Chart (vs Cohort) ── */}
      {analyticsData?.streakGrowthTrend && analyticsData.streakGrowthTrend.length > 0 && (
        <div className="pupa-card pupa-streak-trend-card">
          <div className="pupa-card-header">
            <div className="pupa-card-title-group">
              <Flame size={22} color="#f59e0b" />
              <div>
                <h3>Streak Growth &amp; Task Completion Pace</h3>
                <p>Personal weekly task completions compared with your peer cohort average</p>
              </div>
            </div>
          </div>

          <div className="pupa-trend-bars-container">
            {analyticsData.streakGrowthTrend.map((trend) => (
              <div key={trend.weekNumber} className="pupa-trend-column">
                <div className="pupa-trend-bar-pair">
                  <div
                    className="pupa-bar my-bar"
                    style={{ height: `${(trend.myCompletedTasks / 4) * 110}px` }}
                    title={`You completed ${trend.myCompletedTasks} of 4 tasks`}
                  >
                    <span>{trend.myCompletedTasks}</span>
                  </div>
                  <div
                    className="pupa-bar cohort-bar"
                    style={{ height: `${(trend.cohortAverage / 4) * 110}px` }}
                    title={`Cohort average: ${trend.cohortAverage}`}
                  >
                    <span>{trend.cohortAverage}</span>
                  </div>
                </div>
                <span className="pupa-trend-label">W{trend.weekNumber}</span>
              </div>
            ))}
          </div>

          <div className="pupa-trend-legend">
            <span className="legend-item"><span className="legend-color my" /> You</span>
            <span className="legend-item"><span className="legend-color cohort" /> Cohort Average</span>
          </div>
        </div>
      )}

      {/* ── 6. Streak Leaderboard: Individual / Group / Tier ── */}
      <div className="pupa-card" style={{ marginTop: '1.25rem' }}>
        <div className="pupa-card-header">
          <div className="pupa-card-title-group">
            <Flame size={22} color="#f59e0b" />
            <div>
              <h3>Streak Leaderboard</h3>
              <p>Current streak, personal best, squad leader &amp; tier leader</p>
            </div>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem', marginTop: '0.5rem' }}>
          {/* My Streak */}
          <div style={{ background: 'var(--pupa-bg)', border: '1px solid var(--pupa-border)', borderRadius: '12px', padding: '1rem', display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
            <div style={{ fontSize: '0.72rem', fontWeight: 800, color: 'var(--pupa-text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>My Streak</div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <span style={{ fontSize: '2rem', fontWeight: 900, color: '#f59e0b', lineHeight: 1 }}>{currentStreak}</span>
              <Flame size={20} color="#f59e0b" />
            </div>
            <div style={{ fontSize: '0.8rem', color: 'var(--pupa-text-muted)' }}>Current • Best: <strong style={{ color: 'var(--pupa-text)' }}>{longestStreak}</strong></div>
            <div style={{ fontSize: '0.78rem', color: 'var(--pupa-text-muted)' }}>
              Tier Rank:{' '}
              <strong style={{ color: '#10b981' }}>
                {analyticsData?.userStats?.tierRank || analyticsData?.myTierRank ? `#${analyticsData?.userStats?.tierRank || analyticsData?.myTierRank}` : '–'}
              </strong>
            </div>
          </div>

          {/* Squad Streak Leader */}
          {analyticsData?.groupStreakStats && (
            <div style={{ background: 'var(--pupa-bg)', border: '1px solid var(--pupa-border)', borderRadius: '12px', padding: '1rem', display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
              <div style={{ fontSize: '0.72rem', fontWeight: 800, color: 'var(--pupa-text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Squad Streak Leader</div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <span style={{ fontSize: '2rem', fontWeight: 900, color: (analyticsData.groupStreakStats.squadCurrentStreakLeader?.streak || 0) > 0 ? '#10b981' : '#9CA3AF', lineHeight: 1 }}>
                  {analyticsData.groupStreakStats.squadCurrentStreakLeader?.streak ?? 0}
                </span>
                <Flame size={20} color={(analyticsData.groupStreakStats.squadCurrentStreakLeader?.streak || 0) > 0 ? '#10b981' : '#9CA3AF'} />
              </div>
              <div style={{ fontSize: '0.82rem', fontWeight: 700, color: (analyticsData.groupStreakStats.squadCurrentStreakLeader?.streak || 0) > 0 ? 'var(--pupa-text)' : '#9CA3AF' }}>
                {(analyticsData.groupStreakStats.squadCurrentStreakLeader?.streak || 0) > 0
                  ? analyticsData.groupStreakStats.squadCurrentStreakLeader.name
                  : 'No leader yet'}
              </div>
              <div style={{ fontSize: '0.75rem', color: 'var(--pupa-text-muted)' }}>
                {(analyticsData.groupStreakStats.squadTopStreakLeader?.streak || 0) > 0
                  ? <>Top: <strong style={{ color: 'var(--pupa-text)' }}>{analyticsData.groupStreakStats.squadTopStreakLeader.streak}</strong> by {analyticsData.groupStreakStats.squadTopStreakLeader.name}</>
                  : 'Top: —'}
              </div>
              <div style={{ fontSize: '0.75rem', color: 'var(--pupa-text-muted)' }}>Squad avg: <strong>{analyticsData.groupStreakStats.avgSquadStreak}</strong></div>
            </div>
          )}

          {/* Tier Streak Leader */}
          {analyticsData?.tierStreakStats && (
            <div style={{ background: 'var(--pupa-bg)', border: '1px solid var(--pupa-border)', borderRadius: '12px', padding: '1rem', display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
              <div style={{ fontSize: '0.72rem', fontWeight: 800, color: 'var(--pupa-text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Tier Streak Leader</div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <span style={{ fontSize: '2rem', fontWeight: 900, color: (analyticsData.tierStreakStats.tierCurrentStreakLeader?.streak || 0) > 0 ? '#6366f1' : '#9CA3AF', lineHeight: 1 }}>
                  {analyticsData.tierStreakStats.tierCurrentStreakLeader?.streak ?? 0}
                </span>
                <Award size={20} color={(analyticsData.tierStreakStats.tierCurrentStreakLeader?.streak || 0) > 0 ? '#6366f1' : '#9CA3AF'} />
              </div>
              <div style={{ fontSize: '0.82rem', fontWeight: 700, color: (analyticsData.tierStreakStats.tierCurrentStreakLeader?.streak || 0) > 0 ? 'var(--pupa-text)' : '#9CA3AF' }}>
                {(analyticsData.tierStreakStats.tierCurrentStreakLeader?.streak || 0) > 0
                  ? analyticsData.tierStreakStats.tierCurrentStreakLeader.name
                  : 'No leader yet'}
              </div>
              <div style={{ fontSize: '0.75rem', color: 'var(--pupa-text-muted)' }}>
                {(analyticsData.tierStreakStats.tierTopStreakLeader?.streak || 0) > 0
                  ? <>All-time top: <strong style={{ color: 'var(--pupa-text)' }}>{analyticsData.tierStreakStats.tierTopStreakLeader.streak}</strong> by {analyticsData.tierStreakStats.tierTopStreakLeader.name}</>
                  : 'All-time top: —'}
              </div>
              <div style={{ fontSize: '0.75rem', color: 'var(--pupa-text-muted)' }}>Tier avg: <strong>{analyticsData.tierStreakStats.avgTierStreak}</strong></div>
            </div>
          )}
        </div>
      </div>
      </>
      )}
    </div>
  );
}
