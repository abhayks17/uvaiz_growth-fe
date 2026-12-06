import React from 'react';

export function SkeletonBox({
  width = '64px',
  height = '34px',
  radius = '8px',
  variant = 'light',
  light = false,
}) {
  const isDarkCard = variant === 'dark' || light;
  return (
    <span
      className={isDarkCard ? 'donezo-skeleton-bar-light' : 'donezo-skeleton-bar'}
      style={{
        width: typeof width === 'number' ? `${width}px` : width,
        height: typeof height === 'number' ? `${height}px` : height,
        borderRadius: typeof radius === 'number' ? `${radius}px` : radius,
        verticalAlign: 'middle',
      }}
      aria-label="Loading..."
    />
  );
}

export function MetricValueSkeleton({ light = false, width = 64, height = 34 }) {
  return <SkeletonBox width={width} height={height} light={light} />;
}

export function AdminLoader({
  label,
  message,
  subtext = '',
  compact = false,
  minHeight,
}) {
  const text = label || message || 'Loading data...';
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: compact ? '0.5rem' : '0.7rem',
        padding: compact ? '1.5rem 1rem' : '3rem 1.5rem',
        minHeight: minHeight || undefined,
        textAlign: 'center',
        color: '#4B5563',
      }}
      role="status"
      aria-live="polite"
    >
      <div className={`donezo-spinner ${compact ? 'donezo-spinner-sm' : ''}`} />
      <div style={{ fontSize: compact ? '0.84rem' : '0.92rem', fontWeight: 700, color: '#1B4332' }}>
        {text}
      </div>
      {subtext && (
        <div style={{ fontSize: '0.78rem', color: '#6B7280' }}>{subtext}</div>
      )}
    </div>
  );
}

export function AdminTableLoader({ colSpan = 6, message = 'Loading records...', subtext = '' }) {
  return (
    <tr>
      <td colSpan={colSpan} style={{ padding: 0 }}>
        <AdminLoader message={message} subtext={subtext} />
      </td>
    </tr>
  );
}

export default AdminLoader;
