import React, { useState, useEffect } from 'react';
import {
  X,
  Plus,
  Calendar,
  Clock,
  CheckCircle2,
  Users,
  Target,
  Link as LinkIcon,
  Image as ImageIcon,
  FileText,
  Trash2,
  Edit2,
  Layers,
  ArrowRight,
  Shield,
  Sparkles,
  PauseCircle,
  PlayCircle,
  Filter,
  TrendingUp,
  Flame,
  Search,
  Award,
  Activity,
  Camera,
  ChevronLeft,
  ChevronRight,
  Eye,
  Check,
  RotateCw,
  ExternalLink,
  Trophy,
} from 'lucide-react';
import pupaApi from '../services/pupaApi';
import MonthlyGrowthTrajectoryChart from './MonthlyGrowthTrajectoryChart';
import MonthCalendarPicker from './MonthCalendarPicker';
import '../styles/donezo.css';
import '../styles/PupaDashboard.css';

const TIERS = ['Senior managers', 'Managers', 'Team lead', 'Team members'];

const DEFAULT_TASKS_TEMPLATE = [
  {
    title: 'Share Leadership Insight on LinkedIn',
    description: 'Write a brief post about a mindset or leadership takeaway and paste the live post link below.',
    submissionType: 'link',
    placeholder: 'https://www.linkedin.com/posts/...',
    required: true,
  },
  {
    title: 'Daily Accountability Mirror Selfie',
    description: 'Capture and upload your daily morning mirror selfie showing your readiness for the day.',
    submissionType: 'image',
    placeholder: 'Upload photo / selfie',
    required: true,
  },
  {
    title: 'Core Weekly Reflection',
    description: 'Write 3 key habits you stuck to this week and one challenge you successfully overcame.',
    submissionType: 'text',
    placeholder: 'Type your reflection here...',
    required: true,
  },
  {
    title: 'Peer Learning & Contribution',
    description: 'Provide an external resource, article, or video link that inspired your professional focus.',
    submissionType: 'link',
    placeholder: 'https://...',
    required: true,
  },
];

export default function WeeklyTasksAdminManager({ organization, isOpen, onClose, readOnly = false }) {
  const currentUser = JSON.parse(localStorage.getItem('user') || '{}');
  const isSpectator = readOnly || currentUser?.role === 'spectator' || Boolean(currentUser?.isSpectator);

  const [selectedTier, setSelectedTier] = useState('Team members');
  const [subTab, setSubTab] = useState('trajectory'); // 'trajectory' | 'framework' | 'dailylog' | 'current' | 'history' | 'subgroups'
  const [loading, setLoading] = useState(false);
  const [taskSets, setTaskSets] = useState([]);
  const [subGroups, setSubGroups] = useState([]);
  const [tierEmployees, setTierEmployees] = useState([]);

  // Daily Task Program Status (Start / Freeze)
  const [programStatus, setProgramStatus] = useState('active'); // 'not_started' | 'active' | 'frozen'
  const [programStats, setProgramStats] = useState(null);
  const [programActionLoading, setProgramActionLoading] = useState(false);
  const [requireImageProof, setRequireImageProof] = useState(true);

  // Dynamic Trajectory Filters State
  const [filterMonth, setFilterMonth] = useState(new Date().toISOString().slice(0, 7)); // "YYYY-MM"
  const [filterTier, setFilterTier] = useState('all');
  const [filterSubGroup, setFilterSubGroup] = useState('all');
  const [filterDomain, setFilterDomain] = useState('all');
  const [filterEmployeeId, setFilterEmployeeId] = useState('all');
  const [trajectoryData, setTrajectoryData] = useState(null);
  const [trajectoryLoading, setTrajectoryLoading] = useState(false);

  // Daily Submissions State
  const [dailyDate, setDailyDate] = useState(new Date().toISOString().split('T')[0]);
  const [dailyData, setDailyData] = useState([]);
  const [dailyLoading, setDailyLoading] = useState(false);
  const [dailySearch, setDailySearch] = useState('');
  const [dailyPage, setDailyPage] = useState(1);
  const [dailyLimit, setDailyLimit] = useState(20);
  const [dailyTotal, setDailyTotal] = useState(0);
  const [dailyTotalPages, setDailyTotalPages] = useState(1);
  const [dailySubGroup, setDailySubGroup] = useState('all');
  const [selectedSubmissionModal, setSelectedSubmissionModal] = useState(null);

  // Create / Edit Sprint Form State
  const [isCreating, setIsCreating] = useState(false);
  const [sprintTitle, setSprintTitle] = useState('');
  const [weekNumber, setWeekNumber] = useState(1);
  const [durationDays, setDurationDays] = useState(7);
  const [tasks, setTasks] = useState(DEFAULT_TASKS_TEMPLATE);
  const [submittingSprint, setSubmittingSprint] = useState(false);
  const [sprintMsg, setSprintMsg] = useState(null);

  // Sub-group Creation State
  const [newSubGroupName, setNewSubGroupName] = useState('');
  const [newSubGroupDesc, setNewSubGroupDesc] = useState('');
  const [creatingSubGroup, setCreatingSubGroup] = useState(false);

  // Historical Completions Modal State
  const [completionsSprint, setCompletionsSprint] = useState(null);
  const [completionsFilterTaskIndex, setCompletionsFilterTaskIndex] = useState('all');
  const [completionsSearchMember, setCompletionsSearchMember] = useState('');
  const [completionsDateFrom, setCompletionsDateFrom] = useState('');
  const [completionsDateTo, setCompletionsDateTo] = useState('');
  const [completionsData, setCompletionsData] = useState([]);
  const [completionsPagination, setCompletionsPagination] = useState({ total: 0, page: 1, limit: 10, totalPages: 1 });
  const [completionsLoading, setCompletionsLoading] = useState(false);
  const [previewImage, setPreviewImage] = useState(null);

  // Leaderboard State
  const [leaderboardData, setLeaderboardData] = useState({
    allTierMembers: [],
    inGroupMembers: [],
    subGroupStandings: [],
    availableSubGroups: [],
    activeSubGroup: null,
    totalTierMembersCount: 0,
    activeMembersCount: 0,
  });
  const [leaderboardLoading, setLeaderboardLoading] = useState(false);
  const [leaderboardTab, setLeaderboardTab] = useState('squad'); // 'squad' | 'all' | 'groups'
  const [leaderboardMetric, setLeaderboardMetric] = useState('active'); // 'active' | 'max'
  const [leaderboardSelectedSubGroup, setLeaderboardSelectedSubGroup] = useState('');
  const [leaderboardSearch, setLeaderboardSearch] = useState('');

  const [availableTiers, setAvailableTiers] = useState(TIERS);

  useEffect(() => {
    if (organization?._id) {
      pupaApi
        .getOrganizationTiers(organization._id)
        .then((res) => {
          if (res.data?.success && Array.isArray(res.data.tiers)) {
            setAvailableTiers(res.data.tiers);
          }
        })
        .catch((e) => console.error('Error loading tiers for weekly tasks manager:', e));
    }
  }, [organization?._id]);

  // Environment Scope & Leaderboard Settings derived from organization / backend
  const scopeMode = organization?.environmentScope?.mode || leaderboardData?.environmentScope?.mode || 'within';
  const selectiveClusters = organization?.environmentScope?.selectiveClusters || leaderboardData?.environmentScope?.selectiveClusters || [];
  const leaderboardTimeframe = organization?.leaderboardConfig?.timeframe || leaderboardData?.leaderboardConfig?.timeframe || 'all_time';

  const timeframeLabel = (() => {
    switch (leaderboardTimeframe) {
      case 'weekly': return 'Weekly Sprint';
      case '21_days': return '21-Day Habit Cycle';
      case '30_days': return '30-Day Monthly Window';
      case 'custom_date': return 'Custom Admin Window';
      case 'all_time':
      default: return 'All-Time';
    }
  })();

  const tierScopeOptions = [];
  if (scopeMode === 'across_all') {
    tierScopeOptions.push({
      id: 'all',
      label: 'All Divisions (Org-Wide)',
      badge: 'Unified',
    });
  } else if (scopeMode === 'selective' && selectiveClusters.length > 0) {
    selectiveClusters
      .filter((cl) => cl.clusterName?.trim() && Array.isArray(cl.tiers) && cl.tiers.length > 0)
      .forEach((cl) => {
        tierScopeOptions.push({
          id: (cl.tiers || []).join(','),
          label: `Cluster: ${cl.clusterName}`,
          badge: `${(cl.tiers || []).length} Tiers`,
        });
      });
  }
  availableTiers.forEach((t) => {
    tierScopeOptions.push({
      id: t,
      label: t,
    });
  });

  useEffect(() => {
    if (organization?.environmentScope?.mode === 'across_all') {
      setSelectedTier('all');
    }
  }, [organization?._id, organization?.environmentScope?.mode]);

  const loadAdminLeaderboard = async (
    tierOverride = selectedTier,
    subGroupOverride = leaderboardSelectedSubGroup
  ) => {
    if (!organization?._id) return;
    try {
      setLeaderboardLoading(true);
      const params = {
        tier: tierOverride,
        subGroup: subGroupOverride && subGroupOverride !== 'all' ? subGroupOverride : undefined,
      };
      const res = await pupaApi.getAdminLeaderboard(organization._id, params);
      if (res.data?.success) {
        setLeaderboardData(res.data);
        if (!leaderboardSelectedSubGroup && res.data.activeSubGroup) {
          setLeaderboardSelectedSubGroup(res.data.activeSubGroup);
        }
      }
    } catch (err) {
      console.error('Error loading admin leaderboard:', err);
    } finally {
      setLeaderboardLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen && organization?._id) {
      loadData();
      loadProgramStatus();
      loadTrajectory();
      setDailyPage(1);
      loadDailySubmissions(1, selectedTier, dailySubGroup, dailySearch);
      loadAdminLeaderboard(selectedTier, leaderboardSelectedSubGroup);
    }
  }, [isOpen, organization?._id, selectedTier]);

  useEffect(() => {
    if (isOpen && organization?._id && subTab === 'leaderboard') {
      loadAdminLeaderboard(selectedTier, leaderboardSelectedSubGroup);
    }
  }, [isOpen, organization?._id, selectedTier, leaderboardSelectedSubGroup, subTab]);

  useEffect(() => {
    if (isOpen && organization?._id) {
      loadTrajectory();
    }
  }, [filterMonth, filterTier, filterSubGroup, filterDomain, filterEmployeeId]);

  useEffect(() => {
    if (isOpen && organization?._id && subTab === 'dailylog') {
      const timer = setTimeout(() => {
        setDailyPage(1);
        loadDailySubmissions(1, selectedTier, dailySubGroup, dailySearch);
      }, 300);
      return () => clearTimeout(timer);
    }
  }, [dailyDate, dailySearch, dailySubGroup]);

  const loadProgramStatus = async () => {
    if (!organization?._id) return;
    try {
      const res = await pupaApi.getDailyTaskProgramStatus(organization._id);
      if (res.data?.success) {
        setProgramStatus(res.data.programStatus || 'active');
        setProgramStats(res.data.stats || null);
        setRequireImageProof(res.data.requireImageProof !== false);
      }
    } catch (err) {
      console.error('Error loading program status:', err);
    }
  };

  const handleToggleProgram = async (action) => {
    if (!organization?._id) return;
    try {
      setProgramActionLoading(true);
      const res = await pupaApi.toggleDailyTaskProgramStatus({
        organizationId: organization._id,
        action,
      });
      if (res.data?.success) {
        setProgramStatus(res.data.program?.status || 'active');
        await loadProgramStatus();
      }
    } catch (err) {
      console.error('Error toggling program status:', err);
    } finally {
      setProgramActionLoading(false);
    }
  };

  const handleToggleImageProof = async () => {
    if (!organization?._id) return;
    try {
      setProgramActionLoading(true);
      const nextVal = !requireImageProof;
      const res = await pupaApi.toggleDailyTaskProgramStatus({
        organizationId: organization._id,
        requireImageProof: nextVal,
      });
      if (res.data?.success) {
        setRequireImageProof(res.data.program?.requireImageProof !== false);
      }
    } catch (err) {
      console.error('Error toggling image proof requirement:', err);
    } finally {
      setProgramActionLoading(false);
    }
  };

  const loadTrajectory = async () => {
    if (!organization?._id) return;
    try {
      setTrajectoryLoading(true);
      const params = {
        month: filterMonth,
        tier: filterTier !== 'all' ? filterTier : undefined,
        subGroup: filterSubGroup !== 'all' ? filterSubGroup : undefined,
        domain: filterDomain !== 'all' ? filterDomain : undefined,
        employeeId: filterEmployeeId !== 'all' ? filterEmployeeId : undefined,
      };
      const res = await pupaApi.getAdminMonthlyTrajectory(organization._id, params);
      if (res.data?.success) {
        setTrajectoryData(res.data.trajectory || res.data);
      }
    } catch (err) {
      console.error('Error loading monthly trajectory:', err);
    } finally {
      setTrajectoryLoading(false);
    }
  };

  const loadDailySubmissions = async (
    pageToLoad = dailyPage,
    tierOverride = selectedTier,
    subGroupOverride = dailySubGroup,
    searchOverride = dailySearch
  ) => {
    if (!organization?._id) return;
    try {
      setDailyLoading(true);
      const s = searchOverride !== undefined ? searchOverride : dailySearch;
      const t = tierOverride !== undefined ? tierOverride : selectedTier;
      const sg = subGroupOverride !== undefined ? subGroupOverride : dailySubGroup;
      const params = {
        dateStr: dailyDate,
        search: s?.trim() ? s.trim() : undefined,
        tier: t && t !== 'all' ? t : undefined,
        subGroup: sg && sg !== 'all' ? sg : undefined,
        page: pageToLoad,
        limit: dailyLimit,
      };
      const res = await pupaApi.getAdminDailySubmissions(organization._id, params);
      if (res.data?.success) {
        setDailyData(res.data.submissions || []);
        setDailyTotal(res.data.total || 0);
        setDailyTotalPages(res.data.totalPages || 1);
        setDailyPage(res.data.page || pageToLoad);
      }
    } catch (err) {
      console.error('Error loading daily submissions:', err);
    } finally {
      setDailyLoading(false);
    }
  };

  const handleDailyPageChange = (newPage) => {
    if (newPage >= 1 && newPage <= dailyTotalPages && newPage !== dailyPage) {
      setDailyPage(newPage);
      loadDailySubmissions(newPage, selectedTier, dailySubGroup, dailySearch);
    }
  };

  const loadData = async () => {
    if (!organization?._id) return;
    setLoading(true);
    setSprintMsg(null);
    try {
      // 1. Load weekly task sets for this org & tier
      const setsRes = await pupaApi.getWeeklyTaskSets(organization._id, selectedTier);
      if (setsRes.data?.success) {
        setTaskSets(setsRes.data.taskSets || []);
        // Set next week number
        const nextNum = (setsRes.data.taskSets?.[0]?.weekNumber || 0) + 1;
        setWeekNumber(nextNum);
        setSprintTitle(`Week ${nextNum}: Focus & Transformation Sprint`);
      }

      // 2. Load sub-groups
      const sgRes = await pupaApi.getSubGroups(organization._id, selectedTier);
      if (sgRes.data?.success) {
        setSubGroups(sgRes.data.subGroups || []);
      }

      // 3. Load employees in this tier
      const empRes = await pupaApi.getEmployees({
        organizationId: organization._id,
        division: selectedTier,
      });
      if (empRes.data?.success) {
        setTierEmployees(empRes.data.employees || []);
      }
    } catch (err) {
      console.error('Error loading weekly tasks admin data:', err);
    } finally {
      setLoading(false);
    }
  };

  const loadCompletions = async (
    sprintId,
    page = 1,
    taskIndex = completionsFilterTaskIndex,
    search = completionsSearchMember,
    dateFrom = completionsDateFrom,
    dateTo = completionsDateTo
  ) => {
    if (!sprintId) return;
    try {
      setCompletionsLoading(true);
      const params = { page, limit: 10 };
      if (taskIndex !== 'all') params.taskIndex = taskIndex;
      if (search && search.trim()) params.search = search.trim();
      if (dateFrom) params.dateFrom = dateFrom;
      if (dateTo) params.dateTo = dateTo;

      const res = await pupaApi.getTaskSetCompletions(sprintId, params);
      if (res.data?.success) {
        setCompletionsData(res.data.submissions || []);
        setCompletionsPagination(res.data.pagination || { total: 0, page: 1, limit: 10, totalPages: 1 });
      }
    } catch (err) {
      console.error('Error loading task completions:', err);
    } finally {
      setCompletionsLoading(false);
    }
  };

  const handleOpenCompletions = (sprint, initialTaskIndex = 'all') => {
    setCompletionsSprint(sprint);
    setCompletionsFilterTaskIndex(initialTaskIndex);
    setCompletionsSearchMember('');
    setCompletionsDateFrom('');
    setCompletionsDateTo('');
    loadCompletions(sprint._id, 1, initialTaskIndex, '', '', '');
  };

  if (!isOpen || !organization) return null;

  const activeSprint = taskSets.find((s) => s.isActive);

  // Handle task field change in form
  const handleTaskChange = (index, field, value) => {
    const updated = [...tasks];
    updated[index] = { ...updated[index], [field]: value };
    setTasks(updated);
  };

  // Submit new sprint
  const handleCreateSprint = async (e) => {
    e.preventDefault();
    if (!sprintTitle.trim()) {
      setSprintMsg({ type: 'error', text: 'Please provide a title for this sprint.' });
      return;
    }

    setSubmittingSprint(true);
    setSprintMsg(null);

    try {
      const payload = {
        organizationId: organization._id,
        tier: selectedTier,
        weekNumber,
        title: sprintTitle.trim(),
        durationDays: Number(durationDays) || 7,
        tasks,
      };

      const res = await pupaApi.createWeeklyTaskSet(payload);
      if (res.data?.success) {
        setSprintMsg({ type: 'success', text: `Weekly 4-task sprint published for ${selectedTier}!` });
        setIsCreating(false);
        await loadData();
      }
    } catch (err) {
      setSprintMsg({
        type: 'error',
        text: err.response?.data?.message || 'Failed to publish sprint',
      });
    } finally {
      setSubmittingSprint(false);
    }
  };

  // Delete task set
  const handleDeleteTaskSet = async (id) => {
    if (!window.confirm('Are you sure you want to delete this sprint? All employee submissions for it will also be deleted.')) {
      return;
    }
    try {
      await pupaApi.deleteWeeklyTaskSet(id);
      await loadData();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to delete sprint');
    }
  };

  // Create Sub-group
  const handleCreateSubGroup = async (e) => {
    e.preventDefault();
    if (!newSubGroupName.trim()) return;

    setCreatingSubGroup(true);
    try {
      const res = await pupaApi.createSubGroup({
        organizationId: organization._id,
        tier: selectedTier,
        name: newSubGroupName.trim(),
        description: newSubGroupDesc.trim(),
      });
      if (res.data?.success) {
        setNewSubGroupName('');
        setNewSubGroupDesc('');
        await loadData();
      }
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to create sub-group');
    } finally {
      setCreatingSubGroup(false);
    }
  };

  // Delete Sub-group
  const handleDeleteSubGroup = async (id) => {
    if (!window.confirm('Delete this sub-group? Members assigned to it will become unassigned.')) return;
    try {
      await pupaApi.deleteSubGroup(id);
      await loadData();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to delete sub-group');
    }
  };

  // Assign Employee to Sub-group
  const handleAssignSubGroup = async (empId, subGroupName) => {
    try {
      await pupaApi.assignEmployeeSubGroup(empId, subGroupName);
      setTierEmployees((prev) =>
        prev.map((emp) => (emp._id === empId ? { ...emp, subGroup: subGroupName || null } : emp))
      );
    } catch (err) {
      alert('Failed to update employee sub-group');
    }
  };

  return (
    <div className="dm-overlay" onClick={onClose} style={{ zIndex: 1200 }}>
      <div
        className="dm-panel"
        onClick={(e) => e.stopPropagation()}
        style={{ width: '92%', maxWidth: '1080px', padding: '0', display: 'flex', flexDirection: 'column' }}
      >
        {/* Modal Header */}
        <div
          style={{
            padding: '1.5rem 2rem',
            background: 'linear-gradient(135deg, #1B4332 0%, #2D6A4F 100%)',
            color: '#FFFFFF',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
              <span
                style={{
                  background: 'rgba(255,255,255,0.2)',
                  padding: '3px 10px',
                  borderRadius: '9999px',
                  fontSize: '0.78rem',
                  fontWeight: 700,
                  letterSpacing: '0.5px',
                }}
              >
                {organization.code}
              </span>
              <h2 style={{ margin: 0, fontSize: '1.35rem', fontWeight: 800 }}>
                Fixed 4-Domain Transformation & Performance
              </h2>

              {/* Status Pill */}
              {programStatus === 'active' && (
                <span style={{ background: '#10B981', color: '#FFFFFF', padding: '3px 10px', borderRadius: '999px', fontSize: '0.72rem', fontWeight: 800 }}>
                  ● PROGRAM ACTIVE
                </span>
              )}
              {programStatus === 'frozen' && (
                <span style={{ background: '#3B82F6', color: '#FFFFFF', padding: '3px 10px', borderRadius: '999px', fontSize: '0.72rem', fontWeight: 800 }}>
                  ⏸️ PROGRAM FROZEN
                </span>
              )}
              {programStatus === 'not_started' && (
                <span style={{ background: '#F59E0B', color: '#FFFFFF', padding: '3px 10px', borderRadius: '999px', fontSize: '0.72rem', fontWeight: 800 }}>
                  ⚪ NOT STARTED
                </span>
              )}
            </div>
            <p style={{ margin: '0.35rem 0 0 0', fontSize: '0.86rem', color: '#D8F3DC' }}>
              Fixed 4-domain daily checklist, monthly growth trajectories, and habit compliance for {organization.name}
            </p>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            {/* Start / Freeze Action Button */}
            {!isSpectator && programStatus === 'active' && (
              <button
                type="button"
                onClick={() => handleToggleProgram('freeze')}
                disabled={programActionLoading}
                style={{
                  background: 'rgba(255,255,255,0.18)',
                  border: '1px solid rgba(255,255,255,0.3)',
                  color: '#FFFFFF',
                  padding: '7px 14px',
                  borderRadius: '999px',
                  fontWeight: 700,
                  fontSize: '0.8rem',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                }}
              >
                <PauseCircle size={15} />
                <span>{programActionLoading ? 'Updating...' : 'Freeze Program'}</span>
              </button>
            )}

            {!isSpectator && programStatus === 'frozen' && (
              <button
                type="button"
                onClick={() => handleToggleProgram('resume')}
                disabled={programActionLoading}
                style={{
                  background: '#10B981',
                  border: 'none',
                  color: '#FFFFFF',
                  padding: '7px 14px',
                  borderRadius: '999px',
                  fontWeight: 700,
                  fontSize: '0.8rem',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                }}
              >
                <PlayCircle size={15} />
                <span>{programActionLoading ? 'Updating...' : 'Resume Program'}</span>
              </button>
            )}

            {!isSpectator && programStatus === 'not_started' && (
              <button
                type="button"
                onClick={() => handleToggleProgram('start')}
                disabled={programActionLoading}
                style={{
                  background: '#10B981',
                  border: 'none',
                  color: '#FFFFFF',
                  padding: '7px 14px',
                  borderRadius: '999px',
                  fontWeight: 700,
                  fontSize: '0.8rem',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                }}
              >
                <PlayCircle size={15} />
                <span>{programActionLoading ? 'Starting...' : 'Start Program'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={onClose}
              style={{
                background: 'rgba(255,255,255,0.15)',
                border: 'none',
                color: '#FFFFFF',
                width: '36px',
                height: '36px',
                borderRadius: '50%',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
              }}
            >
              <X size={20} />
            </button>
          </div>
        </div>

        {/* Environment Scope & Corporate Tier Selector Tabs */}
        <div
          style={{
            padding: '1rem 2rem 0.5rem',
            background: '#F9FAFB',
            borderBottom: '1px solid #E5E7EB',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.65rem',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
            <span style={{ fontSize: '0.78rem', fontWeight: 700, color: '#6B7280', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
              Environment Scope & Division Filter
            </span>
            <span style={{
              padding: '3px 10px',
              borderRadius: '999px',
              fontSize: '0.74rem',
              fontWeight: 700,
              background: scopeMode === 'across_all' ? '#EFF6FF' : scopeMode === 'selective' ? '#F5F3FF' : '#ECFDF5',
              color: scopeMode === 'across_all' ? '#1D4ED8' : scopeMode === 'selective' ? '#6D28D9' : '#065F46',
              border: `1px solid ${scopeMode === 'across_all' ? '#BFDBFE' : scopeMode === 'selective' ? '#DDD6FE' : '#A7F3D0'}`,
              display: 'inline-flex',
              alignItems: 'center',
              gap: '5px'
            }}>
              <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: 'currentColor' }} />
              {scopeMode === 'across_all' ? 'Scope: Across All Environments' : scopeMode === 'selective' ? `Scope: Selective Clusters (${selectiveClusters.length})` : 'Scope: Within Environment (Default)'}
            </span>
          </div>

          <div style={{ display: 'flex', gap: '0.65rem', flexWrap: 'wrap', alignItems: 'center' }}>
            {tierScopeOptions.map((opt) => {
              const isSelected = selectedTier === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    setSelectedTier(opt.id);
                    setIsCreating(false);
                  }}
                  style={{
                    padding: '0.55rem 1.25rem',
                    borderRadius: '9999px',
                    border: isSelected ? '2px solid #1B4332' : '1px solid #D1D5DB',
                    background: isSelected ? '#1B4332' : '#FFFFFF',
                    color: isSelected ? '#FFFFFF' : '#374151',
                    fontWeight: 700,
                    fontSize: '0.86rem',
                    cursor: 'pointer',
                    transition: 'all 0.2s ease',
                    boxShadow: isSelected ? '0 2px 8px rgba(27,67,50,0.2)' : 'none',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                  }}
                >
                  <span>{opt.label}</span>
                  {opt.badge && (
                    <span style={{
                      fontSize: '0.7rem',
                      padding: '1px 6px',
                      borderRadius: '99px',
                      background: isSelected ? 'rgba(255,255,255,0.25)' : '#E5E7EB',
                      color: isSelected ? '#FFFFFF' : '#4B5563',
                      fontWeight: 700,
                    }}>
                      {opt.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Sub-Tabs: Current Sprint | Sprint History | Sub-Groups */}
        <div
          style={{
            padding: '0.5rem 2rem',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            borderBottom: '1px solid #E5E7EB',
            background: '#FFFFFF',
            flexWrap: 'wrap',
            gap: '0.5rem',
          }}
        >
          <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap' }}>
            <button
              type="button"
              onClick={() => {
                setSubTab('trajectory');
                setIsCreating(false);
              }}
              style={{
                padding: '0.5rem 0',
                border: 'none',
                background: 'none',
                borderBottom: subTab === 'trajectory' ? '2.5px solid #1B4332' : '2.5px solid transparent',
                color: subTab === 'trajectory' ? '#1B4332' : '#6B7280',
                fontWeight: 700,
                fontSize: '0.88rem',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '5px',
              }}
            >
              <TrendingUp size={15} /> Monthly Growth Trajectory
            </button>
            <button
              type="button"
              onClick={() => {
                setSubTab('framework');
                setIsCreating(false);
              }}
              style={{
                padding: '0.5rem 0',
                border: 'none',
                background: 'none',
                borderBottom: subTab === 'framework' ? '2.5px solid #1B4332' : '2.5px solid transparent',
                color: subTab === 'framework' ? '#1B4332' : '#6B7280',
                fontWeight: 700,
                fontSize: '0.88rem',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '5px',
              }}
            >
              <Layers size={15} /> Fixed 4 Domains
            </button>
            <button
              type="button"
              onClick={() => {
                setSubTab('dailylog');
                setIsCreating(false);
              }}
              style={{
                padding: '0.5rem 0',
                border: 'none',
                background: 'none',
                borderBottom: subTab === 'dailylog' ? '2.5px solid #1B4332' : '2.5px solid transparent',
                color: subTab === 'dailylog' ? '#1B4332' : '#6B7280',
                fontWeight: 700,
                fontSize: '0.88rem',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '5px',
              }}
            >
              <Calendar size={15} /> Daily Compliance Log
            </button>
            <button
              type="button"
              onClick={() => {
                setSubTab('subgroups');
                setIsCreating(false);
              }}
              style={{
                padding: '0.5rem 0',
                border: 'none',
                background: 'none',
                borderBottom: subTab === 'subgroups' ? '2.5px solid #1B4332' : '2.5px solid transparent',
                color: subTab === 'subgroups' ? '#1B4332' : '#6B7280',
                fontWeight: 700,
                fontSize: '0.88rem',
                cursor: 'pointer',
              }}
            >
              Sub-Groups & Cohorts ({subGroups.length})
            </button>
            <button
              type="button"
              onClick={() => {
                setSubTab('leaderboard');
                setIsCreating(false);
              }}
              style={{
                padding: '0.5rem 0',
                border: 'none',
                background: 'none',
                borderBottom: subTab === 'leaderboard' ? '2.5px solid #1B4332' : '2.5px solid transparent',
                color: subTab === 'leaderboard' ? '#1B4332' : '#6B7280',
                fontWeight: 700,
                fontSize: '0.88rem',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '5px',
              }}
            >
              <Trophy size={15} color={subTab === 'leaderboard' ? '#1B4332' : '#6B7280'} /> Streak Leaderboard
            </button>
          </div>

          {!isCreating && subTab === 'current' && (
            <button
              type="button"
              className="donezo-btn-primary"
              onClick={() => setIsCreating(true)}
              style={{ padding: '0.45rem 1rem', fontSize: '0.82rem', display: 'flex', alignItems: 'center', gap: '0.35rem' }}
            >
              <Plus size={16} /> Publish New Weekly Sprint
            </button>
          )}
        </div>

        {/* Body Content */}
        <div style={{ padding: '1.5rem 2rem', overflowY: 'auto', maxHeight: '65vh' }}>
          {sprintMsg && (
            <div
              style={{
                padding: '0.75rem 1rem',
                borderRadius: '8px',
                marginBottom: '1rem',
                fontSize: '0.85rem',
                fontWeight: 600,
                background: sprintMsg.type === 'success' ? '#D1FAE5' : '#FEE2E2',
                color: sprintMsg.type === 'success' ? '#065F46' : '#991B1B',
              }}
            >
              {sprintMsg.text}
            </div>
          )}

          {/* TAB 0: MONTHLY GROWTH TRAJECTORY WITH DYNAMIC FILTERS */}
          {subTab === 'trajectory' && (
            <div>
              {/* Dynamic Filter Toolbar */}
              <div
                style={{
                  background: '#F9FAFB',
                  border: '1px solid #E5E7EB',
                  borderRadius: '14px',
                  padding: '1.25rem',
                  marginBottom: '1.5rem',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '0.85rem' }}>
                  <Filter size={18} color="#1B4332" />
                  <span style={{ fontWeight: 800, fontSize: '0.92rem', color: '#111827' }}>
                    Dynamic Growth Filters
                  </span>
                  <span style={{ fontSize: '0.75rem', color: '#6B7280' }}>
                    (Filter organization, squads, tiers, and individual employees in real-time)
                  </span>
                </div>

                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))',
                    gap: '12px',
                  }}
                >
                  {/* Filter 1: Month */}
                  <div>
                    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: '#374151', marginBottom: '4px' }}>
                      Month
                    </label>
                    <MonthCalendarPicker
                      value={filterMonth}
                      onChange={(val) => setFilterMonth(val)}
                      label=""
                      style={{ width: '100%' }}
                    />
                  </div>

                  {/* Filter 2: Tier */}
                  <div>
                    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: '#374151', marginBottom: '4px' }}>
                      Corporate Division / Tier
                    </label>
                    <select
                      value={filterTier}
                      onChange={(e) => setFilterTier(e.target.value)}
                      style={{
                        width: '100%',
                        padding: '7px 10px',
                        borderRadius: '8px',
                        border: '1px solid #D1D5DB',
                        fontSize: '0.82rem',
                        fontWeight: 600,
                        background: '#FFFFFF',
                      }}
                    >
                      <option value="all">All Tiers Combined</option>
                      {availableTiers.map((t) => (
                        <option key={t} value={t}>{t}</option>
                      ))}
                    </select>
                  </div>

                  {/* Filter 3: Squad / SubGroup */}
                  <div>
                    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: '#374151', marginBottom: '4px' }}>
                      Squad / Sub-Group
                    </label>
                    <select
                      value={filterSubGroup}
                      onChange={(e) => setFilterSubGroup(e.target.value)}
                      style={{
                        width: '100%',
                        padding: '7px 10px',
                        borderRadius: '8px',
                        border: '1px solid #D1D5DB',
                        fontSize: '0.82rem',
                        fontWeight: 600,
                        background: '#FFFFFF',
                      }}
                    >
                      <option value="all">All Squads &amp; Groups</option>
                      {subGroups.map((sg) => (
                        <option key={sg._id || sg.name} value={sg.name}>{sg.name}</option>
                      ))}
                    </select>
                  </div>

                  {/* Filter 4: Domain */}
                  <div>
                    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: '#374151', marginBottom: '4px' }}>
                      Domain Focus
                    </label>
                    <select
                      value={filterDomain}
                      onChange={(e) => setFilterDomain(e.target.value)}
                      style={{
                        width: '100%',
                        padding: '7px 10px',
                        borderRadius: '8px',
                        border: '1px solid #D1D5DB',
                        fontSize: '0.82rem',
                        fontWeight: 600,
                        background: '#FFFFFF',
                      }}
                    >
                      <option value="all">All 4 Domains (Max 7 pts)</option>
                      <option value="personal">Personal Domain (Max 3 pts)</option>
                      <option value="professional">Professional Domain (Max 2 pts)</option>
                      <option value="financial">Financial Domain (Max 1 pt)</option>
                      <option value="habitTime">Habit / Time Domain (Max 1 pt)</option>
                    </select>
                  </div>

                  {/* Filter 5: Individual Employee Drilldown */}
                  <div>
                    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: '#374151', marginBottom: '4px' }}>
                      Individual Employee
                    </label>
                    <select
                      value={filterEmployeeId}
                      onChange={(e) => setFilterEmployeeId(e.target.value)}
                      style={{
                        width: '100%',
                        padding: '7px 10px',
                        borderRadius: '8px',
                        border: '1px solid #D1D5DB',
                        fontSize: '0.82rem',
                        fontWeight: 600,
                        background: '#FFFFFF',
                      }}
                    >
                      <option value="all">Entire Selected Cohort</option>
                      {tierEmployees.map((emp) => (
                        <option key={emp._id} value={emp._id}>
                          {emp.firstName} {emp.lastName} ({emp.division})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              {/* Monthly Trajectory Chart Component */}
              <MonthlyGrowthTrajectoryChart
                trajectoryData={trajectoryData}
                selectedDomain={filterDomain}
                isLoading={trajectoryLoading}
                title={`Monthly Trajectory: ${filterTier === 'all' ? 'All Divisions' : filterTier} • ${filterSubGroup === 'all' ? 'All Squads' : filterSubGroup}`}
              />

              {/* Squad Comparison Rankings */}
              {trajectoryData?.squadRankings && trajectoryData.squadRankings.length > 0 && (
                <div style={{ marginTop: '1.5rem', background: '#FFFFFF', border: '1px solid #E5E7EB', borderRadius: '14px', padding: '1.25rem' }}>
                  <h4 style={{ margin: '0 0 1rem', fontSize: '0.95rem', fontWeight: 800, color: '#111827', display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <Users size={18} color="#1B4332" /> Squad &amp; Cohort Comparison Matrix
                  </h4>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '12px' }}>
                    {trajectoryData.squadRankings.map((sq, idx) => (
                      <div
                        key={sq.name || idx}
                        style={{
                          border: '1px solid #E5E7EB',
                          borderRadius: '12px',
                          padding: '12px 14px',
                          background: idx === 0 ? '#F0FDF4' : '#FAFAFA',
                          borderLeft: idx === 0 ? '4px solid #10B981' : '1px solid #E5E7EB',
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <span style={{ fontWeight: 800, fontSize: '0.9rem', color: '#111827' }}>
                            {idx === 0 && '🏆 '} {sq.name}
                          </span>
                          <span style={{ fontSize: '0.75rem', fontWeight: 800, color: '#166534', background: '#DCFCE7', padding: '2px 8px', borderRadius: '999px' }}>
                            Rank #{idx + 1}
                          </span>
                        </div>
                        <div style={{ marginTop: '8px', display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem', color: '#4B5563' }}>
                          <span>Avg Points:</span>
                          <strong style={{ color: '#111827' }}>{sq.avgPointsPerSubmission} / 8 pts</strong>
                        </div>
                        <div style={{ marginTop: '4px', display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem', color: '#4B5563' }}>
                          <span>Total Submissions:</span>
                          <strong>{sq.submissionsCount}</strong>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 1: FIXED 4-DOMAIN FRAMEWORK */}
          {subTab === 'framework' && (
            <div>
              <div
                style={{
                  background: '#F0FDF4',
                  border: '1px solid #BBF7D0',
                  borderRadius: '12px',
                  padding: '1.25rem',
                  marginBottom: '1.5rem',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#166534', marginBottom: '6px' }}>
                  <Sparkles size={20} />
                  <h4 style={{ margin: 0, fontSize: '1rem', fontWeight: 800 }}>
                    Standard Fixed 4-Domain Framework (Auto-Enrolled)
                  </h4>
                </div>
                <p style={{ margin: 0, fontSize: '0.84rem', color: '#15803D', lineHeight: 1.5 }}>
                  This program is permanent and applies automatically whenever an employee is added to {organization.name}. Weekly sprints no longer need to be manually published. Employees submit their daily custom checklist every calendar day, earning up to <strong>8 points daily</strong>. Missing an active calendar day ends the active streak.
                </p>
              </div>

              {/* Image Proof Requirement Toggle Switch */}
              <div
                style={{
                  background: '#FFFFFF',
                  border: '1px solid #E5E7EB',
                  borderRadius: '12px',
                  padding: '1.1rem 1.25rem',
                  marginBottom: '1.5rem',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: '12px',
                }}
              >
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <Camera size={18} color="#059669" />
                    <span style={{ fontSize: '0.92rem', fontWeight: 700, color: '#111827' }}>
                      Require Image Proof for Daily Submissions
                    </span>
                    <span
                      style={{
                        fontSize: '0.72rem',
                        fontWeight: 700,
                        padding: '2px 8px',
                        borderRadius: '999px',
                        background: requireImageProof ? '#ECFDF5' : '#F3F4F6',
                        color: requireImageProof ? '#065F46' : '#6B7280',
                        border: `1px solid ${requireImageProof ? '#A7F3D0' : '#E5E7EB'}`,
                      }}
                    >
                      {requireImageProof ? 'Mandatory' : 'Optional'}
                    </span>
                  </div>
                  <p style={{ margin: '4px 0 0 0', fontSize: '0.8rem', color: '#6B7280' }}>
                    {requireImageProof
                      ? 'Employees must upload at least one image proof for each completed domain before submitting.'
                      : 'Employees can submit daily checklists without uploading photos.'}
                  </p>
                </div>

                {!isSpectator && (
                  <button
                    type="button"
                    onClick={handleToggleImageProof}
                    disabled={programActionLoading}
                    style={{
                      padding: '8px 16px',
                      borderRadius: '8px',
                      fontSize: '0.82rem',
                      fontWeight: 700,
                      cursor: programActionLoading ? 'not-allowed' : 'pointer',
                      border: '1px solid',
                      background: requireImageProof ? '#FEF2F2' : '#ECFDF5',
                      color: requireImageProof ? '#991B1B' : '#065F46',
                      borderColor: requireImageProof ? '#FECACA' : '#A7F3D0',
                      transition: 'all 0.15s ease',
                    }}
                  >
                    {requireImageProof ? 'Switch to Optional Proof' : 'Make Proof Mandatory'}
                  </button>
                )}
              </div>

              {/* 4 Domains Overview Cards */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '1rem' }}>
                {/* Domain 1 */}
                <div style={{ border: '1px solid #E5E7EB', borderRadius: '12px', padding: '1.25rem', background: '#FFFFFF' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
                    <span style={{ fontWeight: 800, fontSize: '0.92rem', color: '#10B981' }}>1. Personal Domain</span>
                    <span style={{ fontSize: '0.74rem', fontWeight: 800, background: '#ECFDF5', color: '#065F46', padding: '2px 8px', borderRadius: '999px' }}>3 Points Max</span>
                  </div>
                  <ul style={{ margin: 0, paddingLeft: '1.2rem', fontSize: '0.83rem', color: '#374151', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    <li><strong> Gym / Physical Exercise Done</strong> (1 pt)</li>
                    <li><strong>Reading</strong> (1 pt)</li>
                    <li><strong>Journaling</strong> (1 pt)</li>
                  </ul>
                </div>

                {/* Domain 2 */}
                <div style={{ border: '1px solid #E5E7EB', borderRadius: '12px', padding: '1.25rem', background: '#FFFFFF' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
                    <span style={{ fontWeight: 800, fontSize: '0.92rem', color: '#3B82F6' }}>2. Professional Domain</span>
                    <span style={{ fontSize: '0.74rem', fontWeight: 800, background: '#EFF6FF', color: '#1E40AF', padding: '2px 8px', borderRadius: '999px' }}>2 Points Max</span>
                  </div>
                  <ul style={{ margin: 0, paddingLeft: '1.2rem', fontSize: '0.83rem', color: '#374151', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    <li><strong>LinkedIn</strong> (1 pt)</li>
                    <li><strong>Professional Learning</strong> (1 pt)</li>
                  </ul>
                </div>

                {/* Domain 3 */}
                <div style={{ border: '1px solid #E5E7EB', borderRadius: '12px', padding: '1.25rem', background: '#FFFFFF' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
                    <span style={{ fontWeight: 800, fontSize: '0.92rem', color: '#F59E0B' }}>3. Financial Domain</span>
                    <span style={{ fontSize: '0.74rem', fontWeight: 800, background: '#FEF3C7', color: '#92400E', padding: '2px 8px', borderRadius: '999px' }}>1 Point Max</span>
                  </div>
                  <ul style={{ margin: 0, paddingLeft: '1.2rem', fontSize: '0.83rem', color: '#374151', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    <li><strong>Financial Tracking</strong> (1 pt)</li>
                  </ul>
                </div>

                {/* Domain 4 */}
                <div style={{ border: '1px solid #E5E7EB', borderRadius: '12px', padding: '1.25rem', background: '#FFFFFF' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
                    <span style={{ fontWeight: 800, fontSize: '0.92rem', color: '#8B5CF6' }}>4. Habit / Time Domain</span>
                    <span style={{ fontSize: '0.74rem', fontWeight: 800, background: '#F3E8FF', color: '#6B21A8', padding: '2px 8px', borderRadius: '999px' }}>1 Point Max</span>
                  </div>
                  <ul style={{ margin: 0, paddingLeft: '1.2rem', fontSize: '0.83rem', color: '#374151', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    <li><strong>Daily Schedule / Habit Calendar</strong> (1 pt)</li>
                  </ul>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: DAILY COMPLIANCE & SUBMISSIONS LOG */}
          {subTab === 'dailylog' && (
            <div>
              {/* Daily Filter Bar */}
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginBottom: '1rem',
                  flexWrap: 'wrap',
                  gap: '10px',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <label style={{ fontSize: '0.82rem', fontWeight: 700, color: '#374151' }}>Date:</label>
                    <input
                      type="date"
                      value={dailyDate}
                      onChange={(e) => {
                        setDailyDate(e.target.value);
                        setDailyPage(1);
                      }}
                      style={{ padding: '6px 10px', borderRadius: '8px', border: '1px solid #D1D5DB', fontSize: '0.82rem' }}
                    />
                  </div>

                  {/* Sub-Group / Cohort Filter */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <label style={{ fontSize: '0.82rem', fontWeight: 700, color: '#374151' }}>Cohort:</label>
                    <select
                      value={dailySubGroup}
                      onChange={(e) => {
                        const val = e.target.value;
                        setDailySubGroup(val);
                        setDailyPage(1);
                        loadDailySubmissions(1, selectedTier, val, dailySearch);
                      }}
                      style={{
                        padding: '6px 10px',
                        borderRadius: '8px',
                        border: '1px solid #D1D5DB',
                        fontSize: '0.82rem',
                        background: '#FFFFFF',
                        fontWeight: 600,
                        color: '#374151',
                      }}
                    >
                      <option value="all">All Cohorts / Batches</option>
                      {subGroups.map((sg) => (
                        <option key={sg._id || sg.name} value={sg.name}>
                          {sg.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', position: 'relative' }}>
                    <Search size={15} color="#6B7280" style={{ position: 'absolute', left: '10px' }} />
                    <input
                      type="text"
                      placeholder="Search employee name, email or squad..."
                      value={dailySearch}
                      onChange={(e) => setDailySearch(e.target.value)}
                      style={{
                        padding: '6px 12px 6px 32px',
                        borderRadius: '8px',
                        border: '1px solid #D1D5DB',
                        fontSize: '0.82rem',
                        minWidth: '260px',
                      }}
                    />
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      loadDailySubmissions(dailyPage, selectedTier, dailySubGroup, dailySearch);
                    }}
                    disabled={dailyLoading}
                    title="Refresh submissions"
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '5px',
                      padding: '6px 12px',
                      background: '#FFFFFF',
                      border: '1px solid #D1D5DB',
                      borderRadius: '8px',
                      fontSize: '0.8rem',
                      fontWeight: 600,
                      color: '#374151',
                      cursor: dailyLoading ? 'not-allowed' : 'pointer',
                    }}
                  >
                    <RotateCw size={13} className={dailyLoading ? 'animate-spin' : ''} />
                    <span>Refresh</span>
                  </button>
                </div>
              </div>

              {dailyLoading ? (
                <div style={{ padding: '2.5rem', textAlign: 'center', color: '#6B7280' }}>
                  <Clock size={24} className="animate-spin" style={{ margin: '0 auto 8px', color: '#1B4332' }} />
                  <p style={{ margin: 0, fontSize: '0.85rem' }}>Loading daily submissions...</p>
                </div>
              ) : dailyData.length === 0 ? (
                <div style={{ padding: '2.5rem', textAlign: 'center', color: '#6B7280', background: '#FAFAFA', borderRadius: '12px' }}>
                  No employees found for this criteria.
                </div>
              ) : (
                <>
                  <div style={{ overflowX: 'auto', border: '1px solid #E5E7EB', borderRadius: '12px' }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.82rem' }}>
                      <thead style={{ background: '#F9FAFB', borderBottom: '1px solid #E5E7EB', color: '#4B5563', textTransform: 'uppercase', fontSize: '0.72rem' }}>
                        <tr>
                          <th style={{ padding: '10px 14px' }}>Employee</th>
                          <th style={{ padding: '10px 14px' }}>Tier / Squad</th>
                          <th style={{ padding: '10px 14px' }}>Status</th>
                          <th style={{ padding: '10px 14px' }}>Score</th>
                          <th style={{ padding: '10px 14px' }}>Active Streak</th>
                          <th style={{ padding: '10px 14px' }}>Submitted At</th>
                          <th style={{ padding: '10px 14px', textAlign: 'center' }}>Proof &amp; Details</th>
                        </tr>
                      </thead>
                      <tbody>
                        {dailyData.map((row) => (
                          <tr key={row.employee.id} style={{ borderBottom: '1px solid #F3F4F6' }}>
                            <td style={{ padding: '10px 14px', fontWeight: 600, color: '#111827' }}>
                              {row.employee.name}
                              <div style={{ fontSize: '0.74rem', color: '#6B7280', fontWeight: 400 }}>{row.employee.email}</div>
                            </td>
                            <td style={{ padding: '10px 14px', color: '#374151' }}>
                              <div>{row.employee.division}</div>
                              {row.employee.subGroup && (
                                <span style={{ fontSize: '0.72rem', background: '#EFF6FF', color: '#1D4ED8', padding: '2px 6px', borderRadius: '4px', fontWeight: 700 }}>
                                  #{row.employee.subGroup}
                                </span>
                              )}
                            </td>
                            <td style={{ padding: '10px 14px' }}>
                              {row.hasSubmitted ? (
                                <span style={{ background: '#D1FAE5', color: '#065F46', padding: '3px 8px', borderRadius: '999px', fontWeight: 700, fontSize: '0.74rem' }}>
                                  ✓ Done
                                </span>
                              ) : (
                                <span style={{ background: '#FEE2E2', color: '#991B1B', padding: '3px 8px', borderRadius: '999px', fontWeight: 700, fontSize: '0.74rem' }}>
                                  Missing
                                </span>
                              )}
                            </td>
                            <td style={{ padding: '10px 14px', fontWeight: 800, color: row.hasSubmitted ? '#166534' : '#9CA3AF' }}>
                              {row.totalPoints} / 8 pts
                            </td>
                            <td style={{ padding: '10px 14px' }}>
                              <div style={{ display: 'flex', flexDirection: 'column' }}>
                                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontWeight: 700, color: (row.streak?.current || 0) > 0 ? '#D97706' : '#9CA3AF' }}>
                                  <Flame size={14} /> {row.streak?.current || 0}d active
                                </span>
                                <span style={{ fontSize: '0.7rem', color: '#6B7280' }}>
                                  Best: {row.streak?.longest || 0}d
                                </span>
                              </div>
                            </td>
                            <td style={{ padding: '10px 14px', color: '#6B7280', fontSize: '0.75rem' }}>
                              {row.submittedAt ? new Date(row.submittedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '—'}
                            </td>
                            <td style={{ padding: '10px 14px', textAlign: 'center' }}>
                              {row.hasSubmitted ? (
                                <button
                                  type="button"
                                  onClick={() => setSelectedSubmissionModal(row)}
                                  style={{
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '6px',
                                    padding: '5px 11px',
                                    background: '#F0FDF4',
                                    border: '1px solid #86EFAC',
                                    borderRadius: '8px',
                                    color: '#166534',
                                    fontWeight: 700,
                                    fontSize: '0.75rem',
                                    cursor: 'pointer',
                                    boxShadow: '0 1px 2px rgba(0,0,0,0.03)',
                                  }}
                                  title="View task breakdown and photo proofs"
                                >
                                  <Eye size={13} />
                                  <span>View Proof &amp; Tasks</span>
                                  {row.imageProofs && row.imageProofs.length > 0 && (
                                    <span
                                      style={{
                                        background: '#DCFCE7',
                                        color: '#15803D',
                                        padding: '1px 5px',
                                        borderRadius: '999px',
                                        fontSize: '0.68rem',
                                        fontWeight: 800,
                                      }}
                                    >
                                      {row.imageProofs.length} 📸
                                    </span>
                                  )}
                                </button>
                              ) : (
                                <span style={{ color: '#9CA3AF', fontSize: '0.75rem', fontStyle: 'italic' }}>—</span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {/* Pagination Bar */}
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      marginTop: '1rem',
                      padding: '0.5rem 0.25rem',
                      flexWrap: 'wrap',
                      gap: '0.75rem',
                    }}
                  >
                    <div style={{ fontSize: '0.8rem', color: '#4B5563' }}>
                      Showing <strong>{dailyData.length === 0 ? 0 : (dailyPage - 1) * dailyLimit + 1}</strong> to{' '}
                      <strong>{Math.min(dailyPage * dailyLimit, dailyTotal)}</strong> of <strong>{dailyTotal}</strong> employees
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <button
                        type="button"
                        onClick={() => handleDailyPageChange(dailyPage - 1)}
                        disabled={dailyPage <= 1 || dailyLoading}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '4px',
                          padding: '5px 12px',
                          borderRadius: '8px',
                          border: '1px solid #D1D5DB',
                          background: dailyPage <= 1 ? '#F3F4F6' : '#FFFFFF',
                          color: dailyPage <= 1 ? '#9CA3AF' : '#374151',
                          fontSize: '0.78rem',
                          fontWeight: 600,
                          cursor: dailyPage <= 1 ? 'not-allowed' : 'pointer',
                        }}
                      >
                        <ChevronLeft size={14} /> Previous
                      </button>

                      {/* Numbered Page Buttons */}
                      {Array.from({ length: dailyTotalPages }, (_, i) => i + 1).map((p) => {
                        if (
                          p === 1 ||
                          p === dailyTotalPages ||
                          (p >= dailyPage - 1 && p <= dailyPage + 1)
                        ) {
                          const isCurrent = p === dailyPage;
                          return (
                            <button
                              key={p}
                              type="button"
                              onClick={() => handleDailyPageChange(p)}
                              disabled={dailyLoading}
                              style={{
                                minWidth: '32px',
                                height: '32px',
                                padding: '0 6px',
                                borderRadius: '8px',
                                border: isCurrent ? '1.5px solid #1B4332' : '1px solid #E5E7EB',
                                background: isCurrent ? '#1B4332' : '#FFFFFF',
                                color: isCurrent ? '#FFFFFF' : '#374151',
                                fontSize: '0.78rem',
                                fontWeight: isCurrent ? 800 : 600,
                                cursor: 'pointer',
                              }}
                            >
                              {p}
                            </button>
                          );
                        }
                        if (p === dailyPage - 2 || p === dailyPage + 2) {
                          return <span key={p} style={{ color: '#9CA3AF', fontSize: '0.8rem' }}>...</span>;
                        }
                        return null;
                      })}

                      <button
                        type="button"
                        onClick={() => handleDailyPageChange(dailyPage + 1)}
                        disabled={dailyPage >= dailyTotalPages || dailyLoading}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '4px',
                          padding: '5px 12px',
                          borderRadius: '8px',
                          border: '1px solid #D1D5DB',
                          background: dailyPage >= dailyTotalPages ? '#F3F4F6' : '#FFFFFF',
                          color: dailyPage >= dailyTotalPages ? '#9CA3AF' : '#374151',
                          fontSize: '0.78rem',
                          fontWeight: 600,
                          cursor: dailyPage >= dailyTotalPages ? 'not-allowed' : 'pointer',
                        }}
                      >
                        Next <ChevronRight size={14} />
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>
          )}

          {/* TAB 3: CURRENT ACTIVE SPRINT (Legacy view) */}
          {subTab === 'current' && (
            <div>
              {isCreating ? (
                /* Form to Publish New 4 Tasks Sprint */
                <form onSubmit={handleCreateSprint}>
                  <div
                    style={{
                      background: '#F9FAFB',
                      padding: '1.25rem',
                      borderRadius: '12px',
                      border: '1px solid #E5E7EB',
                      marginBottom: '1.5rem',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                      <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 800, color: '#111827' }}>
                        Configure New Weekly 4-Task Sprint for {selectedTier}
                      </h3>
                      <button
                        type="button"
                        onClick={() => setIsCreating(false)}
                        className="donezo-btn-secondary"
                        style={{ padding: '0.35rem 0.75rem', fontSize: '0.8rem' }}
                      >
                        Cancel
                      </button>
                    </div>

                    <div className="donezo-form-grid" style={{ marginBottom: '1rem' }}>
                      <div className="donezo-form-group">
                        <label className="donezo-label">Sprint Title / Theme *</label>
                        <input
                          type="text"
                          className="donezo-input"
                          value={sprintTitle}
                          onChange={(e) => setSprintTitle(e.target.value)}
                          placeholder="e.g. Week 2: Strategic Accountability & Clarity"
                          required
                        />
                      </div>
                      <div className="donezo-form-group" style={{ maxWidth: '140px' }}>
                        <label className="donezo-label">Week Number</label>
                        <input
                          type="number"
                          className="donezo-input"
                          value={weekNumber}
                          onChange={(e) => setWeekNumber(e.target.value)}
                          min="1"
                        />
                      </div>
                      <div className="donezo-form-group" style={{ maxWidth: '160px' }}>
                        <label className="donezo-label">Duration (Days)</label>
                        <input
                          type="number"
                          className="donezo-input"
                          value={durationDays}
                          onChange={(e) => setDurationDays(e.target.value)}
                          min="1"
                        />
                      </div>
                    </div>
                  </div>

                  {/* 4 Task Cards Builder */}
                  <h4 style={{ margin: '0 0 0.85rem 0', fontSize: '0.95rem', fontWeight: 700, color: '#374151' }}>
                    The 4 Weekly Tasks:
                  </h4>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(460px, 1fr))', gap: '1rem' }}>
                    {tasks.map((task, idx) => (
                      <div
                        key={idx}
                        style={{
                          background: '#FFFFFF',
                          border: '1.5px solid #E5E7EB',
                          borderRadius: '12px',
                          padding: '1.1rem',
                          boxShadow: '0 2px 6px rgba(0,0,0,0.02)',
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
                          <span
                            style={{
                              background: '#E8F5E9',
                              color: '#1B4332',
                              padding: '2px 8px',
                              borderRadius: '9999px',
                              fontSize: '0.75rem',
                              fontWeight: 800,
                            }}
                          >
                            TASK #{idx + 1}
                          </span>

                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                            <span style={{ fontSize: '0.78rem', color: '#6B7280', fontWeight: 600 }}>Type:</span>
                            <select
                              value={task.submissionType}
                              onChange={(e) => handleTaskChange(idx, 'submissionType', e.target.value)}
                              style={{
                                padding: '3px 8px',
                                borderRadius: '6px',
                                border: '1px solid #D1D5DB',
                                fontSize: '0.8rem',
                                fontWeight: 700,
                                background: '#F9FAFB',
                              }}
                            >
                              <option value="link">🔗 Link (LinkedIn URL, etc.)</option>
                              <option value="image">📷 Image (Selfie / Photo)</option>
                              <option value="text">📝 Text (Reflection)</option>
                            </select>
                          </div>
                        </div>

                        <div className="donezo-form-group" style={{ marginBottom: '0.65rem' }}>
                          <label className="donezo-label" style={{ fontSize: '0.78rem' }}>Task Title *</label>
                          <input
                            type="text"
                            className="donezo-input"
                            value={task.title}
                            onChange={(e) => handleTaskChange(idx, 'title', e.target.value)}
                            placeholder="e.g. Post on LinkedIn about key learning..."
                            required
                          />
                        </div>

                        <div className="donezo-form-group" style={{ marginBottom: '0.65rem' }}>
                          <label className="donezo-label" style={{ fontSize: '0.78rem' }}>Description / Guidelines</label>
                          <textarea
                            className="donezo-textarea"
                            rows={2}
                            value={task.description}
                            onChange={(e) => handleTaskChange(idx, 'description', e.target.value)}
                            placeholder="Instructions for participant..."
                            style={{ fontSize: '0.82rem', padding: '0.4rem 0.6rem' }}
                          />
                        </div>

                        <div className="donezo-form-group" style={{ marginBottom: 0 }}>
                          <label className="donezo-label" style={{ fontSize: '0.78rem' }}>Input Placeholder Hint</label>
                          <input
                            type="text"
                            className="donezo-input"
                            value={task.placeholder}
                            onChange={(e) => handleTaskChange(idx, 'placeholder', e.target.value)}
                            placeholder="e.g. https://www.linkedin.com/..."
                            style={{ fontSize: '0.82rem' }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '1.5rem' }}>
                    <button type="button" className="donezo-btn-secondary" onClick={() => setIsCreating(false)}>
                      Cancel
                    </button>
                    <button type="submit" className="donezo-btn-primary" disabled={submittingSprint}>
                      {submittingSprint ? 'Publishing...' : '🚀 Publish Weekly 4 Tasks'}
                    </button>
                  </div>
                </form>
              ) : activeSprint ? (
                /* Show Current Active Sprint */
                <div>
                  <div
                    style={{
                      background: '#FFFFFF',
                      border: '2px solid #1B4332',
                      borderRadius: '16px',
                      padding: '1.5rem',
                      marginBottom: '1.5rem',
                      boxShadow: '0 4px 16px rgba(27,67,50,0.06)',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '1rem' }}>
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.35rem' }}>
                          <span
                            style={{
                              background: '#D8F3DC',
                              color: '#1B4332',
                              padding: '2px 10px',
                              borderRadius: '9999px',
                              fontSize: '0.75rem',
                              fontWeight: 800,
                            }}
                          >
                            WEEK #{activeSprint.weekNumber}
                          </span>
                          <span
                            style={{
                              background: '#1B4332',
                              color: '#FFFFFF',
                              padding: '2px 10px',
                              borderRadius: '9999px',
                              fontSize: '0.75rem',
                              fontWeight: 700,
                            }}
                          >
                            ● ACTIVE SPRINT
                          </span>
                        </div>
                        <h3 style={{ margin: '0 0 0.35rem 0', fontSize: '1.3rem', fontWeight: 800, color: '#111827' }}>
                          {activeSprint.title}
                        </h3>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '1.25rem', fontSize: '0.82rem', color: '#6B7280' }}>
                          <span>📅 Published: {new Date(activeSprint.publishDate).toLocaleDateString()}</span>
                          <span>⏰ Expires: {new Date(activeSprint.expiresAt).toLocaleDateString()}</span>
                        </div>
                      </div>

                      {/* Sprint Participation Stats & Actions */}
                      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '0.75rem' }}>
                        <div style={{ display: 'flex', gap: '1rem', background: '#F9FAFB', padding: '0.75rem 1.25rem', borderRadius: '12px' }}>
                          <div>
                            <div style={{ fontSize: '0.75rem', color: '#6B7280' }}>Enrolled</div>
                            <strong style={{ fontSize: '1.15rem', color: '#1B4332' }}>{activeSprint.stats?.totalEnrolled || 0}</strong>
                          </div>
                          <div style={{ borderLeft: '1px solid #E5E7EB', paddingLeft: '1rem' }}>
                            <div style={{ fontSize: '0.75rem', color: '#6B7280' }}>Submissions</div>
                            <strong style={{ fontSize: '1.15rem', color: '#2D6A4F' }}>{activeSprint.stats?.totalSubmissions || 0}</strong>
                          </div>
                          <div style={{ borderLeft: '1px solid #E5E7EB', paddingLeft: '1rem' }}>
                            <div style={{ fontSize: '0.75rem', color: '#6B7280' }}>Participation</div>
                            <strong style={{ fontSize: '1.15rem', color: '#52B788' }}>{activeSprint.stats?.participationRate || 0}%</strong>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleOpenCompletions(activeSprint, 'all')}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '6px',
                            background: '#1B4332',
                            color: '#FFFFFF',
                            border: 'none',
                            padding: '0.45rem 1rem',
                            borderRadius: '8px',
                            fontSize: '0.8rem',
                            fontWeight: 700,
                            cursor: 'pointer',
                            boxShadow: '0 2px 6px rgba(27,67,50,0.18)',
                          }}
                        >
                          <Users size={14} /> Historical Completions ({activeSprint.stats?.totalSubmissions || 0})
                        </button>
                      </div>
                    </div>

                    {/* The 4 Tasks Display */}
                    <div style={{ marginTop: '1.5rem', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '0.85rem' }}>
                      {activeSprint.tasks?.map((t) => (
                        <div
                          key={t.taskIndex}
                          style={{
                            background: '#F9FAFB',
                            borderRadius: '10px',
                            padding: '1rem',
                            border: '1px solid #E5E7EB',
                          }}
                        >
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.4rem' }}>
                            <span style={{ fontSize: '0.72rem', fontWeight: 800, color: '#1B4332' }}>
                              TASK #{t.taskIndex}
                            </span>
                            <span
                              style={{
                                fontSize: '0.7rem',
                                padding: '1px 6px',
                                borderRadius: '4px',
                                background: t.submissionType === 'image' ? '#FEF3C7' : t.submissionType === 'link' ? '#E0E7FF' : '#E5E7EB',
                                color: t.submissionType === 'image' ? '#92400E' : t.submissionType === 'link' ? '#3730A3' : '#374151',
                                fontWeight: 700,
                              }}
                            >
                              {t.submissionType.toUpperCase()}
                            </span>
                          </div>
                          <div style={{ fontWeight: 700, fontSize: '0.88rem', color: '#111827', marginBottom: '0.25rem' }}>
                            {t.title}
                          </div>
                          {t.description && (
                            <div style={{ fontSize: '0.78rem', color: '#6B7280', lineHeight: 1.4 }}>
                              {t.description}
                            </div>
                          )}

                          <button
                            type="button"
                            onClick={() => handleOpenCompletions(activeSprint, t.taskIndex)}
                            style={{
                              marginTop: '0.75rem',
                              width: '100%',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              gap: '5px',
                              background: '#FFFFFF',
                              border: '1px solid #D1D5DB',
                              borderRadius: '8px',
                              padding: '0.38rem',
                              fontSize: '0.74rem',
                              fontWeight: 700,
                              color: '#1B4332',
                              cursor: 'pointer',
                            }}
                          >
                            <Clock size={12} /> View Records by Member
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              ) : (
                <div style={{ textAlign: 'center', padding: '3.5rem 1rem', background: '#F9FAFB', borderRadius: '16px' }}>
                  <Target size={42} color="#9CA3AF" style={{ marginBottom: '0.75rem' }} />
                  <h4 style={{ margin: '0 0 0.5rem 0', color: '#374151', fontSize: '1.1rem' }}>
                    No Active Sprint for {selectedTier}
                  </h4>
                  <p style={{ margin: '0 0 1.25rem 0', color: '#6B7280', fontSize: '0.85rem' }}>
                    Publish a set of 4 weekly tasks to kickstart group performance tracking for this tier.
                  </p>
                  {!isSpectator && (
                    <button type="button" className="donezo-btn-primary" onClick={() => setIsCreating(true)}>
                      + Publish 4 Tasks Now
                    </button>
                  )}
                </div>
              )}
            </div>
          )}

          {/* TAB 2: PAST SPRINTS HISTORY */}
          {subTab === 'history' && (
            <div>
              {taskSets.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '3rem', color: '#9CA3AF' }}>
                  No past sprints found for {selectedTier}.
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                  {taskSets.map((set) => (
                    <div
                      key={set._id}
                      style={{
                        padding: '1.25rem',
                        background: '#FFFFFF',
                        border: set.isActive ? '2px solid #1B4332' : '1px solid #E5E7EB',
                        borderRadius: '12px',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        flexWrap: 'wrap',
                        gap: '0.75rem',
                      }}
                    >
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                          <span style={{ fontWeight: 800, color: '#1B4332', fontSize: '0.85rem' }}>
                            Week #{set.weekNumber}
                          </span>
                          <strong style={{ fontSize: '0.98rem', color: '#111827' }}>{set.title}</strong>
                          {set.isActive && (
                            <span
                              style={{
                                fontSize: '0.7rem',
                                background: '#D8F3DC',
                                color: '#1B4332',
                                padding: '2px 8px',
                                borderRadius: '9999px',
                                fontWeight: 700,
                              }}
                            >
                              Active
                            </span>
                          )}
                        </div>
                        <div style={{ fontSize: '0.78rem', color: '#6B7280', marginTop: '0.25rem' }}>
                          Published: {new Date(set.publishDate).toLocaleDateString()} • {set.tasks?.length || 4} Tasks
                        </div>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                        <div style={{ textAlign: 'right' }}>
                          <div style={{ fontSize: '0.85rem', fontWeight: 700, color: '#111827' }}>
                            {set.stats?.totalSubmissions || 0} Submissions
                          </div>
                          <div style={{ fontSize: '0.75rem', color: '#6B7280' }}>
                            {set.stats?.participationRate || 0}% Participation
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleOpenCompletions(set, 'all')}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '5px',
                            background: '#F0FDF4',
                            border: '1px solid #BBF7D0',
                            color: '#15803D',
                            borderRadius: '8px',
                            padding: '0.4rem 0.8rem',
                            fontSize: '0.76rem',
                            fontWeight: 700,
                            cursor: 'pointer',
                          }}
                        >
                          <Users size={13} /> Historical Records
                        </button>

                        {!isSpectator && (
                          <button
                            type="button"
                            onClick={() => handleDeleteTaskSet(set._id)}
                            style={{
                              background: 'none',
                              border: 'none',
                              color: '#DC2626',
                              cursor: 'pointer',
                              padding: '6px',
                            }}
                            title="Delete Sprint"
                          >
                            <Trash2 size={16} />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 3: SUB-GROUPS & COHORTS MANAGEMENT */}
          {subTab === 'subgroups' && (
            <div>
              {/* Create Sub-group Card */}
              {!isSpectator && (
                <div
                  style={{
                    background: '#F9FAFB',
                    padding: '1.25rem',
                    borderRadius: '12px',
                    border: '1px solid #E5E7EB',
                    marginBottom: '1.5rem',
                  }}
                >
                  <h4 style={{ margin: '0 0 0.85rem 0', fontSize: '0.95rem', fontWeight: 800, color: '#111827' }}>
                    Create Cohort / Sub-Group for {selectedTier}
                  </h4>
                  <form onSubmit={handleCreateSubGroup} style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
                    <input
                      type="text"
                      className="donezo-input"
                      placeholder="e.g. Squad Alpha / Batch A"
                      value={newSubGroupName}
                      onChange={(e) => setNewSubGroupName(e.target.value)}
                      style={{ flex: 1, minWidth: '200px' }}
                      required
                    />
                    <input
                      type="text"
                      className="donezo-input"
                      placeholder="Description (Optional)"
                      value={newSubGroupDesc}
                      onChange={(e) => setNewSubGroupDesc(e.target.value)}
                      style={{ flex: 1.5, minWidth: '240px' }}
                    />
                    <button type="submit" className="donezo-btn-primary" disabled={creatingSubGroup}>
                      {creatingSubGroup ? 'Adding...' : '+ Add Sub-Group'}
                    </button>
                  </form>
                </div>
              )}

              {/* Sub-groups Pill Badges List */}
              <div style={{ marginBottom: '1.5rem' }}>
                <h4 style={{ margin: '0 0 0.5rem 0', fontSize: '0.85rem', fontWeight: 700, color: '#4B5563' }}>
                  Active Sub-Groups ({subGroups.length}):
                </h4>
                {subGroups.length === 0 ? (
                  <p style={{ fontSize: '0.82rem', color: '#9CA3AF', margin: 0 }}>
                    No sub-groups defined yet. All employees in this tier currently belong to one single cohort.
                  </p>
                ) : (
                  <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                    {subGroups.map((sg) => (
                      <span
                        key={sg._id}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.4rem',
                          background: '#E8F5E9',
                          color: '#1B4332',
                          padding: '0.35rem 0.85rem',
                          borderRadius: '9999px',
                          fontSize: '0.82rem',
                          fontWeight: 700,
                        }}
                      >
                        {sg.name} ({sg.memberCount || 0} members)
                        {!isSpectator && (
                          <button
                            type="button"
                            onClick={() => handleDeleteSubGroup(sg._id)}
                            style={{
                              background: 'none',
                              border: 'none',
                              cursor: 'pointer',
                              color: '#9CA3AF',
                              padding: 0,
                              display: 'flex',
                              alignItems: 'center',
                            }}
                          >
                            <X size={14} />
                          </button>
                        )}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* Employee Sub-Group Assignment Table */}
              <div>
                <h4 style={{ margin: '0 0 0.65rem 0', fontSize: '0.9rem', fontWeight: 800, color: '#111827' }}>
                  {isSpectator
                    ? `Participant Cohorts / Sub-Groups (${tierEmployees.length} Participants):`
                    : `Assign Employees to Cohort / Sub-Group (${tierEmployees.length} Participants):`}
                </h4>
                <div style={{ maxHeight: '280px', overflowY: 'auto', border: '1px solid #E5E7EB', borderRadius: '10px' }}>
                  <table className="donezo-table" style={{ fontSize: '0.84rem' }}>
                    <thead>
                      <tr>
                        <th>Participant</th>
                        <th>Position</th>
                        <th>Current Cohort / Sub-Group</th>
                        {!isSpectator && <th>Assign Cohort</th>}
                      </tr>
                    </thead>
                    <tbody>
                      {tierEmployees.length === 0 ? (
                        <tr>
                          <td colSpan={isSpectator ? 3 : 4} style={{ textAlign: 'center', padding: '2rem', color: '#9CA3AF' }}>
                            No participants enrolled in {selectedTier}.
                          </td>
                        </tr>
                      ) : (
                        tierEmployees.map((emp) => (
                          <tr key={emp._id}>
                            <td>
                              <strong>{emp.firstName} {emp.lastName}</strong>
                              <div style={{ fontSize: '0.75rem', color: '#6B7280' }}>{emp.email}</div>
                            </td>
                            <td>{emp.position}</td>
                            <td>
                              <span
                                style={{
                                  padding: '2px 8px',
                                  borderRadius: '9999px',
                                  fontSize: '0.75rem',
                                  fontWeight: 700,
                                  background: emp.subGroup ? '#E8F5E9' : '#F3F4F6',
                                  color: emp.subGroup ? '#1B4332' : '#6B7280',
                                }}
                              >
                                {emp.subGroup || 'Single Whole Group'}
                              </span>
                            </td>
                            {!isSpectator && (
                              <td>
                                <select
                                  value={emp.subGroup || ''}
                                  onChange={(e) => handleAssignSubGroup(emp._id, e.target.value)}
                                  style={{
                                    padding: '4px 8px',
                                    borderRadius: '6px',
                                    border: '1px solid #D1D5DB',
                                    fontSize: '0.8rem',
                                    fontWeight: 600,
                                  }}
                                >
                                  <option value="">None (Whole Group)</option>
                                  {subGroups.map((sg) => (
                                    <option key={sg._id} value={sg.name}>
                                      {sg.name}
                                    </option>
                                  ))}
                                </select>
                              </td>
                            )}
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* TAB: LEADERBOARD (Exact same visual styling as employee app & screenshot) */}
          {subTab === 'leaderboard' && (() => {
            let rawMembers = [];
            if (leaderboardTab === 'squad') {
              rawMembers = leaderboardMetric === 'max'
                ? [...(leaderboardData.inGroupMembers || [])].sort((a, b) => (b.longestStreak || 0) - (a.longestStreak || 0) || (b.currentStreak || 0) - (a.currentStreak || 0))
                : (leaderboardData.inGroupMembers || []);
            } else {
              rawMembers = leaderboardMetric === 'max'
                ? (leaderboardData.maxStreakMembers || [...(leaderboardData.allTierMembers || [])].sort((a, b) => (b.longestStreak || 0) - (a.longestStreak || 0) || (b.currentStreak || 0) - (a.currentStreak || 0)))
                : (leaderboardData.allTierMembers || []);
            }

            const displayMembers = leaderboardSearch.trim()
              ? rawMembers.filter((m) =>
                  m.name?.toLowerCase().includes(leaderboardSearch.toLowerCase()) ||
                  (m.subGroup && m.subGroup.toLowerCase().includes(leaderboardSearch.toLowerCase()))
                )
              : rawMembers;

            const top1 = displayMembers[0] || null;
            const top2 = displayMembers[1] || null;
            const top3 = displayMembers[2] || null;
            const hasActivity = displayMembers.length >= 2 && displayMembers.some((m) => (m.xp || 0) > 0 || (m.currentStreak || 0) > 0 || (m.longestStreak || 0) > 0);
            const activeSquadName = leaderboardSelectedSubGroup || leaderboardData.activeSubGroup || (leaderboardData.availableSubGroups?.[0] || 'My Squad');

            return (
              <div style={{ maxWidth: '1080px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
                <div className="pupa-card pupa-leaderboard-card" style={{ background: '#FFFFFF', borderRadius: '16px', border: '1px solid #E5E7EB', padding: '1.5rem', boxShadow: '0 4px 20px rgba(0,0,0,0.03)' }}>
                  {/* Card Header matching screenshot */}
                  <div className="pupa-card-header" style={{ display: 'flex', flexWrap: 'wrap', gap: '1rem', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                    <div className="pupa-card-title-group" style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                      <div style={{ width: '42px', height: '42px', borderRadius: '12px', background: leaderboardMetric === 'max' ? '#EDE9FE' : '#FEF3C7', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <Trophy size={22} color={leaderboardMetric === 'max' ? '#7C3AED' : '#F59E0B'} />
                      </div>
                      <div>
                        <h3 style={{ margin: 0, fontSize: '1.08rem', fontWeight: 800, color: '#111827', textTransform: 'uppercase', letterSpacing: '0.02em' }}>
                          {leaderboardTab === 'groups'
                            ? 'Squads Leaderboard • Group Comparison'
                            : leaderboardTab === 'squad'
                              ? `In-Group ${leaderboardMetric === 'max' ? 'Max Streak' : 'Active Streak'} Leaderboard • ${activeSquadName}`
                              : `${selectedTier === 'all' ? 'All Divisions Unified' : selectedTier} • ${leaderboardMetric === 'max' ? 'Max Streak (All-Time Record)' : 'Active Streak'} Leaderboard`}
                        </h3>
                        <p style={{ margin: '2px 0 0', fontSize: '0.82rem', color: '#6B7280' }}>
                          {leaderboardMetric === 'max'
                            ? 'Ranked by all-time longest streak records & personal best consistency'
                            : 'Ranked by ongoing daily active streaks, sprint deliverables, and growth XP'}
                        </p>
                      </div>
                    </div>

                    {/* View Switcher & Squad Selector */}
                    <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap', alignItems: 'center' }}>
                      {/* Squad Dropdown / Button */}
                      {leaderboardData.availableSubGroups && leaderboardData.availableSubGroups.length > 0 && (
                        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                          <button
                            type="button"
                            style={{
                              padding: '6px 14px',
                              borderRadius: '99px',
                              fontSize: '0.8rem',
                              fontWeight: 700,
                              border: '1px solid',
                              cursor: 'pointer',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '6px',
                              background: leaderboardTab === 'squad' ? '#ecfdf5' : '#ffffff',
                              color: leaderboardTab === 'squad' ? '#065f46' : '#4b5563',
                              borderColor: leaderboardTab === 'squad' ? '#a7f3d0' : '#e5e7eb',
                              boxShadow: leaderboardTab === 'squad' ? '0 1px 3px rgba(6,95,70,0.1)' : 'none',
                            }}
                            onClick={() => setLeaderboardTab('squad')}
                          >
                            <Users size={14} />
                            Squad ({activeSquadName})
                          </button>

                          {/* Cohort picker */}
                          <select
                            value={activeSquadName}
                            onChange={(e) => {
                              const nextSquad = e.target.value;
                              setLeaderboardSelectedSubGroup(nextSquad);
                              setLeaderboardTab('squad');
                              loadAdminLeaderboard(selectedTier, nextSquad);
                            }}
                            style={{
                              padding: '5px 8px',
                              borderRadius: '99px',
                              border: '1px solid #D1D5DB',
                              fontSize: '0.78rem',
                              fontWeight: 600,
                              background: '#F9FAFB',
                              color: '#374151',
                              cursor: 'pointer',
                            }}
                            title="Switch Squad"
                          >
                            {leaderboardData.availableSubGroups.map((sg) => (
                              <option key={sg} value={sg}>
                                #{sg}
                              </option>
                            ))}
                          </select>
                        </div>
                      )}

                      {/* Total Members Streak Button */}
                      <button
                        type="button"
                        style={{
                          padding: '6px 14px',
                          borderRadius: '99px',
                          fontSize: '0.8rem',
                          fontWeight: 700,
                          border: '1px solid',
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '6px',
                          background: leaderboardTab === 'all' ? '#ecfdf5' : '#ffffff',
                          color: leaderboardTab === 'all' ? '#065f46' : '#4b5563',
                          borderColor: leaderboardTab === 'all' ? '#a7f3d0' : '#e5e7eb',
                          boxShadow: leaderboardTab === 'all' ? '0 1px 3px rgba(6,95,70,0.1)' : 'none',
                        }}
                        onClick={() => setLeaderboardTab('all')}
                      >
                        <Award size={14} />
                        Total Members Streak ({leaderboardData.allTierMembers?.length || 0})
                      </button>

                      {/* Squads Leaderboard Comparison Button */}
                      <button
                        type="button"
                        style={{
                          padding: '6px 14px',
                          borderRadius: '99px',
                          fontSize: '0.8rem',
                          fontWeight: 700,
                          border: '1px solid',
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '6px',
                          background: leaderboardTab === 'groups' ? '#ecfdf5' : '#ffffff',
                          color: leaderboardTab === 'groups' ? '#065f46' : '#4b5563',
                          borderColor: leaderboardTab === 'groups' ? '#a7f3d0' : '#e5e7eb',
                          boxShadow: leaderboardTab === 'groups' ? '0 1px 3px rgba(6,95,70,0.1)' : 'none',
                        }}
                        onClick={() => setLeaderboardTab('groups')}
                      >
                        <TrendingUp size={14} />
                        Squads Leaderboard ({leaderboardData.subGroupStandings?.length || 0})
                      </button>

                      {/* Refresh Button */}
                      <button
                        type="button"
                        onClick={() => loadAdminLeaderboard(selectedTier, leaderboardSelectedSubGroup)}
                        style={{
                          padding: '6px 10px',
                          borderRadius: '99px',
                          fontSize: '0.8rem',
                          border: '1px solid #E5E7EB',
                          background: '#FFFFFF',
                          color: '#6B7280',
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '4px',
                        }}
                        title="Refresh leaderboard data"
                      >
                        <RotateCw size={13} className={leaderboardLoading ? 'animate-spin' : ''} />
                      </button>
                    </div>
                  </div>

                  {/* Segmented Metric Switcher: Active Streak vs Max Streak & Org Timeframe */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '1.25rem', flexWrap: 'wrap', justifyContent: 'space-between', paddingBottom: '0.85rem', borderBottom: '1px solid #F3F4F6' }}>
                    <div style={{ display: 'inline-flex', background: '#F3F4F6', padding: '3px', borderRadius: '10px' }}>
                      <button
                        type="button"
                        onClick={() => setLeaderboardMetric('active')}
                        style={{
                          padding: '6px 14px',
                          borderRadius: '8px',
                          border: 'none',
                          fontSize: '0.82rem',
                          fontWeight: 700,
                          cursor: 'pointer',
                          background: leaderboardMetric === 'active' ? '#FFFFFF' : 'transparent',
                          color: leaderboardMetric === 'active' ? '#D97706' : '#6B7280',
                          boxShadow: leaderboardMetric === 'active' ? '0 1px 3px rgba(0,0,0,0.1)' : 'none',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '6px',
                          transition: 'all 0.15s ease'
                        }}
                      >
                        <Flame size={15} /> Active Streak
                      </button>
                      <button
                        type="button"
                        onClick={() => setLeaderboardMetric('max')}
                        style={{
                          padding: '6px 14px',
                          borderRadius: '8px',
                          border: 'none',
                          fontSize: '0.82rem',
                          fontWeight: 700,
                          cursor: 'pointer',
                          background: leaderboardMetric === 'max' ? '#FFFFFF' : 'transparent',
                          color: leaderboardMetric === 'max' ? '#7C3AED' : '#6B7280',
                          boxShadow: leaderboardMetric === 'max' ? '0 1px 3px rgba(0,0,0,0.1)' : 'none',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '6px',
                          transition: 'all 0.15s ease'
                        }}
                      >
                        <Trophy size={15} /> Max Streak (All-Time Record)
                      </button>
                    </div>

                    <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '0.78rem', color: '#6B7280', background: '#F9FAFB', border: '1px solid #E5E7EB', padding: '4px 10px', borderRadius: '8px' }}>
                      <Clock size={13} color="#9CA3AF" />
                      <span>Leaderboard Window: <strong>{timeframeLabel}</strong></span>
                    </div>
                  </div>

                  {/* Search Bar for Members View */}
                  {leaderboardTab !== 'groups' && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1.25rem', background: '#F9FAFB', border: '1px solid #E5E7EB', borderRadius: '10px', padding: '6px 12px' }}>
                      <Search size={15} color="#9CA3AF" />
                      <input
                        type="text"
                        placeholder="Search employee by name or squad..."
                        value={leaderboardSearch}
                        onChange={(e) => setLeaderboardSearch(e.target.value)}
                        style={{
                          border: 'none',
                          background: 'transparent',
                          outline: 'none',
                          width: '100%',
                          fontSize: '0.84rem',
                          color: '#1F2937',
                        }}
                      />
                      {leaderboardSearch && (
                        <button
                          type="button"
                          onClick={() => setLeaderboardSearch('')}
                          style={{ border: 'none', background: 'transparent', color: '#9CA3AF', cursor: 'pointer', fontSize: '0.8rem' }}
                        >
                          ✕
                        </button>
                      )}
                    </div>
                  )}

                  {/* ── SQUADS COMPARISON TABLE VIEW ── */}
                  {leaderboardTab === 'groups' ? (
                    <div style={{ overflowX: 'auto', marginTop: '0.5rem' }}>
                      <table className="donezo-table" style={{ width: '100%', fontSize: '0.88rem' }}>
                        <thead>
                          <tr style={{ background: '#F9FAFB', borderBottom: '2px solid #E5E7EB' }}>
                            <th style={{ padding: '10px 14px', textAlign: 'left' }}>Rank</th>
                            <th style={{ padding: '10px 14px', textAlign: 'left' }}>Squad / Sub-Group</th>
                            <th style={{ padding: '10px 14px', textAlign: 'center' }}>Members</th>
                            <th style={{ padding: '10px 14px', textAlign: 'center' }}>Avg Streak</th>
                            <th style={{ padding: '10px 14px', textAlign: 'center' }}>Tasks Completed</th>
                            <th style={{ padding: '10px 14px', textAlign: 'center' }}>Status</th>
                          </tr>
                        </thead>
                        <tbody>
                          {(!leaderboardData.subGroupStandings || leaderboardData.subGroupStandings.length === 0) ? (
                            <tr>
                              <td colSpan={6} style={{ textAlign: 'center', padding: '2rem', color: '#9CA3AF' }}>
                                No sub-groups created yet. All participants are competing as a single cohort.
                              </td>
                            </tr>
                          ) : (
                            leaderboardData.subGroupStandings.map((sg, idx) => (
                              <tr
                                key={sg.subGroupName || idx}
                                style={{
                                  borderBottom: '1px solid #E5E7EB',
                                }}
                              >
                                <td style={{ padding: '12px 14px', fontWeight: 800 }}>
                                  {idx === 0 && '🥇 #1'}
                                  {idx === 1 && '🥈 #2'}
                                  {idx === 2 && '🥉 #3'}
                                  {idx > 2 && `#${idx + 1}`}
                                </td>
                                <td style={{ padding: '12px 14px' }}>
                                  <strong>#{sg.subGroupName}</strong>
                                </td>
                                <td style={{ padding: '12px 14px', textAlign: 'center', fontWeight: 600 }}>
                                  {sg.membersCount}
                                </td>
                                <td style={{ padding: '12px 14px', textAlign: 'center', fontWeight: 700, color: '#D97706' }}>
                                  🔥 {sg.averageStreak}
                                </td>
                                <td style={{ padding: '12px 14px', textAlign: 'center', fontWeight: 700, color: '#059669' }}>
                                  ✓ {sg.totalTasksDone}
                                </td>
                                <td style={{ padding: '12px 14px', textAlign: 'center' }}>
                                  <span style={{ fontSize: '0.75rem', background: sg.averageStreak >= 2 ? '#D1FAE5' : '#FEF3C7', color: sg.averageStreak >= 2 ? '#065F46' : '#92400E', padding: '3px 9px', borderRadius: '9999px', fontWeight: 700 }}>
                                    {sg.averageStreak >= 2 ? 'High Momentum' : 'In Progress'}
                                  </span>
                                </td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <>
                      {/* Podium for Top 3 Members */}
                      {hasActivity && (
                        <div className="pupa-podium-container">
                          {/* 2nd Place */}
                          {top2 && (
                            <div className="pupa-podium-card silver">
                              <div className="pupa-podium-medal">🥈</div>
                              <div className="pupa-podium-avatar">
                                {top2.avatar ? (
                                  <img src={top2.avatar} alt={top2.name} />
                                ) : (
                                  <span>{top2.name?.charAt(0) || '2'}</span>
                                )}
                              </div>
                              <h4 className="pupa-podium-name">{top2.name}</h4>
                              <span className="pupa-podium-xp">⭐ {top2.xp?.toLocaleString() || 0} XP</span>
                              {leaderboardMetric === 'max' ? (
                                <>
                                  <span className="pupa-podium-streak" style={{ color: '#7C3AED' }}>🏆 {top2.longestStreak || top2.currentStreak || 0}d Max</span>
                                  <span style={{ fontSize: '0.72rem', color: '#6B7280', fontWeight: 600 }}>🔥 Active: {top2.currentStreak || 0}d</span>
                                </>
                              ) : (
                                <>
                                  <span className="pupa-podium-streak">🔥 {top2.currentStreak || 0} Active</span>
                                  <span style={{ fontSize: '0.72rem', color: '#6B7280', fontWeight: 600 }}>🏆 Best: {top2.longestStreak || top2.currentStreak || 0}d</span>
                                </>
                              )}
                              <div className="pupa-podium-stand silver-stand">2nd</div>
                            </div>
                          )}

                          {/* 1st Place */}
                          {top1 && (
                            <div className="pupa-podium-card gold">
                              <div className="pupa-podium-crown">👑</div>
                              <div className="pupa-podium-medal">🥇</div>
                              <div className="pupa-podium-avatar gold-avatar">
                                {top1.avatar ? (
                                  <img src={top1.avatar} alt={top1.name} />
                                ) : (
                                  <span>{top1.name?.charAt(0) || '1'}</span>
                                )}
                              </div>
                              <h4 className="pupa-podium-name">{top1.name}</h4>
                              <span className="pupa-podium-xp">⭐ {top1.xp?.toLocaleString() || 0} XP</span>
                              {leaderboardMetric === 'max' ? (
                                <>
                                  <span className="pupa-podium-streak" style={{ color: '#7C3AED' }}>🏆 {top1.longestStreak || top1.currentStreak || 0}d Max</span>
                                  <span style={{ fontSize: '0.72rem', color: '#6B7280', fontWeight: 600 }}>🔥 Active: {top1.currentStreak || 0}d</span>
                                </>
                              ) : (
                                <>
                                  <span className="pupa-podium-streak">🔥 {top1.currentStreak || 0} Active</span>
                                  <span style={{ fontSize: '0.72rem', color: '#6B7280', fontWeight: 600 }}>🏆 Best: {top1.longestStreak || top1.currentStreak || 0}d</span>
                                </>
                              )}
                              <div className="pupa-podium-stand gold-stand">1st</div>
                            </div>
                          )}

                          {/* 3rd Place */}
                          {top3 && (
                            <div className="pupa-podium-card bronze">
                              <div className="pupa-podium-medal">🥉</div>
                              <div className="pupa-podium-avatar">
                                {top3.avatar ? (
                                  <img src={top3.avatar} alt={top3.name} />
                                ) : (
                                  <span>{top3.name?.charAt(0) || '3'}</span>
                                )}
                              </div>
                              <h4 className="pupa-podium-name">{top3.name}</h4>
                              <span className="pupa-podium-xp">⭐ {top3.xp?.toLocaleString() || 0} XP</span>
                              {leaderboardMetric === 'max' ? (
                                <>
                                  <span className="pupa-podium-streak" style={{ color: '#7C3AED' }}>🏆 {top3.longestStreak || top3.currentStreak || 0}d Max</span>
                                  <span style={{ fontSize: '0.72rem', color: '#6B7280', fontWeight: 600 }}>🔥 Active: {top3.currentStreak || 0}d</span>
                                </>
                              ) : (
                                <>
                                  <span className="pupa-podium-streak">🔥 {top3.currentStreak || 0} Active</span>
                                  <span style={{ fontSize: '0.72rem', color: '#6B7280', fontWeight: 600 }}>🏆 Best: {top3.longestStreak || top3.currentStreak || 0}d</span>
                                </>
                              )}
                              <div className="pupa-podium-stand bronze-stand">3rd</div>
                            </div>
                          )}
                        </div>
                      )}

                      {/* Full Member Leaderboard Table */}
                      <div className="pupa-leaderboard-list">
                        {displayMembers.length === 0 ? (
                          <div style={{ textAlign: 'center', padding: '2.5rem', color: '#9CA3AF' }}>
                            {leaderboardLoading ? 'Loading leaderboard...' : 'No members found in this view.'}
                          </div>
                        ) : (
                          displayMembers.map((member, index) => {
                            const hasMemberActivity = (member.currentStreak || 0) > 0 || (member.longestStreak || 0) > 0 || (member.xp || 0) > 0;
                            return (
                              <div
                                key={member.id || index}
                                className="pupa-leaderboard-row"
                                style={{
                                  display: 'flex',
                                  alignItems: 'center',
                                  gap: '0.85rem',
                                  background: '#FFFFFF',
                                  border: '1px solid #E5E7EB',
                                  borderRadius: '12px',
                                  padding: '0.75rem 1rem',
                                }}
                              >
                                <div className="pupa-lb-rank" style={{ fontSize: '1rem', fontWeight: 800, width: '36px', textAlign: 'center' }}>
                                  {hasMemberActivity ? (
                                    index === 0 ? '🥇' : index === 1 ? '🥈' : index === 2 ? '🥉' : `#${index + 1}`
                                  ) : (
                                    <span style={{ color: '#9CA3AF', fontSize: '0.85rem' }}>#{index + 1}</span>
                                  )}
                                </div>

                                <div
                                  className="pupa-lb-avatar-col"
                                  style={{
                                    width: '38px',
                                    height: '38px',
                                    borderRadius: '10px',
                                    overflow: 'hidden',
                                    background: '#10B981',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    color: '#FFFFFF',
                                    fontWeight: 800,
                                    flexShrink: 0,
                                  }}
                                >
                                  {member.avatar ? (
                                    <img src={member.avatar} alt={member.name} className="pupa-lb-avatar-img" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                                  ) : (
                                    <div className="pupa-lb-avatar-fallback">
                                      {member.name?.charAt(0) || 'U'}
                                    </div>
                                  )}
                                </div>

                                <div className="pupa-lb-info-col" style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
                                  <div className="pupa-lb-name-row" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                    <span className="pupa-lb-name" style={{ fontSize: '0.9rem', fontWeight: 800, color: '#111827' }}>{member.name}</span>
                                  </div>
                                  <span className="pupa-lb-sub" style={{ fontSize: '0.75rem', color: '#6B7280' }}>
                                    {selectedTier === 'all' ? (member.division || 'All Divisions') : selectedTier} {member.subGroup ? `• #${member.subGroup}` : ''}
                                  </span>
                                </div>

                                <div style={{ display: 'flex', alignItems: 'center', gap: '1.25rem' }}>
                                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', minWidth: '85px' }}>
                                    {leaderboardMetric === 'max' ? (
                                      <>
                                        <div
                                          style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '0.85rem', fontWeight: 700, color: (member.longestStreak || 0) > 0 ? '#7C3AED' : '#9CA3AF' }}
                                          title={`Maximum Achieved Streak: ${member.longestStreak || 0} days`}
                                        >
                                          <span>🏆</span>
                                          <span>{member.longestStreak || member.currentStreak || 0}d max</span>
                                        </div>
                                        <div style={{ fontSize: '0.7rem', color: '#6B7280', fontWeight: 600 }} title={`Active Streak: ${member.currentStreak || 0} days`}>
                                          🔥 Active: {member.currentStreak || 0}d
                                        </div>
                                      </>
                                    ) : (
                                      <>
                                        <div
                                          style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '0.85rem', fontWeight: 700, color: (member.currentStreak || 0) > 0 ? '#D97706' : '#9CA3AF' }}
                                          title={`Active Streak: ${member.currentStreak || 0} consecutive days`}
                                        >
                                          <span>🔥</span>
                                          <span>{member.currentStreak || 0}d active</span>
                                        </div>
                                        <div style={{ fontSize: '0.7rem', color: '#6B7280', fontWeight: 600 }} title={`Maximum Achieved Streak: ${member.longestStreak || 0} days`}>
                                          🏆 Best: {member.longestStreak || member.currentStreak || 0}d
                                        </div>
                                      </>
                                    )}
                                  </div>

                                  <div style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '0.85rem', fontWeight: 800, color: '#F59E0B', minWidth: '70px', justifyContent: 'flex-end' }}>
                                    <span>⭐</span>
                                    <span>{member.xp || 0} XP</span>
                                  </div>
                                </div>
                              </div>
                            );
                          })
                        )}
                      </div>
                    </>
                  )}
                </div>
              </div>
            );
          })()}
        </div>
      </div>

      {/* ── Historical Completion Records Modal (Paginated by Backend) ── */}
      {completionsSprint && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15, 23, 42, 0.65)',
            backdropFilter: 'blur(4px)',
            zIndex: 1100,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '1.5rem',
          }}
          onClick={() => setCompletionsSprint(null)}
        >
          <div
            style={{
              background: '#FFFFFF',
              borderRadius: '16px',
              width: '980px',
              maxWidth: '96vw',
              maxHeight: '90vh',
              display: 'flex',
              flexDirection: 'column',
              boxShadow: '0 20px 45px rgba(0, 0, 0, 0.2)',
              overflow: 'hidden',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div
              style={{
                padding: '1.25rem 1.75rem',
                borderBottom: '1px solid #E5E7EB',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'flex-start',
                background: '#F9FAFB',
              }}
            >
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.35rem' }}>
                  <span
                    style={{
                      background: '#D8F3DC',
                      color: '#1B4332',
                      padding: '2px 8px',
                      borderRadius: '9999px',
                      fontSize: '0.72rem',
                      fontWeight: 800,
                    }}
                  >
                    WEEK #{completionsSprint.weekNumber}
                  </span>
                  <span style={{ fontSize: '0.8rem', color: '#6B7280', fontWeight: 600 }}>
                    {completionsSprint.tier}
                  </span>
                </div>
                <h3 style={{ margin: 0, fontSize: '1.2rem', fontWeight: 800, color: '#111827' }}>
                  Historical Completion Records by Date &amp; Member
                </h3>
                <p style={{ margin: '0.2rem 0 0', fontSize: '0.84rem', color: '#6B7280' }}>
                  {completionsSprint.title} • {completionsPagination.total} Total Submissions Recorded
                </p>
              </div>

              <button
                type="button"
                onClick={() => setCompletionsSprint(null)}
                style={{
                  background: 'transparent',
                  border: 'none',
                  fontSize: '1.25rem',
                  color: '#6B7280',
                  cursor: 'pointer',
                  padding: '4px',
                }}
              >
                ✕
              </button>
            </div>

            {/* Filter Toolbar */}
            <div
              style={{
                padding: '1rem 1.75rem',
                borderBottom: '1px solid #E5E7EB',
                display: 'flex',
                flexWrap: 'wrap',
                gap: '0.85rem',
                alignItems: 'center',
                justifyContent: 'space-between',
                background: '#FFFFFF',
              }}
            >
              {/* Task Filter Tabs */}
              <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  onClick={() => {
                    setCompletionsFilterTaskIndex('all');
                    loadCompletions(completionsSprint._id, 1, 'all', completionsSearchMember, completionsDateFrom, completionsDateTo);
                  }}
                  style={{
                    padding: '0.35rem 0.75rem',
                    borderRadius: '8px',
                    fontSize: '0.78rem',
                    fontWeight: 700,
                    border: '1px solid',
                    borderColor: completionsFilterTaskIndex === 'all' ? '#1B4332' : '#E5E7EB',
                    background: completionsFilterTaskIndex === 'all' ? '#1B4332' : '#F9FAFB',
                    color: completionsFilterTaskIndex === 'all' ? '#FFFFFF' : '#374151',
                    cursor: 'pointer',
                  }}
                >
                  All Tasks (4)
                </button>

                {completionsSprint.tasks?.map((t) => (
                  <button
                    key={t.taskIndex}
                    type="button"
                    onClick={() => {
                      setCompletionsFilterTaskIndex(t.taskIndex);
                      loadCompletions(completionsSprint._id, 1, t.taskIndex, completionsSearchMember, completionsDateFrom, completionsDateTo);
                    }}
                    style={{
                      padding: '0.35rem 0.75rem',
                      borderRadius: '8px',
                      fontSize: '0.78rem',
                      fontWeight: 700,
                      border: '1px solid',
                      borderColor: completionsFilterTaskIndex === t.taskIndex ? '#1B4332' : '#E5E7EB',
                      background: completionsFilterTaskIndex === t.taskIndex ? '#1B4332' : '#F9FAFB',
                      color: completionsFilterTaskIndex === t.taskIndex ? '#FFFFFF' : '#374151',
                      cursor: 'pointer',
                    }}
                  >
                    Task #{t.taskIndex}
                  </button>
                ))}
              </div>

              {/* Member Search & Date Range */}
              <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
                <input
                  type="text"
                  placeholder="Search member or email..."
                  value={completionsSearchMember}
                  onChange={(e) => setCompletionsSearchMember(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      loadCompletions(completionsSprint._id, 1, completionsFilterTaskIndex, e.target.value, completionsDateFrom, completionsDateTo);
                    }
                  }}
                  style={{
                    padding: '0.4rem 0.75rem',
                    border: '1px solid #D1D5DB',
                    borderRadius: '8px',
                    fontSize: '0.8rem',
                    width: '180px',
                  }}
                />

                <input
                  type="date"
                  value={completionsDateFrom}
                  onChange={(e) => {
                    setCompletionsDateFrom(e.target.value);
                    loadCompletions(completionsSprint._id, 1, completionsFilterTaskIndex, completionsSearchMember, e.target.value, completionsDateTo);
                  }}
                  style={{
                    padding: '0.38rem 0.6rem',
                    border: '1px solid #D1D5DB',
                    borderRadius: '8px',
                    fontSize: '0.78rem',
                  }}
                  title="Date from"
                />

                <input
                  type="date"
                  value={completionsDateTo}
                  onChange={(e) => {
                    setCompletionsDateTo(e.target.value);
                    loadCompletions(completionsSprint._id, 1, completionsFilterTaskIndex, completionsSearchMember, completionsDateFrom, e.target.value);
                  }}
                  style={{
                    padding: '0.38rem 0.6rem',
                    border: '1px solid #D1D5DB',
                    borderRadius: '8px',
                    fontSize: '0.78rem',
                  }}
                  title="Date to"
                />

                <button
                  type="button"
                  onClick={() => loadCompletions(completionsSprint._id, 1, completionsFilterTaskIndex, completionsSearchMember, completionsDateFrom, completionsDateTo)}
                  style={{
                    background: '#1B4332',
                    color: '#FFFFFF',
                    border: 'none',
                    padding: '0.42rem 0.85rem',
                    borderRadius: '8px',
                    fontSize: '0.78rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  Filter
                </button>
              </div>
            </div>

            {/* Table Content */}
            <div style={{ flex: 1, overflowY: 'auto', padding: '1rem 1.75rem' }}>
              {completionsLoading ? (
                <div style={{ textAlign: 'center', padding: '3rem', color: '#6B7280' }}>
                  Loading completion records...
                </div>
              ) : completionsData.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '3.5rem', color: '#9CA3AF' }}>
                  <Users size={36} style={{ margin: '0 auto 0.5rem', opacity: 0.5 }} />
                  <div style={{ fontWeight: 700, fontSize: '1rem', color: '#374151' }}>
                    No completion records found
                  </div>
                  <p style={{ margin: '0.35rem 0 0', fontSize: '0.84rem' }}>
                    No member has submitted proof matching the selected task and date filters yet.
                  </p>
                </div>
              ) : (
                <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.84rem' }}>
                  <thead>
                    <tr style={{ borderBottom: '2px solid #E5E7EB', color: '#6B7280', fontSize: '0.74rem', textTransform: 'uppercase' }}>
                      <th style={{ padding: '0.75rem 0.5rem' }}>Date &amp; Time</th>
                      <th style={{ padding: '0.75rem 0.5rem' }}>Member</th>
                      <th style={{ padding: '0.75rem 0.5rem' }}>Task</th>
                      <th style={{ padding: '0.75rem 0.5rem' }}>Deliverable Proof</th>
                      <th style={{ padding: '0.75rem 0.5rem' }}>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {completionsData.map((sub) => (
                      <tr key={sub._id} style={{ borderBottom: '1px solid #F3F4F6' }}>
                        {/* Date & Time */}
                        <td style={{ padding: '0.85rem 0.5rem', whiteSpace: 'nowrap', verticalAlign: 'top', color: '#374151', fontWeight: 600 }}>
                          <div>
                            {new Date(sub.submittedAt).toLocaleDateString('en-US', {
                              year: 'numeric',
                              month: 'short',
                              day: 'numeric',
                            })}
                          </div>
                          <div style={{ fontSize: '0.72rem', color: '#9CA3AF' }}>
                            {new Date(sub.submittedAt).toLocaleTimeString('en-US', {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </div>
                        </td>

                        {/* Member */}
                        <td style={{ padding: '0.85rem 0.5rem', verticalAlign: 'top' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                            <div
                              style={{
                                width: '34px',
                                height: '34px',
                                borderRadius: '8px',
                                background: '#1B4332',
                                color: '#FFFFFF',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                fontWeight: 800,
                                fontSize: '0.8rem',
                                overflow: 'hidden',
                                flexShrink: 0,
                              }}
                            >
                              {sub.member?.avatar ? (
                                <img src={sub.member.avatar} alt="Avatar" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                              ) : (
                                sub.member?.name?.[0] || 'U'
                              )}
                            </div>
                            <div>
                              <div style={{ fontWeight: 700, color: '#111827' }}>
                                {sub.member?.name}
                              </div>
                              <div style={{ fontSize: '0.74rem', color: '#6B7280' }}>
                                {sub.member?.email}
                              </div>
                              <div style={{ display: 'flex', gap: '4px', marginTop: '2px' }}>
                                <span
                                  style={{
                                    fontSize: '0.66rem',
                                    padding: '1px 5px',
                                    borderRadius: '4px',
                                    background: '#F3F4F6',
                                    color: '#4B5563',
                                  }}
                                >
                                  {sub.member?.subGroup}
                                </span>
                              </div>
                            </div>
                          </div>
                        </td>

                        {/* Task */}
                        <td style={{ padding: '0.85rem 0.5rem', verticalAlign: 'top' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', marginBottom: '2px' }}>
                            <span
                              style={{
                                background: '#E5E7EB',
                                color: '#374151',
                                padding: '1px 5px',
                                borderRadius: '4px',
                                fontSize: '0.68rem',
                                fontWeight: 800,
                              }}
                            >
                              Task #{sub.taskIndex}
                            </span>
                            <span
                              style={{
                                fontSize: '0.66rem',
                                padding: '1px 5px',
                                borderRadius: '4px',
                                background: sub.submissionType === 'image' ? '#FEF3C7' : sub.submissionType === 'link' ? '#E0E7FF' : '#F3F4F6',
                                color: sub.submissionType === 'image' ? '#92400E' : sub.submissionType === 'link' ? '#3730A3' : '#374151',
                                fontWeight: 700,
                                textTransform: 'uppercase',
                              }}
                            >
                              {sub.submissionType}
                            </span>
                          </div>
                          <div style={{ fontWeight: 600, color: '#1F2937', maxWidth: '240px' }}>
                            {sub.taskTitle}
                          </div>
                        </td>

                        {/* Deliverable Proof */}
                        <td style={{ padding: '0.85rem 0.5rem', verticalAlign: 'top', maxWidth: '280px' }}>
                          {sub.submissionType === 'link' && (
                            <a
                              href={sub.submissionValue}
                              target="_blank"
                              rel="noreferrer"
                              style={{
                                color: '#2563EB',
                                textDecoration: 'none',
                                fontWeight: 600,
                                wordBreak: 'break-all',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '4px',
                              }}
                            >
                              🔗 View Link
                            </a>
                          )}

                          {sub.submissionType === 'image' && (
                            <div
                              style={{ cursor: 'pointer', display: 'inline-block' }}
                              onClick={() => setPreviewImage(sub.submissionValue)}
                              title="Click to zoom proof image"
                            >
                              <img
                                src={sub.submissionValue}
                                alt="Proof"
                                style={{
                                  width: '56px',
                                  height: '56px',
                                  objectFit: 'cover',
                                  borderRadius: '8px',
                                  border: '1px solid #D1D5DB',
                                }}
                              />
                            </div>
                          )}

                          {sub.submissionType === 'text' && (
                            <div
                              style={{
                                background: '#F9FAFB',
                                border: '1px solid #E5E7EB',
                                padding: '0.5rem',
                                borderRadius: '6px',
                                fontSize: '0.78rem',
                                color: '#374151',
                                lineHeight: 1.4,
                                whiteSpace: 'pre-wrap',
                                maxHeight: '80px',
                                overflowY: 'auto',
                              }}
                            >
                              "{sub.submissionValue}"
                            </div>
                          )}
                        </td>

                        {/* Status */}
                        <td style={{ padding: '0.85rem 0.5rem', verticalAlign: 'top', whiteSpace: 'nowrap' }}>
                          <span
                            style={{
                              background: '#DCFCE7',
                              color: '#15803D',
                              padding: '3px 8px',
                              borderRadius: '9999px',
                              fontSize: '0.72rem',
                              fontWeight: 700,
                            }}
                          >
                            ✓ Completed
                          </span>
                          {(sub.reactionsCount > 0 || sub.commentsCount > 0) && (
                            <div style={{ fontSize: '0.7rem', color: '#6B7280', marginTop: '4px' }}>
                              {sub.reactionsCount > 0 && `❤️ ${sub.reactionsCount} `}
                              {sub.commentsCount > 0 && `💬 ${sub.commentsCount}`}
                            </div>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>

            {/* Backend Pagination Footer */}
            <div
              style={{
                padding: '0.85rem 1.75rem',
                borderTop: '1px solid #E5E7EB',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                background: '#F9FAFB',
                fontSize: '0.82rem',
                color: '#6B7280',
              }}
            >
              <div>
                Showing {completionsPagination.total > 0 ? (completionsPagination.page - 1) * completionsPagination.limit + 1 : 0} to{' '}
                {Math.min(completionsPagination.page * completionsPagination.limit, completionsPagination.total)} of{' '}
                {completionsPagination.total} completions
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <span>
                  Page {completionsPagination.page} of {completionsPagination.totalPages}
                </span>

                <button
                  type="button"
                  disabled={completionsPagination.page <= 1 || completionsLoading}
                  onClick={() =>
                    loadCompletions(
                      completionsSprint._id,
                      completionsPagination.page - 1,
                      completionsFilterTaskIndex,
                      completionsSearchMember,
                      completionsDateFrom,
                      completionsDateTo
                    )
                  }
                  style={{
                    padding: '0.35rem 0.75rem',
                    borderRadius: '6px',
                    border: '1px solid #D1D5DB',
                    background: '#FFFFFF',
                    cursor: completionsPagination.page <= 1 ? 'not-allowed' : 'pointer',
                    opacity: completionsPagination.page <= 1 ? 0.5 : 1,
                    fontWeight: 600,
                  }}
                >
                  Previous
                </button>

                <button
                  type="button"
                  disabled={completionsPagination.page >= completionsPagination.totalPages || completionsLoading}
                  onClick={() =>
                    loadCompletions(
                      completionsSprint._id,
                      completionsPagination.page + 1,
                      completionsFilterTaskIndex,
                      completionsSearchMember,
                      completionsDateFrom,
                      completionsDateTo
                    )
                  }
                  style={{
                    padding: '0.35rem 0.75rem',
                    borderRadius: '6px',
                    border: '1px solid #D1D5DB',
                    background: '#FFFFFF',
                    cursor: completionsPagination.page >= completionsPagination.totalPages ? 'not-allowed' : 'pointer',
                    opacity: completionsPagination.page >= completionsPagination.totalPages ? 0.5 : 1,
                    fontWeight: 600,
                  }}
                >
                  Next
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Inspection Modal: View Daily Tasks & Image Proofs */}
      {selectedSubmissionModal && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15, 23, 42, 0.65)',
            backdropFilter: 'blur(4px)',
            zIndex: 1100,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '1.5rem',
          }}
          onClick={() => setSelectedSubmissionModal(null)}
        >
          <div
            style={{
              background: '#FFFFFF',
              borderRadius: '16px',
              maxWidth: '720px',
              width: '100%',
              maxHeight: '90vh',
              overflowY: 'auto',
              boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)',
              display: 'flex',
              flexDirection: 'column',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div
              style={{
                padding: '1.25rem 1.5rem',
                borderBottom: '1px solid #E5E7EB',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'flex-start',
                background: '#F9FAFB',
                borderTopLeftRadius: '16px',
                borderTopRightRadius: '16px',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <div
                  style={{
                    width: 44,
                    height: 44,
                    borderRadius: '50%',
                    background: '#1B4332',
                    color: '#FFFFFF',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontWeight: 800,
                    fontSize: '1.1rem',
                  }}
                >
                  {selectedSubmissionModal.employee?.name?.charAt(0) || 'E'}
                </div>
                <div>
                  <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 800, color: '#111827' }}>
                    {selectedSubmissionModal.employee?.name}
                  </h3>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '3px', flexWrap: 'wrap' }}>
                    <span style={{ fontSize: '0.78rem', color: '#6B7280' }}>
                      {selectedSubmissionModal.employee?.email}
                    </span>
                    <span style={{ fontSize: '0.72rem', background: '#E0E7FF', color: '#3730A3', padding: '1px 8px', borderRadius: '999px', fontWeight: 600 }}>
                      {selectedSubmissionModal.employee?.division}
                    </span>
                    {selectedSubmissionModal.employee?.subGroup && (
                      <span style={{ fontSize: '0.72rem', background: '#EFF6FF', color: '#1D4ED8', padding: '1px 8px', borderRadius: '999px', fontWeight: 700 }}>
                        #{selectedSubmissionModal.employee?.subGroup}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setSelectedSubmissionModal(null)}
                style={{
                  background: 'none',
                  border: 'none',
                  color: '#6B7280',
                  cursor: 'pointer',
                  padding: '4px',
                  borderRadius: '6px',
                }}
              >
                <X size={20} />
              </button>
            </div>

            {/* Body */}
            <div style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
              {/* Score & Timing banner */}
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  padding: '0.9rem 1.25rem',
                  background: '#F0FDF4',
                  border: '1px solid #BBF7D0',
                  borderRadius: '12px',
                  flexWrap: 'wrap',
                  gap: '10px',
                }}
              >
                <div>
                  <div style={{ fontSize: '0.75rem', fontWeight: 700, color: '#166534', textTransform: 'uppercase' }}>
                    Daily Transformation Score
                  </div>
                  <div style={{ fontSize: '1.4rem', fontWeight: 900, color: '#14532D', marginTop: '2px' }}>
                    {selectedSubmissionModal.totalPoints} <span style={{ fontSize: '0.95rem', fontWeight: 700, color: '#166534' }}>/ 8 pts</span>
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
                  <div style={{ textAlign: 'right' }}>
                    <div style={{ fontSize: '0.72rem', color: '#4B5563', fontWeight: 600 }}>Current Streak</div>
                    <div style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', color: '#D97706', fontWeight: 800, fontSize: '0.95rem' }}>
                      <Flame size={16} /> {selectedSubmissionModal.streak?.current || 0} Days
                    </div>
                  </div>

                  <div style={{ textAlign: 'right' }}>
                    <div style={{ fontSize: '0.72rem', color: '#4B5563', fontWeight: 600 }}>Submission Time</div>
                    <div style={{ fontSize: '0.85rem', fontWeight: 700, color: '#111827' }}>
                      {selectedSubmissionModal.submittedAt
                        ? new Date(selectedSubmissionModal.submittedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                        : 'Today'}
                    </div>
                  </div>
                </div>
              </div>

              {/* 4 Domains Checklist Breakdown */}
              <div>
                <h4 style={{ margin: '0 0 0.75rem', fontSize: '0.92rem', fontWeight: 800, color: '#111827', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <Layers size={16} color="#1B4332" /> 4-Domain Submitted Checklist
                </h4>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '10px' }}>
                  {/* 1. Personal */}
                  <div style={{ border: '1px solid #E5E7EB', borderRadius: '10px', padding: '12px', background: '#FAFAFA' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                      <span style={{ fontWeight: 800, fontSize: '0.82rem', color: '#065F46' }}>🏃 Personal (Max 3 pts)</span>
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '0.8rem' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: selectedSubmissionModal.items?.personal?.healthGym ? '#15803D' : '#9CA3AF' }}>
                        {selectedSubmissionModal.items?.personal?.healthGym ? <CheckCircle2 size={15} color="#16A34A" /> : <X size={15} color="#D1D5DB" />}
                        <span>Gym / Exercise (1 pt)</span>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: selectedSubmissionModal.items?.personal?.reading ? '#15803D' : '#9CA3AF' }}>
                        {selectedSubmissionModal.items?.personal?.reading ? <CheckCircle2 size={15} color="#16A34A" /> : <X size={15} color="#D1D5DB" />}
                        <span>Reading (1 pt)</span>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: selectedSubmissionModal.items?.personal?.journaling ? '#15803D' : '#9CA3AF' }}>
                        {selectedSubmissionModal.items?.personal?.journaling ? <CheckCircle2 size={15} color="#16A34A" /> : <X size={15} color="#D1D5DB" />}
                        <span>Journaling (1 pt)</span>
                      </div>
                    </div>
                  </div>

                  {/* 2. Professional */}
                  <div style={{ border: '1px solid #E5E7EB', borderRadius: '10px', padding: '12px', background: '#FAFAFA' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                      <span style={{ fontWeight: 800, fontSize: '0.82rem', color: '#1E40AF' }}>💼 Professional (Max 3 pts)</span>
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '0.8rem' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: selectedSubmissionModal.items?.professional?.linkedin ? '#15803D' : '#9CA3AF' }}>
                        {selectedSubmissionModal.items?.professional?.linkedin ? <CheckCircle2 size={15} color="#16A34A" /> : <X size={15} color="#D1D5DB" />}
                        <span>LinkedIn Presence (2 pts)</span>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: selectedSubmissionModal.items?.professional?.professionalLearning ? '#15803D' : '#9CA3AF' }}>
                        {selectedSubmissionModal.items?.professional?.professionalLearning ? <CheckCircle2 size={15} color="#16A34A" /> : <X size={15} color="#D1D5DB" />}
                        <span>Professional Learning (1 pt)</span>
                      </div>
                    </div>
                  </div>

                  {/* 3. Financial */}
                  <div style={{ border: '1px solid #E5E7EB', borderRadius: '10px', padding: '12px', background: '#FAFAFA' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                      <span style={{ fontWeight: 800, fontSize: '0.82rem', color: '#92400E' }}>💰 Financial (Max 1 pt)</span>
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '0.8rem' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: selectedSubmissionModal.items?.financial?.financialTracking ? '#15803D' : '#9CA3AF' }}>
                        {selectedSubmissionModal.items?.financial?.financialTracking ? <CheckCircle2 size={15} color="#16A34A" /> : <X size={15} color="#D1D5DB" />}
                        <span>Financial Tracking (1 pt)</span>
                      </div>
                    </div>
                  </div>

                  {/* 4. Habit / Time */}
                  <div style={{ border: '1px solid #E5E7EB', borderRadius: '10px', padding: '12px', background: '#FAFAFA' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                      <span style={{ fontWeight: 800, fontSize: '0.82rem', color: '#5B21B6' }}>⏳ Habit &amp; Time (Max 1 pt)</span>
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '0.8rem' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: selectedSubmissionModal.items?.habitTime?.dailyScheduleHabitCalendar ? '#15803D' : '#9CA3AF' }}>
                        {selectedSubmissionModal.items?.habitTime?.dailyScheduleHabitCalendar ? <CheckCircle2 size={15} color="#16A34A" /> : <X size={15} color="#D1D5DB" />}
                        <span>Daily Schedule / Habit Calendar (1 pt)</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Reflection Notes (if any) */}
              {selectedSubmissionModal.notes && (
                <div style={{ background: '#FFFBEB', border: '1px solid #FDE68A', borderRadius: '10px', padding: '12px 16px' }}>
                  <div style={{ fontSize: '0.78rem', fontWeight: 800, color: '#92400E', marginBottom: '4px' }}>
                    📝 Employee Note / Reflection
                  </div>
                  <p style={{ margin: 0, fontSize: '0.85rem', color: '#78350F', lineHeight: 1.5 }}>
                    {selectedSubmissionModal.notes}
                  </p>
                </div>
              )}

              {/* Uploaded Image Proofs Gallery */}
              <div>
                <h4 style={{ margin: '0 0 0.75rem', fontSize: '0.92rem', fontWeight: 800, color: '#111827', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <Camera size={16} color="#1B4332" /> Uploaded Image Proofs
                  {((selectedSubmissionModal.imageProofs?.length || 0) + (selectedSubmissionModal.proofUrl ? 1 : 0)) > 0 && (
                    <span style={{ fontSize: '0.74rem', background: '#DCFCE7', color: '#166534', padding: '1px 8px', borderRadius: '999px', fontWeight: 700 }}>
                      {(selectedSubmissionModal.imageProofs?.length || 0) + (selectedSubmissionModal.proofUrl ? 1 : 0)} photo(s)
                    </span>
                  )}
                </h4>

                {((selectedSubmissionModal.imageProofs?.length || 0) === 0 && !selectedSubmissionModal.proofUrl) ? (
                  <div style={{ padding: '1.5rem', textAlign: 'center', background: '#FAFAFA', border: '1px dashed #D1D5DB', borderRadius: '10px', color: '#6B7280', fontSize: '0.84rem' }}>
                    No image proof was attached for this submission.
                  </div>
                ) : (
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))', gap: '12px' }}>
                    {selectedSubmissionModal.imageProofs?.map((proof, idx) => (
                      <div
                        key={idx}
                        style={{
                          border: '1px solid #E5E7EB',
                          borderRadius: '10px',
                          overflow: 'hidden',
                          background: '#FFFFFF',
                          boxShadow: '0 1px 3px rgba(0,0,0,0.05)',
                        }}
                      >
                        <div
                          style={{
                            height: '140px',
                            background: '#F3F4F6',
                            position: 'relative',
                            cursor: 'pointer',
                            overflow: 'hidden',
                          }}
                          onClick={() => setPreviewImage(proof.url)}
                        >
                          <img
                            src={proof.url}
                            alt={`Proof ${idx + 1}`}
                            style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                          />
                          <div
                            style={{
                              position: 'absolute',
                              top: '6px',
                              left: '6px',
                              background: 'rgba(0,0,0,0.65)',
                              color: '#FFFFFF',
                              fontSize: '0.68rem',
                              padding: '2px 6px',
                              borderRadius: '4px',
                              textTransform: 'capitalize',
                              fontWeight: 700,
                            }}
                          >
                            {proof.domain || 'Proof'}
                          </div>
                        </div>
                        <div style={{ padding: '8px 10px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <span style={{ fontSize: '0.74rem', color: '#4B5563', fontWeight: 600 }}>Proof #{idx + 1}</span>
                          <button
                            type="button"
                            onClick={() => setPreviewImage(proof.url)}
                            style={{
                              background: 'none',
                              border: 'none',
                              color: '#1B4332',
                              fontSize: '0.74rem',
                              fontWeight: 700,
                              cursor: 'pointer',
                              display: 'flex',
                              alignItems: 'center',
                              gap: '3px',
                            }}
                          >
                            <Eye size={12} /> View Full
                          </button>
                        </div>
                      </div>
                    ))}

                    {/* Legacy proofUrl if not in array */}
                    {selectedSubmissionModal.proofUrl && !selectedSubmissionModal.imageProofs?.some(p => p.url === selectedSubmissionModal.proofUrl) && (
                      <div
                        style={{
                          border: '1px solid #E5E7EB',
                          borderRadius: '10px',
                          overflow: 'hidden',
                          background: '#FFFFFF',
                          boxShadow: '0 1px 3px rgba(0,0,0,0.05)',
                        }}
                      >
                        <div
                          style={{
                            height: '140px',
                            background: '#F3F4F6',
                            cursor: 'pointer',
                            overflow: 'hidden',
                          }}
                          onClick={() => setPreviewImage(selectedSubmissionModal.proofUrl)}
                        >
                          <img
                            src={selectedSubmissionModal.proofUrl}
                            alt="Primary Proof"
                            style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                          />
                        </div>
                        <div style={{ padding: '8px 10px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <span style={{ fontSize: '0.74rem', color: '#4B5563', fontWeight: 600 }}>Primary Proof</span>
                          <button
                            type="button"
                            onClick={() => setPreviewImage(selectedSubmissionModal.proofUrl)}
                            style={{
                              background: 'none',
                              border: 'none',
                              color: '#1B4332',
                              fontSize: '0.74rem',
                              fontWeight: 700,
                              cursor: 'pointer',
                            }}
                          >
                            View Full
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Full Image Proof Zoom Modal */}
      {previewImage && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0, 0, 0, 0.85)',
            zIndex: 1200,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '2rem',
          }}
          onClick={() => setPreviewImage(null)}
        >
          <div style={{ position: 'relative', maxWidth: '80vw', maxHeight: '80vh' }} onClick={(e) => e.stopPropagation()}>
            <img
              src={previewImage}
              alt="Enlarged Proof"
              style={{ maxWidth: '100%', maxHeight: '80vh', borderRadius: '12px', boxShadow: '0 10px 30px rgba(0,0,0,0.5)' }}
            />
            <button
              type="button"
              onClick={() => setPreviewImage(null)}
              style={{
                position: 'absolute',
                top: -14,
                right: -14,
                background: '#FFFFFF',
                border: 'none',
                borderRadius: '50%',
                width: 32,
                height: 32,
                cursor: 'pointer',
                fontWeight: 800,
              }}
            >
              ✕
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
