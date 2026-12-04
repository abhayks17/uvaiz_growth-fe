import React, { useState, useEffect, useRef, useMemo } from 'react';
import { Play, Pause, Volume2, VolumeX, FastForward, RotateCcw, ExternalLink, Film } from 'lucide-react';

/**
 * Helper to parse video URLs, inject Cloudinary optimization transformations, and generate poster thumbnails
 */
export const optimizeCloudinaryUrl = (url, maxWidth = 1080) => {
  if (!url || typeof url !== 'string' || !url.includes('cloudinary.com')) return url;
  if (url.includes('q_auto') && url.includes('f_auto')) return url;

  const uploadIdx = url.indexOf('/video/upload/');
  if (uploadIdx === -1) return url;

  const prefix = url.substring(0, uploadIdx + '/video/upload/'.length);
  const suffix = url.substring(uploadIdx + '/video/upload/'.length);
  return `${prefix}q_auto,f_auto,w_${maxWidth},c_limit/${suffix}`;
};

export const getCloudinaryPosterUrl = (url, maxWidth = 720) => {
  if (!url || typeof url !== 'string' || !url.includes('cloudinary.com')) return '';
  const uploadIdx = url.indexOf('/video/upload/');
  if (uploadIdx === -1) return '';

  const prefix = url.substring(0, uploadIdx + '/video/upload/'.length);
  let suffix = url.substring(uploadIdx + '/video/upload/'.length);
  suffix = suffix.replace(/\.(mp4|webm|mov|m4v|mkv|avi)(\?.*)?$/i, '.jpg');

  return `${prefix}so_1,q_auto,f_auto,w_${maxWidth},c_limit/${suffix}`;
};

export const parseVideoUrl = (url) => {
  if (!url || typeof url !== 'string') return null;
  const cleanUrl = url.trim();

  // YouTube
  const ytMatch = cleanUrl.match(
    /(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|watch\?v=|watch\?.+&v=|shorts\/))([\w-]{11})/i
  );
  if (ytMatch && ytMatch[1]) {
    return {
      type: 'youtube',
      embedUrl: `https://www.youtube-nocookie.com/embed/${ytMatch[1]}?autoplay=1&rel=0&modestbranding=1`,
      videoId: ytMatch[1],
      url: cleanUrl,
    };
  }

  // Vimeo
  const vimeoMatch = cleanUrl.match(/vimeo\.com\/(?:channels\/(?:\w+\/)?|groups\/([^\/]*)\/videos\/|album\/(\d+)\/video\/|video\/|)(\d+)/i);
  if (vimeoMatch && vimeoMatch[3]) {
    return {
      type: 'vimeo',
      embedUrl: `https://player.vimeo.com/video/${vimeoMatch[3]}?autoplay=1`,
      videoId: vimeoMatch[3],
      url: cleanUrl,
    };
  }

  // Loom
  const loomMatch = cleanUrl.match(/loom\.com\/(?:share|embed)\/([a-zA-Z0-9]+)/i);
  if (loomMatch && loomMatch[1]) {
    return {
      type: 'loom',
      embedUrl: `https://www.loom.com/embed/${loomMatch[1]}?autoplay=1`,
      videoId: loomMatch[1],
      url: cleanUrl,
    };
  }

  // Direct video file (Cloudinary video, mp4, webm, mov, etc.)
  const isDirectVideo =
    /\.(mp4|webm|ogg|mov|m4v)(\?.*)?$/i.test(cleanUrl) ||
    cleanUrl.includes('/video/upload/') ||
    (cleanUrl.includes('res.cloudinary.com') && cleanUrl.includes('/video/'));

  if (isDirectVideo) {
    const isCloudinary = cleanUrl.includes('cloudinary.com') && cleanUrl.includes('/video/upload/');
    const deliveryUrl = isCloudinary ? optimizeCloudinaryUrl(cleanUrl) : cleanUrl;
    const posterUrl = isCloudinary ? getCloudinaryPosterUrl(cleanUrl) : '';

    return {
      type: 'direct',
      embedUrl: null,
      url: deliveryUrl,
      rawUrl: cleanUrl,
      posterUrl,
    };
  }

  return {
    type: 'external',
    embedUrl: null,
    url: cleanUrl,
  };
};

export default function PupaVideoPlayer({ videoUrl, videoThumbnailUrl, videoType, title = 'Video attachment' }) {
  const parsed = useMemo(() => parseVideoUrl(videoUrl), [videoUrl]);
  const posterImage = videoThumbnailUrl || parsed?.posterUrl || '';

  const containerRef = useRef(null);
  const videoRef = useRef(null);

  const [isLoaded, setIsLoaded] = useState(false); // Lazy load: only set video src when in or near viewport
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(true); // Default muted so browser never blocks autoplay
  const [isPortrait, setIsPortrait] = useState(true); // Default portrait fit to avoid huge horizontal black void
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);

  // Progressive Video Delivery & Lazy Loading via IntersectionObserver:
  // 1. Only loads video stream when scrolled into near view (rootMargin: 120px)
  // 2. Autoplays muted only when visible (threshold: 0.5)
  // 3. Pauses immediately when scrolled away to prevent consuming bandwidth
  useEffect(() => {
    const container = containerRef.current;
    if (!container || parsed?.type !== 'direct') return;

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          const video = videoRef.current;
          if (!video) return;

          if (entry.isIntersecting) {
            // Lazy load video stream on demand
            if (!video.src || video.src === window.location.href) {
              video.src = parsed.url;
              video.load();
              setIsLoaded(true);
            }

            // Autoplay when sufficiently in viewport
            if (entry.intersectionRatio >= 0.45) {
              video.play().catch(() => {
                video.muted = true;
                setIsMuted(true);
                video.play().catch(() => {});
              });
              setIsPlaying(true);
            }
          } else {
            // Scrolled out of view -> pause video to stop download/render
            video.pause();
            setIsPlaying(false);
          }
        });
      },
      {
        threshold: [0, 0.45],
        rootMargin: '120px 0px',
      }
    );

    observer.observe(container);

    return () => {
      observer.disconnect();
      if (videoRef.current) {
        videoRef.current.pause();
      }
    };
  }, [parsed?.url, parsed?.type]);

  if (!videoUrl || !parsed) return null;

  // Embedded Video Providers (YouTube, Vimeo, Loom)
  if (parsed.type === 'youtube' || parsed.type === 'vimeo' || parsed.type === 'loom') {
    return (
      <div
        className="pupa-video-embed-container"
        style={{
          position: 'relative',
          width: '100%',
          paddingBottom: '56.25%', // 16:9
          height: 0,
          borderRadius: '12px',
          overflow: 'hidden',
          background: '#0B0F19',
          boxShadow: '0 4px 14px rgba(0,0,0,0.12)',
          marginBottom: '10px',
        }}
      >
        <iframe
          src={parsed.embedUrl}
          title={title}
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          allowFullScreen
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            width: '100%',
            height: '100%',
            border: 'none',
          }}
        />
      </div>
    );
  }

  // Direct HTML5 feed video (LinkedIn/Instagram feed style: no clunky player details, edge-to-edge portrait fit)
  if (parsed.type === 'direct' || videoType === 'upload') {
    const togglePlay = (e) => {
      e?.stopPropagation();
      const video = videoRef.current;
      if (!video) return;

      if (video.paused) {
        video.play().catch(() => {});
        setIsPlaying(true);
      } else {
        video.pause();
        setIsPlaying(false);
      }
    };

    const toggleSound = (e) => {
      e?.stopPropagation();
      const video = videoRef.current;
      if (!video) return;

      const nextMuted = !video.muted;
      video.muted = nextMuted;
      setIsMuted(nextMuted);
      if (video.paused) {
        video.play().catch(() => {});
        setIsPlaying(true);
      }
    };

    // Skip video option (+10 seconds or -10 seconds)
    const handleSkip = (seconds, e) => {
      e?.stopPropagation();
      const video = videoRef.current;
      if (!video) return;

      const cur = isFinite(video.currentTime) ? video.currentTime : 0;
      const maxDur = isFinite(video.duration) && video.duration > 0 ? video.duration : Infinity;
      const target = Math.max(0, Math.min(maxDur, cur + seconds));
      if (isFinite(target)) {
        video.currentTime = target;
        setCurrentTime(target);
      }
    };

    // Seek along progress line (guarded against non-finite values)
    const handleSeek = (e) => {
      e?.stopPropagation();
      const video = videoRef.current;
      if (!video || !isFinite(video.duration) || video.duration <= 0) return;
      const rect = e.currentTarget.getBoundingClientRect();
      const clickX = e.clientX - rect.left;
      const pct = Math.max(0, Math.min(1, clickX / rect.width));
      const targetTime = pct * video.duration;
      if (isFinite(targetTime)) {
        video.currentTime = targetTime;
        setCurrentTime(targetTime);
      }
    };

    const progressPct = isFinite(duration) && duration > 0 ? Math.min(100, Math.max(0, (currentTime / duration) * 100)) : 0;

    return (
      <div
        style={{
          width: '100%',
          display: 'flex',
          justifyContent: 'center',
          marginBottom: '12px',
        }}
      >
        <div
          ref={containerRef}
          className="pupa-feed-video-card"
          onClick={togglePlay}
          style={{
            position: 'relative',
            width: '100%',
            maxWidth: isPortrait ? '440px' : '100%',
            borderRadius: '14px',
            overflow: 'hidden',
            background: '#0B0F19',
            boxShadow: '0 4px 18px rgba(0, 0, 0, 0.18)',
            cursor: 'pointer',
            userSelect: 'none',
          }}
        >
          <video
            ref={videoRef}
            poster={posterImage || undefined}
            muted={isMuted}
            loop
            playsInline
            preload="none"
            onLoadedMetadata={(e) => {
              const { videoWidth, videoHeight, duration: d } = e.currentTarget;
              if (videoWidth && videoHeight) {
                setIsPortrait(videoHeight >= videoWidth);
              }
              if (isFinite(d)) {
                setDuration(d);
              }
            }}
            onTimeUpdate={() => {
              if (videoRef.current && isFinite(videoRef.current.currentTime)) {
                setCurrentTime(videoRef.current.currentTime);
              }
            }}
            onPlay={() => setIsPlaying(true)}
            onPause={() => setIsPlaying(false)}
            style={{
              width: '100%',
              height: 'auto',
              maxHeight: isPortrait ? '560px' : '480px',
              objectFit: isPortrait ? 'cover' : 'contain',
              display: 'block',
              backgroundColor: '#0B0F19',
            }}
          >
            Your browser does not support video playback.
          </video>

          {/* Top-Right: Sound Toggle Button (Tap for sound / Sound On) */}
          <div
            onClick={toggleSound}
            style={{
              position: 'absolute',
              top: '12px',
              right: '12px',
              zIndex: 4,
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '6px 12px',
              borderRadius: '999px',
              background: isMuted ? 'rgba(15, 23, 42, 0.85)' : 'rgba(16, 185, 129, 0.9)',
              color: '#FFFFFF',
              fontSize: '0.74rem',
              fontWeight: 700,
              cursor: 'pointer',
              backdropFilter: 'blur(8px)',
              boxShadow: '0 2px 8px rgba(0,0,0,0.3)',
              border: isMuted ? '1px solid rgba(255,255,255,0.2)' : '1px solid rgba(255,255,255,0.35)',
              transition: 'all 0.15s ease',
            }}
            title={isMuted ? 'Click to enable audio' : 'Audio on (Click to mute)'}
          >
            {isMuted ? (
              <>
                <VolumeX size={14} color="#FCA5A5" />
                <span>Tap for sound</span>
              </>
            ) : (
              <>
                <Volume2 size={14} color="#FFFFFF" />
                <span>Sound On</span>
              </>
            )}
          </div>

          {/* Top-Left: Skip Video Option (Quick 10s Forward) */}
          <div
            style={{
              position: 'absolute',
              top: '12px',
              left: '12px',
              zIndex: 4,
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
            }}
          >
            <button
              type="button"
              onClick={(e) => handleSkip(10, e)}
              title="Skip 10 seconds ahead"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
                padding: '5px 11px',
                borderRadius: '999px',
                background: 'rgba(15, 23, 42, 0.8)',
                color: '#FFFFFF',
                fontSize: '0.73rem',
                fontWeight: 700,
                border: '1px solid rgba(255, 255, 255, 0.25)',
                backdropFilter: 'blur(8px)',
                cursor: 'pointer',
                boxShadow: '0 2px 8px rgba(0,0,0,0.25)',
                transition: 'background 0.15s ease',
              }}
              onMouseEnter={(e) => (e.currentTarget.style.background = 'rgba(30, 41, 59, 0.95)')}
              onMouseLeave={(e) => (e.currentTarget.style.background = 'rgba(15, 23, 42, 0.8)')}
            >
              <FastForward size={13} fill="#FFFFFF" />
              <span>Skip 10s</span>
            </button>
          </div>

          {/* Center Play Button Overlay (Visible only when paused) */}
          {!isPlaying && (
            <div
              style={{
                position: 'absolute',
                top: '50%',
                left: '50%',
                transform: 'translate(-50%, -50%)',
                width: '56px',
                height: '56px',
                borderRadius: '50%',
                background: 'rgba(15, 23, 42, 0.8)',
                backdropFilter: 'blur(8px)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#FFFFFF',
                boxShadow: '0 4px 16px rgba(0,0,0,0.3)',
                border: '1.5px solid rgba(255, 255, 255, 0.3)',
                zIndex: 3,
              }}
            >
              <Play size={26} fill="#FFFFFF" style={{ marginLeft: '3px' }} />
            </div>
          )}

          {/* Sleek Thin Bottom Progress Line (No text/detail clutter, click to seek/skip) */}
          <div
            onClick={handleSeek}
            title="Click to jump through video"
            style={{
              position: 'absolute',
              bottom: 0,
              left: 0,
              right: 0,
              height: '5px',
              background: 'rgba(255, 255, 255, 0.25)',
              cursor: 'pointer',
              zIndex: 4,
            }}
          >
            <div
              style={{
                width: `${progressPct}%`,
                height: '100%',
                background: '#10B981',
                transition: 'width 0.15s linear',
              }}
            />
          </div>
        </div>
      </div>
    );
  }

  // Fallback for general external video link
  return (
    <div
      style={{
        borderRadius: '12px',
        background: '#F8FAFC',
        border: '1px solid #CBD5E1',
        padding: '0.9rem 1.1rem',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '0.75rem',
        marginBottom: '10px',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
        <div
          style={{
            width: '36px',
            height: '36px',
            borderRadius: '8px',
            background: '#EEF2FF',
            color: '#4F46E5',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
          }}
        >
          <Film size={18} />
        </div>
        <div style={{ minWidth: 0 }}>
          <div style={{ fontSize: '0.86rem', fontWeight: 700, color: '#1E293B', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {title || 'Watch Video Link'}
          </div>
          <div style={{ fontSize: '0.75rem', color: '#64748B', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {parsed.url}
          </div>
        </div>
      </div>
      <a
        href={parsed.url}
        target="_blank"
        rel="noopener noreferrer"
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: '4px',
          background: '#4F46E5',
          color: '#FFFFFF',
          padding: '6px 12px',
          borderRadius: '7px',
          fontSize: '0.78rem',
          fontWeight: 700,
          textDecoration: 'none',
          flexShrink: 0,
        }}
      >
        <span>Open Video</span>
        <ExternalLink size={13} />
      </a>
    </div>
  );
}
