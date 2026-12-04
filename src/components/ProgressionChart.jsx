import React from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import { wheelOfLifeDimensions } from '../data/qns.js';
import { Sparkles } from 'lucide-react';

const DEFAULT_COLORS = [
  '#0284c7',
  '#10b981',
  '#8b5cf6',
  '#f59e0b',
  '#ec4899',
  '#14b8a6',
  '#6366f1',
  '#ef4444',
];

export default function ProgressionChart({
  preDimensions,
  midDimensions,
  postDimensions,
  preSubmission,
  midSubmission,
  postSubmission,
  series = null, // optional [{ key, name, color, dimensions }]
  hideMid = false,
}) {
  const [isMobile, setIsMobile] = React.useState(
    typeof window !== 'undefined' ? window.innerWidth < 640 : false
  );

  React.useEffect(() => {
    const handleResize = () => {
      setIsMobile(window.innerWidth < 640);
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const customSeries = Array.isArray(series) && series.length > 0
    ? series.filter((s) => s && s.dimensions)
    : null;

  const pre = preDimensions || preSubmission?.dimensionScores || preSubmission?.dimensions || null;
  const mid = hideMid ? null : (midDimensions || midSubmission?.dimensionScores || midSubmission?.dimensions || null);
  const post = postDimensions || postSubmission?.dimensionScores || postSubmission?.dimensions || null;

  const activeBars = customSeries
    ? customSeries.map((s, idx) => ({
        key: s.key || `s_${idx}`,
        name: s.name || s.label || `Series ${idx + 1}`,
        color: s.color || DEFAULT_COLORS[idx % DEFAULT_COLORS.length],
        dimensions: s.dimensions,
      }))
    : [
        ...(pre ? [{ key: 'Pre', name: 'Pre-Assessment', color: '#0284c7', dimensions: pre }] : []),
        ...(mid ? [{ key: 'Mid', name: 'Mid-Assessment', color: '#d97706', dimensions: mid }] : []),
        ...(post ? [{ key: 'Post', name: 'Post-Assessment', color: '#10b981', dimensions: post }] : []),
      ];

  const hasAnyData = activeBars.length > 0;
  const dimensionKeys = Object.keys(wheelOfLifeDimensions);

  const data = dimensionKeys.map((key) => {
    const dim = wheelOfLifeDimensions[key];
    const row = {
      name: dim.shortName || dim.name,
      fullName: dim.name,
    };
    activeBars.forEach((b) => {
      row[b.key] = Number(b.dimensions?.[key] || 0);
    });
    return row;
  });

  return (
    <div style={{ width: '100%', minWidth: 0, maxWidth: '100%', boxSizing: 'border-box' }}>
      {!hasAnyData ? (
        <div
          style={{
            height: 340,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            background: '#F9FAFB',
            borderRadius: '12px',
            border: '1px dashed #D1D5DB',
            padding: '2rem',
            textAlign: 'center',
            color: '#6B7280',
          }}
        >
          <Sparkles size={36} color="#9CA3AF" style={{ marginBottom: '0.75rem' }} />
          <div style={{ fontWeight: 700, fontSize: '0.95rem', color: '#374151', marginBottom: '0.35rem' }}>
            No Assessment Completed Yet
          </div>
          <p style={{ fontSize: '0.82rem', margin: 0, maxWidth: '340px', color: '#6B7280' }}>
            Complete your assessment to view your progression trajectory deltas across the 8 dimensions.
          </p>
        </div>
      ) : (
        <>
          {isMobile && (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                fontSize: '0.72rem',
                color: '#475569',
                marginBottom: '0.5rem',
                background: '#F8FAFC',
                padding: '5px 10px',
                borderRadius: '6px',
                border: '1px solid #E2E8F0',
              }}
            >
              <span>↔ <strong>Swipe / Scroll horizontally</strong> to inspect all 8 dimensions</span>
              <span style={{ fontSize: '0.65rem', fontWeight: 800, background: '#E2E8F0', padding: '2px 6px', borderRadius: '4px', color: '#334155' }}>
                Scrollable
              </span>
            </div>
          )}
          <div
            style={{
              width: '100%',
              maxWidth: '100%',
              overflowX: 'auto',
              WebkitOverflowScrolling: 'touch',
              minWidth: 0,
              boxSizing: 'border-box',
              paddingBottom: '6px',
            }}
          >
            <div style={{ minWidth: isMobile ? 540 : '100%', width: isMobile ? 540 : '100%', height: 340 }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data} margin={{ top: 20, right: 20, left: -15, bottom: 20 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F3F4F6" />
                  <XAxis dataKey="name" tick={{ fill: '#4B5563', fontSize: isMobile ? 11 : 12, fontWeight: 600 }} />
                  <YAxis domain={[0, 10]} ticks={[0, 2, 4, 6, 8, 10]} tick={{ fill: '#9CA3AF', fontSize: 11 }} />
                  <Tooltip
                    formatter={(val, name) => [`${val} / 10`, name]}
                    labelFormatter={(label, items) => {
                      if (items && items[0]) {
                        return items[0].payload.fullName;
                      }
                      return label;
                    }}
                    contentStyle={{
                      background: '#FFFFFF',
                      border: '1px solid #E5E7EB',
                      borderRadius: '10px',
                      boxShadow: '0 8px 20px -4px rgba(0,0,0,0.1)',
                    }}
                  />
                  <Legend wrapperStyle={{ paddingTop: 10 }} />

                  {activeBars.map((b) => (
                    <Bar key={b.key} dataKey={b.key} fill={b.color} radius={[4, 4, 0, 0]} name={b.name} />
                  ))}
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
