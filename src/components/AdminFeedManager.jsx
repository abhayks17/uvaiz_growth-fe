import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  Send,
  MessageSquare,
  Sparkles,
  Megaphone,
  Target,
  Trophy,
  Award,
  Image as ImageIcon,
  Link2,
  Trash2,
  Plus,
  Filter,
  CheckCircle,
  ThumbsUp,
  PartyPopper,
  Flame,
  Lightbulb,
  ExternalLink,
  ChevronDown,
  ChevronUp,
  ShieldCheck,
  UserCheck,
  Camera,
  Upload,
  User,
  Video,
  Film,
} from 'lucide-react';
import pupaApi from '../services/pupaApi';
import PupaVideoPlayer from './PupaVideoPlayer';
import '../styles/DetailModal.css';

const TIERS = ['Senior managers', 'Managers', 'Team lead', 'Team members'];

const CATEGORIES = [
  { id: 'all', label: 'All Categories', icon: Sparkles },
  { id: 'announcements', label: 'Announcements', icon: Megaphone, color: '#6366f1' },
  { id: 'wins', label: 'Wins', icon: Trophy, color: '#10b981' },
  { id: 'accountability', label: 'Accountability', icon: Target, color: '#0ea5e9' },
  { id: 'general', label: 'General', icon: Award, color: '#8b5cf6' },
];

const REACTION_CONFIG = [
  { type: 'applause', label: 'Applaud', Icon: ThumbsUp, color: '#059669' },
  { type: 'congrats', label: 'Congrats', Icon: PartyPopper, color: '#ec4899' },
  { type: 'fire', label: 'Fire', Icon: Flame, color: '#f97316' },
  { type: 'insightful', label: 'Insightful', Icon: Lightbulb, color: '#eab308' },
];

export default function AdminFeedManager({ organization, isOpen, onClose, readOnly = false }) {
  const [selectedTier, setSelectedTier] = useState('Team members');
  const [selectedSubGroup, setSelectedSubGroup] = useState('all');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [availableTiers, setAvailableTiers] = useState(TIERS);
  const [subGroups, setSubGroups] = useState([]);
  const [loading, setLoading] = useState(false);
  const [feedItems, setFeedItems] = useState([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [totalPosts, setTotalPosts] = useState(0);

  useEffect(() => {
    if (organization?._id) {
      pupaApi
        .getOrganizationTiers(organization._id)
        .then((res) => {
          if (res.data?.success && Array.isArray(res.data.tiers)) {
            setAvailableTiers(res.data.tiers);
          }
        })
        .catch((e) => console.error('Error loading tiers for feed manager:', e));
    }
  }, [organization?._id]);

  const scopeMode = organization?.environmentScope?.mode || 'within';
  const selectiveClusters = organization?.environmentScope?.selectiveClusters || [];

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

  const currentUser = (() => {
    try {
      return JSON.parse(localStorage.getItem('user') || '{}');
    } catch {
      return {};
    }
  })();
  const isFacultyUser = currentUser?.role === 'faculty';
  const defaultAuthorName = currentUser?.name || '';
  const defaultAuthorTag = isFacultyUser ? 'Program Faculty' : 'Program Coordinator';

  // Coordinator profiles
  const [coordinators, setCoordinators] = useState([]);
  const [selectedCoordinator, setSelectedCoordinator] = useState(defaultAuthorName || '');
  const [newCoordinatorInput, setNewCoordinatorInput] = useState('');
  const [newCoordinatorTag, setNewCoordinatorTag] = useState(defaultAuthorTag);
  const [newCoordinatorAvatarFile, setNewCoordinatorAvatarFile] = useState(null);
  const [newCoordinatorAvatarPreview, setNewCoordinatorAvatarPreview] = useState('');
  const [showAddCoordinator, setShowAddCoordinator] = useState(false);
  const [savingCoordinator, setSavingCoordinator] = useState(false);
  const coordAvatarInputRef = useRef(null);

  // Composer state
  const [showComposer, setShowComposer] = useState(false);
  const [postTitle, setPostTitle] = useState('');
  const [postContent, setPostContent] = useState('');
  const [postCategory, setPostCategory] = useState('announcements');
  const [postLink, setPostLink] = useState('');
  const [postBroadcastAll, setPostBroadcastAll] = useState(false);
  const [postTargetSubGroup, setPostTargetSubGroup] = useState('all');
  const [postImageFile, setPostImageFile] = useState(null);
  const [postImagePreview, setPostImagePreview] = useState(null);
  const [postVideoFile, setPostVideoFile] = useState(null);
  const [postVideoPreview, setPostVideoPreview] = useState(null);
  const [postVideoUrl, setPostVideoUrl] = useState('');
  const [showVideoUrlInput, setShowVideoUrlInput] = useState(false);
  const [submittingPost, setSubmittingPost] = useState(false);
  const [composerError, setComposerError] = useState('');

  // Comments & Reactions state
  const [expandedComments, setExpandedComments] = useState({});
  const [commentInputs, setCommentInputs] = useState({});
  const [submittingComment, setSubmittingComment] = useState({});
  const [reactingPosts, setReactingPosts] = useState({});

  const fileInputRef = useRef(null);
  const videoInputRef = useRef(null);
  const videoCameraInputRef = useRef(null);

  // Load sub-groups and coordinators when organization or tier changes
  useEffect(() => {
    if (isOpen && organization?._id) {
      loadSubGroups();
      loadCoordinators();
    }
  }, [isOpen, organization?._id, selectedTier]);

  // Load feed items when filters change
  useEffect(() => {
    if (isOpen && organization?._id) {
      setPage(1);
      loadFeed(1, true);
    }
  }, [isOpen, organization?._id, selectedTier, selectedSubGroup, selectedCategory]);

  const loadSubGroups = async () => {
    try {
      const res = await pupaApi.getSubGroups(organization._id, selectedTier);
      if (res.data?.success) {
        setSubGroups(res.data.subGroups || []);
      }
    } catch (err) {
      console.error('Error loading sub-groups:', err);
    }
  };

  const loadCoordinators = async () => {
    try {
      const res = await pupaApi.getOrgCoordinators(organization._id);
      let list = [];
      if (res.data?.success) {
        list = res.data.coordinators || [];
      }
      if (defaultAuthorName) {
        const existingIdx = list.findIndex(
          (c) => c.name.toLowerCase() === defaultAuthorName.toLowerCase()
        );
        if (existingIdx === -1) {
          list = [
            {
              _id: 'current_user',
              name: defaultAuthorName,
              title: defaultAuthorTag,
              avatar: currentUser?.avatar || '',
            },
            ...list,
          ];
        } else {
          list[existingIdx].title = defaultAuthorTag;
        }
        if (!selectedCoordinator) {
          setSelectedCoordinator(defaultAuthorName);
        }
      } else if (list.length > 0 && !selectedCoordinator) {
        setSelectedCoordinator(list[0].name);
      }
      setCoordinators(list);
    } catch (err) {
      console.error('Error loading coordinators:', err);
    }
  };

  const loadFeed = async (pageNum = 1, reset = false) => {
    if (!organization?._id) return;
    try {
      setLoading(true);
      const params = {
        tier: selectedTier,
        page: pageNum,
        limit: 15,
      };
      if (selectedSubGroup !== 'all') params.subGroup = selectedSubGroup;
      if (selectedCategory !== 'all') params.category = selectedCategory;

      const res = await pupaApi.getAdminFeed(organization._id, params);
      if (res.data?.success) {
        const incoming = res.data.feed || [];
        setFeedItems((prev) => (reset ? incoming : [...prev, ...incoming]));
        setHasMore(Boolean(res.data.hasMore));
        setTotalPosts(res.data.total || 0);
        setPage(pageNum);
      }
    } catch (err) {
      console.error('Error loading admin feed:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleSaveCoordinator = async () => {
    if (!newCoordinatorInput.trim()) return;
    try {
      setSavingCoordinator(true);
      const formData = new FormData();
      formData.append('name', newCoordinatorInput.trim());
      formData.append('title', newCoordinatorTag.trim() || 'Program Coordinator');
      if (newCoordinatorAvatarFile) {
        formData.append('avatarFile', newCoordinatorAvatarFile);
      }
      const res = await pupaApi.addOrgCoordinator(organization._id, formData);
      if (res.data?.success) {
        const list = res.data.coordinators || [];
        setCoordinators(list);
        setSelectedCoordinator(newCoordinatorInput.trim());
        setNewCoordinatorInput('');
        setNewCoordinatorTag('Program Coordinator');
        setNewCoordinatorAvatarFile(null);
        setNewCoordinatorAvatarPreview('');
        if (coordAvatarInputRef.current) coordAvatarInputRef.current.value = '';
        setShowAddCoordinator(false);
      }
    } catch (err) {
      console.error('Error saving coordinator:', err);
      alert(err.response?.data?.message || 'Failed to save coordinator');
    } finally {
      setSavingCoordinator(false);
    }
  };

  const handleDeleteCoordinator = async (coordId) => {
    if (!window.confirm('Are you sure you want to delete this coordinator profile?')) return;
    try {
      const res = await pupaApi.deleteOrgCoordinator(organization._id, coordId);
      if (res.data?.success) {
        const list = res.data.coordinators || [];
        setCoordinators(list);
        if (selectedCoordinator === coordId) {
          setSelectedCoordinator(list[0]?.name || 'Program Coordinator');
        }
      }
    } catch (err) {
      console.error('Error deleting coordinator:', err);
      alert(err.response?.data?.message || 'Failed to delete coordinator');
    }
  };

  const handleCoordinatorAvatarSelect = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      setNewCoordinatorAvatarFile(file);
      const reader = new FileReader();
      reader.onloadend = () => setNewCoordinatorAvatarPreview(reader.result);
      reader.readAsDataURL(file);
    }
  };

  const handleRemoveCoordinatorAvatar = () => {
    setNewCoordinatorAvatarFile(null);
    setNewCoordinatorAvatarPreview('');
    if (coordAvatarInputRef.current) coordAvatarInputRef.current.value = '';
  };

  const handleImageSelect = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      setPostImageFile(file);
      const reader = new FileReader();
      reader.onloadend = () => setPostImagePreview(reader.result);
      reader.readAsDataURL(file);
    }
  };

  const handleRemoveImage = () => {
    setPostImageFile(null);
    setPostImagePreview(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleVideoSelect = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 60 * 1024 * 1024) {
        setComposerError('Video file exceeds 60MB limit. Please choose a smaller video or paste a video link.');
        return;
      }
      setPostVideoFile(file);
      const url = URL.createObjectURL(file);
      setPostVideoPreview(url);
      setComposerError('');
    }
  };

  const handleRemoveVideo = () => {
    setPostVideoFile(null);
    if (postVideoPreview) URL.revokeObjectURL(postVideoPreview);
    setPostVideoPreview(null);
    setPostVideoUrl('');
    setShowVideoUrlInput(false);
    if (videoInputRef.current) videoInputRef.current.value = '';
  };

  const getActiveCoordinatorProfile = () => {
    if (defaultAuthorName && (!selectedCoordinator || selectedCoordinator === defaultAuthorName)) {
      return {
        coordinatorName: defaultAuthorName,
        coordinatorRole: defaultAuthorTag,
        coordinatorAvatar: currentUser?.avatar || '',
        isCoordinator: true,
      };
    }
    const coordObj = coordinators.find((c) => c.name === selectedCoordinator);
    return {
      coordinatorName: selectedCoordinator || coordObj?.name || defaultAuthorName || 'Program Coordinator',
      coordinatorRole: coordObj?.title || defaultAuthorTag,
      coordinatorAvatar: coordObj?.avatar || currentUser?.avatar || '',
      isCoordinator: true,
    };
  };

  const handleCreatePost = async (e) => {
    e.preventDefault();
    if (!postContent.trim()) {
      setComposerError('Please enter post content.');
      return;
    }

    const activeCoord = getActiveCoordinatorProfile();
    const coordName = activeCoord.coordinatorName;
    const coordRole = activeCoord.coordinatorRole;
    const coordAvatar = activeCoord.coordinatorAvatar;

    try {
      setSubmittingPost(true);
      setComposerError('');

      const formData = new FormData();
      formData.append('coordinatorName', coordName);
      formData.append('coordinatorRole', coordRole);
      if (coordAvatar) {
        formData.append('coordinatorAvatar', coordAvatar);
      }
      formData.append('tier', selectedTier);
      formData.append('broadcastAllTiers', postBroadcastAll ? 'true' : 'false');
      formData.append('subGroup', postTargetSubGroup);
      formData.append('title', postTitle.trim());
      formData.append('content', postContent.trim());
      formData.append('category', postCategory);
      formData.append('linkUrl', postLink.trim());
      if (postImageFile) {
        formData.append('imageFile', postImageFile);
      }
      if (postVideoFile) {
        formData.append('videoFile', postVideoFile);
      }
      if (postVideoUrl.trim()) {
        formData.append('videoUrl', postVideoUrl.trim());
      }

      const res = await pupaApi.createAdminFeedPost(organization._id, formData);
      if (res.data?.success) {
        // Reset composer
        setPostTitle('');
        setPostContent('');
        setPostLink('');
        setPostImageFile(null);
        setPostImagePreview(null);
        setPostVideoFile(null);
        setPostVideoPreview(null);
        setPostVideoUrl('');
        setShowVideoUrlInput(false);
        setPostBroadcastAll(false);
        setPostTargetSubGroup('all');
        setShowComposer(false);
        if (fileInputRef.current) fileInputRef.current.value = '';
        if (videoInputRef.current) videoInputRef.current.value = '';
        // Reload feed
        loadFeed(1, true);
        loadCoordinators();
      }
    } catch (err) {
      console.error('Error creating post:', err);
      setComposerError(err.response?.data?.message || 'Failed to publish post');
    } finally {
      setSubmittingPost(false);
    }
  };

  const handleDeletePost = async (postId) => {
    if (!window.confirm('Are you sure you want to delete this post from the community feed?')) return;
    try {
      const res = await pupaApi.deleteAdminFeedPost(organization._id, postId);
      if (res.data?.success) {
        setFeedItems((prev) => prev.filter((p) => p._id !== postId));
        setTotalPosts((prev) => Math.max(0, prev - 1));
      }
    } catch (err) {
      console.error('Error deleting post:', err);
      alert('Failed to delete post');
    }
  };

  const toggleComments = (postId) => {
    setExpandedComments((prev) => ({
      ...prev,
      [postId]: !prev[postId],
    }));
  };

  const handleToggleReaction = async (postId, reactionType) => {
    if (reactingPosts[postId]) return;
    const activeCoord = getActiveCoordinatorProfile();

    try {
      setReactingPosts((prev) => ({ ...prev, [postId]: true }));
      const res = await pupaApi.toggleReaction(postId, reactionType, activeCoord);
      if (res.data?.success) {
        setFeedItems((prev) =>
          prev.map((item) => {
            if (item._id !== postId) return item;
            return {
              ...item,
              reactions: res.data.reactions,
              reactionsCount: res.data.reactionsCount,
            };
          })
        );
      }
    } catch (err) {
      console.error('Error toggling reaction:', err);
      alert(err.response?.data?.message || 'Failed to update reaction');
    } finally {
      setReactingPosts((prev) => ({ ...prev, [postId]: false }));
    }
  };

  const handleAddComment = async (postId) => {
    const text = (commentInputs[postId] || '').trim();
    if (!text) return;

    const activeCoord = getActiveCoordinatorProfile();

    try {
      setSubmittingComment((prev) => ({ ...prev, [postId]: true }));
      const res = await pupaApi.addComment(postId, text, activeCoord);
      if (res.data?.success) {
        setFeedItems((prev) =>
          prev.map((item) => {
            if (item._id === postId) {
              return {
                ...item,
                comments: res.data.comments || [...(item.comments || []), res.data.comment],
                commentsCount: res.data.commentsCount || (item.commentsCount || 0) + 1,
              };
            }
            return item;
          })
        );
        setCommentInputs((prev) => ({ ...prev, [postId]: '' }));
      }
    } catch (err) {
      console.error('Error adding comment:', err);
      alert(err.response?.data?.message || 'Failed to post comment');
    } finally {
      setSubmittingComment((prev) => ({ ...prev, [postId]: false }));
    }
  };

  const handleDeleteComment = async (postId, commentId) => {
    if (!window.confirm('Are you sure you want to delete this comment?')) return;
    try {
      const res = await pupaApi.deleteAdminFeedComment(organization._id, postId, commentId);
      if (res.data?.success) {
        setFeedItems((prev) =>
          prev.map((item) => {
            if (item._id === postId) {
              return {
                ...item,
                comments: (item.comments || []).filter((c) => c._id !== commentId),
                commentsCount: Math.max(0, (item.commentsCount || 1) - 1),
              };
            }
            return item;
          })
        );
      }
    } catch (err) {
      console.error('Error deleting comment:', err);
      alert(err.response?.data?.message || 'Failed to delete comment');
    }
  };

  if (!isOpen || !organization) return null;

  const activeCoord = getActiveCoordinatorProfile();

  return (
    <div className="canvas-designer-modal" style={{ zIndex: 1100 }}>
      <div
        className="canvas-designer-dialog"
        style={{
          maxWidth: '1100px',
          height: '92vh',
          display: 'flex',
          flexDirection: 'column',
          background: '#F8FAFC',
          borderRadius: '16px',
          overflow: 'hidden',
        }}
      >
        {/* Top Header */}
        <div
          style={{
            padding: '1.25rem 1.75rem',
            background: '#FFFFFF',
            borderBottom: '1px solid #E2E8F0',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '12px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div
              style={{
                width: 44,
                height: 44,
                borderRadius: '10px',
                background: '#E8F5E9',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#1B4332',
              }}
            >
              <MessageSquare size={24} />
            </div>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <h2 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 800, color: '#0F172A' }}>
                  Community Feed Management
                </h2>
                <span
                  style={{
                    fontSize: '0.74rem',
                    fontWeight: 700,
                    padding: '2px 8px',
                    borderRadius: '999px',
                    background: '#EDE9FE',
                    color: '#5B21B6',
                  }}
                >
                  {organization.name}
                </span>
              </div>
              <p style={{ margin: '2px 0 0 0', fontSize: '0.82rem', color: '#64748B' }}>
                Inspect employee homepage feeds by division, moderate posts, and broadcast announcements as Program Coordinator.
              </p>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            {/* Quick Acting Coordinator Profile Selector & Post Button */}
            {!readOnly && (
              <>
                <div
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '8px',
                    padding: '4px 10px',
                    borderRadius: '8px',
                    background: '#F1F5F9',
                    border: '1px solid #CBD5E1',
                  }}
                >
                  {activeCoord.coordinatorAvatar ? (
                    <img
                      src={activeCoord.coordinatorAvatar}
                      alt=""
                      style={{ width: 24, height: 24, borderRadius: '50%', objectFit: 'cover' }}
                    />
                  ) : (
                    <div
                      style={{
                        width: 24,
                        height: 24,
                        borderRadius: '50%',
                        background: '#EDE9FE',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: '#5B21B6',
                      }}
                    >
                      <ShieldCheck size={14} />
                    </div>
                  )}
                  <div style={{ display: 'flex', flexDirection: 'column' }}>
                    <span style={{ fontSize: '0.62rem', fontWeight: 700, color: '#64748B', textTransform: 'uppercase', lineHeight: 1 }}>
                      Acting Profile
                    </span>
                    <select
                      value={selectedCoordinator}
                      onChange={(e) => setSelectedCoordinator(e.target.value)}
                      style={{
                        background: 'transparent',
                        border: 'none',
                        fontSize: '0.82rem',
                        fontWeight: 700,
                        color: '#0F172A',
                        cursor: 'pointer',
                        outline: 'none',
                        padding: 0,
                      }}
                    >
                      {coordinators.length === 0 ? (
                        <option value={defaultAuthorName || ''}>
                          {defaultAuthorName || 'Program Coordinator'} ({defaultAuthorTag})
                        </option>
                      ) : (
                        coordinators.map((c) => (
                          <option key={c._id || c.name} value={c.name}>
                            {c.name} ({c.title || defaultAuthorTag})
                          </option>
                        ))
                      )}
                    </select>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setShowComposer(!showComposer)}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    padding: '8px 16px',
                    borderRadius: '8px',
                    background: '#1B4332',
                    color: '#FFFFFF',
                    border: 'none',
                    fontWeight: 700,
                    fontSize: '0.86rem',
                    cursor: 'pointer',
                    boxShadow: '0 2px 6px rgba(27,67,50,0.2)',
                  }}
                >
                  <Plus size={16} /> Post as {activeCoord.coordinatorName || 'Program Coordinator'}
                </button>
              </>
            )}
            <button
              type="button"
              onClick={onClose}
              style={{
                background: 'transparent',
                border: 'none',
                cursor: 'pointer',
                color: '#64748B',
                padding: '6px',
                borderRadius: '6px',
              }}
            >
              <X size={22} />
            </button>
          </div>
        </div>

        {/* Tier Tabs (The 4 Employee Types) */}
        <div
          style={{
            padding: '0.75rem 1.75rem 0 1.75rem',
            background: '#FFFFFF',
            borderBottom: '1px solid #E2E8F0',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '12px',
          }}
        >
          {/* Environment Scope indicator & Tier Filter Buttons */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', flex: 1, minWidth: '300px' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '4px' }}>
              <span style={{ fontSize: '0.74rem', fontWeight: 700, color: '#64748B', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                Environment Scope & Tier Filter
              </span>
              <span style={{
                padding: '2px 8px',
                borderRadius: '999px',
                fontSize: '0.72rem',
                fontWeight: 700,
                background: scopeMode === 'across_all' ? '#EFF6FF' : scopeMode === 'selective' ? '#F5F3FF' : '#ECFDF5',
                color: scopeMode === 'across_all' ? '#1D4ED8' : scopeMode === 'selective' ? '#6D28D9' : '#065F46',
                border: `1px solid ${scopeMode === 'across_all' ? '#BFDBFE' : scopeMode === 'selective' ? '#DDD6FE' : '#A7F3D0'}`,
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px'
              }}>
                <span style={{ width: '5px', height: '5px', borderRadius: '50%', background: 'currentColor' }} />
                {scopeMode === 'across_all'
                  ? 'Scope: Across All Environments'
                  : scopeMode === 'selective'
                    ? `Scope: Selective Clusters (${selectiveClusters.filter(c => c.tiers?.length > 0).length})`
                    : 'Scope: Within Environment (Default)'}
              </span>
            </div>

            <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', alignItems: 'center' }}>
              {tierScopeOptions.map((opt) => {
                const isActive = selectedTier === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      setSelectedTier(opt.id);
                      setSelectedSubGroup('all');
                    }}
                    style={{
                      padding: '7px 14px',
                      fontSize: '0.84rem',
                      fontWeight: 700,
                      borderRadius: '8px',
                      border: isActive ? '1px solid #1B4332' : '1px solid #E2E8F0',
                      background: isActive ? '#1B4332' : '#FFFFFF',
                      color: isActive ? '#FFFFFF' : '#64748B',
                      cursor: 'pointer',
                      transition: 'all 0.15s ease',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '5px',
                      boxShadow: isActive ? '0 1px 4px rgba(27,67,50,0.15)' : 'none',
                    }}
                  >
                    <span>{opt.label}</span>
                    {opt.badge && (
                      <span style={{
                        fontSize: '0.68rem',
                        padding: '1px 5px',
                        borderRadius: '99px',
                        background: isActive ? 'rgba(255,255,255,0.25)' : '#F1F5F9',
                        color: isActive ? '#FFFFFF' : '#475569',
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

          {/* Sub-Group / Cohort Filter */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', paddingBottom: '6px' }}>
            <span style={{ fontSize: '0.78rem', fontWeight: 600, color: '#64748B' }}>
              Cohort / Sub-Group:
            </span>
            <select
              value={selectedSubGroup}
              onChange={(e) => setSelectedSubGroup(e.target.value)}
              style={{
                padding: '5px 10px',
                fontSize: '0.82rem',
                borderRadius: '6px',
                border: '1px solid #CBD5E1',
                background: '#FFFFFF',
                color: '#1E293B',
                fontWeight: 600,
                outline: 'none',
              }}
            >
              <option value="all">All Cohorts (Tier-Wide)</option>
              {subGroups.map((sg) => (
                <option key={sg._id} value={sg.name}>
                  {sg.name}
                </option>
              ))}
            </select>

            {/* Category Filter */}
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              style={{
                padding: '5px 10px',
                fontSize: '0.82rem',
                borderRadius: '6px',
                border: '1px solid #CBD5E1',
                background: '#FFFFFF',
                color: '#1E293B',
                fontWeight: 600,
                outline: 'none',
              }}
            >
              {CATEGORIES.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Content Body: Composer + Feed Stream */}
        <div style={{ flex: 1, overflowY: 'auto', padding: '1.5rem 1.75rem' }}>
          {/* Collapsible Program Coordinator Composer */}
          {showComposer && (
            <div
              style={{
                background: '#FFFFFF',
                border: '2px solid #C7D2FE',
                borderRadius: '12px',
                padding: '1.25rem',
                marginBottom: '1.5rem',
                boxShadow: '0 4px 12px rgba(99, 102, 241, 0.08)',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginBottom: '1rem',
                  borderBottom: '1px solid #F1F5F9',
                  paddingBottom: '0.75rem',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <div
                    style={{
                      padding: '4px 8px',
                      borderRadius: '6px',
                      background: '#EDE9FE',
                      color: '#5B21B6',
                      fontSize: '0.78rem',
                      fontWeight: 800,
                      display: 'flex',
                      alignItems: 'center',
                      gap: '4px',
                    }}
                  >
                    <ShieldCheck size={14} /> Program Coordinator Post
                  </div>
                  <span style={{ fontSize: '0.82rem', color: '#64748B' }}>
                    Publish an official update, recognition, or milestone to employee homepages.
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setShowComposer(false)}
                  style={{ border: 'none', background: 'transparent', cursor: 'pointer', color: '#94A3B8' }}
                >
                  <X size={18} />
                </button>
              </div>

              {composerError && (
                <div
                  style={{
                    background: '#FEF2F2',
                    border: '1px solid #FECACA',
                    color: '#991B1B',
                    padding: '8px 12px',
                    borderRadius: '6px',
                    fontSize: '0.82rem',
                    marginBottom: '10px',
                  }}
                >
                  {composerError}
                </div>
              )}

              <form onSubmit={handleCreatePost}>
                {/* Row 1: Coordinator Identity Selection & Management */}
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: '1.2fr 1fr',
                    gap: '12px',
                    marginBottom: '12px',
                    background: '#F8FAFC',
                    padding: '10px',
                    borderRadius: '8px',
                    border: '1px solid #E2E8F0',
                  }}
                >
                  <div>
                    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: '#334155', marginBottom: '4px' }}>
                      Post Author (Program Coordinator Profile) *
                    </label>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      {/* Active Coordinator Avatar Preview */}
                      {(() => {
                        const activeC = coordinators.find((c) => c.name === selectedCoordinator);
                        return activeC?.avatar ? (
                          <img
                            src={activeC.avatar}
                            alt=""
                            style={{ width: 34, height: 34, borderRadius: '50%', objectFit: 'cover', border: '1.5px solid #8B5CF6', flexShrink: 0 }}
                          />
                        ) : (
                          <div
                            style={{
                              width: 34,
                              height: 34,
                              borderRadius: '50%',
                              background: '#EDE9FE',
                              color: '#5B21B6',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              flexShrink: 0,
                            }}
                          >
                            <ShieldCheck size={18} />
                          </div>
                        );
                      })()}

                      <select
                        value={selectedCoordinator}
                        onChange={(e) => setSelectedCoordinator(e.target.value)}
                        style={{
                          flex: 1,
                          padding: '7px 10px',
                          borderRadius: '6px',
                          border: '1px solid #CBD5E1',
                          fontSize: '0.84rem',
                          fontWeight: 600,
                        }}
                      >
                        {coordinators.map((c, idx) => (
                          <option key={idx} value={c.name}>
                            {c.name} • [{c.title || 'Program Coordinator'}]
                          </option>
                        ))}
                        {coordinators.length === 0 && (
                          <option value="Program Coordinator">Default: Program Coordinator</option>
                        )}
                      </select>

                      <button
                        type="button"
                        onClick={() => setShowAddCoordinator(!showAddCoordinator)}
                        style={{
                          padding: '7px 10px',
                          borderRadius: '6px',
                          background: showAddCoordinator ? '#CBD5E1' : '#EDE9FE',
                          color: showAddCoordinator ? '#334155' : '#5B21B6',
                          border: '1px solid #DDD6FE',
                          fontSize: '0.78rem',
                          fontWeight: 700,
                          cursor: 'pointer',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {showAddCoordinator ? 'Close' : '+ Manage Profiles'}
                      </button>
                    </div>

                    {/* Expandable Coordinator Profile Creator & Manager */}
                    {showAddCoordinator && (
                      <div
                        style={{
                          marginTop: '10px',
                          padding: '12px',
                          background: '#FFFFFF',
                          border: '1px solid #CBD5E1',
                          borderRadius: '8px',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '10px',
                          boxShadow: '0 2px 4px rgba(0,0,0,0.04)',
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <strong style={{ fontSize: '0.82rem', color: '#1E293B', display: 'flex', alignItems: 'center', gap: '5px' }}>
                            <ShieldCheck size={14} color="#5B21B6" /> Add or Update Coordinator Profile
                          </strong>
                        </div>

                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                          <div>
                            <label style={{ display: 'block', fontSize: '0.72rem', color: '#475569', fontWeight: 600, marginBottom: '2px' }}>
                              Full Name *
                            </label>
                            <input
                              type="text"
                              placeholder="e.g. Dr. Sarah Mitchell"
                              value={newCoordinatorInput}
                              onChange={(e) => setNewCoordinatorInput(e.target.value)}
                              style={{
                                width: '100%',
                                padding: '6px 8px',
                                borderRadius: '6px',
                                border: '1px solid #CBD5E1',
                                fontSize: '0.82rem',
                              }}
                            />
                          </div>

                          <div>
                            <label style={{ display: 'block', fontSize: '0.72rem', color: '#475569', fontWeight: 600, marginBottom: '2px' }}>
                              Tag / Badge Title (Shown on feed) *
                            </label>
                            <input
                              type="text"
                              placeholder="e.g. Program Coordinator, Lead Coach"
                              value={newCoordinatorTag}
                              onChange={(e) => setNewCoordinatorTag(e.target.value)}
                              style={{
                                width: '100%',
                                padding: '6px 8px',
                                borderRadius: '6px',
                                border: '1px solid #CBD5E1',
                                fontSize: '0.82rem',
                              }}
                            />
                          </div>
                        </div>

                        {/* Profile Image (Avatar) Input */}
                        <div>
                          <label style={{ display: 'block', fontSize: '0.72rem', color: '#475569', fontWeight: 600, marginBottom: '3px' }}>
                            Profile Image (Avatar)
                          </label>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                            <input
                              type="file"
                              ref={coordAvatarInputRef}
                              accept="image/*"
                              onChange={handleCoordinatorAvatarSelect}
                              style={{ display: 'none' }}
                            />
                            <button
                              type="button"
                              onClick={() => coordAvatarInputRef.current?.click()}
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '5px',
                                padding: '5px 11px',
                                background: '#F1F5F9',
                                border: '1px solid #CBD5E1',
                                borderRadius: '6px',
                                fontSize: '0.75rem',
                                fontWeight: 600,
                                color: '#334155',
                                cursor: 'pointer',
                              }}
                            >
                              <Camera size={13} /> {newCoordinatorAvatarPreview ? 'Change Photo' : 'Upload Profile Photo'}
                            </button>

                            {newCoordinatorAvatarPreview && (
                              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                <img
                                  src={newCoordinatorAvatarPreview}
                                  alt="Preview"
                                  style={{ width: 28, height: 28, borderRadius: '50%', objectFit: 'cover', border: '1.5px solid #8B5CF6' }}
                                />
                                <button
                                  type="button"
                                  onClick={handleRemoveCoordinatorAvatar}
                                  style={{ background: 'none', border: 'none', color: '#EF4444', fontSize: '0.72rem', cursor: 'pointer', fontWeight: 600 }}
                                >
                                  Remove
                                </button>
                              </div>
                            )}

                            <button
                              type="button"
                              onClick={handleSaveCoordinator}
                              disabled={savingCoordinator || !newCoordinatorInput.trim()}
                              style={{
                                marginLeft: 'auto',
                                padding: '6px 14px',
                                borderRadius: '6px',
                                background: !newCoordinatorInput.trim() ? '#CBD5E1' : '#059669',
                                color: '#FFF',
                                border: 'none',
                                fontSize: '0.78rem',
                                fontWeight: 700,
                                cursor: !newCoordinatorInput.trim() || savingCoordinator ? 'not-allowed' : 'pointer',
                              }}
                            >
                              {savingCoordinator ? 'Saving Profile...' : 'Save Coordinator Profile'}
                            </button>
                          </div>
                        </div>

                        {/* List of Existing Coordinator Profiles with Delete */}
                        {coordinators.length > 0 && (
                          <div style={{ marginTop: '4px', borderTop: '1px solid #F1F5F9', paddingTop: '8px' }}>
                            <div style={{ fontSize: '0.7rem', color: '#64748B', fontWeight: 700, marginBottom: '5px' }}>
                              Saved Coordinator Profiles:
                            </div>
                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                              {coordinators.map((c, idx) => (
                                <div
                                  key={idx}
                                  style={{
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '6px',
                                    padding: '3px 8px',
                                    borderRadius: '999px',
                                    background: selectedCoordinator === c.name ? '#EDE9FE' : '#F8FAFC',
                                    border: selectedCoordinator === c.name ? '1px solid #A78BFA' : '1px solid #E2E8F0',
                                    fontSize: '0.74rem',
                                  }}
                                >
                                  {c.avatar ? (
                                    <img src={c.avatar} alt="" style={{ width: 18, height: 18, borderRadius: '50%', objectFit: 'cover' }} />
                                  ) : (
                                    <ShieldCheck size={12} color="#5B21B6" />
                                  )}
                                  <span style={{ fontWeight: 700, color: '#1E293B' }}>{c.name}</span>
                                  <span style={{ color: '#64748B', fontSize: '0.68rem' }}>({c.title || 'Coordinator'})</span>
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteCoordinator(c._id || c.name)}
                                    title="Delete profile"
                                    style={{
                                      background: 'none',
                                      border: 'none',
                                      color: '#EF4444',
                                      cursor: 'pointer',
                                      padding: 0,
                                      display: 'flex',
                                      alignItems: 'center',
                                    }}
                                  >
                                    <X size={12} />
                                  </button>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Target Audience Controls */}
                  <div>
                    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: '#334155', marginBottom: '4px' }}>
                      Target Division & Cohort
                    </label>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                      <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.8rem', color: '#1E293B', cursor: 'pointer' }}>
                        <input
                          type="checkbox"
                          checked={postBroadcastAll}
                          onChange={(e) => setPostBroadcastAll(e.target.checked)}
                        />
                        <span>Broadcast to <strong>All Corporate Divisions</strong></span>
                      </label>

                      {!postBroadcastAll && (
                        <div style={{ fontSize: '0.76rem', color: '#64748B' }}>
                          Targeting: <strong>{selectedTier}</strong>
                          {subGroups.length > 0 && (
                            <select
                              value={postTargetSubGroup}
                              onChange={(e) => setPostTargetSubGroup(e.target.value)}
                              style={{
                                marginLeft: '8px',
                                padding: '3px 6px',
                                borderRadius: '4px',
                                border: '1px solid #CBD5E1',
                                fontSize: '0.74rem',
                              }}
                            >
                              <option value="all">All Cohorts in this Tier</option>
                              {subGroups.map((sg) => (
                                <option key={sg._id} value={sg.name}>
                                  Only {sg.name}
                                </option>
                              ))}
                            </select>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Row 2: Category & Title */}
                <div style={{ display: 'grid', gridTemplateColumns: '180px 1fr', gap: '10px', marginBottom: '10px' }}>
                  <div>
                    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: '#334155', marginBottom: '4px' }}>
                      Category
                    </label>
                    <select
                      value={postCategory}
                      onChange={(e) => setPostCategory(e.target.value)}
                      style={{ width: '100%', padding: '8px 10px', borderRadius: '6px', border: '1px solid #CBD5E1', fontSize: '0.84rem' }}
                    >
                      <option value="announcements">Announcements 📢</option>
                      <option value="wins">Wins & Celebrations 🏆</option>
                      <option value="accountability">Accountability 🎯</option>
                      <option value="general">General Update ✨</option>
                    </select>
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: '#334155', marginBottom: '4px' }}>
                      Title (Optional)
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Week 3 Transformation Sprint Launch!"
                      value={postTitle}
                      onChange={(e) => setPostTitle(e.target.value)}
                      style={{ width: '100%', padding: '8px 10px', borderRadius: '6px', border: '1px solid #CBD5E1', fontSize: '0.84rem', boxSizing: 'border-box' }}
                    />
                  </div>
                </div>

                {/* Row 3: Post Content */}
                <div style={{ marginBottom: '10px' }}>
                  <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: '#334155', marginBottom: '4px' }}>
                    Post Message / Content *
                  </label>
                  <textarea
                    rows={4}
                    placeholder="Write an announcement, shoutout, or prompt to the cohort..."
                    value={postContent}
                    onChange={(e) => setPostContent(e.target.value)}
                    required
                    style={{
                      width: '100%',
                      padding: '10px',
                      borderRadius: '8px',
                      border: '1px solid #CBD5E1',
                      fontSize: '0.88rem',
                      fontFamily: 'inherit',
                      boxSizing: 'border-box',
                    }}
                  />
                </div>

                {/* Row 4: Link, Image, and Video Attachments */}
                <div style={{ display: 'flex', gap: '10px', alignItems: 'flex-start', flexWrap: 'wrap', marginBottom: '14px' }}>
                  <div style={{ flex: 1, minWidth: '220px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '4px' }}>
                      <Link2 size={13} color="#64748B" />
                      <span style={{ fontSize: '0.74rem', fontWeight: 600, color: '#475569' }}>Attachment Link (Optional)</span>
                    </div>
                    <input
                      type="url"
                      placeholder="https://..."
                      value={postLink}
                      onChange={(e) => setPostLink(e.target.value)}
                      style={{ width: '100%', padding: '6px 10px', borderRadius: '6px', border: '1px solid #CBD5E1', fontSize: '0.82rem', boxSizing: 'border-box' }}
                    />
                  </div>

                  {/* Buttons for Image and Video */}
                  <div style={{ display: 'flex', gap: '8px', alignItems: 'center', marginTop: '16px', flexWrap: 'wrap' }}>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      style={{ display: 'none' }}
                      onChange={handleImageSelect}
                    />
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '5px',
                        padding: '6px 11px',
                        borderRadius: '6px',
                        background: postImageFile ? '#ECFDF5' : '#F1F5F9',
                        border: postImageFile ? '1px solid #A7F3D0' : '1px solid #CBD5E1',
                        fontSize: '0.78rem',
                        fontWeight: 600,
                        color: postImageFile ? '#065F46' : '#334155',
                        cursor: 'pointer',
                      }}
                    >
                      <ImageIcon size={14} /> {postImageFile ? 'Image Added' : 'Add Image'}
                    </button>

                    <input
                      ref={videoInputRef}
                      type="file"
                      accept="video/mp4,video/webm,video/quicktime,video/*"
                      style={{ display: 'none' }}
                      onChange={handleVideoSelect}
                    />
                    <input
                      ref={videoCameraInputRef}
                      type="file"
                      accept="video/*"
                      capture="environment"
                      style={{ display: 'none' }}
                      onChange={handleVideoSelect}
                    />
                    <button
                      type="button"
                      onClick={() => videoCameraInputRef.current?.click()}
                      title="Record Video directly with your camera"
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '5px',
                        padding: '6px 11px',
                        borderRadius: '6px',
                        background: postVideoFile ? '#EDE9FE' : '#F1F5F9',
                        border: postVideoFile ? '1px solid #DDD6FE' : '1px solid #CBD5E1',
                        fontSize: '0.78rem',
                        fontWeight: 600,
                        color: postVideoFile ? '#6D28D9' : '#334155',
                        cursor: 'pointer',
                      }}
                    >
                      <Camera size={14} /> Record Video
                    </button>
                    <button
                      type="button"
                      onClick={() => videoInputRef.current?.click()}
                      title="Upload video from local storage"
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '5px',
                        padding: '6px 11px',
                        borderRadius: '6px',
                        background: postVideoFile ? '#EDE9FE' : '#F1F5F9',
                        border: postVideoFile ? '1px solid #DDD6FE' : '1px solid #CBD5E1',
                        fontSize: '0.78rem',
                        fontWeight: 600,
                        color: postVideoFile ? '#6D28D9' : '#334155',
                        cursor: 'pointer',
                      }}
                    >
                      <Video size={14} /> {postVideoFile ? 'Video Added' : 'Upload Video'}
                    </button>

                    <button
                      type="button"
                      onClick={() => setShowVideoUrlInput(!showVideoUrlInput)}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '5px',
                        padding: '6px 11px',
                        borderRadius: '6px',
                        background: showVideoUrlInput || postVideoUrl ? '#EDE9FE' : '#F1F5F9',
                        border: showVideoUrlInput || postVideoUrl ? '1px solid #DDD6FE' : '1px solid #CBD5E1',
                        fontSize: '0.78rem',
                        fontWeight: 600,
                        color: showVideoUrlInput || postVideoUrl ? '#6D28D9' : '#334155',
                        cursor: 'pointer',
                      }}
                    >
                      <Film size={14} /> Video Link
                    </button>
                  </div>
                </div>

                {/* Optional Video Link Input */}
                {showVideoUrlInput && (
                  <div style={{ marginBottom: '14px', display: 'flex', alignItems: 'center', gap: '8px', background: '#F5F3FF', border: '1px solid #DDD6FE', borderRadius: '6px', padding: '6px 10px' }}>
                    <Video size={14} color="#7C3AED" />
                    <input
                      type="url"
                      placeholder="Paste YouTube, Vimeo, Loom, or MP4 URL"
                      value={postVideoUrl}
                      onChange={(e) => {
                        setPostVideoUrl(e.target.value);
                        if (e.target.value.trim() && postVideoFile) {
                          setPostVideoFile(null);
                          if (postVideoPreview) URL.revokeObjectURL(postVideoPreview);
                          setPostVideoPreview(null);
                        }
                      }}
                      style={{ flex: 1, border: 'none', background: 'transparent', outline: 'none', fontSize: '0.82rem', color: '#3B0764' }}
                    />
                    {postVideoUrl && (
                      <button
                        type="button"
                        onClick={() => setPostVideoUrl('')}
                        style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: '#94a3b8' }}
                      >
                        ✕
                      </button>
                    )}
                  </div>
                )}

                {/* Media Previews */}
                {(postImagePreview || postVideoPreview || postVideoUrl.trim()) && (
                  <div style={{ display: 'flex', gap: '14px', alignItems: 'flex-start', flexWrap: 'wrap', marginBottom: '14px' }}>
                    {postImagePreview && (
                      <div style={{ position: 'relative' }}>
                        <img
                          src={postImagePreview}
                          alt="Preview"
                          style={{ height: '70px', width: '70px', objectFit: 'cover', borderRadius: '6px', border: '1px solid #CBD5E1' }}
                        />
                        <button
                          type="button"
                          onClick={handleRemoveImage}
                          style={{
                            position: 'absolute',
                            top: -6,
                            right: -6,
                            background: '#EF4444',
                            color: '#FFF',
                            border: 'none',
                            borderRadius: '50%',
                            width: 18,
                            height: 18,
                            fontSize: '10px',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            cursor: 'pointer',
                          }}
                        >
                          ✕
                        </button>
                      </div>
                    )}

                    {postVideoPreview && (
                      <div style={{ position: 'relative', width: '180px', borderRadius: '6px', overflow: 'hidden', background: '#090D16' }}>
                        <video src={postVideoPreview} controls style={{ width: '100%', maxHeight: '100px', display: 'block' }} />
                        <button
                          type="button"
                          onClick={handleRemoveVideo}
                          style={{
                            position: 'absolute',
                            top: 4,
                            right: 4,
                            background: '#EF4444',
                            color: '#FFF',
                            border: 'none',
                            borderRadius: '50%',
                            width: 18,
                            height: 18,
                            fontSize: '10px',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            cursor: 'pointer',
                          }}
                        >
                          ✕
                        </button>
                      </div>
                    )}

                    {!postVideoPreview && postVideoUrl.trim() && (
                      <div style={{ position: 'relative', width: '220px' }}>
                        <PupaVideoPlayer videoUrl={postVideoUrl} title="Video Preview" />
                        <button
                          type="button"
                          onClick={() => setPostVideoUrl('')}
                          style={{
                            position: 'absolute',
                            top: -6,
                            right: -6,
                            background: '#EF4444',
                            color: '#FFF',
                            border: 'none',
                            borderRadius: '50%',
                            width: 18,
                            height: 18,
                            fontSize: '10px',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            cursor: 'pointer',
                            zIndex: 10,
                          }}
                        >
                          ✕
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {/* Actions */}
                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
                  <button
                    type="button"
                    onClick={() => setShowComposer(false)}
                    style={{
                      padding: '8px 16px',
                      borderRadius: '6px',
                      background: '#F1F5F9',
                      border: '1px solid #CBD5E1',
                      color: '#475569',
                      fontSize: '0.84rem',
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submittingPost}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '6px',
                      padding: '8px 20px',
                      borderRadius: '6px',
                      background: '#1B4332',
                      color: '#FFFFFF',
                      border: 'none',
                      fontSize: '0.84rem',
                      fontWeight: 700,
                      cursor: submittingPost ? 'not-allowed' : 'pointer',
                      opacity: submittingPost ? 0.7 : 1,
                    }}
                  >
                    <Send size={14} /> {submittingPost ? 'Publishing...' : 'Publish to Feed'}
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* Feed Header Stat */}
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: '1rem',
            }}
          >
            <div style={{ fontSize: '0.88rem', fontWeight: 700, color: '#334155' }}>
              Showing {feedItems.length} of {totalPosts} Posts in <span style={{ color: '#1B4332' }}>{selectedTier}</span>
              {selectedSubGroup !== 'all' && <span style={{ color: '#5B21B6' }}> ({selectedSubGroup})</span>}
            </div>
            <button
              type="button"
              onClick={() => loadFeed(1, true)}
              style={{
                background: 'transparent',
                border: 'none',
                color: '#2563EB',
                fontSize: '0.8rem',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              ↻ Refresh Feed
            </button>
          </div>

          {/* Feed Posts List */}
          {loading && feedItems.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '3rem', color: '#64748B' }}>
              Loading community feed...
            </div>
          ) : feedItems.length === 0 ? (
            <div
              style={{
                textAlign: 'center',
                padding: '3rem',
                background: '#FFFFFF',
                borderRadius: '12px',
                border: '1px dashed #CBD5E1',
              }}
            >
              <MessageSquare size={36} color="#94A3B8" style={{ margin: '0 auto 8px auto' }} />
              <h3 style={{ margin: '0 0 4px 0', fontSize: '1rem', color: '#1E293B' }}>
                No Posts in this Feed
              </h3>
              <p style={{ margin: 0, fontSize: '0.82rem', color: '#64748B' }}>
                Employees in {selectedTier} haven't shared posts yet. Click "+ Post as Program Coordinator" to publish the first announcement.
              </p>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              {feedItems.map((post) => {
                const isCoordinator = post.isCoordinatorPost || post.author?.isCoordinator;
                const isCommentsOpen = Boolean(expandedComments[post._id]);

                return (
                  <div
                    key={post._id}
                    style={{
                      background: '#FFFFFF',
                      borderRadius: '12px',
                      border: isCoordinator ? '1.5px solid #C7D2FE' : '1px solid #E2E8F0',
                      padding: '1.25rem',
                      boxShadow: '0 1px 3px rgba(0,0,0,0.04)',
                    }}
                  >
                    {/* Author & Header Row */}
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '0.75rem' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                        {isCoordinator ? (
                          post.author?.avatar ? (
                            <img
                              src={post.author.avatar}
                              alt="Coordinator"
                              style={{ width: 38, height: 38, borderRadius: '50%', objectFit: 'cover', border: '1.5px solid #8B5CF6' }}
                            />
                          ) : (
                            <div
                              style={{
                                width: 38,
                                height: 38,
                                borderRadius: '50%',
                                background: '#EDE9FE',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                color: '#5B21B6',
                              }}
                            >
                              <ShieldCheck size={20} />
                            </div>
                          )
                        ) : post.author?.avatar ? (
                          <img
                            src={post.author.avatar}
                            alt=""
                            style={{ width: 38, height: 38, borderRadius: '50%', objectFit: 'cover' }}
                          />
                        ) : (
                          <div
                            style={{
                              width: 38,
                              height: 38,
                              borderRadius: '50%',
                              background: '#F1F5F9',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              color: '#475569',
                              fontWeight: 700,
                              fontSize: '0.85rem',
                            }}
                          >
                            {(post.author?.name || 'U')[0]}
                          </div>
                        )}

                        <div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                            <strong style={{ fontSize: '0.92rem', color: '#0F172A' }}>
                              {post.author?.name || 'Participant'}
                            </strong>

                            {/* Employee Streak Badge */}
                            {!isCoordinator && (
                              <span
                                className="pupa-post-streak-badge"
                                style={{
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '3px',
                                  fontSize: '0.7rem',
                                  fontWeight: 700,
                                  padding: '2px 7px',
                                  borderRadius: '999px',
                                  background: (post.author?.streak || 0) > 0 ? '#FEF3C7' : '#F1F5F9',
                                  color: (post.author?.streak || 0) > 0 ? '#B45309' : '#64748B',
                                  border: (post.author?.streak || 0) > 0 ? '1px solid #FCD34D' : '1px solid #E2E8F0',
                                }}
                                title={`${post.author?.streak || 0}-day active streak`}
                              >
                                <Flame size={11} fill={(post.author?.streak || 0) > 0 ? '#F59E0B' : '#94A3B8'} color={(post.author?.streak || 0) > 0 ? '#D97706' : '#94A3B8'} />
                                <span>{post.author?.streak || 0}d streak</span>
                              </span>
                            )}

                            {isCoordinator && (
                              <span
                                style={{
                                  fontSize: '0.7rem',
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
                                <ShieldCheck size={11} /> {post.author?.coordinatorTag || post.coordinatorRole || 'Program Coordinator'}
                              </span>
                            )}

                            {post.subGroup && (
                              <span
                                style={{
                                  fontSize: '0.68rem',
                                  fontWeight: 700,
                                  padding: '1px 6px',
                                  borderRadius: '4px',
                                  background: '#F1F5F9',
                                  color: '#475569',
                                }}
                              >
                                {post.subGroup}
                              </span>
                            )}
                          </div>

                          <div style={{ fontSize: '0.74rem', color: '#64748B', marginTop: '1px' }}>
                            {post.author?.position || post.tier} • {new Date(post.createdAt).toLocaleDateString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                          </div>
                        </div>
                      </div>

                      {/* Right Header Actions */}
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <span
                          style={{
                            fontSize: '0.72rem',
                            fontWeight: 700,
                            padding: '3px 8px',
                            borderRadius: '999px',
                            background: '#F1F5F9',
                            color: '#334155',
                            textTransform: 'capitalize',
                          }}
                        >
                          {post.category || 'General'}
                        </span>

                        {!readOnly && (
                          <button
                            type="button"
                            onClick={() => handleDeletePost(post._id)}
                            title="Delete Post (Moderation)"
                            style={{
                              background: 'transparent',
                              border: 'none',
                              color: '#EF4444',
                              cursor: 'pointer',
                              padding: '4px',
                              borderRadius: '4px',
                            }}
                          >
                            <Trash2 size={15} />
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Post Title & Content */}
                    {post.title && (
                      <h4 style={{ margin: '0 0 6px 0', fontSize: '0.96rem', fontWeight: 700, color: '#1E293B' }}>
                        {post.title}
                      </h4>
                    )}
                    <p style={{ margin: '0 0 10px 0', fontSize: '0.88rem', color: '#334155', lineHeight: '1.55', whiteSpace: 'pre-wrap' }}>
                      {post.content}
                    </p>

                    {/* Image Attachment */}
                    {post.imageUrl && (
                      <div style={{ marginBottom: '10px' }}>
                        <img
                          src={post.imageUrl}
                          alt="Post attachment"
                          style={{
                            maxWidth: '100%',
                            maxHeight: '340px',
                            borderRadius: '8px',
                            border: '1px solid #E2E8F0',
                            objectFit: 'cover',
                          }}
                        />
                      </div>
                    )}

                    {/* Video Attachment */}
                    {post.videoUrl && (
                      <div style={{ marginBottom: '10px', maxWidth: '100%' }}>
                        <PupaVideoPlayer
                          videoUrl={post.videoUrl}
                          videoThumbnailUrl={post.videoThumbnailUrl}
                          videoType={post.videoType}
                          title={post.title}
                        />
                      </div>
                    )}

                    {/* Link Attachment */}
                    {post.link && (
                      <div style={{ marginBottom: '10px' }}>
                        <a
                          href={post.link}
                          target="_blank"
                          rel="noopener noreferrer"
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '4px',
                            fontSize: '0.8rem',
                            color: '#2563EB',
                            textDecoration: 'none',
                            fontWeight: 600,
                          }}
                        >
                          <ExternalLink size={13} /> {post.link}
                        </a>
                      </div>
                    )}

                    {/* Attached Completed Tasks Checklist */}
                    {post.attachedCompletedTasks?.tasks?.length > 0 && (
                      <div
                        style={{
                          background: '#F8FAFC',
                          border: '1px solid #E2E8F0',
                          borderRadius: '8px',
                          padding: '8px 12px',
                          marginBottom: '10px',
                          fontSize: '0.78rem',
                        }}
                      >
                        <strong style={{ color: '#047857', display: 'block', marginBottom: '4px' }}>
                          ✓ {post.attachedCompletedTasks.domainTitle || "Today's Completed Checklist"} ({post.attachedCompletedTasks.totalPoints} points)
                        </strong>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                          {post.attachedCompletedTasks.tasks.map((t, idx) => (
                            <span
                              key={idx}
                              style={{
                                background: '#FFFFFF',
                                border: '1px solid #CBD5E1',
                                padding: '2px 6px',
                                borderRadius: '4px',
                                color: '#334155',
                              }}
                            >
                              • {t.title}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Reactions & Comments Bar */}
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        paddingTop: '10px',
                        borderTop: '1px solid #F1F5F9',
                        fontSize: '0.8rem',
                        color: '#64748B',
                        flexWrap: 'wrap',
                        gap: '8px',
                      }}
                    >
                      {/* Interactive Reaction Buttons */}
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                        {REACTION_CONFIG.map(({ type, label, Icon, color }) => {
                          const count = (post.reactions || []).filter((r) => r.reactionType === type).length;
                          const myReaction = (post.reactions || []).find(
                            (r) =>
                              r.isCoordinator &&
                              r.coordinatorName?.toLowerCase() === activeCoord.coordinatorName.toLowerCase()
                          );
                          const isReactedByActiveCoord = myReaction?.reactionType === type;

                          return (
                            <button
                              key={type}
                              type="button"
                              onClick={() => handleToggleReaction(post._id, type)}
                              disabled={reactingPosts[post._id]}
                              title={`${isReactedByActiveCoord ? 'Remove' : 'React with'} ${label} as ${activeCoord.coordinatorName}`}
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '4px',
                                background: isReactedByActiveCoord ? '#EDE9FE' : '#FFFFFF',
                                border: isReactedByActiveCoord ? '1.5px solid #8B5CF6' : '1px solid #E2E8F0',
                                color: isReactedByActiveCoord ? '#5B21B6' : '#475569',
                                padding: '4px 10px',
                                borderRadius: '999px',
                                fontSize: '0.76rem',
                                fontWeight: 700,
                                cursor: 'pointer',
                                transition: 'all 0.15s ease',
                                boxShadow: isReactedByActiveCoord ? '0 1px 3px rgba(139,92,246,0.2)' : 'none',
                              }}
                            >
                              <Icon size={13} color={isReactedByActiveCoord ? '#5B21B6' : color} />
                              <span>{label}</span>
                              {count > 0 && (
                                <span
                                  style={{
                                    fontSize: '0.7rem',
                                    background: isReactedByActiveCoord ? '#DDD6FE' : '#F1F5F9',
                                    color: isReactedByActiveCoord ? '#4C1D95' : '#334155',
                                    padding: '0 5px',
                                    borderRadius: '999px',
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

                        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', marginLeft: '4px' }}>
                          {REACTION_CONFIG.map(({ type, label, Icon, color }) => {
                            const count = (post.reactions || []).filter((r) => r.reactionType === type).length;
                            if (count === 0) return null;
                            return (
                              <span
                                key={type}
                                title={`${count} ${label}`}
                                style={{
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '3px',
                                  fontSize: '0.72rem',
                                  fontWeight: 700,
                                  color,
                                  background: '#F8FAFC',
                                  border: '1px solid #E2E8F0',
                                  padding: '2px 6px',
                                  borderRadius: '999px',
                                }}
                              >
                                <Icon size={12} color={color} />
                                <span>{count}</span>
                              </span>
                            );
                          })}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => toggleComments(post._id)}
                        style={{
                          background: 'transparent',
                          border: 'none',
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '5px',
                          color: '#475569',
                          fontSize: '0.82rem',
                          fontWeight: 700,
                        }}
                      >
                        <MessageSquare size={14} />
                        <span>{post.commentsCount || 0} Comments</span>
                        {isCommentsOpen ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                      </button>
                    </div>

                    {/* Expanded Comments Drawer */}
                    {isCommentsOpen && (
                      <div style={{ marginTop: '12px', paddingTop: '12px', borderTop: '1px dashed #E2E8F0' }}>
                        {/* List of comments */}
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginBottom: '12px' }}>
                          {(post.comments || []).length === 0 ? (
                            <div style={{ fontSize: '0.78rem', color: '#94A3B8', fontStyle: 'italic', padding: '6px 0' }}>
                              No comments yet. Write the first comment as Program Coordinator below.
                            </div>
                          ) : (
                            post.comments.map((c, cIdx) => {
                              const isCommentCoord = Boolean(c.isCoordinator);
                              return (
                                <div
                                  key={c._id || cIdx}
                                  style={{
                                    background: isCommentCoord ? '#F5F3FF' : '#F8FAFC',
                                    border: isCommentCoord ? '1px solid #DDD6FE' : '1px solid #E2E8F0',
                                    padding: '8px 12px',
                                    borderRadius: '8px',
                                    fontSize: '0.82rem',
                                  }}
                                >
                                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                                      {isCommentCoord && (
                                        c.coordinatorAvatar ? (
                                          <img
                                            src={c.coordinatorAvatar}
                                            alt=""
                                            style={{ width: 20, height: 20, borderRadius: '50%', objectFit: 'cover' }}
                                          />
                                        ) : (
                                          <div
                                            style={{
                                              width: 20,
                                              height: 20,
                                              borderRadius: '50%',
                                              background: '#EDE9FE',
                                              display: 'flex',
                                              alignItems: 'center',
                                              justifyContent: 'center',
                                              color: '#5B21B6',
                                            }}
                                          >
                                            <ShieldCheck size={12} />
                                          </div>
                                        )
                                      )}

                                      <strong style={{ color: '#0F172A', fontSize: '0.82rem' }}>
                                        {c.coordinatorName || c.employeeName || 'Coordinator'}
                                      </strong>

                                      {isCommentCoord && (
                                        <span
                                          style={{
                                            fontSize: '0.68rem',
                                            fontWeight: 800,
                                            padding: '1px 6px',
                                            borderRadius: '999px',
                                            background: '#EDE9FE',
                                            color: '#5B21B6',
                                            border: '1px solid #C4B5FD',
                                            display: 'inline-flex',
                                            alignItems: 'center',
                                            gap: '2px',
                                          }}
                                        >
                                          <ShieldCheck size={10} /> {c.coordinatorRole || 'Program Coordinator'}
                                        </span>
                                      )}
                                    </div>

                                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                      <span style={{ fontSize: '0.7rem', color: '#94A3B8' }}>
                                        {new Date(c.createdAt).toLocaleDateString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                                      </span>
                                      {!readOnly && c._id && (
                                        <button
                                          type="button"
                                          onClick={() => handleDeleteComment(post._id, c._id)}
                                          title="Delete Comment"
                                          style={{
                                            background: 'transparent',
                                            border: 'none',
                                            color: '#EF4444',
                                            cursor: 'pointer',
                                            padding: '2px',
                                            borderRadius: '3px',
                                            display: 'flex',
                                            alignItems: 'center',
                                          }}
                                        >
                                          <Trash2 size={13} />
                                        </button>
                                      )}
                                    </div>
                                  </div>
                                  <div style={{ color: '#334155', whiteSpace: 'pre-wrap', lineHeight: '1.45' }}>
                                    {c.commentText}
                                  </div>
                                </div>
                              );
                            })
                          )}
                        </div>

                        {/* Admin Coordinator Comment Input Box */}
                        {!readOnly && (
                          <div
                            style={{
                              background: '#FFFFFF',
                              border: '1px solid #CBD5E1',
                              borderRadius: '8px',
                              padding: '8px 10px',
                              display: 'flex',
                              flexDirection: 'column',
                              gap: '6px',
                            }}
                          >
                            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.72rem', color: '#64748B' }}>
                              {activeCoord.coordinatorAvatar ? (
                                <img
                                  src={activeCoord.coordinatorAvatar}
                                  alt=""
                                  style={{ width: 16, height: 16, borderRadius: '50%', objectFit: 'cover' }}
                                />
                              ) : (
                                <ShieldCheck size={13} color="#5B21B6" />
                              )}
                              <span>
                                Commenting as <strong style={{ color: '#0F172A' }}>{activeCoord.coordinatorName}</strong> ({activeCoord.coordinatorRole})
                              </span>
                            </div>

                            <div style={{ display: 'flex', gap: '6px' }}>
                              <input
                                type="text"
                                placeholder={`Write a comment as ${activeCoord.coordinatorName}...`}
                                value={commentInputs[post._id] || ''}
                                onChange={(e) =>
                                  setCommentInputs((prev) => ({
                                    ...prev,
                                    [post._id]: e.target.value,
                                  }))
                                }
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') {
                                    e.preventDefault();
                                    handleAddComment(post._id);
                                  }
                                }}
                                style={{
                                  flex: 1,
                                  padding: '6px 10px',
                                  borderRadius: '6px',
                                  border: '1px solid #E2E8F0',
                                  fontSize: '0.82rem',
                                  outline: 'none',
                                }}
                              />
                              <button
                                type="button"
                                onClick={() => handleAddComment(post._id)}
                                disabled={submittingComment[post._id]}
                                style={{
                                  padding: '6px 14px',
                                  borderRadius: '6px',
                                  background: '#1B4332',
                                  color: '#FFF',
                                  border: 'none',
                                  fontSize: '0.78rem',
                                  fontWeight: 700,
                                  cursor: 'pointer',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '4px',
                                  opacity: submittingComment[post._id] ? 0.7 : 1,
                                }}
                              >
                                <Send size={12} /> {submittingComment[post._id] ? 'Posting...' : 'Comment'}
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}

              {/* Load More Button */}
              {hasMore && (
                <div style={{ textAlign: 'center', marginTop: '1rem' }}>
                  <button
                    type="button"
                    onClick={() => loadFeed(page + 1, false)}
                    disabled={loading}
                    style={{
                      padding: '8px 20px',
                      borderRadius: '8px',
                      background: '#FFFFFF',
                      border: '1px solid #CBD5E1',
                      color: '#1E293B',
                      fontSize: '0.84rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    {loading ? 'Loading...' : 'Load More Posts'}
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
