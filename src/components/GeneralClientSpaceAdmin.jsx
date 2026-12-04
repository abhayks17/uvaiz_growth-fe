import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  Search,
  MessageSquare,
  Send,
  Pin,
  Trash2,
  Megaphone,
  ExternalLink,
  RotateCw,
  Users,
  Link2,
  Image as ImageIcon,
  Video,
  UserPlus,
  UserCircle,
} from 'lucide-react';
import pupaApi from '../services/pupaApi';
import PupaVideoPlayer from './PupaVideoPlayer';
import { compressImageFile, formatFileSize } from '../utils/mediaCompress';

const API_ORIGIN = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api').replace(/\/api\/?$/, '');

function resolveMediaUrl(url) {
  if (!url) return '';
  if (/^https?:\/\//i.test(url) || url.startsWith('blob:') || url.startsWith('data:')) return url;
  return `${API_ORIGIN}${url.startsWith('/') ? url : `/${url}`}`;
}

const SPACE_CATEGORIES = [
  { value: 'update', label: 'Update', bg: '#ECFDF5', color: '#065F46' },
  { value: 'notice', label: 'Notice', bg: '#FEF3C7', color: '#92400E' },
  { value: 'resource', label: 'Resource', bg: '#EFF6FF', color: '#1D4ED8' },
  { value: 'question', label: 'Question', bg: '#F3E8FF', color: '#6B21A8' },
  { value: 'milestone', label: 'Milestone', bg: '#FCE7F3', color: '#9D174D' },
];

function getCatBadge(cat) {
  return SPACE_CATEGORIES.find((c) => c.value === cat) || SPACE_CATEGORIES[0];
}

export default function GeneralClientSpaceAdmin({ organization, isOpen, onClose }) {
  const [clients, setClients] = useState([]);
  const [broadcastCount, setBroadcastCount] = useState(0);
  const [loadingClients, setLoadingClients] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTarget, setSelectedTarget] = useState(''); // employeeId or 'broadcast'

  const [posts, setPosts] = useState([]);
  const [loadingPosts, setLoadingPosts] = useState(false);

  // Composer state
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [category, setCategory] = useState('notice');
  const [linkUrl, setLinkUrl] = useState('');
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState('');
  const [videoFile, setVideoFile] = useState(null);
  const [videoPreview, setVideoPreview] = useState('');
  const [pinned, setPinned] = useState(false);
  const [posting, setPosting] = useState(false);
  const imageInputRef = useRef(null);
  const videoInputRef = useRef(null);

  // Admin Posting Profiles (Coordinators)
  const [profiles, setProfiles] = useState([]);
  const [selectedProfileId, setSelectedProfileId] = useState('');
  const [showProfileManager, setShowProfileManager] = useState(false);
  const [newProfileName, setNewProfileName] = useState('');
  const [newProfileTitle, setNewProfileTitle] = useState('');
  const [newProfileAvatar, setNewProfileAvatar] = useState(null);
  const [newProfileAvatarPreview, setNewProfileAvatarPreview] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  // Per-post comment inputs
  const [commentInputs, setCommentInputs] = useState({});
  const [commentingId, setCommentingId] = useState(null);

  const loadProfiles = async () => {
    if (!organization?._id) return;
    try {
      const res = await pupaApi.getOrgCoordinators(organization._id);
      if (res.data?.success) {
        const list = res.data.coordinators || [];
        setProfiles(list);
        if (list.length > 0 && (!selectedProfileId || !list.some((p) => p._id === selectedProfileId))) {
          setSelectedProfileId(list[0]._id);
        }
      }
    } catch (err) {
      console.error('Error loading admin profiles:', err);
    }
  };

  const handleCreateProfile = async (e) => {
    e.preventDefault();
    if (!newProfileName.trim() || !organization?._id) return;
    try {
      setSavingProfile(true);
      const fd = new FormData();
      fd.append('name', newProfileName.trim());
      fd.append('title', newProfileTitle.trim());
      if (newProfileAvatar) {
        fd.append('avatarFile', newProfileAvatar);
      }
      const res = await pupaApi.addOrgCoordinator(organization._id, fd);
      if (res.data?.success) {
        const list = res.data.coordinators || [];
        setProfiles(list);
        const created = list.find((p) => p.name.toLowerCase() === newProfileName.trim().toLowerCase()) || list[list.length - 1];
        if (created?._id) setSelectedProfileId(created._id);
        setNewProfileName('');
        setNewProfileTitle('');
        if (newProfileAvatarPreview) URL.revokeObjectURL(newProfileAvatarPreview);
        setNewProfileAvatar(null);
        setNewProfileAvatarPreview('');
      }
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to save profile');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleDeleteProfile = async (coordId) => {
    if (!organization?._id || !window.confirm('Delete this posting profile?')) return;
    try {
      const res = await pupaApi.deleteOrgCoordinator(organization._id, coordId);
      if (res.data?.success) {
        const list = res.data.coordinators || [];
        setProfiles(list);
        if (selectedProfileId === coordId) {
          setSelectedProfileId(list[0]?._id || '');
        }
      }
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to delete profile');
    }
  };

  const selectedProfile = profiles.find((p) => p._id === selectedProfileId) || null;

  const loadClients = async () => {
    if (!organization?._id) return;
    try {
      setLoadingClients(true);
      const res = await pupaApi.getAdminGeneralClients(organization._id);
      if (res.data?.success) {
        const list = res.data.clients || [];
        setClients(list);
        setBroadcastCount(res.data.broadcastCount || 0);
        if (!selectedTarget) {
          setSelectedTarget(list.length > 0 ? list[0]._id : 'broadcast');
        }
      }
    } catch (err) {
      console.error('Error loading clients for client space:', err);
    } finally {
      setLoadingClients(false);
    }
  };

  const loadPosts = async (target) => {
    if (!organization?._id || !target) return;
    try {
      setLoadingPosts(true);
      const res = await pupaApi.getAdminClientSpace(organization._id, target);
      if (res.data?.success) {
        setPosts(res.data.posts || []);
      }
    } catch (err) {
      console.error('Error loading client space posts:', err);
    } finally {
      setLoadingPosts(false);
    }
  };

  useEffect(() => {
    if (isOpen && organization?._id) {
      loadClients();
      loadProfiles();
    }
  }, [isOpen, organization?._id]);

  useEffect(() => {
    if (isOpen && selectedTarget) {
      loadPosts(selectedTarget);
    }
  }, [isOpen, selectedTarget]);

  if (!isOpen || !organization) return null;

  const isBroadcastView = selectedTarget === 'broadcast';
  const activeClient = clients.find((c) => c._id === selectedTarget);

  const filteredClients = clients.filter((c) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return c.fullName?.toLowerCase().includes(q) || c.email?.toLowerCase().includes(q);
  });

  const clearMedia = () => {
    if (imagePreview) URL.revokeObjectURL(imagePreview);
    if (videoPreview) URL.revokeObjectURL(videoPreview);
    setImageFile(null);
    setImagePreview('');
    setVideoFile(null);
    setVideoPreview('');
  };

  const canPost = Boolean(content.trim() || imageFile || videoFile);

  const handleCreatePost = async (e) => {
    e.preventDefault();
    if (!canPost || !selectedTarget) return;
    if (!selectedProfile) {
      setShowProfileManager(true);
      alert('Please create and select a posting profile first.');
      return;
    }
    try {
      setPosting(true);
      const formData = new FormData();
      formData.append('title', title.trim());
      formData.append('content', content.trim());
      formData.append('category', category);
      if (linkUrl.trim()) formData.append('linkUrl', linkUrl.trim());
      formData.append('pinned', String(pinned));
      formData.append('isBroadcast', String(isBroadcastView));
      formData.append('authorName', selectedProfile.name);
      formData.append('authorTitle', selectedProfile.title || '');
      formData.append('authorAvatar', selectedProfile.avatar || '');
      if (imageFile) formData.append('imageFile', imageFile);
      if (videoFile) formData.append('videoFile', videoFile);

      const res = await pupaApi.createAdminClientSpacePost(organization._id, selectedTarget, formData);
      if (res.data?.success) {
        setTitle('');
        setContent('');
        setLinkUrl('');
        setPinned(false);
        clearMedia();
        await loadPosts(selectedTarget);
        loadClients();
      }
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to publish post');
    } finally {
      setPosting(false);
    }
  };

  const handleAddComment = async (postId) => {
    const text = (commentInputs[postId] || '').trim();
    if (!text) return;
    if (!selectedProfile) {
      setShowProfileManager(true);
      alert('Please create and select a posting profile first.');
      return;
    }
    try {
      setCommentingId(postId);
      const res = await pupaApi.commentAdminClientSpace(organization._id, postId, text, {
        authorName: selectedProfile.name,
        authorTitle: selectedProfile.title || '',
        authorAvatar: selectedProfile.avatar || '',
      });
      if (res.data?.success) {
        setCommentInputs((prev) => ({ ...prev, [postId]: '' }));
        setPosts((prev) => prev.map((p) => (p._id === postId ? res.data.post : p)));
      }
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to add reply');
    } finally {
      setCommentingId(null);
    }
  };

  const handleTogglePin = async (postId) => {
    try {
      const res = await pupaApi.toggleAdminClientSpacePin(organization._id, postId);
      if (res.data?.success) {
        loadPosts(selectedTarget);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleDeletePost = async (postId) => {
    if (!window.confirm('Delete this post from Client Space?')) return;
    try {
      const res = await pupaApi.deleteAdminClientSpacePost(organization._id, postId);
      if (res.data?.success) {
        setPosts((prev) => prev.filter((p) => p._id !== postId));
        loadClients();
      }
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to delete post');
    }
  };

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
          maxWidth: '1360px',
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
        {/* Top Bar */}
        <div
          style={{
            background: '#FFFFFF',
            padding: '1rem 1.5rem',
            borderBottom: '1px solid #E5E7EB',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '1rem',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
            <div
              style={{
                width: 42,
                height: 42,
                borderRadius: '12px',
                background: '#EFF6FF',
                color: '#2563EB',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <MessageSquare size={22} />
            </div>
            <div>
              <h2 style={{ margin: 0, fontSize: '1.15rem', fontWeight: 800, color: '#111827' }}>
                {organization.name} — Client Space
              </h2>
              <p style={{ margin: 0, fontSize: '0.8rem', color: '#6B7280' }}>
                Select a client to view &amp; post in their private 1-on-1 conversation feed
              </p>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <button
              type="button"
              className="donezo-btn-secondary"
              onClick={() => setShowProfileManager((prev) => !prev)}
              style={{
                padding: '0.45rem 0.85rem',
                fontSize: '0.82rem',
                background: showProfileManager ? '#ECFDF5' : undefined,
                borderColor: showProfileManager ? '#1B4332' : undefined,
                color: showProfileManager ? '#1B4332' : undefined,
              }}
            >
              <UserCircle size={15} /> Posting Profiles ({profiles.length})
            </button>
            <button
              type="button"
              className="donezo-btn-secondary"
              onClick={() => {
                loadClients();
                loadProfiles();
                if (selectedTarget) loadPosts(selectedTarget);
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

        {/* 2-Pane Body */}
        <div style={{ flex: 1, display: 'grid', gridTemplateColumns: '310px 1fr', minHeight: 0 }}>
          {/* Left Client List */}
          <aside
            style={{
              background: '#FFFFFF',
              borderRight: '1px solid #E5E7EB',
              display: 'flex',
              flexDirection: 'column',
              minHeight: 0,
            }}
          >
            <div style={{ padding: '0.85rem', borderBottom: '1px solid #F1F5F9' }}>
              <button
                type="button"
                onClick={() => setSelectedTarget('broadcast')}
                style={{
                  width: '100%',
                  textAlign: 'left',
                  padding: '0.7rem 0.85rem',
                  borderRadius: '12px',
                  border: isBroadcastView ? '2px solid #2563EB' : '1px solid #DBEAFE',
                  background: isBroadcastView ? '#EFF6FF' : '#F8FAFC',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  marginBottom: '0.75rem',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
                  <Megaphone size={17} color="#2563EB" />
                  <div>
                    <div style={{ fontWeight: 700, fontSize: '0.84rem', color: '#1E3A8A' }}>
                      All Clients Notice
                    </div>
                    <div style={{ fontSize: '0.7rem', color: '#64748B' }}>Broadcast to every client</div>
                  </div>
                </div>
                <span
                  style={{
                    fontSize: '0.7rem',
                    fontWeight: 800,
                    background: '#DBEAFE',
                    color: '#1D4ED8',
                    padding: '2px 7px',
                    borderRadius: '999px',
                  }}
                >
                  {broadcastCount}
                </span>
              </button>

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
                    padding: '0.52rem 0.75rem 0.52rem 2.1rem',
                    borderRadius: '10px',
                    border: '1px solid #D1D5DB',
                    fontSize: '0.83rem',
                    outline: 'none',
                  }}
                />
              </div>
            </div>

            <div style={{ flex: 1, overflowY: 'auto', padding: '0.6rem' }}>
              {loadingClients ? (
                <div style={{ padding: '2rem 1rem', textAlign: 'center', color: '#6B7280', fontSize: '0.84rem' }}>
                  Loading clients...
                </div>
              ) : filteredClients.length === 0 ? (
                <div style={{ padding: '2rem 1rem', textAlign: 'center', color: '#9CA3AF', fontSize: '0.84rem' }}>
                  <Users size={26} style={{ opacity: 0.4, marginBottom: 6 }} />
                  <div>No clients found</div>
                </div>
              ) : (
                filteredClients.map((client) => {
                  const isActive = selectedTarget === client._id;
                  const initials = `${client.firstName?.[0] || ''}${client.lastName?.[0] || ''}`.toUpperCase() || 'C';
                  return (
                    <button
                      key={client._id}
                      type="button"
                      onClick={() => setSelectedTarget(client._id)}
                      style={{
                        width: '100%',
                        textAlign: 'left',
                        padding: '0.72rem',
                        marginBottom: '0.45rem',
                        borderRadius: '12px',
                        border: isActive ? '2px solid #1B4332' : '1px solid #E5E7EB',
                        background: isActive ? '#ECFDF5' : '#FFFFFF',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.7rem',
                      }}
                    >
                      <div
                        style={{
                          width: 36,
                          height: 36,
                          borderRadius: '10px',
                          background: isActive ? '#1B4332' : '#E5E7EB',
                          color: isActive ? '#FFFFFF' : '#374151',
                          fontWeight: 800,
                          fontSize: '0.8rem',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          flexShrink: 0,
                        }}
                      >
                        {initials}
                      </div>
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                          <span
                            style={{
                              fontWeight: 700,
                              fontSize: '0.86rem',
                              color: '#111827',
                              whiteSpace: 'nowrap',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                            }}
                          >
                            {client.fullName}
                          </span>
                          <span
                            style={{
                              fontSize: '0.68rem',
                              fontWeight: 700,
                              padding: '1px 6px',
                              borderRadius: '999px',
                              background: '#F1F5F9',
                              color: '#475569',
                              flexShrink: 0,
                            }}
                          >
                            {client.spacePostCount || 0} posts
                          </span>
                        </div>
                        <div
                          style={{
                            fontSize: '0.73rem',
                            color: '#6B7280',
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                          }}
                        >
                          {client.email}
                        </div>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </aside>

          {/* Right Feed Area */}
          <div style={{ overflowY: 'auto', padding: '1.35rem', display: 'flex', flexDirection: 'column', gap: '1.1rem' }}>
            {/* Active Target Header */}
            <div
              style={{
                background: '#FFFFFF',
                borderRadius: '14px',
                border: '1px solid #E5E7EB',
                padding: '0.9rem 1.2rem',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: '0.5rem',
              }}
            >
              <div>
                <div style={{ fontWeight: 800, fontSize: '1rem', color: '#111827' }}>
                  {isBroadcastView
                    ? 'All Clients Notice Broadcast'
                    : activeClient
                      ? `${activeClient.fullName} — Private Client Space`
                      : 'Select a Client'}
                </div>
                <div style={{ fontSize: '0.78rem', color: '#6B7280' }}>
                  {isBroadcastView
                    ? 'Notices posted here appear in every client’s private Client Space.'
                    : 'Private feed-style conversation strictly between Admin and this client.'}
                </div>
              </div>
              <span
                style={{
                  fontSize: '0.75rem',
                  fontWeight: 700,
                  padding: '4px 10px',
                  borderRadius: '999px',
                  background: isBroadcastView ? '#DBEAFE' : '#ECFDF5',
                  color: isBroadcastView ? '#1D4ED8' : '#065F46',
                }}
              >
                {isBroadcastView ? 'Broadcast Channel' : '1-on-1 Private Feed'}
              </span>
            </div>

            {/* Posting Profiles Manager Drawer/Card */}
            {showProfileManager && (
              <div
                style={{
                  background: '#FFFFFF',
                  borderRadius: '16px',
                  border: '1.5px solid #1B4332',
                  padding: '1rem 1.2rem',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.85rem',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div>
                    <div style={{ fontWeight: 800, fontSize: '0.94rem', color: '#111827' }}>
                      Admin Posting Profiles
                    </div>
                    <div style={{ fontSize: '0.76rem', color: '#6B7280' }}>
                      Create profiles (e.g. coach/mentor names) and choose which profile to post or reply as.
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowProfileManager(false)}
                    style={{ border: 'none', background: 'transparent', cursor: 'pointer', color: '#6B7280' }}
                  >
                    <X size={16} />
                  </button>
                </div>

                {/* Saved Profiles List */}
                {profiles.length > 0 && (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
                    {profiles.map((prof) => {
                      const active = prof._id === selectedProfileId;
                      return (
                        <div
                          key={prof._id}
                          onClick={() => setSelectedProfileId(prof._id)}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.5rem',
                            padding: '5px 10px',
                            borderRadius: '999px',
                            border: active ? '2px solid #1B4332' : '1px solid #CBD5E1',
                            background: active ? '#ECFDF5' : '#F8FAFC',
                            cursor: 'pointer',
                          }}
                        >
                          {prof.avatar ? (
                            <img src={resolveMediaUrl(prof.avatar)} alt={prof.name} style={{ width: 22, height: 22, borderRadius: '50%', objectFit: 'cover' }} />
                          ) : (
                            <span style={{ width: 22, height: 22, borderRadius: '50%', background: '#1B4332', color: '#fff', fontSize: '0.68rem', fontWeight: 800, display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>
                              {prof.name?.[0]?.toUpperCase() || 'A'}
                            </span>
                          )}
                          <span style={{ fontSize: '0.8rem', fontWeight: 700, color: '#0F172A' }}>
                            {prof.name}
                          </span>
                          {prof.title && (
                            <span style={{ fontSize: '0.7rem', color: '#475569' }}>({prof.title})</span>
                          )}
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDeleteProfile(prof._id);
                            }}
                            title="Delete profile"
                            style={{ border: 'none', background: 'transparent', color: '#DC2626', cursor: 'pointer', padding: 2, display: 'inline-flex' }}
                          >
                            <Trash2 size={12} />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Add New Profile Form */}
                <form onSubmit={handleCreateProfile} style={{ display: 'flex', gap: '0.55rem', flexWrap: 'wrap', alignItems: 'center' }}>
                  <input
                    type="text"
                    placeholder="Profile Name"
                    value={newProfileName}
                    onChange={(e) => setNewProfileName(e.target.value)}
                    required
                    style={{ flex: '1 1 160px', padding: '0.48rem 0.75rem', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '0.82rem' }}
                  />
                  <input
                    type="text"
                    placeholder="Optional role/tag (e.g. Coach)"
                    value={newProfileTitle}
                    onChange={(e) => setNewProfileTitle(e.target.value)}
                    style={{ flex: '1 1 160px', padding: '0.48rem 0.75rem', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '0.82rem' }}
                  />
                  <label style={{ display: 'inline-flex', alignItems: 'center', gap: 5, padding: '0.45rem 0.75rem', borderRadius: '8px', border: '1px solid #CBD5E1', background: '#F8FAFC', fontSize: '0.78rem', fontWeight: 600, cursor: 'pointer' }}>
                    {newProfileAvatarPreview ? (
                      <img src={newProfileAvatarPreview} alt="Avatar" style={{ width: 18, height: 18, borderRadius: '50%', objectFit: 'cover' }} />
                    ) : (
                      <ImageIcon size={14} />
                    )}
                    Avatar
                    <input
                      type="file"
                      accept="image/*"
                      style={{ display: 'none' }}
                      onChange={async (e) => {
                        const f = e.target.files?.[0];
                        if (!f) return;
                        const comp = await compressImageFile(f, { maxDimension: 300, quality: 0.75 });
                        if (newProfileAvatarPreview) URL.revokeObjectURL(newProfileAvatarPreview);
                        setNewProfileAvatar(comp);
                        setNewProfileAvatarPreview(URL.createObjectURL(comp));
                        e.target.value = '';
                      }}
                    />
                  </label>
                  <button
                    type="submit"
                    disabled={savingProfile || !newProfileName.trim()}
                    className="donezo-btn-primary"
                    style={{ padding: '0.48rem 0.9rem', fontSize: '0.8rem' }}
                  >
                    <UserPlus size={14} /> {savingProfile ? 'Saving...' : 'Add Profile'}
                  </button>
                </form>
              </div>
            )}

            {/* Composer Card */}
            {selectedTarget && (
              <form
                onSubmit={handleCreatePost}
                style={{
                  background: '#FFFFFF',
                  borderRadius: '16px',
                  border: '1px solid #D1D5DB',
                  padding: '1.1rem 1.25rem',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.75rem',
                }}
              >
                {/* Post As Profile Picker Row */}
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem', paddingBottom: '0.6rem', borderBottom: '1px solid #F1F5F9' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                    <span style={{ fontSize: '0.78rem', fontWeight: 700, color: '#475569' }}>Post As:</span>
                    {profiles.length > 0 ? (
                      <select
                        value={selectedProfileId}
                        onChange={(e) => setSelectedProfileId(e.target.value)}
                        style={{
                          padding: '0.38rem 0.75rem',
                          borderRadius: '8px',
                          border: '1px solid #CBD5E1',
                          fontSize: '0.82rem',
                          fontWeight: 700,
                          color: '#0F172A',
                          background: '#F8FAFC',
                        }}
                      >
                        {profiles.map((p) => (
                          <option key={p._id} value={p._id}>
                            {p.name}{p.title ? ` — ${p.title}` : ''}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <span style={{ fontSize: '0.8rem', color: '#B45309', fontWeight: 600 }}>
                        No posting profile yet — create one to post
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowProfileManager(true)}
                    style={{
                      border: '1px solid #CBD5E1',
                      background: '#FFFFFF',
                      color: '#1B4332',
                      borderRadius: '8px',
                      padding: '0.32rem 0.7rem',
                      fontSize: '0.76rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 4,
                    }}
                  >
                    <UserPlus size={13} /> {profiles.length > 0 ? 'Manage Profiles' : 'Create Profile'}
                  </button>
                </div>
                <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap', alignItems: 'center' }}>
                  <input
                    type="text"
                    placeholder={isBroadcastView ? 'Notice headline (optional)...' : 'Post title / subject (optional)...'}
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    style={{
                      flex: 1,
                      minWidth: '200px',
                      padding: '0.55rem 0.8rem',
                      borderRadius: '10px',
                      border: '1px solid #D1D5DB',
                      fontSize: '0.86rem',
                      fontWeight: 600,
                    }}
                  />
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    style={{
                      padding: '0.55rem 0.75rem',
                      borderRadius: '10px',
                      border: '1px solid #D1D5DB',
                      fontSize: '0.82rem',
                      fontWeight: 600,
                      background: '#F9FAFB',
                    }}
                  >
                    {SPACE_CATEGORIES.map((c) => (
                      <option key={c.value} value={c.value}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>

                <textarea
                  rows={3}
                  placeholder={
                    isBroadcastView
                      ? 'Write a notice or announcement for all General Clients...'
                      : `Write a coaching note, notice, or reply to ${activeClient?.firstName || 'this client'}...`
                  }
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '0.7rem 0.85rem',
                    borderRadius: '10px',
                    border: '1px solid #D1D5DB',
                    fontSize: '0.88rem',
                    resize: 'vertical',
                    fontFamily: 'inherit',
                  }}
                />

                {(imagePreview || videoPreview) && (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem' }}>
                    {imagePreview && (
                      <div style={{ position: 'relative' }}>
                        <img src={imagePreview} alt="Preview" style={{ maxHeight: 150, borderRadius: '10px', border: '1px solid #E2E8F0' }} />
                        {imageFile && (
                          <div style={{ fontSize: '0.68rem', color: '#065F46', fontWeight: 700, marginTop: 2 }}>
                            Compressed: {formatFileSize(imageFile.size)}
                          </div>
                        )}
                        <button
                          type="button"
                          onClick={() => { URL.revokeObjectURL(imagePreview); setImageFile(null); setImagePreview(''); }}
                          style={{ position: 'absolute', top: 4, right: 4, width: 22, height: 22, borderRadius: '50%', border: 'none', background: 'rgba(15,23,42,0.8)', color: '#fff', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}
                        >
                          <X size={12} />
                        </button>
                      </div>
                    )}
                    {videoPreview && (
                      <div style={{ position: 'relative', maxWidth: '280px' }}>
                        <video src={videoPreview} controls style={{ maxHeight: 150, width: '100%', borderRadius: '10px', background: '#000' }} />
                        <button
                          type="button"
                          onClick={() => { URL.revokeObjectURL(videoPreview); setVideoFile(null); setVideoPreview(''); }}
                          style={{ position: 'absolute', top: 4, right: 4, width: 22, height: 22, borderRadius: '50%', border: 'none', background: 'rgba(15,23,42,0.8)', color: '#fff', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}
                        >
                          <X size={12} />
                        </button>
                      </div>
                    )}
                  </div>
                )}

                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', flexWrap: 'wrap', flex: 1, minWidth: '220px' }}>
                    <input
                      ref={imageInputRef}
                      type="file"
                      accept="image/*"
                      style={{ display: 'none' }}
                      onChange={async (e) => {
                        const f = e.target.files?.[0];
                        if (!f) return;
                        const compressed = await compressImageFile(f);
                        if (imagePreview) URL.revokeObjectURL(imagePreview);
                        setImageFile(compressed);
                        setImagePreview(URL.createObjectURL(compressed));
                        e.target.value = '';
                      }}
                    />
                    <input
                      ref={videoInputRef}
                      type="file"
                      accept="video/*"
                      style={{ display: 'none' }}
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (!f) return;
                        if (videoPreview) URL.revokeObjectURL(videoPreview);
                        setVideoFile(f);
                        setVideoPreview(URL.createObjectURL(f));
                        e.target.value = '';
                      }}
                    />

                    <button
                      type="button"
                      onClick={() => imageInputRef.current?.click()}
                      style={{ display: 'inline-flex', alignItems: 'center', gap: 4, padding: '0.42rem 0.7rem', borderRadius: '8px', border: '1px solid #D1D5DB', background: imageFile ? '#ECFDF5' : '#F8FAFC', color: imageFile ? '#065F46' : '#334155', fontSize: '0.78rem', fontWeight: 700, cursor: 'pointer' }}
                    >
                      <ImageIcon size={14} /> Photo
                    </button>

                    <button
                      type="button"
                      onClick={() => videoInputRef.current?.click()}
                      style={{ display: 'inline-flex', alignItems: 'center', gap: 4, padding: '0.42rem 0.7rem', borderRadius: '8px', border: '1px solid #D1D5DB', background: videoFile ? '#EFF6FF' : '#F8FAFC', color: videoFile ? '#1D4ED8' : '#334155', fontSize: '0.78rem', fontWeight: 700, cursor: 'pointer' }}
                    >
                      <Video size={14} /> Video
                    </button>

                    <div style={{ position: 'relative', flex: 1, minWidth: '150px', maxWidth: '250px' }}>
                      <Link2
                        size={14}
                        color="#6B7280"
                        style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)' }}
                      />
                      <input
                        type="url"
                        placeholder="Optional link (https://...)"
                        value={linkUrl}
                        onChange={(e) => setLinkUrl(e.target.value)}
                        style={{
                          width: '100%',
                          padding: '0.43rem 0.7rem 0.43rem 1.9rem',
                          borderRadius: '8px',
                          border: '1px solid #D1D5DB',
                          fontSize: '0.78rem',
                        }}
                      />
                    </div>

                    <label style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: '0.78rem', fontWeight: 600, color: '#374151', cursor: 'pointer' }}>
                      <input type="checkbox" checked={pinned} onChange={(e) => setPinned(e.target.checked)} />
                      Pin
                    </label>
                  </div>

                  <button
                    type="submit"
                    className="donezo-btn-primary"
                    disabled={posting || !canPost}
                    style={{ padding: '0.55rem 1.1rem', fontSize: '0.84rem' }}
                  >
                    <Send size={15} /> {posting ? 'Posting...' : isBroadcastView ? 'Broadcast Notice' : 'Post to Client Space'}
                  </button>
                </div>
              </form>
            )}

            {/* Posts Feed */}
            {loadingPosts ? (
              <div style={{ padding: '3rem 1rem', textAlign: 'center', color: '#6B7280' }}>
                Loading conversation feed...
              </div>
            ) : posts.length === 0 ? (
              <div
                style={{
                  background: '#FFFFFF',
                  borderRadius: '16px',
                  border: '1px dashed #CBD5E1',
                  padding: '3rem 1.5rem',
                  textAlign: 'center',
                  color: '#64748B',
                }}
              >
                <MessageSquare size={32} style={{ opacity: 0.4, marginBottom: 8 }} />
                <div style={{ fontWeight: 700, color: '#334155' }}>No posts in this space yet</div>
                <div style={{ fontSize: '0.82rem', marginTop: 4 }}>
                  Start the conversation by posting a notice or update above.
                </div>
              </div>
            ) : (
              posts.map((post) => {
                const badge = getCatBadge(post.category);
                const isAdminAuthor = post.authorRole === 'admin' || post.authorRole === 'faculty';
                return (
                  <div
                    key={post._id}
                    style={{
                      background: '#FFFFFF',
                      borderRadius: '16px',
                      border: post.pinned ? '2px solid #F59E0B' : '1px solid #E5E7EB',
                      padding: '1.1rem 1.25rem',
                      boxShadow: '0 2px 8px rgba(15, 23, 42, 0.03)',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.75rem', marginBottom: '0.6rem' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                            {post.authorAvatar ? (
                              <img
                                src={resolveMediaUrl(post.authorAvatar)}
                                alt={post.authorName}
                                style={{ width: 34, height: 34, borderRadius: '50%', objectFit: 'cover', flexShrink: 0, border: '1px solid #E2E8F0' }}
                              />
                            ) : (
                          <div
                            style={{
                              width: 34,
                              height: 34,
                              borderRadius: '50%',
                              background: isAdminAuthor ? '#1B4332' : '#E0F2FE',
                              color: isAdminAuthor ? '#FFFFFF' : '#0369A1',
                              fontWeight: 800,
                              fontSize: '0.78rem',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              flexShrink: 0,
                            }}
                          >
                                {(post.authorName || 'U').slice(0, 2).toUpperCase()}
                              </div>
                            )}
                            <div>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
                                <span style={{ fontWeight: 800, fontSize: '0.9rem', color: '#111827' }}>
                                  {post.authorName}
                                </span>
                                  {
                                    post.authorTitle && (
                                      <span
                                        style={{
                                          fontSize: '0.68rem',
                                          fontWeight: 700,
                                          padding: '2px 7px',
                                          borderRadius: '999px',
                                          background: '#1B4332',
                                          color: '#FFFFFF',
                                        }}
                                      >
                                        {post.authorTitle}
                                      </span>
                                    )
                                  }
                                  < span
                              style={{
                                  fontSize: '0.68rem',
                                  fontWeight: 700,
                                  padding: '2px 7px',
                                  borderRadius: '999px',
                                  background: badge.bg,
                                  color: badge.color,
                                }}
                            >
                                {badge.label}
                              </span>
                              {post.isBroadcast && (
                                <span
                                  style={{
                                    fontSize: '0.68rem',
                                    fontWeight: 700,
                                    padding: '2px 7px',
                                    borderRadius: '999px',
                                    background: '#DBEAFE',
                                    color: '#1D4ED8',
                                  }}
                                >
                                  Broadcast
                                </span>
                              )}
                              {post.pinned && (
                                <span
                                  style={{
                                    fontSize: '0.68rem',
                                    fontWeight: 700,
                                    padding: '2px 7px',
                                    borderRadius: '999px',
                                    background: '#FEF3C7',
                                    color: '#B45309',
                                  }}
                                >
                                  Pinned
                                </span>
                              )}
                            </div>
                            <div style={{ fontSize: '0.73rem', color: '#9CA3AF', marginTop: 2 }}>
                              {new Date(post.createdAt).toLocaleString('en-IN', {
                                day: '2-digit',
                                month: 'short',
                                year: 'numeric',
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </div>
                          </div>
                        </div>

                        <div style={{ display: 'flex', gap: '0.35rem' }}>
                          <button
                            type="button"
                            onClick={() => handleTogglePin(post._id)}
                            title={post.pinned ? 'Unpin' : 'Pin'}
                            style={{
                              border: '1px solid #E5E7EB',
                              background: post.pinned ? '#FEF3C7' : '#F9FAFB',
                              color: post.pinned ? '#B45309' : '#6B7280',
                              borderRadius: '8px',
                              padding: '5px 7px',
                              cursor: 'pointer',
                            }}
                          >
                            <Pin size={14} />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeletePost(post._id)}
                            title="Delete post"
                            style={{
                              border: '1px solid #FECACA',
                              background: '#FEF2F2',
                              color: '#DC2626',
                              borderRadius: '8px',
                              padding: '5px 7px',
                              cursor: 'pointer',
                            }}
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </div>

                      {post.title && (
                        <h4 style={{ margin: '0 0 0.35rem', fontSize: '0.98rem', fontWeight: 800, color: '#111827' }}>
                          {post.title}
                        </h4>
                      )}

                      {post.content && (
                        <p style={{ margin: 0, fontSize: '0.88rem', color: '#374151', whiteSpace: 'pre-wrap', lineHeight: 1.55 }}>
                          {post.content}
                        </p>
                      )}

                      {post.imageUrl && (
                        <div style={{ marginTop: '0.7rem' }}>
                          <a href={resolveMediaUrl(post.imageUrl)} target="_blank" rel="noopener noreferrer">
                            <img
                              src={resolveMediaUrl(post.imageUrl)}
                              alt={post.title || 'Attached photo'}
                              loading="lazy"
                              decoding="async"
                              style={{ maxWidth: '100%', maxHeight: '380px', borderRadius: '12px', border: '1px solid #E5E7EB', objectFit: 'contain', display: 'block' }}
                            />
                          </a>
                        </div>
                      )}

                      {post.videoUrl && (
                        <div style={{ marginTop: '0.7rem' }}>
                          {post.videoType === 'youtube' || post.videoType === 'vimeo' ? (
                            <PupaVideoPlayer videoUrl={resolveMediaUrl(post.videoUrl)} />
                          ) : (
                            <video
                              src={resolveMediaUrl(post.videoUrl)}
                              poster={post.videoThumbnailUrl ? resolveMediaUrl(post.videoThumbnailUrl) : undefined}
                              controls
                              preload="none"
                              playsInline
                              style={{ width: '100%', maxHeight: '380px', borderRadius: '12px', background: '#000', border: '1px solid #E5E7EB' }}
                            />
                          )}
                        </div>
                      )}

                      {post.linkUrl && (
                        <a
                          href={post.linkUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 5,
                            marginTop: '0.65rem',
                            fontSize: '0.8rem',
                            fontWeight: 600,
                            color: '#2563EB',
                            textDecoration: 'none',
                          }}
                        >
                          <ExternalLink size={14} /> {post.linkUrl}
                        </a>
                      )}

                      {/* Comments Thread */}
                      <div style={{ marginTop: '0.9rem', paddingTop: '0.8rem', borderTop: '1px solid #F1F5F9' }}>
                        {(post.comments || []).length > 0 && (
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', marginBottom: '0.7rem' }}>
                            {post.comments.map((c) => (
                              <div
                                key={c._id}
                                style={{
                                  background: '#F8FAFC',
                                  borderRadius: '10px',
                                  padding: '0.55rem 0.75rem',
                                  fontSize: '0.82rem',
                                }}
                              >
                                <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 2 }}>
                                  <strong style={{ color: '#111827' }}>{c.authorName}</strong>
                                  {c.authorTitle && (
                                    <span style={{ fontSize: '0.68rem', color: '#64748B', fontWeight: 600 }}>
                                      {c.authorTitle}
                                    </span>
                                  )}
                                  <span style={{ fontSize: '0.68rem', color: '#94A3B8', marginLeft: 'auto' }}>
                                    {new Date(c.createdAt).toLocaleString('en-IN', {
                                      day: '2-digit',
                                      month: 'short',
                                      hour: '2-digit',
                                      minute: '2-digit',
                                    })}
                                  </span>
                                </div>
                                <div style={{ color: '#334155' }}>{c.text}</div>
                              </div>
                            ))}
                          </div>
                        )}

                        <div style={{ display: 'flex', gap: '0.5rem' }}>
                          <input
                            type="text"
                            placeholder="Write a reply..."
                            value={commentInputs[post._id] || ''}
                            onChange={(e) =>
                              setCommentInputs((prev) => ({ ...prev, [post._id]: e.target.value }))
                            }
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                handleAddComment(post._id);
                              }
                            }}
                            style={{
                              flex: 1,
                              padding: '0.45rem 0.75rem',
                              borderRadius: '8px',
                              border: '1px solid #D1D5DB',
                              fontSize: '0.82rem',
                            }}
                          />
                          <button
                            type="button"
                            onClick={() => handleAddComment(post._id)}
                            disabled={commentingId === post._id || !(commentInputs[post._id] || '').trim()}
                            style={{
                              padding: '0.45rem 0.85rem',
                              borderRadius: '8px',
                              border: 'none',
                              background: '#1B4332',
                              color: '#FFFFFF',
                              fontSize: '0.8rem',
                              fontWeight: 700,
                              cursor: 'pointer',
                            }}
                          >
                            Reply
                          </button>
                        </div>
                      </div>
                    </div>
                    );
              })
            )}
                  </div>
        </div>
        </div>
      </div>
      );
}
