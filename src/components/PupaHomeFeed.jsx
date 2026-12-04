import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Sparkles,
  Send,
  MessageSquare,
  Filter,
  ExternalLink,
  ChevronDown,
  ChevronUp,
  Loader2,
  CheckCircle2,
  ThumbsUp,
  PartyPopper,
  Flame,
  Lightbulb,
  Users,
  Award,
  Image as ImageIcon,
  Link2,
  CheckSquare,
  X,
  Trash2,
  Paperclip,
  Check,
  Megaphone,
  Target,
  Trophy,
  ShieldCheck,
  RotateCw,
  Video,
  Film,
  Camera,
} from 'lucide-react';
import pupaApi from '../services/pupaApi';
import PupaVideoPlayer from './PupaVideoPlayer';

const REACTION_CONFIG = [
  { type: 'applause', label: 'Applaud', Icon: ThumbsUp, color: '#059669' },
  { type: 'congrats', label: 'Congrats', Icon: PartyPopper, color: '#ec4899' },
  { type: 'fire', label: 'Fire', Icon: Flame, color: '#f97316' },
  { type: 'insightful', label: 'Insightful', Icon: Lightbulb, color: '#eab308' },
];

const CATEGORIES = [
  { id: 'all', label: 'All', icon: Sparkles },
  { id: 'announcements', label: 'Announcements', icon: Megaphone, color: '#6366f1' },
  { id: 'accountability', label: 'Accountability', icon: Target, color: '#0ea5e9' },
  { id: 'wins', label: 'Wins', icon: Trophy, color: '#10b981' },
  { id: 'general', label: 'General', icon: Award, color: '#8b5cf6' },
];

const DOMAIN_CONFIG = {
  personal: {
    label: 'Personal',
    color: '#065F46',
    bg: '#ECFDF5',
    border: '#A7F3D0',
    tasks: [
      { key: 'healthGym', label: 'Gym / Exercise' },
      { key: 'reading', label: 'Reading' },
      { key: 'journaling', label: 'Journaling' },
    ],
  },
  professional: {
    label: 'Professional',
    color: '#1E40AF',
    bg: '#EFF6FF',
    border: '#BFDBFE',
    tasks: [
      { key: 'linkedin', label: 'LinkedIn' },
      { key: 'professionalLearning', label: 'Professional Learning' },
    ],
  },
  financial: {
    label: 'Financial',
    color: '#92400E',
    bg: '#FFFBEB',
    border: '#FDE68A',
    tasks: [
      { key: 'financialTracking', label: 'Financial Tracking' },
    ],
  },
  habitTime: {
    label: 'Habit / Time',
    color: '#5B21B6',
    bg: '#F5F3FF',
    border: '#DDD6FE',
    tasks: [
      { key: 'dailyScheduleHabitCalendar', label: 'Daily Schedule / Habit Calendar' },
    ],
  },
};

const PAGE_LIMIT = 10;

export default function PupaHomeFeed({ employee, feedFilter, setFeedFilter }) {
  const [feedItems, setFeedItems] = useState([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [loadingInitial, setLoadingInitial] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [commentInputs, setCommentInputs] = useState({});
  const [submittingComment, setSubmittingComment] = useState({});
  const [expandedComments, setExpandedComments] = useState({});

  // Filter states
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [squadOnly, setSquadOnly] = useState(false);

  // Composer states
  const [isComposerOpen, setIsComposerOpen] = useState(false);
  const [postTitle, setPostTitle] = useState('');
  const [postContent, setPostContent] = useState('');
  const [postCategory, setPostCategory] = useState('wins');
  const [linkInput, setLinkInput] = useState('');
  const [showLinkInput, setShowLinkInput] = useState(false);
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState(null);
  const [videoFile, setVideoFile] = useState(null);
  const [videoPreview, setVideoPreview] = useState(null);
  const [videoUrlInput, setVideoUrlInput] = useState('');
  const [showVideoUrlInput, setShowVideoUrlInput] = useState(false);
  const [taskScope, setTaskScope] = useState('none'); // 'none' | 'all' | 'personal' | 'professional' | 'financial' | 'habitTime'
  const [todayTasksData, setTodayTasksData] = useState(null);
  const [loadingTodayTasks, setLoadingTodayTasks] = useState(false);
  const [isPosting, setIsPosting] = useState(false);
  const [composerError, setComposerError] = useState('');

  const fileInputRef = useRef(null);
  const videoInputRef = useRef(null);
  const videoCameraInputRef = useRef(null);
  const sentinelRef = useRef(null);
  const observerRef = useRef(null);

  // Fetch today's completed tasks when opening composer
  const loadTodayTasks = useCallback(async () => {
    try {
      setLoadingTodayTasks(true);
      const res = await pupaApi.getEmployeeDailyTaskStatus();
      if (res.data?.success) {
        setTodayTasksData(res.data);
      }
    } catch (err) {
      console.error('Error fetching today task status:', err);
    } finally {
      setLoadingTodayTasks(false);
    }
  }, []);

  const openComposer = () => {
    setIsComposerOpen(true);
    setComposerError('');
    loadTodayTasks();
  };

  const closeComposer = () => {
    setIsComposerOpen(false);
    setPostTitle('');
    setPostContent('');
    setPostCategory('wins');
    setLinkInput('');
    setShowLinkInput(false);
    setImageFile(null);
    setImagePreview(null);
    setVideoFile(null);
    setVideoPreview(null);
    setVideoUrlInput('');
    setShowVideoUrlInput(false);
    setTaskScope('none');
    setComposerError('');
    if (fileInputRef.current) fileInputRef.current.value = '';
    if (videoInputRef.current) videoInputRef.current.value = '';
  };

  // Compute completed tasks summary from todayTasksData
  const completedTaskCounts = React.useMemo(() => {
    if (!todayTasksData?.todaySubmission?.items) {
      return { total: 0, personal: 0, professional: 0, financial: 0, habitTime: 0 };
    }
    const items = todayTasksData.todaySubmission.items;
    let personal = 0;
    let professional = 0;
    let financial = 0;
    let habitTime = 0;

    if (items.personal?.healthGym) personal++;
    if (items.personal?.reading) personal++;
    if (items.personal?.journaling) personal++;

    if (items.professional?.linkedin) professional++;
    if (items.professional?.professionalLearning) professional++;

    if (items.financial?.financialTracking) financial++;
    if (items.habitTime?.dailyScheduleHabitCalendar) habitTime++;

    return {
      total: personal + professional + financial + habitTime,
      personal,
      professional,
      financial,
      habitTime,
    };
  }, [todayTasksData]);

  // Image file handler
  const handleImageSelect = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      setImageFile(file);
      const reader = new FileReader();
      reader.onloadend = () => setImagePreview(reader.result);
      reader.readAsDataURL(file);
    }
  };

  const removeImage = () => {
    setImageFile(null);
    setImagePreview(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  // Video file handler
  const handleVideoSelect = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 60 * 1024 * 1024) {
        setComposerError('Video file exceeds 60MB limit. Please choose a smaller video or paste a video link.');
        return;
      }
      setVideoFile(file);
      const url = URL.createObjectURL(file);
      setVideoPreview(url);
      setComposerError('');
    }
  };

  const removeVideo = () => {
    setVideoFile(null);
    if (videoPreview) {
      URL.revokeObjectURL(videoPreview);
    }
    setVideoPreview(null);
    setVideoUrlInput('');
    setShowVideoUrlInput(false);
    if (videoInputRef.current) videoInputRef.current.value = '';
  };

  // Fetch page of manual feed posts
  const fetchPage = useCallback(async (pageNum, category, squad, replace = false) => {
    try {
      if (pageNum === 1) setLoadingInitial(true);
      else setLoadingMore(true);

      const params = { page: pageNum, limit: PAGE_LIMIT };
      if (squad) params.subGroupOnly = 'true';
      if (category && category !== 'all') params.category = category;

      const res = await pupaApi.getSocialFeed(params);
      if (res.data?.success) {
        const incoming = res.data.feed || [];
        setFeedItems((prev) => (replace ? incoming : [...prev, ...incoming]));
        setHasMore(Boolean(res.data.hasMore));
        setPage(pageNum);
      }
    } catch (err) {
      console.error('Error fetching feed:', err);
    } finally {
      setLoadingInitial(false);
      setLoadingMore(false);
    }
  }, []);

  // Filter changes
  useEffect(() => {
    setFeedItems([]);
    setPage(1);
    setHasMore(true);
    fetchPage(1, selectedCategory, squadOnly, true);
  }, [selectedCategory, squadOnly, fetchPage]);

  // Infinite scroll
  useEffect(() => {
    if (observerRef.current) observerRef.current.disconnect();

    observerRef.current = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry.isIntersecting && hasMore && !loadingMore && !loadingInitial) {
          fetchPage(page + 1, selectedCategory, squadOnly);
        }
      },
      { rootMargin: '200px' }
    );

    if (sentinelRef.current) {
      observerRef.current.observe(sentinelRef.current);
    }

    return () => observerRef.current?.disconnect();
  }, [hasMore, loadingMore, loadingInitial, page, selectedCategory, squadOnly, fetchPage]);

  // Submit new manual post
  const handleSubmitPost = async (e) => {
    e?.preventDefault();
    if (!postContent.trim()) {
      setComposerError('Please write some content for your post.');
      return;
    }

    try {
      setIsPosting(true);
      setComposerError('');

      const formData = new FormData();
      formData.append('title', postTitle.trim());
      formData.append('content', postContent.trim());
      formData.append('category', postCategory);
      if (linkInput.trim()) formData.append('linkUrl', linkInput.trim());
      if (taskScope !== 'none') formData.append('taskAttachmentScope', taskScope);
      if (imageFile) formData.append('imageFile', imageFile);
      if (videoFile) formData.append('videoFile', videoFile);
      if (videoUrlInput.trim()) formData.append('videoUrl', videoUrlInput.trim());

      const res = await pupaApi.createFeedPost(formData);
      if (res.data?.success && res.data.post) {
        // Prepend new post
        setFeedItems((prev) => [res.data.post, ...prev]);
        closeComposer();
      } else {
        setComposerError(res.data?.message || 'Failed to publish post.');
      }
    } catch (err) {
      console.error('Error posting feed item:', err);
      setComposerError(err.response?.data?.message || err.message || 'Error publishing post');
    } finally {
      setIsPosting(false);
    }
  };

  // Delete post
  const handleDeletePost = async (postId) => {
    if (!window.confirm('Are you sure you want to delete this post?')) return;
    try {
      await pupaApi.deleteFeedPost(postId);
      setFeedItems((prev) => prev.filter((item) => item._id !== postId));
    } catch (err) {
      console.error('Error deleting post:', err);
      alert(err.response?.data?.message || 'Failed to delete post');
    }
  };

  // Reactions
  const handleToggleReaction = async (postId, reactionType) => {
    try {
      const res = await pupaApi.toggleReaction(postId, reactionType);
      if (res.data?.success) {
        setFeedItems((prev) =>
          prev.map((item) => {
            if (item._id !== postId) return item;
            const updatedReactions = res.data.reactions || [];
            const myReaction = updatedReactions.find(
              (r) => r.employeeId?.toString() === employee?._id?.toString()
            );
            return {
              ...item,
              reactions: updatedReactions,
              reactionsCount: updatedReactions.length,
              reactionCounts: res.data.reactionCounts || {
                applause: updatedReactions.filter((r) => r.reactionType === 'applause').length,
                congrats: updatedReactions.filter((r) => r.reactionType === 'congrats').length,
                fire: updatedReactions.filter((r) => r.reactionType === 'fire').length,
                insightful: updatedReactions.filter((r) => r.reactionType === 'insightful').length,
              },
              isReactedByMe: Boolean(myReaction),
              myReactionType: myReaction ? myReaction.reactionType : null,
            };
          })
        );
      }
    } catch (err) {
      console.error('Reaction error:', err);
    }
  };

  // Comments
  const handleAddComment = async (postId) => {
    const text = commentInputs[postId]?.trim();
    if (!text) return;
    try {
      setSubmittingComment((prev) => ({ ...prev, [postId]: true }));
      const res = await pupaApi.addComment(postId, text);
      if (res.data?.success) {
        setFeedItems((prev) =>
          prev.map((item) => {
            if (item._id !== postId) return item;
            const newComments = [...(item.comments || []), res.data.comment];
            return {
              ...item,
              comments: newComments,
              commentsCount: newComments.length,
            };
          })
        );
        setCommentInputs((prev) => ({ ...prev, [postId]: '' }));
      }
    } catch (err) {
      console.error('Comment error:', err);
    } finally {
      setSubmittingComment((prev) => ({ ...prev, [postId]: false }));
    }
  };

  const toggleExpandComments = (itemId) => {
    setExpandedComments((prev) => ({ ...prev, [itemId]: !prev[itemId] }));
  };

  const employeeName = `${employee?.firstName || 'Colleague'} ${employee?.lastName || ''}`.trim();
  const orgName = employee?.organizationId?.name || employee?.division || 'Community';

  return (
    <div className="pupa-feed-container">
      {/* ── 1. SKOOL-STYLE COMMUNITY FILTER BAR ── */}
      <div className="pupa-feed-filter-bar" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem', marginBottom: '1.25rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
          {CATEGORIES.map((cat) => {
            const Icon = cat.icon;
            const isActive = selectedCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                className={`pupa-filter-chip ${isActive ? 'active' : ''}`}
                onClick={() => setSelectedCategory(cat.id)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '5px',
                  fontWeight: isActive ? 600 : 500,
                  background: isActive ? '#ecfdf5' : '#ffffff',
                  color: isActive ? '#065f46' : '#4b5563',
                  border: isActive ? '1px solid #a7f3d0' : '1px solid #e5e7eb',
                  borderRadius: '99px',
                  padding: '6px 14px',
                  fontSize: '0.84rem',
                  cursor: 'pointer',
                  transition: 'all 0.15s ease',
                  boxShadow: 'none',
                }}
              >
                <Icon size={14} />
                <span>{cat.label}</span>
              </button>
            );
          })}
        </div>

        {/* Squad Toggle */}
        {employee?.subGroup && (
          <button
            type="button"
            className={`pupa-filter-chip ${squadOnly ? 'active' : ''}`}
            onClick={() => setSquadOnly(!squadOnly)}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              borderRadius: '99px',
              padding: '6px 14px',
              fontSize: '0.82rem',
              fontWeight: squadOnly ? 600 : 500,
              background: squadOnly ? '#ecfdf5' : '#f9fafb',
              color: squadOnly ? '#065f46' : '#374151',
              border: squadOnly ? '1px solid #a7f3d0' : '1px solid #d1d5db',
              cursor: 'pointer',
            }}
          >
            <Users size={14} />
            <span>Squad ({employee.subGroup})</span>
          </button>
        )}
      </div>

      {/* ── 2. SKOOL-STYLE "WRITE SOMETHING" TRIGGER BOX ── */}
      <div
        className="pupa-composer-card"
        style={{
          background: '#ffffff',
          borderRadius: '14px',
          border: '1px solid #e5e7eb',
          padding: '0.9rem 1.15rem',
          marginBottom: '1.25rem',
          boxShadow: '0 1px 3px rgba(0,0,0,0.04)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
          <div
            className="pupa-avatar-circle"
            style={{
              width: '40px',
              height: '40px',
              borderRadius: '50%',
              background: 'var(--pupa-primary, #059669)',
              color: '#ffffff',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontWeight: 800,
              fontSize: '0.95rem',
              flexShrink: 0,
              overflow: 'hidden',
            }}
          >
            {employee?.avatar ? (
              <img src={employee.avatar} alt="Avatar" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
            ) : (
              employeeName.charAt(0) || 'U'
            )}
          </div>

          <div
            onClick={openComposer}
            style={{
              flex: 1,
              background: '#f9fafb',
              border: '1px solid #e5e7eb',
              borderRadius: '24px',
              padding: '0.65rem 1.15rem',
              color: '#6b7280',
              fontSize: '0.92rem',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              transition: 'background 0.15s ease',
            }}
            onMouseEnter={(e) => (e.currentTarget.style.background = '#f3f4f6')}
            onMouseLeave={(e) => (e.currentTarget.style.background = '#f9fafb')}
          >
            <span>Write something...</span>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', color: '#9ca3af' }}>
              <ImageIcon size={17} />
              <Link2 size={17} />
              <CheckSquare size={17} />
            </div>
          </div>
        </div>
      </div>

      {/* ── 3. SKOOL-STYLE EXPANDED POST COMPOSER MODAL ── */}
      {isComposerOpen && (
        <div
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            background: 'rgba(15, 23, 42, 0.65)',
            backdropFilter: 'blur(3px)',
            zIndex: 9999,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '1rem',
          }}
          onClick={(e) => {
            if (e.target === e.currentTarget && !isPosting) closeComposer();
          }}
        >
          <div
            style={{
              background: '#ffffff',
              borderRadius: '16px',
              width: '100%',
              maxWidth: '640px',
              maxHeight: '90vh',
              overflowY: 'auto',
              boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)',
              border: '1px solid #e2e8f0',
              display: 'flex',
              flexDirection: 'column',
            }}
          >
            {/* Modal Header */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '1rem 1.25rem',
                borderBottom: '1px solid #f1f5f9',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                <div
                  style={{
                    width: '38px',
                    height: '38px',
                    borderRadius: '50%',
                    background: 'var(--pupa-primary, #059669)',
                    color: '#ffffff',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontWeight: 700,
                    overflow: 'hidden',
                  }}
                >
                  {employee?.avatar ? (
                    <img src={employee.avatar} alt="Avatar" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                  ) : (
                    employeeName.charAt(0) || 'U'
                  )}
                </div>
                <div>
                  <div style={{ fontSize: '0.9rem', fontWeight: 700, color: '#1e293b' }}>
                    {employeeName} <span style={{ fontWeight: 400, color: '#64748b' }}>posting in</span> {orgName}
                  </div>
                  <div style={{ fontSize: '0.75rem', color: '#94a3b8' }}>
                    {employee?.position || 'Team Member'} {employee?.subGroup ? `• #${employee.subGroup}` : ''}
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={closeComposer}
                disabled={isPosting}
                style={{
                  background: 'transparent',
                  border: 'none',
                  color: '#94a3b8',
                  cursor: 'pointer',
                  padding: '4px',
                  borderRadius: '6px',
                }}
              >
                <X size={20} />
              </button>
            </div>

            {/* Modal Body / Inputs */}
            <form onSubmit={handleSubmitPost} style={{ padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              {composerError && (
                <div
                  style={{
                    background: '#fef2f2',
                    border: '1px solid #fecaca',
                    color: '#b91c1c',
                    borderRadius: '8px',
                    padding: '0.65rem 0.9rem',
                    fontSize: '0.84rem',
                  }}
                >
                  {composerError}
                </div>
              )}

              {/* Title input (Skool style) */}
              <input
                type="text"
                placeholder="Title (optional, e.g. Day 3 Wins / Key Milestone)"
                value={postTitle}
                onChange={(e) => setPostTitle(e.target.value)}
                style={{
                  width: '100%',
                  border: 'none',
                  fontSize: '1.15rem',
                  fontWeight: 700,
                  color: '#0f172a',
                  outline: 'none',
                  padding: '0.25rem 0',
                }}
              />

              {/* Body textarea */}
              <textarea
                placeholder="Write something..."
                rows={5}
                value={postContent}
                onChange={(e) => setPostContent(e.target.value)}
                style={{
                  width: '100%',
                  border: 'none',
                  outline: 'none',
                  fontSize: '0.95rem',
                  color: '#334155',
                  resize: 'none',
                  lineHeight: '1.6',
                  fontFamily: 'inherit',
                  minHeight: '110px',
                }}
              />

              {/* Category Pill Selector */}
              <div>
                <label style={{ fontSize: '0.78rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase', marginBottom: '0.45rem', display: 'block' }}>
                  Select Category
                </label>
                <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                  {['wins', 'accountability', 'announcements', 'general'].map((catKey) => {
                    const isSelected = postCategory === catKey;
                    return (
                      <button
                        key={catKey}
                        type="button"
                        onClick={() => setPostCategory(catKey)}
                        style={{
                          background: isSelected ? '#1e293b' : '#f8fafc',
                          color: isSelected ? '#ffffff' : '#475569',
                          border: isSelected ? '1px solid #1e293b' : '1px solid #e2e8f0',
                          borderRadius: '8px',
                          padding: '5px 12px',
                          fontSize: '0.8rem',
                          fontWeight: isSelected ? 700 : 500,
                          cursor: 'pointer',
                          textTransform: 'capitalize',
                        }}
                      >
                        {catKey}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* ── ATTACH TODAY'S COMPLETED TASKS (ALL OR ANY DOMAIN) ── */}
              <div
                style={{
                  background: '#f8fafc',
                  border: '1px solid #e2e8f0',
                  borderRadius: '12px',
                  padding: '0.9rem',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.6rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.86rem', fontWeight: 700, color: '#1e293b' }}>
                    <CheckSquare size={16} color="#059669" />
                    <span>Attach Today&apos;s Completed Tasks (Optional)</span>
                  </div>
                  {todayTasksData?.isSubmittedToday && (
                    <span
                      style={{
                        fontSize: '0.72rem',
                        fontWeight: 700,
                        color: '#065f46',
                        background: '#d1fae5',
                        padding: '2px 8px',
                        borderRadius: '99px',
                      }}
                    >
                      {completedTaskCounts.total}/8 Tasks Completed Today
                    </span>
                  )}
                </div>

                {loadingTodayTasks ? (
                  <div style={{ fontSize: '0.82rem', color: '#64748b', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <Loader2 size={14} style={{ animation: 'spin 1s linear infinite' }} />
                    <span>Checking today&apos;s completed tasks...</span>
                  </div>
                ) : !todayTasksData?.isSubmittedToday || completedTaskCounts.total === 0 ? (
                  <div style={{ fontSize: '0.8rem', color: '#64748b' }}>
                    No checklist submitted yet today. You can post now or complete your daily sprint checklist in the <strong>Personal Panel</strong> to attach your wins.
                  </div>
                ) : (
                  <div>
                    <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap', marginBottom: '0.75rem' }}>
                      <button
                        type="button"
                        onClick={() => setTaskScope('none')}
                        style={{
                          background: taskScope === 'none' ? '#334155' : '#ffffff',
                          color: taskScope === 'none' ? '#ffffff' : '#475569',
                          border: '1px solid #cbd5e1',
                          borderRadius: '6px',
                          padding: '4px 10px',
                          fontSize: '0.78rem',
                          fontWeight: 600,
                          cursor: 'pointer',
                        }}
                      >
                        Don&apos;t Attach
                      </button>

                      <button
                        type="button"
                        onClick={() => setTaskScope('all')}
                        style={{
                          background: taskScope === 'all' ? '#059669' : '#ffffff',
                          color: taskScope === 'all' ? '#ffffff' : '#065f46',
                          border: taskScope === 'all' ? '1px solid #059669' : '1px solid #a7f3d0',
                          borderRadius: '6px',
                          padding: '4px 10px',
                          fontSize: '0.78rem',
                          fontWeight: 700,
                          cursor: 'pointer',
                        }}
                      >
                        🌟 All Domains ({completedTaskCounts.total} Tasks)
                      </button>

                      {Object.entries(DOMAIN_CONFIG).map(([domKey, conf]) => {
                        const count = completedTaskCounts[domKey] || 0;
                        if (count === 0) return null;
                        const isChosen = taskScope === domKey;
                        return (
                          <button
                            key={domKey}
                            type="button"
                            onClick={() => setTaskScope(domKey)}
                            style={{
                              background: isChosen ? conf.color : conf.bg,
                              color: isChosen ? '#ffffff' : conf.color,
                              border: `1px solid ${conf.border}`,
                              borderRadius: '6px',
                              padding: '4px 10px',
                              fontSize: '0.78rem',
                              fontWeight: 700,
                              cursor: 'pointer',
                            }}
                          >
                            {conf.label} ({count})
                          </button>
                        );
                      })}
                    </div>

                    {/* Preview of tasks to attach */}
                    {taskScope !== 'none' && (
                      <div
                        style={{
                          background: '#ffffff',
                          border: '1px solid #e2e8f0',
                          borderRadius: '8px',
                          padding: '0.65rem',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '0.35rem',
                        }}
                      >
                        <span style={{ fontSize: '0.74rem', fontWeight: 700, color: '#475569', textTransform: 'uppercase' }}>
                          Tasks that will be attached:
                        </span>
                        {Object.entries(DOMAIN_CONFIG)
                          .filter(([domKey]) => taskScope === 'all' || taskScope === domKey)
                          .map(([domKey, conf]) =>
                            conf.tasks
                              .filter((t) => todayTasksData?.todaySubmission?.items?.[domKey]?.[t.key])
                              .map((t, idx) => (
                                <div
                                  key={`${domKey}-${idx}`}
                                  style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'space-between',
                                    fontSize: '0.78rem',
                                    color: '#1e293b',
                                  }}
                                >
                                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                                    <Check size={13} color="#059669" />
                                    <span>{t.label}</span>
                                  </span>
                                  <span
                                    style={{
                                      fontSize: '0.68rem',
                                      fontWeight: 700,
                                      color: conf.color,
                                      background: conf.bg,
                                      border: `1px solid ${conf.border}`,
                                      padding: '1px 6px',
                                      borderRadius: '4px',
                                    }}
                                  >
                                    {conf.label}
                                  </span>
                                </div>
                              ))
                          )}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Optional Link Input */}
              {showLinkInput && (
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '10px', padding: '0.5rem 0.75rem' }}>
                  <Link2 size={16} color="#059669" />
                  <input
                    type="url"
                    placeholder="https://example.com/your-proof-or-resource"
                    value={linkInput}
                    onChange={(e) => setLinkInput(e.target.value)}
                    style={{ flex: 1, border: 'none', background: 'transparent', outline: 'none', fontSize: '0.85rem' }}
                  />
                  {linkInput && (
                    <button
                      type="button"
                      onClick={() => setLinkInput('')}
                      style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: '#94a3b8' }}
                    >
                      <X size={15} />
                    </button>
                  )}
                </div>
              )}

              {/* Optional Video Link Input (YouTube, Vimeo, Loom, MP4) */}
              {showVideoUrlInput && (
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', background: '#F5F3FF', border: '1px solid #DDD6FE', borderRadius: '10px', padding: '0.5rem 0.75rem' }}>
                  <Video size={16} color="#7C3AED" />
                  <input
                    type="url"
                    placeholder="Paste YouTube, Vimeo, Loom or raw MP4 video URL"
                    value={videoUrlInput}
                    onChange={(e) => {
                      setVideoUrlInput(e.target.value);
                      if (e.target.value.trim() && videoFile) {
                        setVideoFile(null);
                        if (videoPreview) URL.revokeObjectURL(videoPreview);
                        setVideoPreview(null);
                      }
                    }}
                    style={{ flex: 1, border: 'none', background: 'transparent', outline: 'none', fontSize: '0.85rem', color: '#3B0764' }}
                  />
                  {videoUrlInput && (
                    <button
                      type="button"
                      onClick={() => setVideoUrlInput('')}
                      style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: '#94a3b8' }}
                    >
                      <X size={15} />
                    </button>
                  )}
                </div>
              )}

              {/* Image Preview if selected */}
              {imagePreview && (
                <div style={{ position: 'relative', borderRadius: '10px', overflow: 'hidden', border: '1px solid #e2e8f0', maxHeight: '240px', background: '#f8fafc' }}>
                  <img src={imagePreview} alt="Preview" style={{ width: '100%', maxHeight: '240px', objectFit: 'cover' }} />
                  <button
                    type="button"
                    onClick={removeImage}
                    style={{
                      position: 'absolute',
                      top: '8px',
                      right: '8px',
                      background: 'rgba(0,0,0,0.6)',
                      color: '#ffffff',
                      border: 'none',
                      borderRadius: '50%',
                      width: '28px',
                      height: '28px',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <X size={16} />
                  </button>
                </div>
              )}

              {/* Video Preview if selected or entered */}
              {videoPreview ? (
                <div style={{ position: 'relative', borderRadius: '10px', overflow: 'hidden', border: '1px solid #DDD6FE', background: '#090D16', maxHeight: '240px' }}>
                  <video src={videoPreview} controls style={{ width: '100%', maxHeight: '240px', display: 'block' }} />
                  <button
                    type="button"
                    onClick={removeVideo}
                    style={{
                      position: 'absolute',
                      top: '8px',
                      right: '8px',
                      background: 'rgba(0,0,0,0.65)',
                      color: '#ffffff',
                      border: 'none',
                      borderRadius: '50%',
                      width: '28px',
                      height: '28px',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <X size={16} />
                  </button>
                </div>
              ) : videoUrlInput.trim() ? (
                <div style={{ position: 'relative' }}>
                  <PupaVideoPlayer videoUrl={videoUrlInput} title="Video Preview" />
                  <button
                    type="button"
                    onClick={() => setVideoUrlInput('')}
                    style={{
                      position: 'absolute',
                      top: '8px',
                      right: '8px',
                      background: 'rgba(0,0,0,0.65)',
                      color: '#ffffff',
                      border: 'none',
                      borderRadius: '50%',
                      width: '28px',
                      height: '28px',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      zIndex: 10,
                    }}
                  >
                    <X size={16} />
                  </button>
                </div>
              ) : null}

              {/* Hidden file inputs */}
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                style={{ display: 'none' }}
                onChange={handleImageSelect}
              />
              <input
                ref={videoInputRef}
                type="file"
                accept="video/mp4,video/webm,video/quicktime,video/*"
                style={{ display: 'none' }}
                onChange={handleVideoSelect}
              />
              {/* Direct camera recording input */}
              <input
                ref={videoCameraInputRef}
                type="file"
                accept="video/*"
                capture="environment"
                style={{ display: 'none' }}
                onChange={handleVideoSelect}
              />

              {/* Footer Toolbar & Actions */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  paddingTop: '0.75rem',
                  borderTop: '1px solid #f1f5f9',
                  flexWrap: 'wrap',
                  gap: '0.75rem',
                }}
              >
                {/* Media buttons */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    title="Attach Image"
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '4px',
                      background: imageFile ? '#ecfdf5' : '#f8fafc',
                      color: imageFile ? '#059669' : '#475569',
                      border: imageFile ? '1px solid #a7f3d0' : '1px solid #e2e8f0',
                      borderRadius: '8px',
                      padding: '6px 10px',
                      fontSize: '0.8rem',
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    <ImageIcon size={15} />
                    <span>{imageFile ? 'Photo Attached' : 'Photo'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => videoCameraInputRef.current?.click()}
                    title="Record Video directly with camera"
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '4px',
                      background: videoFile ? '#EDE9FE' : '#f8fafc',
                      color: videoFile ? '#6D28D9' : '#475569',
                      border: videoFile ? '1px solid #DDD6FE' : '1px solid #e2e8f0',
                      borderRadius: '8px',
                      padding: '6px 10px',
                      fontSize: '0.8rem',
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    <Camera size={15} />
                    <span>Record Video</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => videoInputRef.current?.click()}
                    title="Attach Video File (MP4, WebM up to 60MB)"
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '4px',
                      background: videoFile ? '#EDE9FE' : '#f8fafc',
                      color: videoFile ? '#6D28D9' : '#475569',
                      border: videoFile ? '1px solid #DDD6FE' : '1px solid #e2e8f0',
                      borderRadius: '8px',
                      padding: '6px 10px',
                      fontSize: '0.8rem',
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    <Video size={15} />
                    <span>{videoFile ? 'Video Attached' : 'Upload Video'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowVideoUrlInput(!showVideoUrlInput)}
                    title="Embed Video Link (YouTube, Vimeo, Loom)"
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '4px',
                      background: showVideoUrlInput || videoUrlInput ? '#EDE9FE' : '#f8fafc',
                      color: showVideoUrlInput || videoUrlInput ? '#6D28D9' : '#475569',
                      border: showVideoUrlInput || videoUrlInput ? '1px solid #DDD6FE' : '1px solid #e2e8f0',
                      borderRadius: '8px',
                      padding: '6px 10px',
                      fontSize: '0.8rem',
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    <Film size={15} />
                    <span>Video Link</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowLinkInput(!showLinkInput)}
                    title="Attach Web Link"
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '4px',
                      background: showLinkInput || linkInput ? '#ecfdf5' : '#f8fafc',
                      color: showLinkInput || linkInput ? '#065f46' : '#475569',
                      border: showLinkInput || linkInput ? '1px solid #a7f3d0' : '1px solid #e2e8f0',
                      borderRadius: '8px',
                      padding: '6px 10px',
                      fontSize: '0.8rem',
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    <Link2 size={15} />
                    <span>Link</span>
                  </button>
                </div>

                {/* Submit / Cancel Buttons (Skool style) */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                  <button
                    type="button"
                    onClick={closeComposer}
                    disabled={isPosting}
                    style={{
                      background: 'transparent',
                      border: 'none',
                      color: '#64748b',
                      fontWeight: 700,
                      fontSize: '0.84rem',
                      padding: '8px 14px',
                      cursor: 'pointer',
                    }}
                  >
                    CANCEL
                  </button>

                  <button
                    type="submit"
                    disabled={isPosting || !postContent.trim()}
                    style={{
                      background: !postContent.trim() ? '#94a3b8' : 'var(--pupa-primary, #059669)',
                      color: '#ffffff',
                      border: 'none',
                      borderRadius: '8px',
                      padding: '8px 20px',
                      fontWeight: 700,
                      fontSize: '0.88rem',
                      cursor: !postContent.trim() || isPosting ? 'not-allowed' : 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '6px',
                      boxShadow: '0 1px 3px rgba(0,0,0,0.1)',
                    }}
                  >
                    {isPosting ? (
                      <>
                        <Loader2 size={15} style={{ animation: 'spin 1s linear infinite' }} />
                        <span>Posting...</span>
                      </>
                    ) : (
                      <span>POST</span>
                    )}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── 4. MANUAL COMMUNITY FEED STREAM ── */}
      <div className="pupa-feed-stream">
        {loadingInitial ? (
          <div className="pupa-feed-loading" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px', padding: '3rem 1rem', color: '#6b7280' }}>
            <Loader2 size={26} style={{ animation: 'spin 1s linear infinite', color: 'var(--pupa-primary, #059669)' }} />
            <span>Loading community feed...</span>
          </div>
        ) : feedItems.length === 0 ? (
          <div
            className="pupa-feed-empty-state"
            style={{
              background: '#ffffff',
              borderRadius: '16px',
              border: '1px dashed #d1d5db',
              padding: '3rem 1.5rem',
              textAlign: 'center',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: '0.75rem',
            }}
          >
            <Sparkles size={40} color="var(--pupa-primary, #059669)" />
            <h4 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 800, color: '#111827' }}>
              No posts in this category yet!
            </h4>
            <p style={{ margin: 0, fontSize: '0.88rem', color: '#6b7280', maxWidth: '420px' }}>
              Be the first to share an update, celebrate a milestone win, or post your daily transformation task!
            </p>
            <button
              type="button"
              onClick={openComposer}
              style={{
                marginTop: '0.5rem',
                background: 'var(--pupa-primary, #059669)',
                color: '#ffffff',
                border: 'none',
                borderRadius: '8px',
                padding: '0.6rem 1.25rem',
                fontSize: '0.86rem',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              Write First Post
            </button>
          </div>
        ) : (
          <>
            {/* Small Refresh Button above First Post */}
            <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '0.65rem' }}>
              <button
                type="button"
                onClick={() => {
                  setFeedItems([]);
                  setPage(1);
                  setHasMore(true);
                  fetchPage(1, selectedCategory, squadOnly, true);
                }}
                disabled={loadingInitial || loadingMore}
                title="Refresh feed"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '5px',
                  padding: '4px 10px',
                  background: '#ffffff',
                  border: '1px solid #e2e8f0',
                  borderRadius: '20px',
                  fontSize: '0.74rem',
                  fontWeight: 600,
                  color: '#475569',
                  cursor: loadingInitial || loadingMore ? 'not-allowed' : 'pointer',
                  boxShadow: '0 1px 2px rgba(0,0,0,0.04)',
                  transition: 'all 0.15s ease',
                }}
              >
                <RotateCw size={12} className={loadingInitial || loadingMore ? 'animate-spin' : ''} />
                <span>{loadingInitial || loadingMore ? 'Refreshing...' : 'Refresh Feed'}</span>
              </button>
            </div>

            {feedItems.map((item) => {
            const isCommentsExpanded = expandedComments[item._id];
            const comments = item.comments || [];
            const timeDisplay = item.createdAt ? new Date(item.createdAt).toLocaleDateString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : '';
            const cat = item.category || 'general';

            return (
              <div
                key={item._id}
                className="pupa-feed-card"
                style={{
                  background: '#ffffff',
                  border: '1px solid #e5e7eb',
                  borderRadius: '16px',
                  padding: '1.25rem 1.4rem',
                  marginBottom: '1.25rem',
                  boxShadow: '0 1px 3px rgba(0,0,0,0.03)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.85rem',
                }}
              >
                {/* Header: Author + Category Tag + Delete */}
                <div className="pupa-feed-header" style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '0.75rem' }}>
                  <div className="pupa-author-row" style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                    <div
                      className="pupa-avatar-circle"
                      style={{
                        width: '42px',
                        height: '42px',
                        borderRadius: '50%',
                        background: 'var(--pupa-primary, #059669)',
                        color: '#ffffff',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontWeight: 800,
                        overflow: 'hidden',
                        flexShrink: 0,
                      }}
                    >
                      {item.author?.isCoordinator ? (
                        item.author?.avatar ? (
                          <img src={item.author.avatar} alt="Coordinator" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                        ) : (
                          <div
                            style={{
                              width: '100%',
                              height: '100%',
                              background: '#EDE9FE',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              color: '#5B21B6',
                            }}
                          >
                            <ShieldCheck size={22} />
                          </div>
                        )
                      ) : item.author?.avatar ? (
                        <img src={item.author.avatar} alt="Author" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                      ) : (
                        item.author?.name?.charAt(0) || 'U'
                      )}
                    </div>

                    <div className="pupa-author-info">
                      <div className="pupa-author-name-row" style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
                        <span style={{ fontSize: '0.94rem', fontWeight: 700, color: '#111827' }}>
                          {item.author?.name || 'Cohort Colleague'}
                        </span>

                        {/* Employee Streak Badge */}
                        {!item.author?.isCoordinator && (
                          <span
                            className="pupa-post-streak-badge"
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '3px',
                              fontSize: '0.72rem',
                              fontWeight: 700,
                              padding: '2px 8px',
                              borderRadius: '999px',
                              background: (item.author?.streak || 0) > 0 ? '#FEF3C7' : '#F1F5F9',
                              color: (item.author?.streak || 0) > 0 ? '#B45309' : '#64748B',
                              border: (item.author?.streak || 0) > 0 ? '1px solid #FCD34D' : '1px solid #E2E8F0',
                            }}
                            title={`${item.author?.streak || 0}-day active streak`}
                          >
                            <Flame size={12} fill={(item.author?.streak || 0) > 0 ? '#F59E0B' : '#94A3B8'} color={(item.author?.streak || 0) > 0 ? '#D97706' : '#94A3B8'} />
                            <span>{item.author?.streak || 0}d streak</span>
                          </span>
                        )}

                        {item.author?.isCoordinator && (
                          <span
                            style={{
                              fontSize: '0.72rem',
                              fontWeight: 800,
                              padding: '2px 8px',
                              borderRadius: '999px',
                              background: '#EDE9FE',
                              color: '#5B21B6',
                              border: '1px solid #DDD6FE',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '3px',
                            }}
                          >
                            <ShieldCheck size={12} /> {item.author?.coordinatorTag || item.coordinatorRole || 'Program Coordinator'}
                          </span>
                        )}

                        {item.author?.subGroup && (
                          <span style={{ fontSize: '0.78rem', color: '#6b7280', fontWeight: 500 }}>
                            • #{item.author.subGroup}
                          </span>
                        )}
                      </div>

                      <span style={{ fontSize: '0.75rem', color: '#6b7280' }}>
                        {timeDisplay}
                      </span>
                    </div>
                  </div>

                  {/* Delete button (only if author or admin) */}
                  {(item.isMyPost || employee?.role === 'admin') && (
                    <button
                      type="button"
                      onClick={() => handleDeletePost(item._id)}
                      title="Delete Post"
                      style={{
                        background: 'transparent',
                        border: 'none',
                        color: '#9ca3af',
                        cursor: 'pointer',
                        padding: '4px',
                        borderRadius: '6px',
                        transition: 'color 0.15s ease',
                      }}
                      onMouseEnter={(e) => (e.currentTarget.style.color = '#ef4444')}
                      onMouseLeave={(e) => (e.currentTarget.style.color = '#9ca3af')}
                    >
                      <Trash2 size={16} />
                    </button>
                  )}
                </div>

                {/* Post Title (prominent bold title matching Skool photo) */}
                {item.title && (
                  <h3
                    style={{
                      margin: '0.2rem 0 0 0',
                      fontSize: '1.05rem',
                      fontWeight: 800,
                      color: '#0f172a',
                      lineHeight: '1.35',
                    }}
                  >
                    {item.title}
                  </h3>
                )}

                {/* Post Content */}
                <div style={{ fontSize: '0.92rem', color: '#334155', lineHeight: '1.6', whiteSpace: 'pre-wrap' }}>
                  {item.content}
                </div>

                {/* Attached Image (if present) */}
                {item.imageUrl && (
                  <div style={{ borderRadius: '12px', overflow: 'hidden', border: '1px solid #e5e7eb', background: '#f8fafc', maxHeight: '420px' }}>
                    <img
                      src={item.imageUrl}
                      alt="Attached"
                      style={{ width: '100%', maxHeight: '420px', objectFit: 'contain', display: 'block', margin: '0 auto' }}
                    />
                  </div>
                )}

                {/* Attached Video (if present) */}
                {item.videoUrl && (
                  <div style={{ borderRadius: '12px', overflow: 'hidden' }}>
                    <PupaVideoPlayer
                      videoUrl={item.videoUrl}
                      videoThumbnailUrl={item.videoThumbnailUrl}
                      videoType={item.videoType}
                      title={item.title}
                    />
                  </div>
                )}

                {/* Attached Link Card (if present) */}
                {item.link && (
                  <a
                    href={item.link}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="pupa-feed-link-card"
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.5rem',
                      background: '#f8fafc',
                      border: '1px solid #e2e8f0',
                      borderRadius: '10px',
                      padding: '0.65rem 1rem',
                      color: 'var(--pupa-primary, #059669)',
                      fontSize: '0.84rem',
                      fontWeight: 700,
                      textDecoration: 'none',
                      wordBreak: 'break-all',
                    }}
                  >
                    <ExternalLink size={15} />
                    <span>{item.link}</span>
                  </a>
                )}

                {/* ── ATTACHED TODAY'S COMPLETED TASKS (Clean LinkedIn Style) ── */}
                {item.attachedCompletedTasks && item.attachedCompletedTasks.tasks?.length > 0 && (
                  <div
                    style={{
                      borderLeft: '3px solid #10b981',
                      paddingLeft: '0.85rem',
                      marginTop: '0.5rem',
                      marginBottom: '0.4rem',
                    }}
                  >
                    <div style={{ fontSize: '0.82rem', fontWeight: 600, color: '#047857', marginBottom: '0.35rem' }}>
                      Completed today:
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem' }}>
                      {item.attachedCompletedTasks.tasks.map((task, idx) => (
                        <div
                          key={idx}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '0.45rem',
                            fontSize: '0.86rem',
                            color: '#1f2937',
                          }}
                        >
                          <Check size={14} color="#059669" style={{ flexShrink: 0 }} />
                          <span>{task.title}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Interaction Bar */}
                <div className="pupa-interaction-bar" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderTop: '1px solid #f1f5f9', paddingTop: '0.65rem', flexWrap: 'wrap', gap: '0.5rem' }}>
                  <div className="pupa-reaction-buttons" style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flexWrap: 'wrap' }}>
                    {REACTION_CONFIG.map((rc) => {
                      const isActive = item.isReactedByMe && item.myReactionType === rc.type;
                      const IconComponent = rc.Icon;
                      const count = item.reactionCounts?.[rc.type] ?? (item.reactions || []).filter((r) => r.reactionType === rc.type).length;
                      return (
                        <button
                          key={rc.type}
                          type="button"
                          className={`pupa-reaction-btn ${isActive ? 'active' : ''}`}
                          onClick={() => handleToggleReaction(item._id, rc.type)}
                          title={`${rc.label}${count > 0 ? ` (${count})` : ''}`}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '4px',
                            background: isActive ? '#ecfdf5' : '#ffffff',
                            border: isActive ? '1px solid #a7f3d0' : '1px solid #e5e7eb',
                            color: isActive ? '#065f46' : '#4b5563',
                            borderRadius: '8px',
                            padding: '4px 8px',
                            fontSize: '0.78rem',
                            fontWeight: 600,
                            cursor: 'pointer',
                            transition: 'all 0.15s ease',
                          }}
                        >
                          <IconComponent size={14} color={isActive ? '#059669' : rc.color} />
                          <span>{rc.label}</span>
                          {count > 0 && (
                            <span
                              style={{
                                fontSize: '0.7rem',
                                background: isActive ? '#d1fae5' : '#f1f5f9',
                                color: isActive ? '#065f46' : '#374151',
                                padding: '0 5px',
                                borderRadius: '999px',
                                fontWeight: 700,
                                marginLeft: '2px',
                              }}
                            >
                              {count}
                            </span>
                          )}
                        </button>
                      );
                    })}

                    {/* All reaction type count badges */}
                    <div style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', marginLeft: '6px', flexWrap: 'wrap' }}>
                      {REACTION_CONFIG.map((rc) => {
                        const count = item.reactionCounts?.[rc.type] ?? (item.reactions || []).filter((r) => r.reactionType === rc.type).length;
                        if (!count) return null;
                        const IconComponent = rc.Icon;
                        return (
                          <span
                            key={rc.type}
                            title={`${count} ${rc.label}`}
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '4px',
                              fontSize: '0.76rem',
                              fontWeight: 700,
                              color: rc.color,
                              background: '#F9FAFB',
                              border: '1px solid #E5E7EB',
                              padding: '2px 7px',
                              borderRadius: '999px',
                            }}
                          >
                            <IconComponent size={13} color={rc.color} />
                            <span>{count}</span>
                          </span>
                        );
                      })}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => toggleExpandComments(item._id)}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '5px',
                      background: 'transparent',
                      border: 'none',
                      color: '#6b7280',
                      fontSize: '0.82rem',
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    <MessageSquare size={15} />
                    <span>{comments.length} Comments</span>
                    {isCommentsExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                  </button>
                </div>

                {/* Comments Thread */}
                {isCommentsExpanded && (
                  <div style={{ borderTop: '1px solid #f1f5f9', paddingTop: '0.75rem', display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                    {comments.length > 0 ? (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                        {comments.map((c, i) => {
                          const isCoord = Boolean(c.isCoordinator);
                          return (
                            <div
                              key={c._id || i}
                              style={{
                                background: isCoord ? '#f5f3ff' : '#f8fafc',
                                border: isCoord ? '1px solid #ddd6fe' : '1px solid #e2e8f0',
                                borderRadius: '8px',
                                padding: '0.5rem 0.75rem',
                                fontSize: '0.82rem',
                              }}
                            >
                              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '3px' }}>
                                {isCoord && (
                                  c.coordinatorAvatar ? (
                                    <img
                                      src={c.coordinatorAvatar}
                                      alt=""
                                      style={{ width: 18, height: 18, borderRadius: '50%', objectFit: 'cover' }}
                                    />
                                  ) : (
                                    <div
                                      style={{
                                        width: 18,
                                        height: 18,
                                        borderRadius: '50%',
                                        background: '#ede9fe',
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        color: '#5b21b6',
                                      }}
                                    >
                                      <ShieldCheck size={11} />
                                    </div>
                                  )
                                )}
                                <span style={{ fontWeight: 800, color: '#1e293b' }}>
                                  {c.coordinatorName || c.employeeName}:
                                </span>
                                {isCoord && (
                                  <span
                                    style={{
                                      fontSize: '0.66rem',
                                      fontWeight: 800,
                                      padding: '1px 6px',
                                      borderRadius: '999px',
                                      background: '#ede9fe',
                                      color: '#5b21b6',
                                      border: '1px solid #c4b5fd',
                                      display: 'inline-flex',
                                      alignItems: 'center',
                                      gap: '2px',
                                    }}
                                  >
                                    <ShieldCheck size={10} /> {c.coordinatorRole || 'Program Coordinator'}
                                  </span>
                                )}
                              </div>
                              <span style={{ color: '#475569', whiteSpace: 'pre-wrap' }}>{c.commentText}</span>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <div style={{ fontSize: '0.8rem', color: '#94a3b8', fontStyle: 'italic' }}>
                        No comments yet. Be the first to cheer them on!
                      </div>
                    )}

                    {/* New comment input */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      <input
                        type="text"
                        placeholder="Write a comment..."
                        value={commentInputs[item._id] || ''}
                        onChange={(e) => setCommentInputs((prev) => ({ ...prev, [item._id]: e.target.value }))}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') handleAddComment(item._id);
                        }}
                        style={{
                          flex: 1,
                          border: '1px solid #e2e8f0',
                          borderRadius: '8px',
                          padding: '0.45rem 0.75rem',
                          fontSize: '0.82rem',
                          outline: 'none',
                        }}
                      />
                      <button
                        type="button"
                        disabled={submittingComment[item._id]}
                        onClick={() => handleAddComment(item._id)}
                        style={{
                          background: 'var(--pupa-primary, #059669)',
                          color: '#ffffff',
                          border: 'none',
                          borderRadius: '8px',
                          padding: '0.45rem 0.75rem',
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        <Send size={14} />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
          </>
        )}

        {/* Sentinel for infinite scroll */}
        <div ref={sentinelRef} style={{ height: '1px' }} />

        {loadingMore && (
          <div style={{ display: 'flex', justifyContent: 'center', padding: '1rem', color: '#6b7280', fontSize: '0.84rem', gap: '6px' }}>
            <Loader2 size={16} style={{ animation: 'spin 1s linear infinite' }} />
            <span>Loading more posts...</span>
          </div>
        )}
      </div>
    </div>
  );
}
