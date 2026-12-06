import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Menu,
  X,
  Bell,
  Flame,
  Award,
  Sparkles,
  Compass,
  TrendingUp,
  Users,
  Settings,
  Home,
  CheckCircle2,
  Lock,
  LogOut,
  ArrowRight,
  Shield,
  Layers,
  Moon,
  Sun,
  Calendar,
  Filter,
} from 'lucide-react';
import pupaApi from '../services/pupaApi';
import { wheelOfLifeDimensions, wheelOfLifeQuestions, wheelOfLifeScoringOptions } from '../data/qns.js';
import PupaHomeFeed from '../components/PupaHomeFeed';
import PupaPersonalPanel from '../components/PupaPersonalPanel';
import PupaGroupHub from '../components/PupaGroupHub';
import PupaSettings from '../components/PupaSettings';
import GeneralClientSpaceClient from '../components/GeneralClientSpaceClient';
import GeneralClientHabitTracker from '../components/GeneralClientHabitTracker';
import MonthlyGrowthTrajectoryChart from '../components/MonthlyGrowthTrajectoryChart';
import MonthCalendarPicker from '../components/MonthCalendarPicker';
import { formatMonthShort, formatMonthLong } from '../components/MonthlyWheelComparisonPanel';
import '../styles/PupaDashboard.css';

const getCurrentMonthKey = () => new Date().toISOString().slice(0, 7);

export const getPhaseStatus = (
  phase,
  config,
  employeeDivision,
  submissions,
  employeeId = null,
  isGeneralClient = false,
  targetMonth = null
) => {
  if (!config) return { available: false, reason: 'unpublished' };

  if (isGeneralClient) {
    if (phase === 'mid') {
      return { available: false, reason: 'disabled' };
    }
    const monthKey = targetMonth || getCurrentMonthKey();
    const cycle = (config.monthlyCycles || []).find((c) => c.month === monthKey);
    const cycleUnlockedIds = (cycle?.[`${phase}UnlockedEmployees`] || []).map((id) => String(id));
    const isUnlockedInCycle =
      Boolean(cycle?.[`${phase}Published`]) ||
      (employeeId && cycleUnlockedIds.includes(String(employeeId)));

    const legacyUnlocked =
      (!config.monthlyCycles || config.monthlyCycles.length === 0) &&
      employeeId &&
      (config[`${phase}UnlockedEmployees`] || []).map((id) => String(id)).includes(String(employeeId));

    if (!isUnlockedInCycle && !legacyUnlocked) {
      return { available: false, reason: 'unpublished' };
    }

    if (phase === 'post' && !submissions?.pre) {
      return {
        available: false,
        reason: 'prerequisite_missing',
        missingPhase: 'pre',
      };
    }

    return { available: true };
  }

  const isPublished = Boolean(config[`${phase}Published`]);
  if (!isPublished) {
    return { available: false, reason: 'unpublished' };
  }

  const targetRoles = (config[`${phase}TargetRoles`] || ['All']).map((r) => String(r).toLowerCase().trim());
  const empDiv = String(employeeDivision || '').toLowerCase().trim();
  const isRoleEligible =
    targetRoles.includes('all') ||
    targetRoles.includes(empDiv);
  if (!isRoleEligible) {
    return { available: false, reason: 'role_restricted', targetRoles: config[`${phase}TargetRoles`] || ['All'] };
  }

  if (phase === 'mid' && !submissions?.pre) {
    return { available: false, reason: 'prerequisite_missing', missingPhase: 'pre' };
  }

  if (phase === 'post' && (!submissions?.pre || !submissions?.mid)) {
    return {
      available: false,
      reason: 'prerequisite_missing',
      missingPhase: !submissions?.pre ? 'pre' : 'mid',
    };
  }

  return { available: true };
};

export const getActivePendingPhase = (
  config,
  employeeDivision,
  submissions,
  employeeId = null,
  isGeneralClient = false,
  targetMonth = null
) => {
  if (!submissions?.pre) {
    const preStatus = getPhaseStatus('pre', config, employeeDivision, submissions, employeeId, isGeneralClient, targetMonth);
    return preStatus.available ? 'pre' : null;
  }
  if (!isGeneralClient && !submissions?.mid) {
    const midStatus = getPhaseStatus('mid', config, employeeDivision, submissions, employeeId, isGeneralClient, targetMonth);
    return midStatus.available ? 'mid' : null;
  }
  if (!submissions?.post) {
    const postStatus = getPhaseStatus('post', config, employeeDivision, submissions, employeeId, isGeneralClient, targetMonth);
    return postStatus.available ? 'post' : null;
  }
  return null;
};

const getActivePendingMonthlyAssessment = (monthlyCycles = [], monthlySubmissions = {}) => {
  for (const cycle of monthlyCycles) {
    const mSubs = monthlySubmissions?.[cycle.month] || { pre: null, post: null };
    if (cycle.preUnlocked && !mSubs.pre) {
      return { month: cycle.month, phase: 'pre' };
    }
    if (cycle.postUnlocked && mSubs.pre && !mSubs.post) {
      return { month: cycle.month, phase: 'post' };
    }
  }
  return null;
};

export default function EmployeePupaDashboard() {
  const navigate = useNavigate();

  // Root Data State
  const [loading, setLoading] = useState(true);
  const [employeeData, setEmployeeData] = useState(null);
  const [feedData, setFeedData] = useState([]);
  const [sprintData, setSprintData] = useState(null);
  const [analyticsData, setAnalyticsData] = useState(null);

  // Active Navigation Tab: 'home' | 'personal' | 'group' | 'trajectory' | 'settings' | 'assessment'
  const [activeTab, setActiveTab] = useState('home');
  const hasInitializedTabRef = useRef(false);
  const [feedFilter, setFeedFilter] = useState('all');

  // Drawer & Popover State
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [unreadNotifs, setUnreadNotifs] = useState(true);

  // Evaluation Questionnaire State
  const [evalPhase, setEvalPhase] = useState('pre'); // 'pre' | 'mid' | 'post' ('mid' disabled for general_clients)
  const [evalMonth, setEvalMonth] = useState(getCurrentMonthKey); // "YYYY-MM" for general_clients
  const [answers, setAnswers] = useState({});
  const [submittingEval, setSubmittingEval] = useState(false);
  const [showAnswersReview, setShowAnswersReview] = useState(false);
  const [expandedDomainQuestions, setExpandedDomainQuestions] = useState({});
  const [isMobileScreen, setIsMobileScreen] = useState(
    typeof window !== 'undefined' ? window.innerWidth < 640 : false
  );

  useEffect(() => {
    const handleResize = () => setIsMobileScreen(window.innerWidth < 640);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);
  // Monthly Trajectory State
  const [trajectoryData, setTrajectoryData] = useState(null);
  const [trajectoryLoading, setTrajectoryLoading] = useState(false);
  const [trajectoryMonth, setTrajectoryMonth] = useState(new Date().toISOString().slice(0, 7)); // "YYYY-MM"
  const [trajectoryDomain, setTrajectoryDomain] = useState('all');
  const [trajectoryScope, setTrajectoryScope] = useState('me'); // 'me' | 'squad' | 'division'

  const fetchEmployeeTrajectory = useCallback(async (m = trajectoryMonth, d = trajectoryDomain, s = trajectoryScope) => {
    const rawOrgId = employeeData?.employee?.organizationId;
    const orgId = typeof rawOrgId === 'object' && rawOrgId !== null ? (rawOrgId._id || rawOrgId.id) : rawOrgId;
    if (!orgId) return;
    setTrajectoryLoading(true);
    try {
      const res = await pupaApi.getEmployeeMonthlyTrajectory(orgId, {
        month: m,
        domain: d,
        scope: s,
      });
      if (res.data?.success) {
        setTrajectoryData(res.data.trajectory || res.data);
      }
    } catch (err) {
      console.error('Error fetching employee monthly trajectory:', err);
    } finally {
      setTrajectoryLoading(false);
    }
  }, [employeeData?.employee?.organizationId, trajectoryMonth, trajectoryDomain, trajectoryScope]);

  useEffect(() => {
    const isGeneral =
      employeeData?.organization?.organizationType === 'general_clients' ||
      employeeData?.employee?.organizationId?.organizationType === 'general_clients';
    if (activeTab === 'trajectory' && employeeData?.employee?.organizationId && !isGeneral) {
      fetchEmployeeTrajectory(trajectoryMonth, trajectoryDomain, trajectoryScope);
    }
  }, [activeTab, trajectoryMonth, trajectoryDomain, trajectoryScope, employeeData?.employee?.organizationId, employeeData?.organization?.organizationType, fetchEmployeeTrajectory]);

  useEffect(() => {
    // Default light theme and emerald green accent (#10b981) permanently
    document.documentElement.style.setProperty('--pupa-primary', '#10b981');
    document.documentElement.style.setProperty('--pupa-primary-hover', '#059669');
    document.documentElement.style.setProperty('--pupa-primary-bg', '#ecfdf5');
    loadAllData();
  }, []);

  // Update answers when phase changes
  useEffect(() => {
    const currentSub = employeeData?.submissions?.[evalPhase];
    if (currentSub?.answers) {
      setAnswers(currentSub.answers);
    } else {
      const initialAnswers = {};
      wheelOfLifeQuestions.forEach((q) => {
        initialAnswers[q.id] = 1;
      });
      setAnswers(initialAnswers);
    }
    setShowAnswersReview(false);
  }, [evalPhase, employeeData]);

  const loadAllData = async () => {
    try {
      setLoading(true);
      const [statusRes, feedRes, sprintRes, analyticsRes] = await Promise.allSettled([
        pupaApi.getEmployeeStatus(),
        pupaApi.getSocialFeed({ filter: feedFilter }),
        pupaApi.getCurrentSprint(),
        pupaApi.getLeaderboardAndAnalytics(),
      ]);

      if (statusRes.status === 'fulfilled' && statusRes.value.data?.success) {
        setEmployeeData(statusRes.value.data);
        const isGeneral =
          statusRes.value.data.organization?.organizationType === 'general_clients' ||
          statusRes.value.data.employee?.organizationId?.organizationType === 'general_clients';

        if (!hasInitializedTabRef.current) {
          hasInitializedTabRef.current = true;
          if (isGeneral) {
            setActiveTab('trajectory');
          }
        }

        if (isGeneral) {
          const pendingMonthly = getActivePendingMonthlyAssessment(
            statusRes.value.data.monthlyCycles || [],
            statusRes.value.data.monthlySubmissions || {}
          );
          if (pendingMonthly) {
            setEvalMonth(pendingMonthly.month);
            setEvalPhase(pendingMonthly.phase);
          } else if (statusRes.value.data.activeMonth) {
            setEvalMonth(statusRes.value.data.activeMonth);
          }
        } else {
          // If pre assessment is published and pending, prompt user
          const pendingPhase = getActivePendingPhase(
            statusRes.value.data.config,
            statusRes.value.data.employee?.division,
            statusRes.value.data.submissions,
            statusRes.value.data.employee?._id,
            isGeneral
          );
          if (pendingPhase && !statusRes.value.data.hasPreAssessment) {
            setEvalPhase(pendingPhase);
          }
        }
      }

      if (feedRes.status === 'fulfilled' && feedRes.value.data?.success) {
        setFeedData(feedRes.value.data.feed || []);
      }

      if (sprintRes.status === 'fulfilled' && sprintRes.value.data?.success) {
        setSprintData(sprintRes.value.data);
      }

      if (analyticsRes.status === 'fulfilled' && analyticsRes.value.data?.success) {
        setAnalyticsData(analyticsRes.value.data);
      }
    } catch (err) {
      console.error('Error loading employee portal data:', err);
      if (err.response?.status === 401) {
        navigate('/login', { replace: true });
      }
    } finally {
      setLoading(false);
    }
  };

  const refreshFeed = async (filter = feedFilter) => {
    try {
      const res = await pupaApi.getSocialFeed({ filter });
      if (res.data?.success) {
        setFeedData(res.data.feed || []);
      }
    } catch (err) {
      console.error('Error refreshing feed:', err);
    }
  };

  const handleRatingChange = (qId, val) => {
    setAnswers((prev) => ({
      ...prev,
      [qId]: Number(val),
    }));
  };

  const handleSubmitEvaluation = async () => {
    const submissionsMap = isGeneralClient
      ? (employeeData?.monthlySubmissions?.[evalMonth] || { pre: null, post: null })
      : employeeData?.submissions;
    const config = employeeData?.config;
    const employee = employeeData?.employee;

    if (isGeneralClient && evalPhase === 'mid') {
      alert('Mid-Evaluation is disabled for this programme.');
      return;
    }

    if (submissionsMap?.[evalPhase]) {
      alert(
        isGeneralClient
          ? `You have already submitted the ${formatMonthShort(evalMonth)} ${evalPhase.toUpperCase()} evaluation.`
          : `You have already submitted the ${evalPhase.toUpperCase()} evaluation.`
      );
      return;
    }

    const currentStatus = getPhaseStatus(
      evalPhase,
      config,
      employee?.division,
      submissionsMap,
      employee?._id,
      isGeneralClient,
      evalMonth
    );
    if (!currentStatus.available) {
      alert(
        currentStatus.reason === 'unpublished'
          ? `The ${evalPhase.toUpperCase()} evaluation is currently locked. Submissions are not open.`
          : currentStatus.reason === 'prerequisite_missing'
            ? `You must complete the Pre-Assessment first.`
            : `The ${evalPhase.toUpperCase()} evaluation is not open for your role tier.`
      );
      return;
    }

    try {
      setSubmittingEval(true);
      const dimensionKeys = Object.keys(wheelOfLifeDimensions);
      const dimensionScores = {};

      dimensionKeys.forEach((key) => {
        const dimQuestions = wheelOfLifeQuestions.filter((q) => q.dimension === key);
        const sum = dimQuestions.reduce((acc, q) => acc + (answers[q.id] !== undefined ? Number(answers[q.id]) : 0), 0);
        dimensionScores[key] = Math.min(10, Math.max(0, sum));
      });

      const res = await pupaApi.submitEvaluation({
        phase: evalPhase,
        ...(isGeneralClient ? { month: evalMonth } : {}),
        answers,
        dimensionScores,
      });

      if (res.data?.success) {
        setAnswers({});
        await loadAllData();
        setActiveTab('personal');
      }
    } catch (err) {
      console.error(err);
      alert(err.response?.data?.message || 'Failed to submit assessment. Please try again.');
    } finally {
      setSubmittingEval(false);
    }
  };

  const handleLogout = async () => {
    try {
      await pupaApi.logout();
    } catch {
      // proceed with local logout
    }
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    navigate('/login', { replace: true });
  };

  if (loading && !employeeData) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#F8FAFC' }}>
        <div style={{ textAlign: 'center', color: '#1B4332' }}>
          <Sparkles size={36} className="animate-spin" style={{ margin: '0 auto 1rem' }} />
          <p style={{ fontWeight: 600, color: '#1B4332' }}>Loading ...</p>
        </div>
      </div>
    );
  }

  const {
    employee,
    organization,
    submissions,
    config,
    monthlySubmissions = {},
    allSubmissions = [],
    monthlyCycles = [],
    availableMonths = [],
    activeMonth = getCurrentMonthKey(),
  } = employeeData || {};
  const isGeneralClient =
    (organization?.organizationType || employee?.organizationId?.organizationType) === 'general_clients';
  const initials = `${(employee?.firstName?.[0] || 'E').toUpperCase()}${(employee?.lastName?.[0] || '').toUpperCase()}`;

  // Calculate day of the program based on employee's specific tier kickoff date
  const TIER_DATE_KEYS = {
    'Senior managers': 'seniorManagers',
    'Managers': 'managers',
    'Team lead': 'teamLead',
    'Team members': 'teamMembers',
  };

  const groupKey = TIER_DATE_KEYS[employee?.division];
  const groupStartDate =
    organization?.tierStartDates?.[groupKey] ||
    organization?.programStartDate ||
    organization?.dailyTaskProgram?.startedAt ||
    organization?.createdAt;

  const programDayNumber = (() => {
    if (!groupStartDate) return 1;
    const start = new Date(groupStartDate);
    start.setHours(0, 0, 0, 0);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const diffMs = today.getTime() - start.getTime();
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
    return Math.max(1, diffDays + 1);
  })();

  // Derive streak & XP from the leaderboard's isMe entry (backend returns allTierMembers with isMe flag)
  const myLeaderboardEntry = (analyticsData?.allTierMembers || analyticsData?.mostStreakMembers || []).find((m) => m.isMe);
  const streakCount = analyticsData?.userStats?.currentStreak ?? myLeaderboardEntry?.currentStreak ?? employee?.streak?.current ?? 0;
  const bestStreakCount = analyticsData?.userStats?.longestStreak ?? myLeaderboardEntry?.longestStreak ?? employee?.streak?.longest ?? 0;
  const xpCount = analyticsData?.userStats?.xp ?? myLeaderboardEntry?.xp ?? 0;

  const activePendingMonthly = isGeneralClient
    ? getActivePendingMonthlyAssessment(monthlyCycles, monthlySubmissions)
    : null;
  const activePendingPhase = isGeneralClient
    ? (activePendingMonthly?.phase || null)
    : getActivePendingPhase(
      config,
      employee?.division,
      submissions,
      employee?._id,
      isGeneralClient
    );
  const activePendingMonth = isGeneralClient ? (activePendingMonthly?.month || null) : null;

  const effectiveEvalPhase = isGeneralClient && evalPhase === 'mid' ? 'pre' : evalPhase;
  const activeMonthSubs = isGeneralClient
    ? (monthlySubmissions?.[evalMonth] || { pre: null, post: null })
    : submissions;

  // Dynamic status for evaluations in sidebar & assessment view
  const currentPhaseSubmission = activeMonthSubs?.[effectiveEvalPhase];
  const currentPhaseStatus = getPhaseStatus(
    effectiveEvalPhase,
    config,
    employee?.division,
    activeMonthSubs,
    employee?._id,
    isGeneralClient,
    evalMonth
  );

  return (
    <div className="pupa-root-layout">
      {/* ── 1. Top Sticky Header ── */}
      <header className="pupa-top-header">
        <div className="pupa-header-left">
          {/* Mobile hamburger menu toggle */}
          <button
            type="button"
            className="pupa-mobile-menu-toggle"
            onClick={() => setMobileOpen(true)}
            aria-label="Open navigation menu"
          >
            <Menu size={22} />
          </button>

          {/* Empty brand area (no PUPA header label) */}
          <div className="pupa-brand-logo-area" />
        </div>

        <div className="pupa-header-right">
          {!isGeneralClient && (
            <>
              {/* Program Day Badge */}
              <div
                className="pupa-header-stat-pill"
                title={`Day ${programDayNumber} `}
                style={{
                  background: '#EDE9FE',
                  color: '#5B21B6',
                  border: '1px solid #DDD6FE',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '5px',
                  padding: '4px 10px',
                  borderRadius: '999px',
                  fontSize: '0.82rem',
                  fontWeight: 700,
                }}
              >
                <Calendar size={14} color="#7C3AED" />
                <span>Day {programDayNumber}</span>
              </div>

              {/* Streak Badge (Active Streak with Best in tooltip) */}
              <div
                className="pupa-header-stat-pill fire"
                title={`Active Streak: ${streakCount} days (All-time Best: ${bestStreakCount} days)`}
              >
                <Flame size={15} />
                <span>{streakCount}d Streak</span>
              </div>

              {/* XP Badge */}
              <div className="pupa-header-stat-pill xp" title="Cumulative Transformation Growth XP">
                <Award size={15} />
                <span>{xpCount} XP</span>
              </div>
            </>
          )}

          {/* Notifications Bell */}
          <div className="pupa-notif-wrapper">
            <button
              type="button"
              className="pupa-header-icon-btn"
              onClick={() => {
                setNotifOpen(!notifOpen);
                if (unreadNotifs) setUnreadNotifs(false);
              }}
              title="Notifications"
            >
              <Bell size={18} />
              {unreadNotifs && <span className="pupa-notif-dot" />}
            </button>

            {/* Notifications Popover Dropdown */}
            {notifOpen && (
              <div className="pupa-notif-popover">
                <div className="pupa-notif-header">
                  <h4 className="pupa-notif-title">
                    <Bell size={15} /> Notifications
                  </h4>
                  <button
                    type="button"
                    className="pupa-notif-clear-btn"
                    onClick={() => setNotifOpen(false)}
                  >
                    Close
                  </button>
                </div>
                <div className="pupa-notif-list">
                  {activePendingPhase && (
                    <div
                      className="pupa-notif-item"
                      onClick={() => {
                        if (activePendingMonth) setEvalMonth(activePendingMonth);
                        setEvalPhase(activePendingPhase);
                        setActiveTab('assessment');
                        setNotifOpen(false);
                      }}
                    >
                      <div className="pupa-notif-icon-box" style={{ background: '#ecfdf5', color: '#059669' }}>
                        <Sparkles size={16} />
                      </div>
                      <div className="pupa-notif-content">
                        <div className="pupa-notif-item-title">
                          {activePendingMonth ? `${formatMonthShort(activePendingMonth)} • ` : ''}
                          {activePendingPhase.toUpperCase()}-Assessment Open
                        </div>
                        <div className="pupa-notif-item-desc">
                          Take your evaluation now to track your personal transformation wheel of life.
                        </div>
                        <span className="pupa-notif-item-time">Action required</span>
                      </div>
                    </div>
                  )}

                  {!isGeneralClient && (
                    <div className="pupa-notif-item">
                      <div className="pupa-notif-icon-box" style={{ background: '#fff7ed', color: '#c2410c' }}>
                        <Flame size={16} />
                      </div>
                      <div className="pupa-notif-content">
                        <div className="pupa-notif-item-title">
                          {streakCount > 0 ? `${streakCount}-Day Streak Active!` : 'Start Your Sprint Streak!'}
                        </div>
                        <div className="pupa-notif-item-desc">
                          Complete your 4 weekly sprint tasks to maintain momentum and earn +25 XP daily.
                        </div>
                        <span className="pupa-notif-item-time">Daily Sprint</span>
                      </div>
                    </div>
                  )}

                  {!isGeneralClient && (
                    <div
                      className="pupa-notif-item"
                      onClick={() => {
                        setActiveTab('group');
                        setNotifOpen(false);
                      }}
                    >
                      <div className="pupa-notif-icon-box" style={{ background: '#eef2ff', color: '#4f46e5' }}>
                        <Users size={16} />
                      </div>
                      <div className="pupa-notif-content">
                        <div className="pupa-notif-item-title">Squad Leaderboard Updated</div>
                        <div className="pupa-notif-item-desc">
                          Check out #{employee?.subGroup || employee?.division || 'Squad'} progress and Kanban tasks.
                        </div>
                        <span className="pupa-notif-item-time">Just now</span>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* User Avatar Button (Profile Photo) - visible on desktop, hidden on mobile */}
          <button
            type="button"
            className="pupa-header-avatar-btn"
            onClick={() => setActiveTab('settings')}
            title="Profile & Settings"
          >
            {employee?.avatar ? (
              <img src={employee.avatar} alt="Profile" className="pupa-header-avatar-img" />
            ) : (
              initials
            )}
          </button>
        </div>
      </header>

      {/* ── 2. Master Body Layout (Desktop Sidebar + Main Content) ── */}
      <div className="pupa-body-container">
        {/* Desktop Left Sidebar (≥ 768px) */}
        <aside className="pupa-desktop-sidebar">
          <nav className="pupa-sidebar-nav">
            <button
              type="button"
              className={`pupa-sidebar-btn ${activeTab === 'home' ? 'active' : ''}`}
              onClick={() => setActiveTab('home')}
            >
              <Home size={19} />
              <span>{isGeneralClient ? 'Home' : 'Home Feed'}</span>
            </button>

            {isGeneralClient && (
              <button
                type="button"
                className={`pupa-sidebar-btn ${activeTab === 'trajectory' ? 'active' : ''}`}
                onClick={() => setActiveTab('trajectory')}
              >
                <TrendingUp size={19} />
                <span>Daily Tasks &amp; Growth</span>
              </button>
            )}

            <button
              type="button"
              className={`pupa-sidebar-btn ${activeTab === 'personal' ? 'active' : ''}`}
              onClick={() => setActiveTab('personal')}
            >
              <Compass size={19} />
              <span>{isGeneralClient ? 'Wheel of Life' : 'Personal Panel'}</span>
              {activePendingPhase && (
                <span className="pupa-sidebar-badge">Action</span>
              )}
            </button>

            {!isGeneralClient && (
              <button
                type="button"
                className={`pupa-sidebar-btn ${activeTab === 'group' ? 'active' : ''}`}
                onClick={() => setActiveTab('group')}
              >
                <Users size={19} />
                <span>Group Hub</span>
              </button>
            )}

            {!isGeneralClient && (
              <button
                type="button"
                className={`pupa-sidebar-btn ${activeTab === 'trajectory' ? 'active' : ''}`}
                onClick={() => setActiveTab('trajectory')}
              >
                <TrendingUp size={19} />
                <span>Growth Trajectory</span>
              </button>
            )}

            <button
              type="button"
              className={`pupa-sidebar-btn ${activeTab === 'settings' ? 'active' : ''}`}
              onClick={() => setActiveTab('settings')}
            >
              <Settings size={19} />
              <span>Settings</span>
            </button>

            {/* Direct Wheel of Life Questionnaire link if open */}
            {activePendingPhase && (
              <button
                type="button"
                className={`pupa-sidebar-btn ${activeTab === 'assessment' ? 'active' : ''}`}
                onClick={() => {
                  setEvalPhase(activePendingPhase);
                  setActiveTab('assessment');
                }}
                style={{ marginTop: '0.5rem', border: '1px dashed var(--pupa-primary)' }}
              >
                <Sparkles size={18} color="var(--pupa-primary)" />
                <span style={{ color: 'var(--pupa-primary)' }}>
                  {activePendingPhase.toUpperCase()} Assessment
                </span>
                <span className="pupa-sidebar-badge">Open</span>
              </button>
            )}
          </nav>

          {/* User Mini Profile Card at Bottom of Sidebar */}
          <div className="pupa-sidebar-user-card">
            <div className="pupa-sidebar-avatar">
              {employee?.avatar ? (
                <img src={employee.avatar} alt="Avatar" />
              ) : (
                initials
              )}
            </div>
            <div className="pupa-sidebar-user-info">
              <span className="pupa-sidebar-user-name">
                {employee?.firstName} {employee?.lastName}
              </span>
              <span className="pupa-sidebar-user-sub">
                {isGeneralClient
                  ? employee?.email || ''
                  : employee?.subGroup
                    ? `#${employee.subGroup}`
                    : employee?.division || 'Member'}
              </span>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              style={{
                marginLeft: 'auto',
                background: 'transparent',
                border: 'none',
                color: 'var(--pupa-text-muted)',
                cursor: 'pointer',
                padding: '4px',
              }}
              title="Sign Out"
            >
              <LogOut size={16} />
            </button>
          </div>
        </aside>

        {/* Mobile Slide-Over Drawer Overlay (< 768px) */}
        {mobileOpen && (
          <div className="pupa-mobile-drawer-overlay" onClick={() => setMobileOpen(false)}>
            <div className="pupa-mobile-drawer" onClick={(e) => e.stopPropagation()}>
              <div className="pupa-mobile-drawer-header">
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                  <Sparkles size={18} color="var(--pupa-primary)" />
                  <strong style={{ fontSize: '1rem', color: 'var(--pupa-text)' }}>
                    {isGeneralClient ? 'Menu' : 'Transformation'}
                  </strong>
                </div>
                <button
                  type="button"
                  className="pupa-mobile-drawer-close"
                  onClick={() => setMobileOpen(false)}
                >
                  <X size={20} />
                </button>
              </div>

              {/* Mobile Drawer Profile Summary */}
              <div className="pupa-mobile-drawer-profile">
                <div className="pupa-mobile-drawer-avatar">
                  {employee?.avatar ? (
                    <img src={employee.avatar} alt="Profile" />
                  ) : (
                    initials
                  )}
                </div>
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontWeight: 800, fontSize: '0.9rem', color: 'var(--pupa-text)' }}>
                    {employee?.firstName} {employee?.lastName}
                  </div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--pupa-text-muted)' }}>
                    {isGeneralClient ? employee?.email : `${employee?.position || 'Employee'} • ${employee?.division}`}
                  </div>
                </div>
              </div>

              {/* Mobile Navigation List */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', flex: 1 }}>
                <button
                  type="button"
                  className={`pupa-sidebar-btn ${activeTab === 'home' ? 'active' : ''}`}
                  onClick={() => {
                    setActiveTab('home');
                    setMobileOpen(false);
                  }}
                >
                  <Home size={19} />
                  <span>{isGeneralClient ? 'Home' : 'Home (The Growth Feed)'}</span>
                </button>

                {isGeneralClient && (
                  <button
                    type="button"
                    className={`pupa-sidebar-btn ${activeTab === 'trajectory' ? 'active' : ''}`}
                    onClick={() => {
                      setActiveTab('trajectory');
                      setMobileOpen(false);
                    }}
                  >
                    <TrendingUp size={19} />
                    <span>Daily Tasks &amp; Growth</span>
                  </button>
                )}

                <button
                  type="button"
                  className={`pupa-sidebar-btn ${activeTab === 'personal' ? 'active' : ''}`}
                  onClick={() => {
                    setActiveTab('personal');
                    setMobileOpen(false);
                  }}
                >
                  <Compass size={19} />
                  <span>{isGeneralClient ? 'Wheel of Life' : 'Personal Panel'}</span>
                  {activePendingPhase && (
                    <span className="pupa-sidebar-badge">Action</span>
                  )}
                </button>

                {!isGeneralClient && (
                  <button
                    type="button"
                    className={`pupa-sidebar-btn ${activeTab === 'group' ? 'active' : ''}`}
                    onClick={() => {
                      setActiveTab('group');
                      setMobileOpen(false);
                    }}
                  >
                    <Users size={19} />
                    <span>Group Hub (#{employee?.subGroup || 'Squad'})</span>
                  </button>
                )}

                {!isGeneralClient && (
                  <button
                    type="button"
                    className={`pupa-sidebar-btn ${activeTab === 'trajectory' ? 'active' : ''}`}
                    onClick={() => {
                      setActiveTab('trajectory');
                      setMobileOpen(false);
                    }}
                  >
                    <TrendingUp size={19} />
                    <span>Growth Trajectory</span>
                  </button>
                )}

                <button
                  type="button"
                  className={`pupa-sidebar-btn ${activeTab === 'settings' ? 'active' : ''}`}
                  onClick={() => {
                    setActiveTab('settings');
                    setMobileOpen(false);
                  }}
                >
                  <Settings size={19} />
                  <span>Settings &amp; Profile Image</span>
                </button>

                {activePendingPhase && (
                  <button
                    type="button"
                    className={`pupa-sidebar-btn ${activeTab === 'assessment' ? 'active' : ''}`}
                    onClick={() => {
                      setEvalPhase(activePendingPhase);
                      setActiveTab('assessment');
                      setMobileOpen(false);
                    }}
                    style={{ border: '1px dashed var(--pupa-primary)' }}
                  >
                    <Sparkles size={18} color="var(--pupa-primary)" />
                    <span style={{ color: 'var(--pupa-primary)' }}>
                      Take {activePendingPhase.toUpperCase()} Assessment
                    </span>
                  </button>
                )}
              </div>

              {/* Mobile Drawer Footer: Logout */}
              <div style={{ marginTop: 'auto', paddingTop: '1rem', borderTop: '1px solid var(--pupa-border)' }}>
                <button
                  type="button"
                  className="pupa-logout-full-btn"
                  onClick={handleLogout}
                >
                  <LogOut size={16} /> Sign Out
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ── Main Content Area (Scrolls independently) ── */}
        <main className="pupa-main-content">
          {/* ── Assessment Banner: shown on home / daily tasks (Personal Panel renders its own) ── */}
          {activePendingPhase && (activeTab === 'home' || (isGeneralClient && activeTab === 'trajectory')) && (
            <div
              style={{
                background: '#ECFDF5',
                border: '1px solid #A7F3D0',
                borderRadius: '10px',
                padding: '1rem 1.25rem',
                marginBottom: '1.25rem',
                display: 'flex',
                alignItems: 'center',
                gap: '0.85rem',
                flexWrap: 'wrap',
              }}
            >
              <Sparkles size={20} color="#059669" style={{ flexShrink: 0 }} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontWeight: 600, color: '#065F46', fontSize: '0.92rem' }}>
                  {activePendingMonth ? `${formatMonthShort(activePendingMonth)} • ` : ''}
                  {activePendingPhase.toUpperCase()} Assessment is now open
                </div>
                <div style={{ color: '#047857', fontSize: '0.82rem', marginTop: '2px' }}>
                  Complete your Wheel of Life self-assessment to track your personal transformation journey.
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (activePendingMonth) setEvalMonth(activePendingMonth);
                  setEvalPhase(activePendingPhase);
                  setActiveTab('assessment');
                }}
                style={{
                  background: '#059669',
                  color: '#fff',
                  border: 'none',
                  borderRadius: '8px',
                  padding: '0.45rem 0.95rem',
                  fontWeight: 600,
                  fontSize: '0.82rem',
                  cursor: 'pointer',
                  whiteSpace: 'nowrap',
                  flexShrink: 0,
                  transition: 'background 0.15s ease',
                }}
                onMouseEnter={(e) => (e.currentTarget.style.background = '#047857')}
                onMouseLeave={(e) => (e.currentTarget.style.background = '#059669')}
              >
                Take {activePendingPhase.toUpperCase()} Assessment →
              </button>
            </div>
          )}

          {/* TAB 1: HOME (THE GROWTH FEED OR GENERAL CLIENT SPACE) */}
          {activeTab === 'home' && !isGeneralClient && streakCount > 0 && (
            <div
              className="pupa-home-streak-banner"
              style={{
                background: 'linear-gradient(135deg, #FFFBEB 0%, #FEF3C7 50%, #FDE68A 100%)',
                border: '1px solid #FCD34D',
                borderRadius: '14px',
                padding: '1.1rem 1.4rem',
                marginBottom: '1.25rem',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                boxShadow: '0 4px 12px rgba(245, 158, 11, 0.12)',
                gap: '1rem',
                flexWrap: 'wrap',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.9rem' }}>
                <div
                  style={{
                    width: '48px',
                    height: '48px',
                    borderRadius: '12px',
                    background: '#F59E0B',
                    color: '#FFFFFF',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    boxShadow: '0 2px 8px rgba(245, 158, 11, 0.4)',
                    flexShrink: 0,
                  }}
                >
                  <Flame size={26} fill="#FFFFFF" />
                </div>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                    <span
                      style={{
                        background: '#7C3AED',
                        color: '#FFFFFF',
                        fontSize: '0.74rem',
                        fontWeight: 800,
                        textTransform: 'uppercase',
                        letterSpacing: '0.5px',
                        padding: '2px 9px',
                        borderRadius: '999px',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '4px',
                      }}
                    >
                      <Calendar size={12} /> Day {programDayNumber}                 </span>
                    <span style={{ fontWeight: 800, fontSize: '1.05rem', color: '#92400E' }}>
                      🔥 Congrats! You have an active {streakCount}-day streak! Keep going!
                    </span>
                  </div>
                  <div style={{ fontSize: '0.84rem', color: '#B45309', marginTop: '4px' }}>
                    Day {programDayNumber} of  Transformation Program •  Complete today&apos;s daily task to keep your momentum going!
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActiveTab('personal')}
                style={{
                  background: '#D97706',
                  color: '#FFFFFF',
                  border: 'none',
                  borderRadius: '9px',
                  padding: '0.55rem 1.1rem',
                  fontWeight: 700,
                  fontSize: '0.84rem',
                  cursor: 'pointer',
                  whiteSpace: 'nowrap',
                  boxShadow: '0 2px 6px rgba(217, 119, 6, 0.3)',
                  transition: 'all 0.15s ease',
                  flexShrink: 0,
                }}
                onMouseEnter={(e) => (e.currentTarget.style.background = '#B45309')}
                onMouseLeave={(e) => (e.currentTarget.style.background = '#D97706')}
              >
                Today&apos;s Tasks →
              </button>
            </div>
          )}

          {activeTab === 'home' && !isGeneralClient && streakCount === 0 && (
            <div
              className="pupa-home-streak-banner"
              style={{
                background: 'linear-gradient(135deg, #ECFDF5 0%, #D1FAE5 100%)',
                border: '1px solid #A7F3D0',
                borderRadius: '14px',
                padding: '1.1rem 1.4rem',
                marginBottom: '1.25rem',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                boxShadow: '0 4px 12px rgba(16, 185, 129, 0.1)',
                gap: '1rem',
                flexWrap: 'wrap',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.9rem' }}>
                <div
                  style={{
                    width: '48px',
                    height: '48px',
                    borderRadius: '12px',
                    background: '#10B981',
                    color: '#FFFFFF',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    boxShadow: '0 2px 8px rgba(16, 185, 129, 0.35)',
                    flexShrink: 0,
                  }}
                >
                  <Sparkles size={24} />
                </div>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                    <span
                      style={{
                        background: '#059669',
                        color: '#FFFFFF',
                        fontSize: '0.74rem',
                        fontWeight: 800,
                        textTransform: 'uppercase',
                        letterSpacing: '0.5px',
                        padding: '2px 9px',
                        borderRadius: '999px',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '4px',
                      }}
                    >
                      <Calendar size={12} /> Day {programDayNumber}                  </span>
                    <span style={{ fontWeight: 800, fontSize: '1.05rem', color: '#065F46' }}>
                      ⚡ Start your streak today!
                    </span>
                  </div>
                  <div style={{ fontSize: '0.84rem', color: '#047857', marginTop: '4px' }}>
                    Day {programDayNumber} of Transformation Program  • Complete today&apos;s daily checklist to build your sprint streak and climb the leaderboard!
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActiveTab('personal')}
                style={{
                  background: '#059669',
                  color: '#FFFFFF',
                  border: 'none',
                  borderRadius: '9px',
                  padding: '0.55rem 1.1rem',
                  fontWeight: 700,
                  fontSize: '0.84rem',
                  cursor: 'pointer',
                  whiteSpace: 'nowrap',
                  boxShadow: '0 2px 6px rgba(5, 150, 105, 0.3)',
                  transition: 'all 0.15s ease',
                  flexShrink: 0,
                }}
                onMouseEnter={(e) => (e.currentTarget.style.background = '#047857')}
                onMouseLeave={(e) => (e.currentTarget.style.background = '#059669')}
              >
                Start Your Streak →
              </button>
            </div>
          )}

          {activeTab === 'home' && (
            isGeneralClient ? (
              <GeneralClientSpaceClient employee={employee} />
            ) : (
              <PupaHomeFeed
                employee={employee}
                feedData={feedData}
                onRefreshFeed={refreshFeed}
                feedFilter={feedFilter}
                setFeedFilter={(f) => {
                  setFeedFilter(f);
                  refreshFeed(f);
                }}
              />
            )
          )}

          {/* TAB 2: PERSONAL PANEL / WHEEL OF LIFE */}
          {activeTab === 'personal' && (
            <PupaPersonalPanel
              employee={employee}
              submissions={submissions}
              monthlySubmissions={monthlySubmissions}
              allSubmissions={allSubmissions}
              monthlyCycles={monthlyCycles}
              availableMonths={availableMonths}
              activeMonth={activeMonth}
              sprintData={sprintData}
              analyticsData={analyticsData}
              activePendingPhase={activePendingPhase}
              activePendingMonth={activePendingMonth}
              isGeneralClient={isGeneralClient}
              onOpenAssessment={(phase, month) => {
                if (month) setEvalMonth(month);
                setEvalPhase(isGeneralClient && phase === 'mid' ? 'pre' : phase);
                setShowAnswersReview(false);
                setActiveTab('assessment');
              }}
              onRefreshData={loadAllData}
              onGoToSettings={() => setActiveTab('settings')}
              onGoToTrajectory={() => setActiveTab('trajectory')}
            />
          )}

          {/* TAB 3: GROUP HUB (#SQUAD / SUBGROUP — CORPORATE ONLY) */}
          {activeTab === 'group' && !isGeneralClient && (
            <PupaGroupHub
              employee={employee}
              analyticsData={analyticsData}
              sprintData={sprintData}
            />
          )}

          {/* TAB 4: DAILY TASKS & GROWTH (GENERAL CLIENT) OR GROWTH TRAJECTORY (CORPORATE) */}
          {activeTab === 'trajectory' && isGeneralClient && (
            <GeneralClientHabitTracker />
          )}

          {activeTab === 'trajectory' && !isGeneralClient && (
            <div className="pupa-trajectory-page-container" style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
              {/* Header & Filter Card */}
              <div className="pupa-card" style={{ padding: '1.25rem 1.5rem', background: '#FFFFFF', borderRadius: '12px', border: '1px solid #E2E8F0', boxShadow: 'none' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem', marginBottom: '1.25rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                    <div style={{ width: '40px', height: '40px', borderRadius: '8px', background: '#ECFDF5', border: '1px solid #A7F3D0', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#059669' }}>
                      <TrendingUp size={20} />
                    </div>
                    <div>
                      <h3 style={{ margin: 0, fontSize: '1.15rem', fontWeight: 600, color: '#0F172A' }}>
                        Monthly Growth Trajectory &amp; Consistency
                      </h3>
                      <p style={{ margin: '2px 0 0', fontSize: '0.82rem', color: '#64748B' }}>
                        Track your daily 4-domain transformation habit score (max 8 pts/day) and consistency curves over time
                      </p>
                    </div>
                  </div>

                  {/* Scope Switcher: Me | Squad | Division */}
                  <div style={{ display: 'flex', gap: '4px', background: '#F1F5F9', padding: '3px', borderRadius: '8px' }}>
                    <button
                      type="button"
                      onClick={() => setTrajectoryScope('me')}
                      style={{
                        border: 'none',
                        background: trajectoryScope === 'me' ? '#059669' : 'transparent',
                        color: trajectoryScope === 'me' ? '#fff' : '#475569',
                        padding: '5px 12px',
                        borderRadius: '6px',
                        fontWeight: 600,
                        fontSize: '0.8rem',
                        cursor: 'pointer',
                        transition: 'all 0.15s ease',
                      }}
                    >
                      My Personal
                    </button>
                    {employee?.subGroup && (
                      <button
                        type="button"
                        onClick={() => setTrajectoryScope('squad')}
                        style={{
                          border: 'none',
                          background: trajectoryScope === 'squad' ? '#059669' : 'transparent',
                          color: trajectoryScope === 'squad' ? '#fff' : '#475569',
                          padding: '5px 12px',
                          borderRadius: '6px',
                          fontWeight: 600,
                          fontSize: '0.8rem',
                          cursor: 'pointer',
                          transition: 'all 0.15s ease',
                        }}
                      >
                        Squad #{employee.subGroup}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setTrajectoryScope('division')}
                      style={{
                        border: 'none',
                        background: trajectoryScope === 'division' ? '#059669' : 'transparent',
                        color: trajectoryScope === 'division' ? '#fff' : '#475569',
                        padding: '5px 12px',
                        borderRadius: '6px',
                        fontWeight: 600,
                        fontSize: '0.8rem',
                        cursor: 'pointer',
                        transition: 'all 0.15s ease',
                      }}
                    >
                      {employee?.division || 'Division'}
                    </button>
                  </div>
                </div>

                {/* Filter Controls Bar */}
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '1.25rem', alignItems: 'center', paddingTop: '1rem', borderTop: '1px solid #F1F5F9' }}>
                  {/* Interactive Calendar Month Picker */}
                  <MonthCalendarPicker
                    value={trajectoryMonth}
                    onChange={(val) => setTrajectoryMonth(val)}
                    label="Month:"
                  />

                  {/* Domain Filter Buttons */}
                  <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap', alignItems: 'center' }}>
                    <span style={{ fontSize: '0.82rem', fontWeight: 600, color: '#475569' }}>Domain:</span>
                    {[
                      { key: 'all', label: 'All 4 Domains (8 pts)' },
                      { key: 'personal', label: 'Personal (3 pts)' },
                      { key: 'professional', label: 'Professional (3 pts)' },
                      { key: 'financial', label: 'Financial (1 pt)' },
                      { key: 'habitTime', label: 'Habit & Time (1 pt)' },
                    ].map((d) => (
                      <button
                        key={d.key}
                        type="button"
                        onClick={() => setTrajectoryDomain(d.key)}
                        style={{
                          padding: '5px 12px',
                          borderRadius: '9999px',
                          border: `1px solid ${trajectoryDomain === d.key ? '#A7F3D0' : '#E2E8F0'}`,
                          background: trajectoryDomain === d.key ? '#ECFDF5' : '#FFFFFF',
                          color: trajectoryDomain === d.key ? '#047857' : '#64748B',
                          fontSize: '0.78rem',
                          fontWeight: trajectoryDomain === d.key ? 600 : 500,
                          cursor: 'pointer',
                          transition: 'all 0.15s ease',
                        }}
                      >
                        {d.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Trajectory KPIs & Charts Component */}
              <MonthlyGrowthTrajectoryChart
                trajectoryData={trajectoryData}
                selectedDomain={trajectoryDomain}
                isLoading={trajectoryLoading}
                title={
                  trajectoryScope === 'me'
                    ? 'My Personal Daily Growth Trajectory'
                    : trajectoryScope === 'squad'
                      ? `Squad #${employee?.subGroup || ''} Consistency Trajectory`
                      : `${employee?.division || 'Division'} Consistency Trajectory`
                }
              />
            </div>
          )}

          {/* TAB 4: SETTINGS (PROFILE IMAGE, DETAILS, FAQS) */}
          {activeTab === 'settings' && (
            <PupaSettings
              employee={employee}
              onProfileUpdated={(updatedEmp) => {
                setEmployeeData((prev) => ({
                  ...prev,
                  employee: {
                    ...prev.employee,
                    ...updatedEmp,
                  },
                }));
              }}
              onLogout={handleLogout}
            />
          )}

          {/* TAB 5: WHEEL OF LIFE ASSESSMENT QUESTIONNAIRE */}
          {activeTab === 'assessment' && (
            <div className="pupa-assessment-container">
              {/* Back to Personal Panel CTA */}
              <div style={{ marginBottom: '1.25rem' }}>
                <button
                  type="button"
                  onClick={() => setActiveTab('personal')}
                  style={{
                    background: 'transparent',
                    border: 'none',
                    color: 'var(--pupa-primary)',
                    fontWeight: 700,
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    fontSize: '0.88rem',
                  }}
                >
                  ← Back to Personal Panel
                </button>
              </div>

              {/* Assessment Card Header */}
              <div className="pupa-card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '1rem', borderBottom: '1px solid var(--pupa-border)', paddingBottom: '1.25rem', marginBottom: '1.5rem' }}>
                  <div>
                    <span
                      style={{
                        display: 'inline-block',
                        background: currentPhaseSubmission ? '#E8F5E9' : !currentPhaseStatus.available ? '#FEF3C7' : 'var(--pupa-primary-bg)',
                        color: currentPhaseSubmission ? '#059669' : !currentPhaseStatus.available ? '#B45309' : 'var(--pupa-primary)',
                        fontSize: '0.75rem',
                        fontWeight: 800,
                        padding: '3px 10px',
                        borderRadius: '9999px',
                        marginBottom: '0.5rem',
                        textTransform: 'uppercase',
                        letterSpacing: '0.04em',
                      }}
                    >
                      {isGeneralClient && evalMonth ? `${formatMonthShort(evalMonth)} • ` : ''}
                      {currentPhaseSubmission
                        ? `${effectiveEvalPhase.toUpperCase()}-ASSESSMENT (SUBMITTED)`
                        : !currentPhaseStatus.available
                          ? `${effectiveEvalPhase.toUpperCase()}-ASSESSMENT (${currentPhaseStatus.reason === 'unpublished' ? 'LOCKED' : 'RESTRICTED'})`
                          : `${effectiveEvalPhase.toUpperCase()}-ASSESSMENT`}
                    </span>
                    <h2 style={{ fontSize: '1.4rem', fontWeight: 800, color: 'var(--pupa-text)', margin: '0 0 0.4rem', letterSpacing: '-0.02em' }}>
                      {isGeneralClient && evalMonth
                        ? `${formatMonthLong(evalMonth)} — Wheel of Life Self-Assessment`
                        : 'Wheel of Life Self-Assessment'}
                    </h2>
                    <p style={{ margin: 0, fontSize: '0.88rem', color: 'var(--pupa-text-muted)', lineHeight: '1.5' }}>
                      {currentPhaseSubmission
                        ? 'This evaluation has already been submitted and finalized.'
                        : 'Rate each statement honestly to measure your 8-dimensional Wheel of Life.'}
                    </p>
                  </div>

                  {/* Phase Selection Tabs (Pre & Post only for General Clients) */}
                  <div className="pupa-phase-tab-bar">
                    {(isGeneralClient ? ['pre', 'post'] : ['pre', 'mid', 'post']).map((ph) => {
                      const isSub = !!activeMonthSubs?.[ph];
                      const phStatus = getPhaseStatus(
                        ph,
                        config,
                        employee?.division,
                        activeMonthSubs,
                        employee?._id,
                        isGeneralClient,
                        evalMonth
                      );
                      const isSelected = effectiveEvalPhase === ph;

                      return (
                        <button
                          key={ph}
                          type="button"
                          className={`pupa-phase-pill-btn ${isSelected ? 'active' : ''}`}
                          onClick={() => {
                            setEvalPhase(ph);
                            setShowAnswersReview(false);
                          }}
                        >
                          {isSub && <CheckCircle2 size={13} color={isSelected ? '#ffffff' : '#059669'} />}
                          <span>{ph.toUpperCase()}-Assessment</span>
                          {isSub ? (
                            <span style={{ fontSize: '0.7rem', opacity: 0.85, fontWeight: 700 }}>Done</span>
                          ) : phStatus.available ? (
                            <span
                              style={{
                                fontSize: '0.7rem',
                                fontWeight: 800,
                                background: isSelected ? 'rgba(255, 255, 255, 0.25)' : 'var(--pupa-primary-bg)',
                                color: isSelected ? '#FFFFFF' : 'var(--pupa-primary)',
                                padding: '1px 7px',
                                borderRadius: '9999px',
                              }}
                            >
                              Open
                            </span>
                          ) : (
                            <span style={{ fontSize: '0.7rem', opacity: 0.7 }}>
                              {phStatus.reason === 'prerequisite_missing' ? 'Pre First' : 'Locked'}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Month Switcher Strip for General Clients (if multiple months published/submitted) */}
                {isGeneralClient && monthlyCycles.length > 0 && (
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.5rem',
                      flexWrap: 'wrap',
                      marginBottom: '1.25rem',
                      padding: '0.75rem 1rem',
                      background: '#F8FAFC',
                      borderRadius: '10px',
                      border: '1px solid #E2E8F0',
                    }}
                  >
                    <span style={{ fontSize: '0.78rem', fontWeight: 700, color: '#475569', display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                      <Calendar size={14} color="#059669" /> Month:
                    </span>
                    {monthlyCycles.map((mc) => {
                      const isSel = evalMonth === mc.month;
                      return (
                        <button
                          key={mc.month}
                          type="button"
                          onClick={() => {
                            setEvalMonth(mc.month);
                            setAnswers({});
                            setShowAnswersReview(false);
                          }}
                          style={{
                            padding: '5px 12px',
                            borderRadius: '999px',
                            fontSize: '0.78rem',
                            fontWeight: 700,
                            cursor: 'pointer',
                            border: isSel ? '1.5px solid #1B4332' : '1px solid #CBD5E1',
                            background: isSel ? '#1B4332' : '#FFFFFF',
                            color: isSel ? '#FFFFFF' : '#334155',
                          }}
                        >
                          {formatMonthShort(mc.month)}
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* Sub-view: Already Submitted */}
                {currentPhaseSubmission ? (
                  <div style={{ textAlign: 'center', padding: '1.5rem 0' }}>
                    <div
                      style={{
                        width: 60,
                        height: 60,
                        background: '#D8F3DC',
                        color: '#1B4332',
                        borderRadius: '50%',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        margin: '0 auto 1.25rem',
                      }}
                    >
                      <CheckCircle2 size={34} />
                    </div>
                    <h3 style={{ fontSize: '1.35rem', fontWeight: 800, color: 'var(--pupa-text)', margin: '0 0 0.5rem' }}>
                      {evalPhase.toUpperCase()}-Assessment Completed
                    </h3>
                    <p style={{ color: 'var(--pupa-text-muted)', fontSize: '0.9rem', maxWidth: '520px', margin: '0 auto 1.5rem' }}>
                      Your answers are recorded and locked. Track your progress deltas directly in the Personal Panel.
                    </p>
                    <div style={{ display: 'flex', justifyContent: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        className="pupa-btn-primary"
                        onClick={() => setActiveTab('personal')}
                      >
                        <Compass size={16} /> View Wheel of Life Results
                      </button>
                      <button
                        type="button"
                        className="pupa-phase-pill-btn"
                        onClick={() => setShowAnswersReview(!showAnswersReview)}
                      >
                        {showAnswersReview ? 'Hide Answers' : 'Review Submitted Answers'}
                      </button>
                    </div>

                    {/* Read-Only Review */}
                    {showAnswersReview && (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem', marginTop: '2rem', textAlign: 'left' }}>
                        {Object.keys(wheelOfLifeDimensions).map((dimKey, dimIndex) => {
                          const dim = wheelOfLifeDimensions[dimKey];
                          const questions = wheelOfLifeQuestions.filter((q) => q.dimension === dimKey);
                          const isExpanded = expandedDomainQuestions[dimKey];
                          const displayQuestions = isMobileScreen && !isExpanded ? questions.slice(0, 2) : questions;

                          return (
                            <div key={dimKey} className="pupa-card" style={{ marginBottom: 0 }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '1rem' }}>
                                <div
                                  style={{
                                    width: '28px',
                                    height: '28px',
                                    borderRadius: '6px',
                                    background: dim.color,
                                    color: '#fff',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    fontSize: '0.82rem',
                                    fontWeight: 800,
                                    flexShrink: 0,
                                  }}
                                >
                                  {dimIndex + 1}
                                </div>
                                <div>
                                  <h4 style={{ margin: 0, fontSize: '1.02rem', fontWeight: 700, color: 'var(--pupa-text)' }}>
                                    {dim.name}
                                  </h4>
                                  <p style={{ margin: '0.15rem 0 0 0', fontSize: '0.78rem', color: 'var(--pupa-text-muted)' }}>
                                    {dim.description}
                                  </p>
                                </div>
                              </div>

                              <div style={{ display: 'flex', flexDirection: 'column', gap: isMobileScreen ? '0.5rem' : '0.85rem' }}>
                                {displayQuestions.map((q) => {
                                  const submittedVal = Number(
                                    currentPhaseSubmission.answers?.[q.id] ?? currentPhaseSubmission.answers?.get?.(q.id) ?? 5
                                  );
                                  return (
                                    <div
                                      key={q.id}
                                      style={{
                                        background: isMobileScreen ? 'transparent' : 'var(--pupa-bg)',
                                        padding: isMobileScreen ? '0.65rem 0' : '0.9rem',
                                        borderRadius: isMobileScreen ? 0 : '10px',
                                        border: isMobileScreen ? 'none' : '1px solid var(--pupa-border)',
                                        borderBottom: isMobileScreen ? '1px solid var(--pupa-border)' : '1px solid var(--pupa-border)',
                                      }}
                                    >
                                      <div style={{ fontSize: '0.86rem', fontWeight: 600, color: 'var(--pupa-text)', marginBottom: '0.65rem' }}>
                                        {q.text}
                                      </div>
                                      <div className="pupa-scoring-choice-row">
                                        {wheelOfLifeScoringOptions.map((opt) => (
                                          <div
                                            key={opt.value}
                                            className={`pupa-scoring-choice-btn ${submittedVal === opt.value ? 'active' : ''}`}
                                            style={{ cursor: 'default' }}
                                          >
                                            <span className="pupa-scoring-choice-badge">{opt.value}</span>
                                            <span>{opt.label}</span>
                                          </div>
                                        ))}
                                      </div>
                                    </div>
                                  );
                                })}

                                {isMobileScreen && questions.length > 2 && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setExpandedDomainQuestions((prev) => ({
                                        ...prev,
                                        [dimKey]: !prev[dimKey],
                                      }))
                                    }
                                    style={{
                                      alignSelf: 'flex-start',
                                      background: '#F1F5F9',
                                      border: '1px solid #E2E8F0',
                                      borderRadius: '6px',
                                      padding: '5px 10px',
                                      fontSize: '0.72rem',
                                      fontWeight: 700,
                                      color: '#334155',
                                      cursor: 'pointer',
                                      marginTop: '0.25rem',
                                    }}
                                  >
                                    {isExpanded
                                      ? 'Show only 2 questions'
                                      : `+ Show ${questions.length - 2} more questions (${questions.length} total)`}
                                  </button>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                ) : !currentPhaseStatus.available ? (
                  /* Sub-view: Locked or Draft */
                  <div style={{ textAlign: 'center', padding: '2.5rem 1rem' }}>
                    <div
                      style={{
                        width: 56,
                        height: 56,
                        background: '#FEF3C7',
                        color: '#D97706',
                        borderRadius: '50%',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        margin: '0 auto 1rem',
                      }}
                    >
                      <Lock size={26} />
                    </div>
                    <h3 style={{ fontSize: '1.25rem', fontWeight: 800, color: 'var(--pupa-text)', marginBottom: '0.5rem' }}>
                      {evalPhase.toUpperCase()}-Assessment is Not Open
                    </h3>
                    <p style={{ color: 'var(--pupa-text-muted)', fontSize: '0.88rem', maxWidth: '460px', margin: '0 auto 1.5rem', lineHeight: '1.5' }}>
                      {currentPhaseStatus.reason === 'unpublished'
                        ? 'This assessment is currently in draft mode by your administrator.'
                        : currentPhaseStatus.reason === 'prerequisite_missing'
                          ? 'You must complete the preceding evaluation phase first.'
                          : 'This assessment is restricted to specific role tiers.'}
                    </p>
                    <button
                      type="button"
                      className="pupa-btn-primary"
                      onClick={() => setActiveTab('personal')}
                    >
                      Return to Personal Panel
                    </button>
                  </div>
                ) : (
                  /* Sub-view: Active Questionnaire */
                  <div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
                      {Object.keys(wheelOfLifeDimensions).map((dimKey, dimIndex) => {
                        const dim = wheelOfLifeDimensions[dimKey];
                        const questions = wheelOfLifeQuestions.filter((q) => q.dimension === dimKey);

                        return (
                          <div key={dimKey} className="pupa-card" style={{ marginBottom: 0 }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '1rem' }}>
                              <div
                                style={{
                                  width: '28px',
                                  height: '28px',
                                  borderRadius: '6px',
                                  background: dim.color,
                                  color: '#fff',
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  fontSize: '0.82rem',
                                  fontWeight: 800,
                                  flexShrink: 0,
                                }}
                              >
                                {dimIndex + 1}
                              </div>
                              <div>
                                <h4 style={{ margin: 0, fontSize: '1.02rem', fontWeight: 700, color: 'var(--pupa-text)' }}>
                                  {dim.name}
                                </h4>
                                <p style={{ margin: '0.15rem 0 0 0', fontSize: '0.78rem', color: 'var(--pupa-text-muted)' }}>
                                  {dim.description}
                                </p>
                              </div>
                            </div>

                            <div style={{ display: 'flex', flexDirection: 'column', gap: isMobileScreen ? '0.5rem' : '0.85rem' }}>
                              {questions.map((q) => (
                                <div
                                  key={q.id}
                                  style={{
                                    background: isMobileScreen ? 'transparent' : 'var(--pupa-bg)',
                                    padding: isMobileScreen ? '0.65rem 0' : '0.9rem',
                                    borderRadius: isMobileScreen ? 0 : '10px',
                                    border: isMobileScreen ? 'none' : '1px solid var(--pupa-border)',
                                    borderBottom: isMobileScreen ? '1px solid var(--pupa-border)' : '1px solid var(--pupa-border)',
                                  }}
                                >
                                  <div style={{ fontSize: '0.86rem', fontWeight: 600, color: 'var(--pupa-text)', marginBottom: '0.65rem' }}>
                                    {q.text}
                                  </div>
                                  <div className="pupa-scoring-choice-row">
                                    {wheelOfLifeScoringOptions.map((opt) => {
                                      const isSelected = answers[q.id] === opt.value;
                                      return (
                                        <button
                                          key={opt.value}
                                          type="button"
                                          onClick={() => handleRatingChange(q.id, opt.value)}
                                          className={`pupa-scoring-choice-btn ${isSelected ? 'active' : ''}`}
                                        >
                                          <span className="pupa-scoring-choice-badge">{opt.value}</span>
                                          <span>{opt.label}</span>
                                        </button>
                                      );
                                    })}
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    <div style={{ marginTop: '2rem', textAlign: 'center' }}>
                      <button
                        type="button"
                        className="pupa-btn-primary"
                        style={{ padding: '0.85rem 2rem', fontSize: '0.95rem' }}
                        disabled={submittingEval}
                        onClick={handleSubmitEvaluation}
                      >
                        {submittingEval ? 'Saving...' : 'Submit & Generate Wheel of Life'} <ArrowRight size={18} />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </main>
      </div>

      {/* ── 3. Mobile Fixed Bottom Dock (< 768px) ── */}
      <nav className="pupa-mobile-dock">
        <div className="pupa-dock-inner">
          <button
            type="button"
            className={`pupa-dock-tab ${activeTab === 'home' ? 'active' : ''}`}
            onClick={() => setActiveTab('home')}
          >
            <Home size={20} />
            <span className="pupa-dock-label">Home</span>
            {activeTab === 'home' && <span className="pupa-dock-active-dot" />}
          </button>

          {isGeneralClient ? (
            <>
              <button
                type="button"
                className={`pupa-dock-tab ${activeTab === 'trajectory' ? 'active' : ''}`}
                onClick={() => setActiveTab('trajectory')}
              >
                <TrendingUp size={20} />
                <span className="pupa-dock-label">Daily</span>
                {activeTab === 'trajectory' && <span className="pupa-dock-active-dot" />}
              </button>

              <button
                type="button"
                className={`pupa-dock-tab ${activeTab === 'personal' ? 'active' : ''}`}
                onClick={() => setActiveTab('personal')}
              >
                <Compass size={20} />
                <span className="pupa-dock-label">Wheel</span>
                {activeTab === 'personal' && <span className="pupa-dock-active-dot" />}
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                className={`pupa-dock-tab ${activeTab === 'personal' ? 'active' : ''}`}
                onClick={() => setActiveTab('personal')}
              >
                <Compass size={20} />
                <span className="pupa-dock-label">Personal</span>
                {activeTab === 'personal' && <span className="pupa-dock-active-dot" />}
              </button>

              <button
                type="button"
                className={`pupa-dock-tab ${activeTab === 'group' ? 'active' : ''}`}
                onClick={() => setActiveTab('group')}
              >
                <Users size={20} />
                <span className="pupa-dock-label">Group</span>
                {activeTab === 'group' && <span className="pupa-dock-active-dot" />}
              </button>
            </>
          )}

          <button
            type="button"
            className={`pupa-dock-tab ${activeTab === 'settings' ? 'active' : ''}`}
            onClick={() => setActiveTab('settings')}
          >
            <Settings size={20} />
            <span className="pupa-dock-label">Settings</span>
            {activeTab === 'settings' && <span className="pupa-dock-active-dot" />}
          </button>
        </div>
      </nav>
    </div>
  );
}
