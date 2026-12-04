import React, { useState, useEffect, useRef } from 'react';
import {
  MessageSquare,
  Send,
  Trash2,
  ExternalLink,
  RotateCw,
  Link2,
  Image as ImageIcon,
  Video,
  X,
} from 'lucide-react';
import pupaApi from '../services/pupaApi';
import PupaVideoPlayer from './PupaVideoPlayer';
import { compressImageFile, formatFileSize } from '../utils/mediaCompress';

const POST_CATEGORIES = [
  { value: 'update', label: 'Update', bg: '#ECFDF5', color: '#065F46' },
  { value: 'question', label: 'Question', bg: '#F3E8FF', color: '#6B21A8' },
  { value: 'milestone', label: 'Milestone', bg: '#FCE7F3', color: '#9D174D' },
  { value: 'resource', label: 'Resource', bg: '#EFF6FF', color: '#1D4ED8' },
  { value: 'notice', label: 'Notice', bg: '#FEF3C7', color: '#92400E' },
];

const API_ORIGIN = (import.meta.env.VITE_API_BASE_URL || 'https://uvaiz-growth-be.onrender.com/api').replace(/\/api\/?$/, '');

function resolveMediaUrl(url) {
  if (!url) return '';
  if (/^https?:\/\//i.test(url) || url.startsWith('blob:') || url.startsWith('data:')) return url;
  return `${API_ORIGIN}${url.startsWith('/') ? url : `/${url}`}`;
}

function getCatBadge(cat) {
  return POST_CATEGORIES.find((c) => c.value === cat) || POST_CATEGORIES[0];
}

export default function GeneralClientSpaceClient({ employee }) {
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);

  const [composerOpen, setComposerOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [category, setCategory] = useState('update');
  const [linkUrl, setLinkUrl] = useState('');
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState('');
  const [videoFile, setVideoFile] = useState(null);
  const [videoPreview, setVideoPreview] = useState('');
  const [posting, setPosting] = useState(false);

  const imageInputRef = useRef(null);
  const videoInputRef = useRef(null);

  const [commentInputs, setCommentInputs] = useState({});
  const [commentingId, setCommentingId] = useState(null);

  const currentUser = (() => {
    try {
      return JSON.parse(localStorage.getItem('user') || '{}');
    } catch {
      return {};
    }
  })();

  const loadPosts = async () => {
    try {
      setLoading(true);
      const res = await pupaApi.getGeneralClientSpace();
      if (res.data?.success) {
        setPosts(res.data.posts || []);
      }
    } catch (err) {
      console.error('Error loading home feed:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPosts();
  }, []);

  const handlePickImage = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 15 * 1024 * 1024) {
      alert('Photo must be smaller than 15 MB.');
      return;
    }
    const compressed = await compressImageFile(file);
    if (imagePreview) URL.revokeObjectURL(imagePreview);
    setImageFile(compressed);
    setImagePreview(URL.createObjectURL(compressed));
    e.target.value = '';
  };

  const handlePickVideo = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 60 * 1024 * 1024) {
      alert('Video must be smaller than 60 MB.');
      return;
    }
    if (videoPreview) URL.revokeObjectURL(videoPreview);
    setVideoFile(file);
    setVideoPreview(URL.createObjectURL(file));
    e.target.value = '';
  };

  const clearImage = () => {
    if (imagePreview) URL.revokeObjectURL(imagePreview);
    setImageFile(null);
    setImagePreview('');
  };

  const clearVideo = () => {
    if (videoPreview) URL.revokeObjectURL(videoPreview);
    setVideoFile(null);
    setVideoPreview('');
  };

  const canPost = Boolean(content.trim() || imageFile || videoFile);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!canPost) return;
    try {
      setPosting(true);
      const formData = new FormData();
      formData.append('title', title.trim());
      formData.append('content', content.trim());
      formData.append('category', category);
      if (linkUrl.trim()) formData.append('linkUrl', linkUrl.trim());
      if (imageFile) formData.append('imageFile', imageFile);
      if (videoFile) formData.append('videoFile', videoFile);

      const res = await pupaApi.createGeneralClientSpacePost(formData);
      if (res.data?.success) {
        setTitle('');
        setContent('');
        setLinkUrl('');
        clearImage();
        clearVideo();
        setComposerOpen(false);
        await loadPosts();
      }
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to publish post');
    } finally {
      setPosting(false);
    }
  };

  const handleComment = async (postId) => {
    const text = (commentInputs[postId] || '').trim();
    if (!text) return;
    try {
      setCommentingId(postId);
      const res = await pupaApi.commentGeneralClientSpace(postId, text);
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

  const handleDelete = async (postId) => {
    if (!window.confirm('Delete your post?')) return;
    try {
      const res = await pupaApi.deleteGeneralClientSpacePost(postId);
      if (res.data?.success) {
        setPosts((prev) => prev.filter((p) => p._id !== postId));
      }
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to delete post');
    }
  };

  return (
    <div style={{ maxWidth: '860px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '1.15rem' }}>
      {/* Header Banner */}
      <div
        style={{
          background: 'linear-gradient(135deg, #0F3D34 0%, #1B4332 100%)',
          color: '#FFFFFF',
          borderRadius: '18px',
          padding: '1.3rem 1.5rem',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '0.85rem',
        }}
      >
        <div>
          <h2 style={{ margin: '0 0 0.25rem', fontSize: '1.35rem', fontWeight: 800 }}>
            Home — Welcome, {employee?.firstName || 'Member'}
          </h2>

        </div>

        <button
          type="button"
          onClick={loadPosts}
          style={{
            background: 'rgba(255,255,255,0.14)',
            color: '#FFFFFF',
            border: '1px solid rgba(255,255,255,0.28)',
            borderRadius: '10px',
            padding: '0.5rem 0.85rem',
            fontSize: '0.8rem',
            fontWeight: 700,
            cursor: 'pointer',
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
          }}
        >
          <RotateCw size={14} /> Refresh
        </button>
      </div>

      {/* Collapsible Compose Box ("Post something...") */}
      {!composerOpen ? (
        <div
          onClick={() => setComposerOpen(true)}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              setComposerOpen(true);
            }
          }}
          style={{
            background: '#FFFFFF',
            borderRadius: '16px',
            border: '1px solid #E2E8F0',
            padding: '0.9rem 1.2rem',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '0.75rem',
            cursor: 'pointer',
            boxShadow: '0 2px 8px rgba(15, 23, 42, 0.04)',
          }}
        >
          <span style={{ color: '#64748B', fontSize: '0.9rem', fontWeight: 500 }}>
            Post something...
          </span>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem', color: '#475569' }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: '0.78rem', fontWeight: 600, padding: '4px 9px', borderRadius: '999px', background: '#F8FAFC', border: '1px solid #E2E8F0' }}>
              <ImageIcon size={14} /> Photo
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: '0.78rem', fontWeight: 600, padding: '4px 9px', borderRadius: '999px', background: '#F8FAFC', border: '1px solid #E2E8F0' }}>
              <Video size={14} /> Video
            </span>
          </div>
        </div>
      ) : (
        <form
          onSubmit={handleSubmit}
          style={{
            background: '#FFFFFF',
            borderRadius: '16px',
            border: '1px solid #E2E8F0',
            padding: '1.15rem 1.25rem',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.75rem',
            boxShadow: '0 2px 8px rgba(15, 23, 42, 0.04)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
            <div style={{ fontWeight: 800, fontSize: '0.92rem', color: '#111827' }}>
              Post something
            </div>
            <button
              type="button"
              onClick={() => setComposerOpen(false)}
              aria-label="Close composer"
              style={{
                border: '1px solid #E2E8F0',
                background: '#F8FAFC',
                color: '#475569',
                borderRadius: '8px',
                width: 28,
                height: 28,
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
              }}
            >
              <X size={15} />
            </button>
          </div>

          <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
            <input
              type="text"
              placeholder="Title / subject (optional)..."
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              style={{
                flex: 1,
                minWidth: '180px',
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
              {POST_CATEGORIES.filter((c) => c.value !== 'notice').map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>

          <textarea
            rows={3}
            placeholder="Write an update, ask your coach a question, or share a milestone..."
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

          {/* Media Previews */}
          {(imagePreview || videoPreview) && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.85rem' }}>
              {imagePreview && (
                <div style={{ position: 'relative', display: 'inline-block' }}>
                  <img
                    src={imagePreview}
                    alt="Selected photo"
                    style={{ maxHeight: 170, maxWidth: '100%', borderRadius: '12px', border: '1px solid #E2E8F0', objectFit: 'cover' }}
                  />
                  {imageFile && (
                    <div style={{ fontSize: '0.68rem', color: '#065F46', fontWeight: 700, marginTop: 3 }}>
                      Compressed: {formatFileSize(imageFile.size)}
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={clearImage}
                    aria-label="Remove photo"
                    style={{
                      position: 'absolute',
                      top: 6,
                      right: 6,
                      width: 26,
                      height: 26,
                      borderRadius: '50%',
                      border: 'none',
                      background: 'rgba(15, 23, 42, 0.8)',
                      color: '#FFFFFF',
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <X size={14} />
                  </button>
                </div>
              )}
              {videoPreview && (
                <div style={{ position: 'relative', display: 'inline-block', maxWidth: '320px' }}>
                  <video
                    src={videoPreview}
                    controls
                    style={{ maxHeight: 170, width: '100%', borderRadius: '12px', border: '1px solid #E2E8F0', background: '#000' }}
                  />
                  <button
                    type="button"
                    onClick={clearVideo}
                    aria-label="Remove video"
                    style={{
                      position: 'absolute',
                      top: 6,
                      right: 6,
                      width: 26,
                      height: 26,
                      borderRadius: '50%',
                      border: 'none',
                      background: 'rgba(15, 23, 42, 0.8)',
                      color: '#FFFFFF',
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <X size={14} />
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Composer Toolbar: Photo, Video, Link & Submit */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.65rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap', flex: 1 }}>
              <input ref={imageInputRef} type="file" accept="image/*" style={{ display: 'none' }} onChange={handlePickImage} />
              <input ref={videoInputRef} type="file" accept="video/*" style={{ display: 'none' }} onChange={handlePickVideo} />

              <button
                type="button"
                onClick={() => imageInputRef.current?.click()}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 5,
                  padding: '0.45rem 0.75rem',
                  borderRadius: '8px',
                  border: '1px solid #D1D5DB',
                  background: imageFile ? '#ECFDF5' : '#F8FAFC',
                  color: imageFile ? '#065F46' : '#334155',
                  fontSize: '0.8rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                <ImageIcon size={15} /> {imageFile ? 'Change Photo' : 'Photo'}
              </button>

              <button
                type="button"
                onClick={() => videoInputRef.current?.click()}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 5,
                  padding: '0.45rem 0.75rem',
                  borderRadius: '8px',
                  border: '1px solid #D1D5DB',
                  background: videoFile ? '#EFF6FF' : '#F8FAFC',
                  color: videoFile ? '#1D4ED8' : '#334155',
                  fontSize: '0.8rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                <Video size={15} /> {videoFile ? 'Change Video' : 'Video'}
              </button>

              <div style={{ position: 'relative', flex: 1, minWidth: '170px', maxWidth: '280px' }}>
                <Link2
                  size={14}
                  color="#6B7280"
                  style={{ position: 'absolute', left: 9, top: '50%', transform: 'translateY(-50%)' }}
                />
                <input
                  type="url"
                  placeholder="Optional link (https://...)"
                  value={linkUrl}
                  onChange={(e) => setLinkUrl(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '0.43rem 0.65rem 0.43rem 1.8rem',
                    borderRadius: '8px',
                    border: '1px solid #D1D5DB',
                    fontSize: '0.78rem',
                  }}
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={posting || !canPost}
              style={{
                background: '#1B4332',
                color: '#FFFFFF',
                border: 'none',
                borderRadius: '10px',
                padding: '0.58rem 1.15rem',
                fontSize: '0.84rem',
                fontWeight: 700,
                cursor: posting || !canPost ? 'not-allowed' : 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                opacity: posting || !canPost ? 0.6 : 1,
              }}
            >
              <Send size={15} /> {posting ? 'Posting...' : 'Post'}
            </button>
          </div>
        </form>
      )}

      {/* Posts Feed */}
      {loading ? (
        <div style={{ padding: '3rem 1rem', textAlign: 'center', color: '#6B7280' }}>
          Loading Home...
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
          <div style={{ fontWeight: 700, color: '#334155' }}>No posts yet</div>
          <div style={{ fontSize: '0.83rem', marginTop: 4 }}>
            Notices from your coach and your own updates, photos, and videos will appear right here.
          </div>
        </div>
      ) : (
        posts.map((post) => {
          const badge = getCatBadge(post.category);
          const isAdminAuthor = post.authorRole === 'admin' || post.authorRole === 'faculty';
          const canDelete =
            !post.isBroadcast &&
            post.authorUserId &&
            (post.authorUserId === currentUser._id || post.authorUserId === currentUser.id);
          const resolvedImage = resolveMediaUrl(post.imageUrl);
          const resolvedVideo = resolveMediaUrl(post.videoUrl);

          return (
            <div
              key={post._id}
              style={{
                background: '#FFFFFF',
                borderRadius: '16px',
                border: post.pinned ? '2px solid #F59E0B' : '1px solid #E5E7EB',
                padding: '1.15rem 1.3rem',
                boxShadow: '0 2px 8px rgba(15, 23, 42, 0.03)',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.75rem', marginBottom: '0.55rem' }}>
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
                      <span style={{ fontWeight: 800, fontSize: '0.92rem', color: '#111827' }}>
                        {post.authorName}
                      </span>
                      {post.authorTitle && (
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
                      )}
                      {!isAdminAuthor && (
                        <span
                          style={{
                            fontSize: '0.68rem',
                            fontWeight: 700,
                            padding: '2px 7px',
                            borderRadius: '999px',
                            background: '#E0F2FE',
                            color: '#0369A1',
                          }}
                        >
                          You
                        </span>
                      )}
                      <span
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
                          Announcement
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

                {canDelete && (
                  <button
                    type="button"
                    onClick={() => handleDelete(post._id)}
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
                )}
              </div>

              {post.title && (
                <h4 style={{ margin: '0 0 0.35rem', fontSize: '1rem', fontWeight: 800, color: '#111827' }}>
                  {post.title}
                </h4>
              )}

              {post.content && (
                <p style={{ margin: 0, fontSize: '0.9rem', color: '#374151', whiteSpace: 'pre-wrap', lineHeight: 1.55 }}>
                  {post.content}
                </p>
              )}

              {/* Uploaded Photo */}
              {resolvedImage && (
                <div style={{ marginTop: '0.75rem' }}>
                  <a href={resolvedImage} target="_blank" rel="noopener noreferrer">
                    <img
                      src={resolvedImage}
                      alt={post.title || 'Attached photo'}
                      loading="lazy"
                      decoding="async"
                      style={{
                        maxWidth: '100%',
                        maxHeight: '420px',
                        borderRadius: '12px',
                        border: '1px solid #E5E7EB',
                        objectFit: 'contain',
                        display: 'block',
                      }}
                    />
                  </a>
                </div>
              )}

              {/* Uploaded Video */}
              {resolvedVideo && (
                <div style={{ marginTop: '0.75rem' }}>
                  {post.videoType === 'youtube' || post.videoType === 'vimeo' ? (
                    <PupaVideoPlayer videoUrl={resolvedVideo} />
                  ) : (
                    <video
                      src={resolvedVideo}
                      poster={post.videoThumbnailUrl ? resolveMediaUrl(post.videoThumbnailUrl) : undefined}
                      controls
                      preload="none"
                      playsInline
                      style={{
                        width: '100%',
                        maxHeight: '420px',
                        borderRadius: '12px',
                        background: '#000',
                        border: '1px solid #E5E7EB',
                      }}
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
                    fontSize: '0.82rem',
                    fontWeight: 600,
                    color: '#2563EB',
                    textDecoration: 'none',
                  }}
                >
                  <ExternalLink size={14} /> {post.linkUrl}
                </a>
              )}

              {/* Replies / Comments */}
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
                          fontSize: '0.83rem',
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 2 }}>
                          <strong style={{ color: '#111827' }}>{c.authorName}</strong>
                          {(c.authorTitle || c.authorRole === 'employee') && (
                            <span style={{ fontSize: '0.68rem', color: '#64748B', fontWeight: 600 }}>
                              {c.authorRole === 'employee' ? 'You' : c.authorTitle}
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
                        handleComment(post._id);
                      }
                    }}
                    style={{
                      flex: 1,
                      padding: '0.48rem 0.75rem',
                      borderRadius: '8px',
                      border: '1px solid #D1D5DB',
                      fontSize: '0.83rem',
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => handleComment(post._id)}
                    disabled={commentingId === post._id || !(commentInputs[post._id] || '').trim()}
                    style={{
                      padding: '0.48rem 0.9rem',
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
  );
}
