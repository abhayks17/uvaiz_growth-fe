import React, { useState, useEffect } from 'react';
import {
  Users,
  Trophy,
  Flame,
  Award,
  CheckCircle2,
  Clock,
  ExternalLink,
  Layers,
  ArrowRight,
  TrendingUp,
  Image as ImageIcon,
  Link as LinkIcon,
  FileText,
  ShieldCheck,
  ChevronLeft,
  ChevronRight,
  RotateCw,
} from 'lucide-react';
import pupaApi from '../services/pupaApi';

export default function PupaGroupHub({
  employee,
  analyticsData,
  sprintData,
}) {
  const [currentAnalytics, setCurrentAnalytics] = useState(analyticsData);
  const [hubPage, setHubPage] = useState(1);
  const hubLimit = 10;
  const [loadingPage, setLoadingPage] = useState(false);

  useEffect(() => {
    if (analyticsData) {
      setCurrentAnalytics(analyticsData);
    }
  }, [analyticsData]);

  const allTierMembers = currentAnalytics?.allTierMembers || currentAnalytics?.mostStreakMembers || [];
  const topStreakMembers = currentAnalytics?.topStreakMembers || currentAnalytics?.maxStreakMembers || [];
  const inGroupMembers = currentAnalytics?.inGroupMembers || allTierMembers;
  const subGroupStandings = currentAnalytics?.subGroupStandings || [];
  const hasSubGroups = Boolean(subGroupStandings && subGroupStandings.length > 0);

  // Tab: 'squad' (in-group) | 'all' (active streak) | 'top' (all-time peak streak achieved) | 'groups' (squads comparison)
  const [leaderboardTab, setLeaderboardTab] = useState(
    hasSubGroups && employee?.subGroup ? 'squad' : 'all'
  );
  const [showAllTasks, setShowAllTasks] = useState(false);
  const [isMobile, setIsMobile] = useState(
    typeof window !== 'undefined' ? window.innerWidth < 640 : false
  );

  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth < 640);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const handleTabChange = async (newTab) => {
    setLeaderboardTab(newTab);
    setHubPage(1);
    if (newTab === 'groups') return;
    try {
      setLoadingPage(true);
      const res = await pupaApi.getLeaderboardAndAnalytics({ tab: newTab, page: 1, limit: hubLimit });
      if (res.data?.success) {
        setCurrentAnalytics(res.data);
      }
    } catch (err) {
      console.error('Error fetching tab leaderboard data:', err);
    } finally {
      setLoadingPage(false);
    }
  };

  const handlePageChange = async (newPage) => {
    if (newPage === hubPage || newPage < 1) return;
    setHubPage(newPage);
    try {
      setLoadingPage(true);
      const res = await pupaApi.getLeaderboardAndAnalytics({ tab: leaderboardTab, page: newPage, limit: hubLimit });
      if (res.data?.success) {
        setCurrentAnalytics(res.data);
      }
    } catch (err) {
      console.error('Error fetching paginated leaderboard data:', err);
    } finally {
      setLoadingPage(false);
    }
  };

  // Full target list for counts & podium
  const fullTargetList =
    leaderboardTab === 'squad'
      ? inGroupMembers
      : leaderboardTab === 'top'
        ? topStreakMembers
        : allTierMembers;

  const totalTargetCount = currentAnalytics?.pagination?.isPaginated
    ? currentAnalytics.pagination.total
    : fullTargetList.length;

  const totalPages = currentAnalytics?.pagination?.isPaginated
    ? currentAnalytics.pagination.totalPages
    : Math.ceil(totalTargetCount / hubLimit) || 1;

  // Display members: use paginated slice if backend provided it, else slice local array
  const displayMembers = currentAnalytics?.paginatedMembers && currentAnalytics?.pagination?.isPaginated
    ? currentAnalytics.paginatedMembers
    : fullTargetList.slice((hubPage - 1) * hubLimit, hubPage * hubLimit);

  const squadName = employee?.subGroup
    ? `#${employee.subGroup} Squad`
    : `#${employee?.division || 'Team members'} Cohort`;

  const totalMembersCount = employee?.subGroup
    ? inGroupMembers.length
    : (allTierMembers.length || 1);

  const activeMembersCount = (employee?.subGroup ? inGroupMembers : allTierMembers).filter(
    (m) => (m.currentStreak || 0) > 0
  ).length;

  // Top 3 Podium anchored to top 3 leaders of full list
  const top1 = fullTargetList[0] || null;
  const top2 = fullTargetList[1] || null;
  const top3 = fullTargetList[2] || null;

  // Kanban tasks data (from analyticsData.groupKanban or derived from sprint)
  const groupKanban = analyticsData?.groupKanban || {
    sprintTitle: sprintData?.activeSprint?.title || 'Current Sprint',
    todo: [],
    membersPending: [],
    inProgress: [],
    completed: [],
    collectiveProgress: 0,
  };

  const hasBackendKanban = analyticsData?.groupKanban && (
    (groupKanban.todo && groupKanban.todo.length > 0) ||
    (groupKanban.membersPending && groupKanban.membersPending.length > 0) ||
    (groupKanban.inProgress && groupKanban.inProgress.length > 0) ||
    (groupKanban.completed && groupKanban.completed.length > 0)
  );

  let kanbanTodo = [];
  let kanbanMembersPending = [];
  let kanbanCompleted = [];

  if (hasBackendKanban) {
    kanbanTodo = groupKanban.todo || [];
    kanbanMembersPending = groupKanban.membersPending || groupKanban.inProgress || [];
    kanbanCompleted = groupKanban.completed || [];
  } else {
    // Fallback: Fixed 4-Domain Transformation Tasks
    const FIXED_4_DOMAINS_FALLBACK = [
      { domain: 'Personal', taskIndex: 1, title: ' Gym / Physical Exercise', description: 'Daily workout, gym, or physical exercise done.' },
      { domain: 'Personal', taskIndex: 2, title: 'Reading', description: 'Mindset, knowledge, and book reading habit.' },
      { domain: 'Personal', taskIndex: 3, title: 'Journaling', description: 'Daily reflection, gratitude, and mindfulness journaling.' },
      { domain: 'Professional', taskIndex: 4, title: 'LinkedIn Engagement', description: 'Professional presence and networking on LinkedIn.' },
      { domain: 'Professional', taskIndex: 5, title: 'Professional Learning', description: 'Upskilling, career courses, and technical mastery.' },
      { domain: 'Financial', taskIndex: 6, title: 'Financial Tracking', description: 'Daily personal finance and expenditure tracking.' },
      { domain: 'Habit / Time', taskIndex: 7, title: 'Daily Schedule / Habit Calendar', description: 'Time blocking, routine execution, and schedule management.' },
    ];

    FIXED_4_DOMAINS_FALLBACK.forEach((t) => {
      kanbanTodo.push({
        ...t,
        completionPercent: 0,
        completedCount: 0,
        totalSquad: Math.max(totalMembersCount, 1),
        isDoneByMe: false,
        pendingMembersCount: Math.max(totalMembersCount, 1),
      });
    });
  }

  const collectiveProgress = groupKanban.collectiveProgress ?? (
    totalMembersCount > 0
      ? Math.round(
        (displayMembers.reduce((acc, m) => acc + (m.totalTasksDone || 0), 0) /
          Math.max(1, totalMembersCount * 4)) *
        100
      )
      : 0
  );

  return (
    <div className="pupa-group-hub">
      {/* ── 1. Squad Header & Collective Progress ── */}
      <div className="pupa-squad-banner">
        <div className="pupa-squad-top">
          <div className="pupa-squad-title-row">
            <div className="pupa-squad-icon">
              <Users size={24} />
            </div>
            <div>
              <h2>{squadName}</h2>
              <span className="pupa-squad-subtext">
                {employee?.division} Tier • {totalMembersCount} {employee?.subGroup ? 'Squad Members' : 'Cohort Members'}
                {!employee?.subGroup && ' (Whole Group)'}
              </span>
            </div>
          </div>

          <div className="pupa-squad-rank-badge">
            Rank #{employee?.subGroup ? (analyticsData?.mySubGroupRank || 1) : (analyticsData?.myTierRank || 1)} in {employee?.subGroup ? 'Squad' : 'Cohort'}
          </div>
        </div>

        {/* Collective Progress Bar */}
        <div className="pupa-collective-progress-box">
          <div className="pupa-collective-meta">
            <span className="pupa-collective-label">Squad Collective Progress</span>
            <span className="pupa-collective-percent">{Math.min(100, Math.max(0, collectiveProgress))}%</span>
          </div>
          <div className="pupa-collective-track">
            <div
              className="pupa-collective-fill"
              style={{ width: `${Math.min(100, Math.max(5, collectiveProgress))}%` }}
            />
          </div>
          <div className="pupa-collective-summary-row">
            <span>Members active: {activeMembersCount} of {totalMembersCount}</span>
            <span>Total sprint tasks finished: {displayMembers.reduce((sum, m) => sum + (m.totalTasksDone || 0), 0)}</span>
          </div>
        </div>
      </div>

      {/* ── 2. Group Tasks (Kanban Board View) ── */}
      <div className="pupa-card pupa-kanban-card">
        <div className="pupa-card-header">
          <div className="pupa-card-title-group">
            <Layers size={22} color="#059669" />
            <div>
              <h3>Group Transformation Tasks • Daily Kanban Board</h3>
              <p>{groupKanban.sprintTitle || "Today's Fixed 4-Domain Transformation Tasks"}</p>
            </div>
          </div>
        </div>

        <div className="pupa-kanban-columns-grid">
          {/* Column 1: To Do */}
          <div className="pupa-kanban-column todo">
            <div className="pupa-kanban-col-header">
              <span className="col-dot todo" />
              <span className="col-title">To Do</span>
              <span className="col-count">{kanbanTodo.length}</span>
            </div>
            <div className="pupa-kanban-cards-list">
              {kanbanTodo.length === 0 ? (
                <div className="pupa-kanban-empty">No pending tasks</div>
              ) : (
                <>
                  {(isMobile && !showAllTasks ? kanbanTodo.slice(0, 2) : kanbanTodo).map((task, idx) => (
                    <div key={task.taskIndex || idx} className="pupa-kanban-task-item">
                      <h5 className="task-title" style={{ margin: '0 0 4px 0', fontSize: '0.9rem', fontWeight: 700, color: '#1e293b' }}>
                        {task.title}
                      </h5>
                      {task.description && (
                        <p className="task-desc" style={{ margin: '0 0 6px 0', fontSize: '0.78rem', color: '#64748b', lineHeight: 1.4 }}>
                          {task.description}
                        </p>
                      )}
                      <span style={{ fontSize: '0.74rem', color: '#94a3b8' }}>
                        Pending squad members
                      </span>
                    </div>
                  ))}

                  {isMobile && kanbanTodo.length > 2 && (
                    <button
                      type="button"
                      onClick={() => setShowAllTasks(!showAllTasks)}
                      style={{
                        background: '#F1F5F9',
                        border: '1px solid #E2E8F0',
                        borderRadius: '6px',
                        padding: '6px 10px',
                        fontSize: '0.72rem',
                        fontWeight: 700,
                        color: '#334155',
                        cursor: 'pointer',
                        width: '100%',
                        textAlign: 'center',
                        marginTop: '2px',
                      }}
                    >
                      {showAllTasks ? 'Show only 2 tasks' : `+ Show ${kanbanTodo.length - 2} more tasks (${kanbanTodo.length} total)`}
                    </button>
                  )}
                </>
              )}
            </div>
          </div>

          {/* Column 2: Members Pending for Streak */}
          <div className="pupa-kanban-column in-progress">
            <div className="pupa-kanban-col-header">
              <span className="col-dot in-progress" />
              <span className="col-title">Members Pending</span>
              <span className="col-count">{kanbanMembersPending.length}</span>
            </div>
            <div className="pupa-kanban-cards-list">
              {kanbanMembersPending.length === 0 ? (
                <div className="pupa-kanban-empty">No pending members</div>
              ) : (
                <>
                  {(isMobile && !showAllTasks ? kanbanMembersPending.slice(0, 2) : kanbanMembersPending).map((task, idx) => {
                    const pendingCount = task.pendingMembersCount ?? Math.max(0, (task.totalSquad || 1) - (task.completedCount || 0));
                    return (
                      <div key={task.taskIndex || idx} className="pupa-kanban-task-item in-progress">
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                          <span style={{ fontSize: '0.74rem', fontWeight: 600, color: '#475569' }}>
                            {task.domain || 'Daily Habit'}
                          </span>
                          {task.isDoneByMe ? (
                            <span style={{ fontSize: '0.72rem', fontWeight: 600, color: '#059669' }}>
                              ✓ Done by You
                            </span>
                          ) : (
                            <span style={{ fontSize: '0.72rem', fontWeight: 600, color: '#d97706' }}>
                              Action required
                            </span>
                          )}
                        </div>
                        <h5 className="task-title" style={{ margin: '0 0 4px 0', fontSize: '0.9rem', fontWeight: 700, color: '#1e293b' }}>
                          {task.title}
                        </h5>
                        {task.description && (
                          <p className="task-desc" style={{ margin: '0 0 6px 0', fontSize: '0.78rem', color: '#64748b', lineHeight: 1.4 }}>
                            {task.description}
                          </p>
                        )}
                        <div className="task-progress-mini">
                          <div
                            className="fill"
                            style={{ width: `${task.completionPercent || 50}%` }}
                          />
                        </div>
                        <div style={{ marginTop: '4px', fontSize: '0.74rem', color: '#b45309', display: 'flex', alignItems: 'center', gap: '4px' }}>
                          <Clock size={12} />
                          <span>
                            {pendingCount > 0
                              ? `${pendingCount} member${pendingCount > 1 ? 's' : ''} pending`
                              : `${task.completedCount || 1}/${task.totalSquad || 2} completed`}
                          </span>
                        </div>
                      </div>
                    );
                  })}

                  {isMobile && kanbanMembersPending.length > 2 && (
                    <button
                      type="button"
                      onClick={() => setShowAllTasks(!showAllTasks)}
                      style={{
                        background: '#FEF3C7',
                        border: '1px solid #FDE68A',
                        borderRadius: '6px',
                        padding: '6px 10px',
                        fontSize: '0.72rem',
                        fontWeight: 700,
                        color: '#92400E',
                        cursor: 'pointer',
                        width: '100%',
                        textAlign: 'center',
                        marginTop: '2px',
                      }}
                    >
                      {showAllTasks ? 'Show only 2 tasks' : `+ Show ${kanbanMembersPending.length - 2} more tasks (${kanbanMembersPending.length} total)`}
                    </button>
                  )}
                </>
              )}
            </div>
          </div>

          {/* Column 3: Squad Completed */}
          <div className="pupa-kanban-column completed">
            <div className="pupa-kanban-col-header">
              <span className="col-dot completed" />
              <span className="col-title">Squad Completed</span>
              <span className="col-count">{kanbanCompleted.length}</span>
            </div>
            <div className="pupa-kanban-cards-list">
              {kanbanCompleted.length === 0 ? (
                <div className="pupa-kanban-empty">Tasks complete as squad members finish!</div>
              ) : (
                <>
                  {(isMobile && !showAllTasks ? kanbanCompleted.slice(0, 2) : kanbanCompleted).map((task, idx) => (
                    <div key={task.taskIndex || idx} className="pupa-kanban-task-item completed">
                      <h5 className="task-title" style={{ margin: '0 0 4px 0', fontSize: '0.9rem', fontWeight: 700, color: '#1e293b' }}>
                        {task.title}
                      </h5>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '5px', fontSize: '0.75rem', color: '#059669', fontWeight: 600 }}>
                        <CheckCircle2 size={13} />
                        <span>Completed by all squad members</span>
                      </div>
                    </div>
                  ))}

                  {isMobile && kanbanCompleted.length > 2 && (
                    <button
                      type="button"
                      onClick={() => setShowAllTasks(!showAllTasks)}
                      style={{
                        background: '#DCFCE7',
                        border: '1px solid #BBF7D0',
                        borderRadius: '6px',
                        padding: '6px 10px',
                        fontSize: '0.72rem',
                        fontWeight: 700,
                        color: '#166534',
                        cursor: 'pointer',
                        width: '100%',
                        textAlign: 'center',
                        marginTop: '2px',
                      }}
                    >
                      {showAllTasks ? 'Show only 2 tasks' : `+ Show ${kanbanCompleted.length - 2} more tasks (${kanbanCompleted.length} total)`}
                    </button>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* ── 3. Group Leaderboard ── */}
      <div className="pupa-card pupa-leaderboard-card">
        <div className="pupa-card-header" style={{ flexWrap: 'wrap', gap: '1rem', justifyContent: 'space-between', alignItems: 'center' }}>
          <div className="pupa-card-title-group">
            <Trophy size={22} color="#f59e0b" />
            <div>
              <h3>
                {leaderboardTab === 'groups'
                  ? 'Squads Leaderboard • Group Comparison'
                  : leaderboardTab === 'top'
                    ? '🏆 Top Streak Leaderboard • All-Time Peak Record Achieved'
                    : leaderboardTab === 'squad'
                      ? `In-Group Streak Leaderboard • ${employee?.subGroup || 'My Squad'}`
                      : 'Total Members Streak Leaderboard • Current Momentum'}
              </h3>
              <p>
                {leaderboardTab === 'top'
                  ? 'Honoring the highest peak streak milestone achieved by participants (active or inactive)'
                  : 'Ranked by streak consistency, sprint deliverables, and growth XP'}
              </p>
            </div>
          </div>

          {/* Leaderboard View Switcher */}
          <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap', alignItems: 'center' }}>
            {hasSubGroups && employee?.subGroup && (
              <button
                type="button"
                style={{
                  padding: '6px 14px',
                  borderRadius: '99px',
                  fontSize: '0.8rem',
                  fontWeight: 600,
                  border: '1px solid',
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '5px',
                  background: leaderboardTab === 'squad' ? '#ecfdf5' : '#ffffff',
                  color: leaderboardTab === 'squad' ? '#065f46' : '#4b5563',
                  borderColor: leaderboardTab === 'squad' ? '#a7f3d0' : '#e5e7eb',
                }}
                onClick={() => handleTabChange('squad')}
              >
                <Users size={14} />
                My Squad ({employee.subGroup})
              </button>
            )}

            {/* Total Members Streak Button */}
            <button
              type="button"
              style={{
                padding: '6px 14px',
                borderRadius: '99px',
                fontSize: '0.8rem',
                fontWeight: 600,
                border: '1px solid',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                background: leaderboardTab === 'all' ? '#ecfdf5' : '#ffffff',
                color: leaderboardTab === 'all' ? '#065f46' : '#4b5563',
                borderColor: leaderboardTab === 'all' ? '#a7f3d0' : '#e5e7eb',
              }}
              onClick={() => handleTabChange('all')}
            >
              <Award size={14} />
              Total Members Streak ({allTierMembers.length})
            </button>

            {/* Top Streak Button (Peak Achieved Streak) */}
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
                gap: '5px',
                background: leaderboardTab === 'top' ? '#fef3c7' : '#ffffff',
                color: leaderboardTab === 'top' ? '#92400e' : '#4b5563',
                borderColor: leaderboardTab === 'top' ? '#fde68a' : '#e5e7eb',
              }}
              onClick={() => handleTabChange('top')}
            >
              <Trophy size={14} color={leaderboardTab === 'top' ? '#b45309' : '#d97706'} />
              Top Streak ({topStreakMembers.length})
            </button>

            {hasSubGroups && (
              <button
                type="button"
                style={{
                  padding: '6px 14px',
                  borderRadius: '99px',
                  fontSize: '0.8rem',
                  fontWeight: 600,
                  border: '1px solid',
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '5px',
                  background: leaderboardTab === 'groups' ? '#ecfdf5' : '#ffffff',
                  color: leaderboardTab === 'groups' ? '#065f46' : '#4b5563',
                  borderColor: leaderboardTab === 'groups' ? '#a7f3d0' : '#e5e7eb',
                }}
                onClick={() => handleTabChange('groups')}
              >
                <TrendingUp size={14} />
                Squads Leaderboard ({subGroupStandings.length})
              </button>
            )}
          </div>
        </div>

        {/* ── SUB-GROUPS COMPARISON TABLE VIEW ── */}
        {leaderboardTab === 'groups' ? (
          <div style={{ overflowX: 'auto', marginTop: '1rem' }}>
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
                {subGroupStandings.length === 0 ? (
                  <tr>
                    <td colSpan={6} style={{ textAlign: 'center', padding: '2rem', color: '#9CA3AF' }}>
                      No sub-groups created yet. All participants are competing as a single cohort.
                    </td>
                  </tr>
                ) : (
                  subGroupStandings.map((sg, idx) => {
                    const isMySquad = employee?.subGroup && employee.subGroup.toLowerCase() === sg.subGroupName.toLowerCase();
                    return (
                      <tr
                        key={sg.subGroupName || idx}
                        style={{
                          background: isMySquad ? '#F0FDF4' : 'transparent',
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
                          <strong style={{ color: isMySquad ? '#065F46' : 'inherit' }}>
                            #{sg.subGroupName}
                          </strong>
                          {isMySquad && (
                            <span style={{ marginLeft: '8px', fontSize: '0.72rem', background: '#D1FAE5', color: '#065F46', padding: '2px 8px', borderRadius: '9999px', fontWeight: 700 }}>
                              Your Squad
                            </span>
                          )}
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
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        ) : (
          <>
            {/* Podium for Top 3 Members - show if there is any peak streak, current streak or XP */}
            {fullTargetList.length >= 2 && fullTargetList.some((m) => (m.xp || 0) > 0 || (m.currentStreak || 0) > 0 || (m.longestStreak || 0) > 0) && (
              <div className="pupa-podium-container">
                {/* 2nd Place */}
                {top2 && (
                  <div className="pupa-podium-card silver">
                    <div className="pupa-podium-medal">🥈</div>
                    <div className="pupa-podium-avatar">
                      {top2.avatar ? (
                        <img src={top2.avatar} alt={top2.name} />
                      ) : (
                        <span>{top2.name?.charAt(0)}</span>
                      )}
                    </div>
                    <h4 className="pupa-podium-name">{top2.name}</h4>
                    <span className="pupa-podium-xp">⭐ {top2.xp?.toLocaleString()} XP</span>
                    {leaderboardTab === 'top' ? (
                      <>
                        <span className="pupa-podium-streak" style={{ color: '#D97706', fontWeight: 800 }}>🏆 {top2.longestStreak || 0}d Peak</span>
                        <span style={{ fontSize: '0.68rem', color: top2.currentStreak > 0 ? '#059669' : '#9CA3AF', fontWeight: 600 }}>
                          {top2.currentStreak > 0 ? `🔥 Active: ${top2.currentStreak}d` : '⚪ Inactive'}
                        </span>
                      </>
                    ) : (
                      <span className="pupa-podium-streak">🔥 {top2.currentStreak} Streak</span>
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
                        <span>{top1.name?.charAt(0)}</span>
                      )}
                    </div>
                    <h4 className="pupa-podium-name">{top1.name}</h4>
                    <span className="pupa-podium-xp">⭐ {top1.xp?.toLocaleString()} XP</span>
                    {leaderboardTab === 'top' ? (
                      <>
                        <span className="pupa-podium-streak" style={{ color: '#D97706', fontWeight: 800 }}>🏆 {top1.longestStreak || 0}d Peak</span>
                        <span style={{ fontSize: '0.68rem', color: top1.currentStreak > 0 ? '#059669' : '#9CA3AF', fontWeight: 600 }}>
                          {top1.currentStreak > 0 ? `🔥 Active: ${top1.currentStreak}d` : '⚪ Inactive'}
                        </span>
                      </>
                    ) : (
                      <span className="pupa-podium-streak">🔥 {top1.currentStreak} Streak</span>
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
                        <span>{top3.name?.charAt(0)}</span>
                      )}
                    </div>
                    <h4 className="pupa-podium-name">{top3.name}</h4>
                    <span className="pupa-podium-xp">⭐ {top3.xp?.toLocaleString()} XP</span>
                    {leaderboardTab === 'top' ? (
                      <>
                        <span className="pupa-podium-streak" style={{ color: '#D97706', fontWeight: 800 }}>🏆 {top3.longestStreak || 0}d Peak</span>
                        <span style={{ fontSize: '0.68rem', color: top3.currentStreak > 0 ? '#059669' : '#9CA3AF', fontWeight: 600 }}>
                          {top3.currentStreak > 0 ? `🔥 Active: ${top3.currentStreak}d` : '⚪ Inactive'}
                        </span>
                      </>
                    ) : (
                      <span className="pupa-podium-streak">🔥 {top3.currentStreak} Streak</span>
                    )}
                    <div className="pupa-podium-stand bronze-stand">3rd</div>
                  </div>
                )}
              </div>
            )}

            {/* Full Member Leaderboard Table */}
            <div className="pupa-leaderboard-list">
              {loadingPage ? (
                <div style={{ textAlign: 'center', padding: '2.5rem', color: '#6B7280' }}>
                  <RotateCw size={20} className="animate-spin" style={{ margin: '0 auto 8px' }} />
                  <div>Loading members...</div>
                </div>
              ) : displayMembers.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '2.5rem', color: '#9CA3AF' }}>
                  No members found in this view.
                </div>
              ) : (
                displayMembers.map((member, index) => {
                  const isMe = member.isMe || member.id === employee?._id;
                  const memberRank =
                    leaderboardTab === 'top'
                      ? (member.topStreakRank || member.rank)
                      : leaderboardTab === 'squad'
                        ? (member.inGroupRank || member.rank)
                        : member.rank;

                  const hasActivity =
                    leaderboardTab === 'top'
                      ? (member.longestStreak || 0) > 0 || (member.xp || 0) > 0
                      : (member.currentStreak || 0) > 0 || (member.xp || 0) > 0;

                  return (
                    <div
                      key={member.id || index}
                      className={`pupa-leaderboard-row ${isMe ? 'is-me' : ''}`}
                    >
                      <div className="pupa-lb-rank">
                        {hasActivity && memberRank ? (
                          memberRank === 1 ? '🥇' : memberRank === 2 ? '🥈' : memberRank === 3 ? '🥉' : `#${memberRank}`
                        ) : (
                          <span style={{ color: '#9CA3AF', fontSize: '0.85rem' }}>–</span>
                        )}
                      </div>

                      <div className="pupa-lb-avatar-col">
                        {member.avatar ? (
                          <img src={member.avatar} alt={member.name} className="pupa-lb-avatar-img" />
                        ) : (
                          <div className="pupa-lb-avatar-fallback">
                            {member.name?.charAt(0) || 'U'}
                          </div>
                        )}
                      </div>

                      <div className="pupa-lb-info-col">
                        <div className="pupa-lb-name-row">
                          <span className="pupa-lb-name">{member.name}</span>
                          {isMe && <span className="pupa-lb-you-tag">You</span>}
                        </div>
                        <span className="pupa-lb-sub">
                          {member.position || 'Team Member'} {member.subGroup ? `• #${member.subGroup}` : ''}
                        </span>
                      </div>

                      {/* Streak Column */}
                      {leaderboardTab === 'top' ? (
                        <div className="pupa-lb-streak-col" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '2px', minWidth: '95px' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '4px', color: '#D97706', fontWeight: 800 }}>
                            <Trophy size={14} color="#D97706" />
                            <span>{member.longestStreak || 0}d Peak</span>
                          </div>
                          <span style={{ fontSize: '0.68rem', fontWeight: 600, color: member.currentStreak > 0 ? '#059669' : '#9CA3AF' }}>
                            {member.currentStreak > 0 ? `🔥 Active: ${member.currentStreak}d` : '⚪ Inactive'}
                          </span>
                        </div>
                      ) : (
                        <div className="pupa-lb-streak-col">
                          <Flame size={15} color="#f59e0b" />
                          <span>{member.currentStreak}</span>
                        </div>
                      )}

                      <div className="pupa-lb-xp-col">
                        <span>⭐ {member.xp?.toLocaleString()} XP</span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Pagination Bar */}
            {totalPages > 1 && (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '12px 16px',
                  background: '#F9FAFB',
                  borderTop: '1px solid #E5E7EB',
                  borderRadius: '0 0 12px 12px',
                  flexWrap: 'wrap',
                  gap: '8px',
                }}
              >
                <div style={{ fontSize: '0.82rem', color: '#6B7280' }}>
                  Showing <strong>{totalTargetCount === 0 ? 0 : (hubPage - 1) * hubLimit + 1}</strong> to{' '}
                  <strong>{Math.min(hubPage * hubLimit, totalTargetCount)}</strong> of{' '}
                  <strong>{totalTargetCount}</strong> members
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                  <button
                    type="button"
                    onClick={() => handlePageChange(hubPage - 1)}
                    disabled={hubPage <= 1 || loadingPage}
                    style={{
                      padding: '5px 10px',
                      borderRadius: '6px',
                      border: '1px solid #D1D5DB',
                      background: hubPage <= 1 ? '#F3F4F6' : '#FFFFFF',
                      color: hubPage <= 1 ? '#9CA3AF' : '#374151',
                      cursor: hubPage <= 1 ? 'not-allowed' : 'pointer',
                      fontSize: '0.8rem',
                      fontWeight: 600,
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '4px',
                    }}
                  >
                    <ChevronLeft size={14} /> Prev
                  </button>

                  {Array.from({ length: totalPages }, (_, i) => i + 1)
                    .filter((p) => p === 1 || p === totalPages || (p >= hubPage - 1 && p <= hubPage + 1))
                    .map((p, idx, arr) => {
                      const prevPage = arr[idx - 1];
                      return (
                        <React.Fragment key={p}>
                          {prevPage && p - prevPage > 1 && (
                            <span style={{ padding: '0 4px', color: '#9CA3AF' }}>...</span>
                          )}
                          <button
                            type="button"
                            onClick={() => handlePageChange(p)}
                            disabled={loadingPage}
                            style={{
                              padding: '5px 10px',
                              borderRadius: '6px',
                              border: p === hubPage ? '1px solid #059669' : '1px solid #D1D5DB',
                              background: p === hubPage ? '#ECFDF5' : '#FFFFFF',
                              color: p === hubPage ? '#065F46' : '#374151',
                              fontWeight: p === hubPage ? 800 : 600,
                              fontSize: '0.8rem',
                              cursor: 'pointer',
                              minWidth: '32px',
                            }}
                          >
                            {p}
                          </button>
                        </React.Fragment>
                      );
                    })}

                  <button
                    type="button"
                    onClick={() => handlePageChange(hubPage + 1)}
                    disabled={hubPage >= totalPages || loadingPage}
                    style={{
                      padding: '5px 10px',
                      borderRadius: '6px',
                      border: '1px solid #D1D5DB',
                      background: hubPage >= totalPages ? '#F3F4F6' : '#FFFFFF',
                      color: hubPage >= totalPages ? '#9CA3AF' : '#374151',
                      cursor: hubPage >= totalPages ? 'not-allowed' : 'pointer',
                      fontSize: '0.8rem',
                      fontWeight: 600,
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '4px',
                    }}
                  >
                    Next <ChevronRight size={14} />
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
