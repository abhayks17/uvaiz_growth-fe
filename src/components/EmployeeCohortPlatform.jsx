import React, { useState, useEffect } from 'react';
import {
  Flame,
  Trophy,
  CheckCircle2,
  Clock,
  ExternalLink,
  Upload,
  MessageSquare,
  ThumbsUp,
  Heart,
  Sparkles,
  Users,
  TrendingUp,
  Send,
  Image as ImageIcon,
  Link as LinkIcon,
  FileText,
  AlertCircle,
  Share2,
  Award,
  Zap,
  Globe,
  Calendar,
  Filter,
} from 'lucide-react';
import pupaApi from '../services/pupaApi';
import '../styles/donezo.css';

const REACTION_CONFIG = [
  { type: 'congrats', label: 'Congrats', icon: '🎉' },
  { type: 'applause', label: 'Applause', icon: '👏' },
  { type: 'fire', label: 'Fire', icon: '🔥' },
  { type: 'insightful', label: 'Insightful', icon: '💡' },
];

export default function EmployeeCohortPlatform({ employee }) {
  const [loading, setLoading] = useState(true);
  const [sprintData, setSprintData] = useState(null);
  const [feedData, setFeedData] = useState([]);
  const [leaderboardData, setLeaderboardData] = useState(null);
  const [feedFilter, setFeedFilter] = useState('all'); // 'all' | 'subgroup'
  const [activeLeaderboardTab, setActiveLeaderboardTab] = useState('activeStreak'); // 'activeStreak' | 'maxStreak' | 'xp'
  const [selectedTimeframe, setSelectedTimeframe] = useState('');
  const [loadingLeaderboard, setLoadingLeaderboard] = useState(false);

  // Task Submission Modal / Inline Drawer
  const [submittingTask, setSubmittingTask] = useState(null); // task object
  const [submittingType, setSubmittingType] = useState('link');
  const [linkInput, setLinkInput] = useState('');
  const [textInput, setTextInput] = useState('');
  const [selectedImageFile, setSelectedImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [submitSuccess, setSubmitSuccess] = useState('');

  // Comment Box State per submission
  const [commentInputs, setCommentInputs] = useState({});
  const [submittingComment, setSubmittingComment] = useState({});
  const [expandedComments, setExpandedComments] = useState({});

  useEffect(() => {
    loadAllCohortData();
  }, [feedFilter]);

  const loadAllCohortData = async () => {
    setLoading(true);
    try {
      // 1. Load active sprint & submissions
      const sprintRes = await pupaApi.getCurrentSprint();
      if (sprintRes.data?.success) {
        setSprintData(sprintRes.data);
      }

      // 2. Load social feed
      const feedRes = await pupaApi.getSocialFeed({
        subGroupOnly: feedFilter === 'subgroup',
      });
      if (feedRes.data?.success) {
        setFeedData(feedRes.data.feed || []);
      }

      // 3. Load leaderboard & streak analytics
      const lbRes = await pupaApi.getLeaderboardAndAnalytics(
        selectedTimeframe ? { timeframe: selectedTimeframe } : {}
      );
      if (lbRes.data?.success) {
        setLeaderboardData(lbRes.data);
      }
    } catch (err) {
      console.error('Error loading cohort data:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleTimeframeChange = async (tf) => {
    setSelectedTimeframe(tf);
    setLoadingLeaderboard(true);
    try {
      const res = await pupaApi.getLeaderboardAndAnalytics(tf ? { timeframe: tf } : {});
      if (res.data?.success) {
        setLeaderboardData(res.data);
      }
    } catch (err) {
      console.error('Error changing timeframe:', err);
    } finally {
      setLoadingLeaderboard(false);
    }
  };

  // Open submission drawer for a task
  const handleOpenSubmit = (task) => {
    setSubmittingTask(task);
    setSubmittingType(task.submissionType);
    setLinkInput('');
    setTextInput('');
    setSelectedImageFile(null);
    setImagePreview(null);
    setSubmitError('');
    setSubmitSuccess('');
  };

  const handleImageFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setSelectedImageFile(file);
    const reader = new FileReader();
    reader.onload = (evt) => {
      setImagePreview(evt.target?.result);
    };
    reader.readAsDataURL(file);
  };

  const handleSubmitTaskProof = async (e) => {
    e.preventDefault();
    if (!submittingTask || !sprintData?.activeSprint?._id) return;

    setIsSubmitting(true);
    setSubmitError('');
    setSubmitSuccess('');

    try {
      const formData = new FormData();
      formData.append('taskSetId', sprintData.activeSprint._id);
      formData.append('taskIndex', submittingTask.taskIndex);
      formData.append('submissionType', submittingTask.submissionType);

      if (submittingTask.submissionType === 'image') {
        if (!selectedImageFile) {
          setSubmitError('Please select or capture a photo/selfie to upload.');
          setIsSubmitting(false);
          return;
        }
        formData.append('imageFile', selectedImageFile);
      } else if (submittingTask.submissionType === 'link') {
        if (!linkInput.trim() || !linkInput.trim().startsWith('http')) {
          setSubmitError('Please enter a valid link starting with http:// or https://');
          setIsSubmitting(false);
          return;
        }
        formData.append('linkUrl', linkInput.trim());
      } else {
        if (!textInput.trim()) {
          setSubmitError('Please write your reflection note before submitting.');
          setIsSubmitting(false);
          return;
        }
        formData.append('textValue', textInput.trim());
      }

      const res = await pupaApi.submitTask(formData);
      if (res.data?.success) {
        setSubmitSuccess(res.data.message || 'Task submitted successfully!');
        setTimeout(() => {
          setSubmittingTask(null);
          loadAllCohortData();
        }, 1200);
      }
    } catch (err) {
      setSubmitError(err.response?.data?.message || 'Failed to submit task proof');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Toggle reaction
  const handleToggleReaction = async (submissionId, reactionType) => {
    try {
      const res = await pupaApi.toggleReaction(submissionId, reactionType);
      if (res.data?.success) {
        setFeedData((prev) =>
          prev.map((item) => {
            if (item._id === submissionId) {
              const myReaction = res.data.reactions.find(
                (r) => r.employeeId?.toString() === sprintData?.employee?.id?.toString()
              );
              return {
                ...item,
                reactions: res.data.reactions,
                reactionsCount: res.data.reactionsCount,
                reactionCounts: res.data.reactionCounts || {
                  applause: (res.data.reactions || []).filter((r) => r.reactionType === 'applause').length,
                  congrats: (res.data.reactions || []).filter((r) => r.reactionType === 'congrats').length,
                  fire: (res.data.reactions || []).filter((r) => r.reactionType === 'fire').length,
                  insightful: (res.data.reactions || []).filter((r) => r.reactionType === 'insightful').length,
                },
                isReactedByMe: Boolean(myReaction),
                myReactionType: myReaction ? myReaction.reactionType : null,
              };
            }
            return item;
          })
        );
      }
    } catch (err) {
      console.error('Error toggling reaction:', err);
    }
  };

  // Add Comment
  const handleAddComment = async (submissionId) => {
    const text = commentInputs[submissionId];
    if (!text || !text.trim()) return;

    setSubmittingComment((prev) => ({ ...prev, [submissionId]: true }));
    try {
      const res = await pupaApi.addComment(submissionId, text.trim());
      if (res.data?.success) {
        setFeedData((prev) =>
          prev.map((item) => {
            if (item._id === submissionId) {
              return {
                ...item,
                comments: [...(item.comments || []), res.data.comment],
                commentsCount: (item.commentsCount || 0) + 1,
              };
            }
            return item;
          })
        );
        setCommentInputs((prev) => ({ ...prev, [submissionId]: '' }));
      }
    } catch (err) {
      console.error('Error adding comment:', err);
    } finally {
      setSubmittingComment((prev) => ({ ...prev, [submissionId]: false }));
    }
  };

  const activeSprint = sprintData?.activeSprint;
  const completedIndices = sprintData?.completedTaskIndices || [];
  const streak = sprintData?.employee?.streak || { current: 0, longest: 0, totalTasksDone: 0 };
  const tierName = sprintData?.employee?.tier || employee?.division || 'Corporate Tier';
  const subGroupName = sprintData?.employee?.subGroup;

  return (
    <div style={{ maxWidth: '1240px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      {/* ── TOP HERO HEADER: TIER & STREAK BANNER ── */}
      <div
        style={{
          background: 'linear-gradient(135deg, #1B4332 0%, #2D6A4F 60%, #40916C 100%)',
          borderRadius: '20px',
          padding: '2rem 2.25rem',
          color: '#FFFFFF',
          boxShadow: '0 8px 24px rgba(27, 67, 50, 0.16)',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '1.5rem',
        }}
      >
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', marginBottom: '0.5rem' }}>
            <span
              style={{
                background: 'rgba(255,255,255,0.2)',
                padding: '4px 12px',
                borderRadius: '9999px',
                fontSize: '0.8rem',
                fontWeight: 800,
                letterSpacing: '0.5px',
                textTransform: 'uppercase',
              }}
            >
              {tierName} Cohort
            </span>
            {subGroupName && (
              <span
                style={{
                  background: '#D8F3DC',
                  color: '#1B4332',
                  padding: '4px 12px',
                  borderRadius: '9999px',
                  fontSize: '0.8rem',
                  fontWeight: 800,
                }}
              >
                ● {subGroupName}
              </span>
            )}
          </div>

          <h1 style={{ margin: '0 0 0.5rem 0', fontSize: '1.85rem', fontWeight: 800 }}>
            Weekly Performance &amp; Accountability
          </h1>
          <p style={{ margin: 0, fontSize: '0.92rem', color: '#D8F3DC', maxWidth: '620px', lineHeight: 1.5 }}>
            Complete your 4 weekly tasks, maintain consecutive streaks, and interact with peers in the {tierName} group.
          </p>
        </div>

        {/* Member Streak Card */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '1.25rem',
            background: 'rgba(255,255,255,0.12)',
            backdropFilter: 'blur(10px)',
            padding: '1rem 1.5rem',
            borderRadius: '16px',
            border: '1px solid rgba(255,255,255,0.2)',
          }}
        >
          <div
            style={{
              width: 52,
              height: 52,
              borderRadius: '50%',
              background: '#FEF3C7',
              color: '#D97706',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: '0 4px 12px rgba(217, 119, 6, 0.25)',
            }}
          >
            <Flame size={32} />
          </div>
          <div>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.35rem' }}>
              <span style={{ fontSize: '2rem', fontWeight: 900, color: '#FFFFFF' }}>{streak.current || 0}</span>
              <span style={{ fontSize: '0.85rem', fontWeight: 700, color: '#D8F3DC' }}>WEEKS STREAK</span>
            </div>
            <div style={{ fontSize: '0.78rem', color: '#E8F5E9' }}>
              Longest: <strong>{streak.longest || 0} wks</strong> • Completed: <strong>{streak.totalTasksDone || 0} tasks</strong>
            </div>
          </div>
        </div>
      </div>

      {/* ── SECTION 1: ACTIVE WEEKLY 4-TASK SPRINT ── */}
      <section
        style={{
          background: '#FFFFFF',
          borderRadius: '18px',
          border: '1.5px solid #E5E7EB',
          padding: '1.75rem',
          boxShadow: '0 4px 16px rgba(0,0,0,0.04)',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem', flexWrap: 'wrap', gap: '0.75rem' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.25rem' }}>
              <span
                style={{
                  background: '#E8F5E9',
                  color: '#1B4332',
                  padding: '3px 10px',
                  borderRadius: '9999px',
                  fontSize: '0.75rem',
                  fontWeight: 800,
                }}
              >
                WEEK #{activeSprint?.weekNumber || 1} SPRINT
              </span>
              {activeSprint?.isExpired ? (
                <span style={{ background: '#FEE2E2', color: '#991B1B', padding: '3px 10px', borderRadius: '9999px', fontSize: '0.75rem', fontWeight: 700 }}>
                  Expired
                </span>
              ) : (
                <span style={{ background: '#D8F3DC', color: '#1B4332', padding: '3px 10px', borderRadius: '9999px', fontSize: '0.75rem', fontWeight: 700 }}>
                  ● Active
                </span>
              )}
            </div>
            <h2 style={{ margin: 0, fontSize: '1.35rem', fontWeight: 800, color: '#111827' }}>
              {activeSprint?.title || 'Current Weekly Transformation Tasks'}
            </h2>
          </div>

          {activeSprint && !activeSprint.isExpired && (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.5rem',
                background: '#FEF3C7',
                color: '#92400E',
                padding: '0.5rem 1rem',
                borderRadius: '9999px',
                fontSize: '0.82rem',
                fontWeight: 700,
              }}
            >
              <Clock size={16} />
              <span>
                {activeSprint.timeLeft?.days > 0
                  ? `${activeSprint.timeLeft.days} days remaining or until next sprint`
                  : `${activeSprint.timeLeft?.hours || 0} hours remaining`}
              </span>
            </div>
          )}
        </div>

        {/* 4 Task Cards Grid */}
        {!activeSprint ? (
          <div style={{ textAlign: 'center', padding: '2.5rem', color: '#9CA3AF' }}>
            No active sprint currently configured for {tierName}. Check back soon!
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '1rem' }}>
            {activeSprint.tasks?.map((task) => {
              const isDone = completedIndices.includes(task.taskIndex);
              const submission = sprintData?.mySubmissions?.find((s) => s.taskIndex === task.taskIndex);

              return (
                <div
                  key={task.taskIndex}
                  style={{
                    background: isDone ? '#F9FCFA' : '#FFFFFF',
                    border: isDone ? '1.5px solid #52B788' : '1.5px solid #E5E7EB',
                    borderRadius: '14px',
                    padding: '1.25rem',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    boxShadow: isDone ? '0 2px 8px rgba(82, 183, 136, 0.1)' : '0 2px 6px rgba(0,0,0,0.02)',
                    transition: 'all 0.2s ease',
                  }}
                >
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.65rem' }}>
                      <span
                        style={{
                          background: isDone ? '#D8F3DC' : '#F3F4F6',
                          color: isDone ? '#1B4332' : '#6B7280',
                          padding: '2px 8px',
                          borderRadius: '6px',
                          fontSize: '0.74rem',
                          fontWeight: 800,
                        }}
                      >
                        TASK #{task.taskIndex}
                      </span>

                      <span
                        style={{
                          fontSize: '0.72rem',
                          padding: '2px 7px',
                          borderRadius: '4px',
                          background:
                            task.submissionType === 'image'
                              ? '#FEF3C7'
                              : task.submissionType === 'link'
                              ? '#E0E7FF'
                              : '#E5E7EB',
                          color:
                            task.submissionType === 'image'
                              ? '#92400E'
                              : task.submissionType === 'link'
                              ? '#3730A3'
                              : '#374151',
                          fontWeight: 700,
                        }}
                      >
                        {task.submissionType.toUpperCase()}
                      </span>
                    </div>

                    <h3 style={{ margin: '0 0 0.4rem 0', fontSize: '0.98rem', fontWeight: 800, color: '#111827' }}>
                      {task.title}
                    </h3>
                    <p style={{ margin: '0 0 1rem 0', fontSize: '0.82rem', color: '#6B7280', lineHeight: 1.45 }}>
                      {task.description}
                    </p>
                  </div>

                  {/* Submission Action or Proof Badge */}
                  <div>
                    {isDone ? (
                      <div
                        style={{
                          background: '#E8F5E9',
                          border: '1px solid #C7E8D0',
                          padding: '0.65rem 0.85rem',
                          borderRadius: '10px',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '0.5rem',
                          fontSize: '0.8rem',
                          color: '#1B4332',
                          fontWeight: 700,
                        }}
                      >
                        <CheckCircle2 size={18} color="#2D6A4F" />
                        <span>Completed!</span>
                        {task.submissionType === 'link' && submission?.submissionValue && (
                          <a
                            href={submission.submissionValue}
                            target="_blank"
                            rel="noopener noreferrer"
                            style={{ marginLeft: 'auto', color: '#2D6A4F', display: 'flex', alignItems: 'center' }}
                            title="View Link"
                          >
                            <ExternalLink size={15} />
                          </a>
                        )}
                      </div>
                    ) : (
                      <button
                        type="button"
                        className="donezo-btn-primary"
                        onClick={() => handleOpenSubmit(task)}
                        style={{ width: '100%', fontSize: '0.84rem', padding: '0.55rem' }}
                      >
                        {task.submissionType === 'image'
                          ? '📷 Upload Selfie / Photo'
                          : task.submissionType === 'link'
                          ? '🔗 Submit Post Link'
                          : '📝 Submit Reflection'}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* ── SECTION 2: PEER SOCIAL STREAM (LINKEDIN-STYLE FEED) & LEADERBOARDS ── */}
      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.8fr) minmax(0, 1.2fr)', gap: '1.5rem' }}>
        {/* LEFT COLUMN: SOCIAL ACTIVITY STREAM */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          {/* Feed Header & Filters */}
          <div
            style={{
              background: '#FFFFFF',
              borderRadius: '16px',
              padding: '1.25rem 1.5rem',
              border: '1px solid #E5E7EB',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '0.75rem',
            }}
          >
            <div>
              <h3 style={{ margin: 0, fontSize: '1.15rem', fontWeight: 800, color: '#111827' }}>
                Cohort Activity Stream
              </h3>
              <p style={{ margin: '0.2rem 0 0 0', fontSize: '0.8rem', color: '#6B7280' }}>
                Peer task completions in {tierName}
              </p>
            </div>

            <div style={{ display: 'flex', gap: '0.4rem' }}>
              <button
                type="button"
                className={`donezo-filter-pill ${feedFilter === 'all' ? 'active' : ''}`}
                onClick={() => setFeedFilter('all')}
                style={{ fontSize: '0.78rem', padding: '0.35rem 0.85rem' }}
              >
                All {tierName}
              </button>
              {subGroupName && (
                <button
                  type="button"
                  className={`donezo-filter-pill ${feedFilter === 'subgroup' ? 'active' : ''}`}
                  onClick={() => setFeedFilter('subgroup')}
                  style={{ fontSize: '0.78rem', padding: '0.35rem 0.85rem' }}
                >
                  My Squad: {subGroupName}
                </button>
              )}
            </div>
          </div>

          {/* Feed Posts */}
          {feedData.length === 0 ? (
            <div style={{ background: '#FFFFFF', padding: '3rem', borderRadius: '16px', textAlign: 'center', border: '1px solid #E5E7EB', color: '#9CA3AF' }}>
              <Sparkles size={36} style={{ marginBottom: '0.5rem' }} />
              <p style={{ margin: 0, fontSize: '0.9rem' }}>No task completions yet this sprint. Be the first to submit!</p>
            </div>
          ) : (
            feedData.map((post) => {
              const showComments = expandedComments[post._id];
              return (
                <div
                  key={post._id}
                  style={{
                    background: '#FFFFFF',
                    borderRadius: '16px',
                    border: '1px solid #E5E7EB',
                    padding: '1.25rem 1.5rem',
                    boxShadow: '0 2px 8px rgba(0,0,0,0.03)',
                  }}
                >
                  {/* Post Author Info */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.85rem' }}>
                    <div
                      style={{
                        width: 44,
                        height: 44,
                        borderRadius: '50%',
                        background: '#1B4332',
                        color: '#D8F3DC',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontWeight: 800,
                        fontSize: '0.95rem',
                      }}
                    >
                      {post.author?.name ? post.author.name.slice(0, 2).toUpperCase() : 'CO'}
                    </div>

                    <div style={{ flex: 1 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
                        <strong style={{ fontSize: '0.94rem', color: '#111827' }}>
                          {post.author?.name}
                        </strong>
                        {post.author?.division && (
                          <span
                            style={{
                              background: '#DCFCE7',
                              color: '#15803D',
                              border: '1px solid #BBF7D0',
                              padding: '1px 6px',
                              borderRadius: '4px',
                              fontSize: '0.66rem',
                              fontWeight: 800,
                            }}
                          >
                            {post.author.division}
                          </span>
                        )}
                        {post.author?.subGroup && (
                          <span
                            style={{
                              background: '#F3F4F6',
                              color: '#4B5563',
                              padding: '1px 7px',
                              borderRadius: '4px',
                              fontSize: '0.7rem',
                              fontWeight: 700,
                            }}
                          >
                            {post.author.subGroup}
                          </span>
                        )}
                      </div>
                      <div style={{ fontSize: '0.75rem', color: '#6B7280' }}>
                        {post.author?.position} • {new Date(post.submittedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} ({new Date(post.submittedAt).toLocaleDateString()})
                      </div>
                    </div>

                    <span
                      style={{
                        background: '#D8F3DC',
                        color: '#1B4332',
                        padding: '3px 9px',
                        borderRadius: '9999px',
                        fontSize: '0.74rem',
                        fontWeight: 700,
                      }}
                    >
                      ✓ Task #{post.taskIndex}
                    </span>
                  </div>

                  {/* Task Title & Proof Content */}
                  <div style={{ marginBottom: '1rem' }}>
                    <div style={{ fontSize: '0.88rem', fontWeight: 700, color: '#374151', marginBottom: '0.5rem' }}>
                      {post.taskTitle}
                    </div>

                    {/* Image Submission */}
                    {post.submissionType === 'image' && (
                      <div style={{ borderRadius: '12px', overflow: 'hidden', border: '1px solid #E5E7EB', maxHeight: '340px' }}>
                        <img
                          src={post.submissionValue}
                          alt="Task Submission Proof"
                          style={{ width: '100%', height: 'auto', maxHeight: '340px', objectFit: 'cover' }}
                        />
                      </div>
                    )}

                    {/* Link Submission */}
                    {post.submissionType === 'link' && (
                      <a
                        href={post.submissionValue}
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '0.5rem',
                          background: '#F9FAFB',
                          border: '1px solid #E5E7EB',
                          padding: '0.75rem 1rem',
                          borderRadius: '10px',
                          color: '#1B4332',
                          textDecoration: 'none',
                          fontWeight: 600,
                          fontSize: '0.85rem',
                        }}
                      >
                        <ExternalLink size={16} />
                        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {post.submissionValue}
                        </span>
                      </a>
                    )}

                    {/* Text Reflection */}
                    {post.submissionType === 'text' && (
                      <div
                        style={{
                          background: '#F9FAFB',
                          borderLeft: '3px solid #1B4332',
                          padding: '0.75rem 1rem',
                          borderRadius: '0 8px 8px 0',
                          fontSize: '0.86rem',
                          color: '#1F2937',
                          lineHeight: 1.5,
                        }}
                      >
                        {post.submissionValue}
                      </div>
                    )}
                  </div>

                  {/* LinkedIn-Style Reactions & Action Bar */}
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      borderTop: '1px solid #F3F4F6',
                      paddingTop: '0.75rem',
                      flexWrap: 'wrap',
                      gap: '0.5rem',
                    }}
                  >
                    {/* Reactions buttons */}
                    <div style={{ display: 'flex', gap: '0.35rem', alignItems: 'center', flexWrap: 'wrap' }}>
                      {REACTION_CONFIG.map((rc) => {
                        const isSelected = post.myReactionType === rc.type;
                        const count = post.reactionCounts?.[rc.type] ?? (post.reactions || []).filter((r) => r.reactionType === rc.type).length;
                        return (
                          <button
                            key={rc.type}
                            type="button"
                            onClick={() => handleToggleReaction(post._id, rc.type)}
                            title={`${rc.label}${count > 0 ? ` (${count})` : ''}`}
                            style={{
                              background: isSelected ? '#E8F5E9' : '#F9FAFB',
                              border: isSelected ? '1px solid #52B788' : '1px solid #E5E7EB',
                              borderRadius: '9999px',
                              padding: '3px 9px',
                              fontSize: '0.76rem',
                              fontWeight: 700,
                              cursor: 'pointer',
                              display: 'flex',
                              alignItems: 'center',
                              gap: '0.3rem',
                              color: isSelected ? '#1B4332' : '#4B5563',
                              transition: 'all 0.15s ease',
                            }}
                          >
                            <span>{rc.icon}</span>
                            <span>{rc.label}</span>
                            {count > 0 && (
                              <span
                                style={{
                                  fontSize: '0.7rem',
                                  background: isSelected ? '#C7E8D6' : '#E5E7EB',
                                  padding: '0 5px',
                                  borderRadius: '9999px',
                                  fontWeight: 800,
                                  marginLeft: '2px',
                                }}
                              >
                                {count}
                              </span>
                            )}
                          </button>
                        );
                      })}

                      {/* Badges for all reaction types with count > 0 */}
                      <div style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', marginLeft: '4px', flexWrap: 'wrap' }}>
                        {REACTION_CONFIG.map((rc) => {
                          const count = post.reactionCounts?.[rc.type] ?? (post.reactions || []).filter((r) => r.reactionType === rc.type).length;
                          if (!count) return null;
                          return (
                            <span
                              key={rc.type}
                              title={`${count} ${rc.label}`}
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '3px',
                                fontSize: '0.75rem',
                                fontWeight: 700,
                                background: '#F3F4F6',
                                border: '1px solid #E5E7EB',
                                padding: '2px 7px',
                                borderRadius: '9999px',
                              }}
                            >
                              <span>{rc.icon}</span>
                              <span>{count}</span>
                            </span>
                          );
                        })}
                      </div>
                    </div>

                    {/* Comments Toggle */}
                    <button
                      type="button"
                      onClick={() => setExpandedComments((prev) => ({ ...prev, [post._id]: !prev[post._id] }))}
                      style={{
                        background: 'none',
                        border: 'none',
                        color: '#6B7280',
                        fontSize: '0.8rem',
                        fontWeight: 600,
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.35rem',
                      }}
                    >
                      <MessageSquare size={15} />
                      <span>{post.commentsCount || 0} Comments</span>
                    </button>
                  </div>

                  {/* Interactive Comments Thread */}
                  {showComments && (
                    <div style={{ marginTop: '1rem', borderTop: '1px solid #F3F4F6', paddingTop: '0.85rem' }}>
                      {post.comments?.map((c, cIdx) => (
                        <div
                          key={cIdx}
                          style={{
                            background: '#F9FAFB',
                            borderRadius: '8px',
                            padding: '0.5rem 0.85rem',
                            marginBottom: '0.5rem',
                            fontSize: '0.82rem',
                          }}
                        >
                          <strong style={{ color: '#1B4332', marginRight: '0.5rem' }}>{c.employeeName}:</strong>
                          <span style={{ color: '#374151' }}>{c.commentText}</span>
                        </div>
                      ))}

                      {/* Add Comment Input */}
                      <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.65rem' }}>
                        <input
                          type="text"
                          className="donezo-input"
                          placeholder="Congratulate or comment on this achievement..."
                          value={commentInputs[post._id] || ''}
                          onChange={(e) =>
                            setCommentInputs((prev) => ({ ...prev, [post._id]: e.target.value }))
                          }
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') handleAddComment(post._id);
                          }}
                          style={{ fontSize: '0.82rem', padding: '0.4rem 0.75rem' }}
                        />
                        <button
                          type="button"
                          className="donezo-btn-primary"
                          onClick={() => handleAddComment(post._id)}
                          disabled={submittingComment[post._id]}
                          style={{ padding: '0.4rem 0.85rem' }}
                        >
                          <Send size={14} />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* RIGHT COLUMN: STREAK LEADERBOARDS & GROUP STANDINGS */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
          {/* ════════════ DUAL / TRIPLE LEADERBOARD CARD ════════════ */}
          <div
            style={{
              background: '#FFFFFF',
              borderRadius: '18px',
              border: '1.5px solid #E5E7EB',
              padding: '1.25rem',
              boxShadow: '0 4px 16px rgba(0,0,0,0.04)',
            }}
          >
            {/* Header: Title + Scope badge */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.75rem', flexWrap: 'wrap', gap: '0.5rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <Trophy size={20} color="#D97706" />
                <h3 style={{ margin: 0, fontSize: '1.02rem', fontWeight: 800, color: '#111827' }}>
                  Leaderboard & Consistency
                </h3>
              </div>

              {/* Scope badge */}
              {leaderboardData?.leaderboard?.scope && (
                <span
                  style={{
                    fontSize: '0.68rem',
                    fontWeight: 700,
                    color: '#065F46',
                    background: '#ECFDF5',
                    border: '1px solid #A7F3D0',
                    padding: '2px 8px',
                    borderRadius: '9999px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 4,
                  }}
                >
                  <Globe size={11} />
                  {leaderboardData.leaderboard.scope.mode === 'across_all'
                    ? 'Org-Wide'
                    : leaderboardData.leaderboard.scope.mode === 'selective'
                    ? leaderboardData.leaderboard.scope.label || 'Selective'
                    : 'Within Environment'}
                </span>
              )}
            </div>

            {/* Timeframe Filter Bar (Set by Admin, with optional quick toggle) */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '6px 10px',
                background: '#F8FAFC',
                borderRadius: '10px',
                marginBottom: '0.85rem',
                fontSize: '0.74rem',
                color: '#475569',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                <Calendar size={13} color="#2563EB" />
                <span>
                  Window: <strong>
                    {leaderboardData?.leaderboard?.timeframeConfig?.timeframe === 'weekly'
                      ? 'Current Week'
                      : leaderboardData?.leaderboard?.timeframeConfig?.timeframe === '21_days'
                      ? '21-Day Challenge'
                      : leaderboardData?.leaderboard?.timeframeConfig?.timeframe === '30_days'
                      ? '30 Days'
                      : leaderboardData?.leaderboard?.timeframeConfig?.timeframe === 'custom_date'
                      ? 'Custom Date'
                      : 'All-Time Record'}
                  </strong>
                </span>
              </div>
              <div style={{ display: 'flex', gap: '3px' }}>
                {[
                  { key: 'all_time', label: 'All-Time' },
                  { key: 'weekly', label: 'Week' },
                  { key: '21_days', label: '21d' },
                ].map((tf) => {
                  const currentActive = selectedTimeframe || leaderboardData?.leaderboard?.timeframeConfig?.timeframe || 'all_time';
                  const isCur = currentActive === tf.key;
                  return (
                    <button
                      key={tf.key}
                      type="button"
                      onClick={() => handleTimeframeChange(tf.key)}
                      style={{
                        border: 'none',
                        background: isCur ? '#2563EB' : 'transparent',
                        color: isCur ? '#FFFFFF' : '#64748B',
                        fontSize: '0.68rem',
                        fontWeight: 700,
                        borderRadius: '6px',
                        padding: '2px 7px',
                        cursor: 'pointer',
                      }}
                    >
                      {tf.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Segmented Leaderboard Mode Tabs */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(3, 1fr)',
                gap: '4px',
                background: '#F1F5F9',
                padding: '3px',
                borderRadius: '10px',
                marginBottom: '1rem',
              }}
            >
              <button
                type="button"
                onClick={() => setActiveLeaderboardTab('activeStreak')}
                style={{
                  border: 'none',
                  background: activeLeaderboardTab === 'activeStreak' ? '#FFFFFF' : 'transparent',
                  color: activeLeaderboardTab === 'activeStreak' ? '#111827' : '#64748B',
                  fontWeight: activeLeaderboardTab === 'activeStreak' ? 800 : 600,
                  fontSize: '0.73rem',
                  padding: '6px 4px',
                  borderRadius: '7px',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 4,
                  boxShadow: activeLeaderboardTab === 'activeStreak' ? '0 1px 3px rgba(0,0,0,0.08)' : 'none',
                }}
              >
                <Flame size={13} color="#D97706" /> Active Streak
              </button>

              <button
                type="button"
                onClick={() => setActiveLeaderboardTab('maxStreak')}
                style={{
                  border: 'none',
                  background: activeLeaderboardTab === 'maxStreak' ? '#FFFFFF' : 'transparent',
                  color: activeLeaderboardTab === 'maxStreak' ? '#111827' : '#64748B',
                  fontWeight: activeLeaderboardTab === 'maxStreak' ? 800 : 600,
                  fontSize: '0.73rem',
                  padding: '6px 4px',
                  borderRadius: '7px',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 4,
                  boxShadow: activeLeaderboardTab === 'maxStreak' ? '0 1px 3px rgba(0,0,0,0.08)' : 'none',
                }}
              >
                <Trophy size={13} color="#7C3AED" /> Max Streak
              </button>

              <button
                type="button"
                onClick={() => setActiveLeaderboardTab('xp')}
                style={{
                  border: 'none',
                  background: activeLeaderboardTab === 'xp' ? '#FFFFFF' : 'transparent',
                  color: activeLeaderboardTab === 'xp' ? '#111827' : '#64748B',
                  fontWeight: activeLeaderboardTab === 'xp' ? 800 : 600,
                  fontSize: '0.73rem',
                  padding: '6px 4px',
                  borderRadius: '7px',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 4,
                  boxShadow: activeLeaderboardTab === 'xp' ? '0 1px 3px rgba(0,0,0,0.08)' : 'none',
                }}
              >
                <Zap size={13} color="#2563EB" /> Tasks / XP
              </button>
            </div>

            {/* Rank Table (Top 10 + Sticky Viewer Row if > 10) */}
            {(() => {
              const currentBoard = leaderboardData?.leaderboard?.[activeLeaderboardTab] || {
                top10: (leaderboardData?.mostStreakMembers || []).slice(0, 10),
                userInTop10: true,
                myRank: leaderboardData?.myTierRank || 1,
                myCard: null,
              };

              const top10 = currentBoard.top10 || [];
              const userInTop10 = currentBoard.userInTop10;
              const myCard = currentBoard.myCard;

              return (
                <div style={{ maxHeight: '310px', overflowY: 'auto' }}>
                  <table className="donezo-table" style={{ fontSize: '0.8rem', width: '100%' }}>
                    <thead>
                      <tr>
                        <th style={{ width: '45px' }}>Rank</th>
                        <th>Member</th>
                        <th style={{ textAlign: 'right' }}>
                          {activeLeaderboardTab === 'activeStreak' && 'Current'}
                          {activeLeaderboardTab === 'maxStreak' && 'Record'}
                          {activeLeaderboardTab === 'xp' && 'Completed'}
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {top10.map((m) => (
                        <tr
                          key={m.id}
                          style={{
                            background: m.isMe ? '#E8F5E9' : 'transparent',
                            fontWeight: m.isMe ? 800 : 500,
                          }}
                        >
                          <td>
                            {m.rank === 1 ? '🥇' : m.rank === 2 ? '🥈' : m.rank === 3 ? '🥉' : `#${m.rank}`}
                          </td>
                          <td>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '5px', flexWrap: 'wrap' }}>
                              <span>{m.name} {m.isMe ? '(You)' : ''}</span>
                              {m.division && (
                                <span style={{ fontSize: '0.62rem', background: '#F1F5F9', color: '#475569', padding: '1px 5px', borderRadius: '3px' }}>
                                  {m.division}
                                </span>
                              )}
                            </div>
                            {m.subGroup && (
                              <div style={{ fontSize: '0.68rem', color: '#6B7280' }}>{m.subGroup}</div>
                            )}
                          </td>
                          <td style={{ textAlign: 'right' }}>
                            {activeLeaderboardTab === 'activeStreak' && (
                              <span style={{ color: '#D97706', fontWeight: 800 }}>
                                🔥 {m.currentStreak} wks
                              </span>
                            )}
                            {activeLeaderboardTab === 'maxStreak' && (
                              <span style={{ color: '#7C3AED', fontWeight: 800 }}>
                                🏆 {m.longestStreak} wks
                              </span>
                            )}
                            {activeLeaderboardTab === 'xp' && (
                              <span style={{ color: '#2563EB', fontWeight: 800 }}>
                                ⚡ {m.timeframeTasks ?? m.totalTasksDone} tasks
                              </span>
                            )}
                          </td>
                        </tr>
                      ))}

                      {/* Sticky Viewer Row if viewer is NOT in Top 10 */}
                      {!userInTop10 && myCard && (
                        <>
                          <tr>
                            <td colSpan={3} style={{ textAlign: 'center', color: '#94A3B8', fontSize: '0.68rem', padding: '5px 0', border: 'none', background: '#F8FAFC' }}>
                              ┄┄┄┄┄ Your Standing ┄┄┄┄┄
                            </td>
                          </tr>
                          <tr
                            style={{
                              background: '#DCFCE7',
                              fontWeight: 800,
                              borderTop: '2px solid #86EFAC',
                            }}
                          >
                            <td style={{ color: '#15803D' }}>
                              #{currentBoard.myRank || myCard.rank}
                            </td>
                            <td>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '5px', color: '#14532D', flexWrap: 'wrap' }}>
                                <span>{myCard.name} (You)</span>
                                {myCard.division && (
                                  <span style={{ fontSize: '0.62rem', background: '#BBF7D0', color: '#14532D', padding: '1px 5px', borderRadius: '3px' }}>
                                    {myCard.division}
                                  </span>
                                )}
                              </div>
                              {myCard.subGroup && (
                                <div style={{ fontSize: '0.68rem', color: '#166534' }}>{myCard.subGroup}</div>
                              )}
                            </td>
                            <td style={{ textAlign: 'right' }}>
                              {activeLeaderboardTab === 'activeStreak' && (
                                <span style={{ color: '#D97706', fontWeight: 800 }}>
                                  🔥 {myCard.currentStreak} wks
                                </span>
                              )}
                              {activeLeaderboardTab === 'maxStreak' && (
                                <span style={{ color: '#7C3AED', fontWeight: 800 }}>
                                  🏆 {myCard.longestStreak} wks
                                </span>
                              )}
                              {activeLeaderboardTab === 'xp' && (
                                <span style={{ color: '#2563EB', fontWeight: 800 }}>
                                  ⚡ {myCard.timeframeTasks ?? myCard.totalTasksDone} tasks
                                </span>
                              )}
                            </td>
                          </tr>
                        </>
                      )}
                    </tbody>
                  </table>
                </div>
              );
            })()}
          </div>

          {/* ════════════ DYNAMIC GROUP / SUB-GROUP STANDINGS TABLE ════════════ */}
          <div
            style={{
              background: '#FFFFFF',
              borderRadius: '18px',
              border: '1.5px solid #E5E7EB',
              padding: '1.5rem',
              boxShadow: '0 4px 16px rgba(0,0,0,0.04)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1rem', flexWrap: 'wrap', gap: '0.5rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <Users size={20} color="#1B4332" />
                <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 800, color: '#111827' }}>
                  {leaderboardData?.hasSubGroups ? 'Squad Standings' : 'Whole Cohort Standings'}
                </h3>
              </div>
              {leaderboardData?.mySubGroupRank && (
                <span style={{ fontSize: '0.75rem', fontWeight: 700, color: '#5B21B6', background: '#EDE9FE', padding: '2px 8px', borderRadius: '9999px' }}>
                  Your Squad: #{leaderboardData.mySubGroupRank}
                </span>
              )}
            </div>

            {leaderboardData?.hasSubGroups && leaderboardData?.subGroupStandings?.length > 0 ? (
              <table className="donezo-table" style={{ fontSize: '0.82rem', width: '100%' }}>
                <thead>
                  <tr>
                    <th>Rank</th>
                    <th>Squad / Cohort</th>
                    <th>Members</th>
                    <th style={{ textAlign: 'center' }}>Avg Max</th>
                    <th style={{ textAlign: 'right' }}>Avg Active</th>
                  </tr>
                </thead>
                <tbody>
                  {leaderboardData.subGroupStandings.map((sg) => (
                    <tr
                      key={sg.subGroupName}
                      style={{
                        background: sg.subGroupName === subGroupName ? '#E8F5E9' : 'transparent',
                        fontWeight: sg.subGroupName === subGroupName ? 800 : 500,
                      }}
                    >
                      <td>#{sg.groupRank}</td>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                          <span>{sg.subGroupName}</span>
                          {sg.division && (
                            <span style={{ fontSize: '0.62rem', background: '#F1F5F9', color: '#64748B', padding: '1px 5px', borderRadius: '3px' }}>
                              {sg.division}
                            </span>
                          )}
                        </div>
                      </td>
                      <td>{sg.membersCount}</td>
                      <td style={{ textAlign: 'center', color: '#7C3AED', fontWeight: 700 }}>
                        🏆 {sg.averageMaxStreak ?? sg.averageStreak} wks
                      </td>
                      <td style={{ textAlign: 'right', fontWeight: 800, color: '#1B4332' }}>
                        🔥 {sg.averageStreak} wks
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <div style={{ textAlign: 'center', padding: '1.5rem 0', color: '#6B7280', fontSize: '0.84rem' }}>
                No separate squads created. All {leaderboardData?.mostStreakMembers?.length || 0} participants are competing together in one unified cohort!
              </div>
            )}
          </div>

          {/* Streak Growth Trajectory Graph */}
          {leaderboardData?.streakGrowthTrend && leaderboardData.streakGrowthTrend.length > 0 && (
            <div
              style={{
                background: '#FFFFFF',
                borderRadius: '18px',
                border: '1.5px solid #E5E7EB',
                padding: '1.5rem',
                boxShadow: '0 4px 16px rgba(0,0,0,0.04)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1rem' }}>
                <TrendingUp size={20} color="#2D6A4F" />
                <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 800, color: '#111827' }}>
                  Weekly 4-Tasks Completion History
                </h3>
              </div>

              {/* Progress Bar Bars representation */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                {leaderboardData.streakGrowthTrend.map((st, idx) => (
                  <div key={idx}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem', marginBottom: '0.25rem' }}>
                      <strong style={{ color: '#111827' }}>Week #{st.weekNumber}: {st.weekTitle}</strong>
                      <span style={{ color: '#1B4332', fontWeight: 700 }}>
                        {st.myCompletedTasks} / 4 tasks done
                      </span>
                    </div>

                    <div style={{ height: '8px', background: '#E5E7EB', borderRadius: '9999px', overflow: 'hidden' }}>
                      <div
                        style={{
                          height: '100%',
                          width: `${(st.myCompletedTasks / 4) * 100}%`,
                          background: st.myCompletedTasks === 4 ? '#1B4332' : '#52B788',
                          borderRadius: '9999px',
                          transition: 'width 0.3s ease',
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ── SUBMISSION MODAL ── */}
      {submittingTask && (
        <div className="dm-overlay" onClick={() => setSubmittingTask(null)} style={{ zIndex: 1250 }}>
          <div
            className="dm-panel"
            onClick={(e) => e.stopPropagation()}
            style={{ width: '92%', maxWidth: '520px', padding: '1.75rem' }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
              <div>
                <span
                  style={{
                    background: '#E8F5E9',
                    color: '#1B4332',
                    padding: '2px 8px',
                    borderRadius: '9999px',
                    fontSize: '0.74rem',
                    fontWeight: 800,
                  }}
                >
                  TASK #{submittingTask.taskIndex}
                </span>
                <h3 style={{ margin: '0.35rem 0 0 0', fontSize: '1.15rem', fontWeight: 800 }}>
                  {submittingTask.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSubmittingTask(null)}
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#6B7280' }}
              >
                <X size={20} />
              </button>
            </div>

            <p style={{ margin: '0 0 1.25rem 0', fontSize: '0.85rem', color: '#6B7280' }}>
              {submittingTask.description}
            </p>

            {submitError && (
              <div style={{ padding: '0.65rem 0.85rem', borderRadius: '8px', background: '#FEE2E2', color: '#991B1B', fontSize: '0.82rem', marginBottom: '1rem', fontWeight: 600 }}>
                {submitError}
              </div>
            )}
            {submitSuccess && (
              <div style={{ padding: '0.65rem 0.85rem', borderRadius: '8px', background: '#D1FAE5', color: '#065F46', fontSize: '0.82rem', marginBottom: '1rem', fontWeight: 700 }}>
                {submitSuccess}
              </div>
            )}

            <form onSubmit={handleSubmitTaskProof}>
              {/* Type 1: Link */}
              {submittingTask.submissionType === 'link' && (
                <div className="donezo-form-group">
                  <label className="donezo-label">Public Post URL / Link *</label>
                  <input
                    type="url"
                    className="donezo-input"
                    placeholder={submittingTask.placeholder || 'https://www.linkedin.com/posts/...'}
                    value={linkInput}
                    onChange={(e) => setLinkInput(e.target.value)}
                    required
                  />
                </div>
              )}

              {/* Type 2: Image */}
              {submittingTask.submissionType === 'image' && (
                <div className="donezo-form-group">
                  <label className="donezo-label">Upload Photo / Mirror Selfie *</label>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleImageFileChange}
                    className="donezo-input"
                    required
                  />

                  {imagePreview && (
                    <div style={{ marginTop: '0.75rem', borderRadius: '10px', overflow: 'hidden', maxHeight: '200px' }}>
                      <img src={imagePreview} alt="Preview" style={{ width: '100%', height: 'auto', maxHeight: '200px', objectFit: 'cover' }} />
                    </div>
                  )}
                </div>
              )}

              {/* Type 3: Text */}
              {submittingTask.submissionType === 'text' && (
                <div className="donezo-form-group">
                  <label className="donezo-label">Written Reflection *</label>
                  <textarea
                    className="donezo-textarea"
                    rows={4}
                    placeholder={submittingTask.placeholder || 'Write your takeaway / reflection here...'}
                    value={textInput}
                    onChange={(e) => setTextInput(e.target.value)}
                    required
                  />
                </div>
              )}

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '1.5rem' }}>
                <button type="button" className="donezo-btn-secondary" onClick={() => setSubmittingTask(null)}>
                  Cancel
                </button>
                <button type="submit" className="donezo-btn-primary" disabled={isSubmitting}>
                  {isSubmitting ? 'Uploading Proof...' : 'Submit & Complete Task'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
