import React, { useState, useEffect, useMemo } from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import { Calendar, TrendingUp, Layers, Sparkles, ArrowRight } from 'lucide-react';
import WheelOfLifeChart from './WheelOfLifeChart';
import ProgressionChart from './ProgressionChart';
import { wheelOfLifeDimensions } from '../data/qns.js';

const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTH_LONG = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const SERIES_PALETTE = [
  '#0284c7',
  '#10b981',
  '#8b5cf6',
  '#f59e0b',
  '#ec4899',
  '#14b8a6',
  '#6366f1',
  '#ef4444',
];

export function formatMonthShort(monthKey) {
  if (!monthKey || !/^\d{4}-\d{2}$/.test(monthKey)) return monthKey || '';
  const [y, m] = monthKey.split('-');
  const idx = parseInt(m, 10) - 1;
  return `${MONTH_SHORT[idx] || m} ${y}`;
}

export function formatMonthLong(monthKey) {
  if (!monthKey || !/^\d{4}-\d{2}$/.test(monthKey)) return monthKey || '';
  const [y, m] = monthKey.split('-');
  const idx = parseInt(m, 10) - 1;
  return `${MONTH_LONG[idx] || m} ${y}`;
}

const getSubDims = (sub) => sub?.dimensionScores || sub?.dimensions || null;

const computeAvg = (dims) => {
  if (!dims) return 0;
  const keys = Object.keys(wheelOfLifeDimensions);
  const vals = keys.map((k) => Number(dims[k] ?? 0));
  if (vals.length === 0) return 0;
  return Number((vals.reduce((a, b) => a + b, 0) / vals.length).toFixed(1));
};

export default function MonthlyWheelComparisonPanel({
  monthlySubmissions = {},
  allSubmissions = [],
  defaultMonth = '',
  compact = false,
}) {
  // Normalize submissions into a clean month map { "YYYY-MM": { pre, post } }
  const normalizedMonthly = useMemo(() => {
    const map = {};
    Object.entries(monthlySubmissions || {}).forEach(([m, obj]) => {
      if (!m) return;
      map[m] = { pre: obj?.pre || null, post: obj?.post || null };
    });
    (allSubmissions || []).forEach((sub) => {
      if (!sub || (sub.phase !== 'pre' && sub.phase !== 'post')) return;
      const m = sub.month || (sub.submittedAt ? new Date(sub.submittedAt).toISOString().slice(0, 7) : '');
      if (!m) return;
      if (!map[m]) map[m] = { pre: null, post: null };
      if (!map[m][sub.phase]) map[m][sub.phase] = sub;
    });
    return map;
  }, [monthlySubmissions, allSubmissions]);

  // All months that have at least 1 submission, sorted ascending (chronological)
  const monthsWithDataAsc = useMemo(() => {
    return Object.keys(normalizedMonthly)
      .filter((m) => normalizedMonthly[m]?.pre || normalizedMonthly[m]?.post)
      .sort();
  }, [normalizedMonthly]);

  const monthsWithDataDesc = useMemo(() => [...monthsWithDataAsc].reverse(), [monthsWithDataAsc]);

  // All submitted tests flattened chronologically
  const chronologicalTests = useMemo(() => {
    const list = [];
    monthsWithDataAsc.forEach((m) => {
      const mObj = normalizedMonthly[m];
      if (mObj?.pre) {
        list.push({
          id: `${m}::pre`,
          month: m,
          phase: 'pre',
          label: `${formatMonthShort(m)} Pre`,
          shortLabel: `${formatMonthShort(m)} Pre`,
          sub: mObj.pre,
          dimensions: getSubDims(mObj.pre),
          avg: mObj.pre.totalAverage ?? computeAvg(getSubDims(mObj.pre)),
        });
      }
      if (mObj?.post) {
        list.push({
          id: `${m}::post`,
          month: m,
          phase: 'post',
          label: `${formatMonthShort(m)} Post`,
          shortLabel: `${formatMonthShort(m)} Post`,
          sub: mObj.post,
          dimensions: getSubDims(mObj.post),
          avg: mObj.post.totalAverage ?? computeAvg(getSubDims(mObj.post)),
        });
      }
    });
    return list;
  }, [monthsWithDataAsc, normalizedMonthly]);

  // Comparison mode: 'specific_month' (Pre vs Post of 1 month) | 'month_wise' (Cross-month)
  const [compareMode, setCompareMode] = useState('specific_month');
  // Chart visual: 'radar' | 'progression' | 'trend'
  const [chartView, setChartView] = useState('radar');
  // Selected month for 'specific_month' mode
  const [selectedMonth, setSelectedMonth] = useState(defaultMonth || monthsWithDataDesc[0] || '');
  // Sub-filter for 'month_wise' mode: 'latest' | 'post' | 'pre' | 'all_tests' | 'custom_pair'
  const [monthWiseFilter, setMonthWiseFilter] = useState('latest');
  // Custom pair IDs for 'custom_pair'
  const [pairAId, setPairAId] = useState('');
  const [pairBId, setPairBId] = useState('');

  // Keep selectedMonth valid when data loads or defaultMonth changes
  useEffect(() => {
    if (defaultMonth && normalizedMonthly[defaultMonth] && (normalizedMonthly[defaultMonth].pre || normalizedMonthly[defaultMonth].post)) {
      setSelectedMonth(defaultMonth);
    } else if (!selectedMonth || !monthsWithDataAsc.includes(selectedMonth)) {
      setSelectedMonth(monthsWithDataDesc[0] || defaultMonth || '');
    }
  }, [defaultMonth, monthsWithDataAsc, monthsWithDataDesc]);

  // Initialize custom pair selectors when tests are available
  useEffect(() => {
    if (chronologicalTests.length === 0) return;
    if (!pairAId || !chronologicalTests.some((t) => t.id === pairAId)) {
      setPairAId(chronologicalTests[0].id);
    }
    if (!pairBId || !chronologicalTests.some((t) => t.id === pairBId)) {
      setPairBId(chronologicalTests[chronologicalTests.length - 1].id);
    }
  }, [chronologicalTests, pairAId, pairBId]);

  // If switching away from month_wise while chartView is 'trend', revert to 'progression'
  useEffect(() => {
    if (compareMode === 'specific_month' && chartView === 'trend') {
      setChartView('progression');
    }
  }, [compareMode, chartView]);

  // Build active comparison series based on mode
  const comparisonSeries = useMemo(() => {
    if (compareMode === 'specific_month') {
      const mData = normalizedMonthly[selectedMonth] || { pre: null, post: null };
      const list = [];
      if (mData.pre) {
        list.push({
          key: `${selectedMonth}_pre`,
          label: `${formatMonthShort(selectedMonth)} Pre-Assessment`,
          shortLabel: 'Pre',
          name: `${formatMonthShort(selectedMonth)} Pre`,
          color: '#0284c7',
          dimensions: getSubDims(mData.pre),
          avg: mData.pre.totalAverage ?? computeAvg(getSubDims(mData.pre)),
        });
      }
      if (mData.post) {
        list.push({
          key: `${selectedMonth}_post`,
          label: `${formatMonthShort(selectedMonth)} Post-Assessment`,
          shortLabel: 'Post',
          name: `${formatMonthShort(selectedMonth)} Post`,
          color: '#10b981',
          dimensions: getSubDims(mData.post),
          avg: mData.post.totalAverage ?? computeAvg(getSubDims(mData.post)),
        });
      }
      return list;
    }

    // Month-wise mode
    if (monthWiseFilter === 'custom_pair') {
      const tA = chronologicalTests.find((t) => t.id === pairAId);
      const tB = chronologicalTests.find((t) => t.id === pairBId);
      const list = [];
      if (tA) {
        list.push({
          key: `pairA_${tA.id}`,
          label: tA.label,
          shortLabel: tA.shortLabel,
          name: tA.label,
          color: '#0284c7',
          dimensions: tA.dimensions,
          avg: tA.avg,
        });
      }
      if (tB && tB.id !== tA?.id) {
        list.push({
          key: `pairB_${tB.id}`,
          label: tB.label,
          shortLabel: tB.shortLabel,
          name: tB.label,
          color: '#10b981',
          dimensions: tB.dimensions,
          avg: tB.avg,
        });
      }
      return list;
    }

    if (monthWiseFilter === 'all_tests') {
      return chronologicalTests.map((t, idx) => ({
        key: t.id,
        label: t.label,
        shortLabel: t.shortLabel,
        name: t.label,
        color: SERIES_PALETTE[idx % SERIES_PALETTE.length],
        dimensions: t.dimensions,
        avg: t.avg,
      }));
    }

    if (monthWiseFilter === 'pre') {
      return monthsWithDataAsc
        .filter((m) => normalizedMonthly[m]?.pre)
        .map((m, idx) => {
          const sub = normalizedMonthly[m].pre;
          const dims = getSubDims(sub);
          return {
            key: `${m}_pre`,
            label: `${formatMonthShort(m)} Pre`,
            shortLabel: `${formatMonthShort(m)}`,
            name: `${formatMonthShort(m)} (Pre)`,
            color: SERIES_PALETTE[idx % SERIES_PALETTE.length],
            dimensions: dims,
            avg: sub.totalAverage ?? computeAvg(dims),
          };
        });
    }

    if (monthWiseFilter === 'post') {
      return monthsWithDataAsc
        .filter((m) => normalizedMonthly[m]?.post)
        .map((m, idx) => {
          const sub = normalizedMonthly[m].post;
          const dims = getSubDims(sub);
          return {
            key: `${m}_post`,
            label: `${formatMonthShort(m)} Post`,
            shortLabel: `${formatMonthShort(m)}`,
            name: `${formatMonthShort(m)} (Post)`,
            color: SERIES_PALETTE[idx % SERIES_PALETTE.length],
            dimensions: dims,
            avg: sub.totalAverage ?? computeAvg(dims),
          };
        });
    }

    // 'latest': use Post if available for that month, otherwise Pre
    return monthsWithDataAsc.map((m, idx) => {
      const mObj = normalizedMonthly[m];
      const usePost = Boolean(mObj?.post);
      const sub = usePost ? mObj.post : mObj.pre;
      const dims = getSubDims(sub);
      const phaseTag = usePost ? 'Post' : 'Pre';
      return {
        key: `${m}_latest`,
        label: `${formatMonthShort(m)} (${phaseTag})`,
        shortLabel: `${formatMonthShort(m)}`,
        name: `${formatMonthShort(m)} (${phaseTag})`,
        color: SERIES_PALETTE[idx % SERIES_PALETTE.length],
        dimensions: dims,
        avg: sub?.totalAverage ?? computeAvg(dims),
      };
    });
  }, [compareMode, selectedMonth, monthWiseFilter, pairAId, pairBId, normalizedMonthly, monthsWithDataAsc, chronologicalTests]);

  const trendData = useMemo(() => {
    return comparisonSeries.map((s) => ({
      name: s.name || s.label,
      average: Number(s.avg || 0),
    }));
  }, [comparisonSeries]);

  // Baseline vs Latest for delta breakdown
  const firstSeries = comparisonSeries[0] || null;
  const lastSeries = comparisonSeries.length > 1 ? comparisonSeries[comparisonSeries.length - 1] : null;

  if (monthsWithDataAsc.length === 0) {
    return (
      <div
        style={{
          padding: '2.5rem 1.5rem',
          textAlign: 'center',
          background: '#F8FAFC',
          borderRadius: '14px',
          border: '1px dashed #CBD5E1',
          color: '#64748B',
        }}
      >
        <Sparkles size={34} color="#94A3B8" style={{ marginBottom: '0.65rem' }} />
        <h4 style={{ margin: '0 0 0.3rem', fontSize: '1rem', fontWeight: 800, color: '#0F172A' }}>
          No Wheel of Life Submissions Yet
        </h4>
        <p style={{ margin: 0, fontSize: '0.84rem', maxWidth: '380px', marginInline: 'auto' }}>
          Complete a monthly Pre or Post assessment to view your Wheel of Life charts and month-wise comparisons.
        </p>
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: compact ? '1rem' : '1.25rem' }}>
      {/* ── Top Controls Bar: Comparison Mode + Visual Switcher ── */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '0.65rem',
          padding: '0.65rem 0.75rem',
          background: '#F8FAFC',
          border: '1px solid #E2E8F0',
          borderRadius: '12px',
          width: '100%',
          boxSizing: 'border-box',
        }}
      >
        {/* Mode Toggle: Specific Month (Test-Wise) vs Month-Wise */}
        <div style={{ display: 'flex', background: '#E2E8F0', padding: '3px', borderRadius: '10px', gap: '3px', flexWrap: 'wrap', maxWidth: '100%' }}>
          <button
            type="button"
            onClick={() => setCompareMode('specific_month')}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '5px',
              border: 'none',
              padding: '6px 10px',
              borderRadius: '8px',
              fontSize: '0.76rem',
              fontWeight: 700,
              cursor: 'pointer',
              background: compareMode === 'specific_month' ? '#1B4332' : 'transparent',
              color: compareMode === 'specific_month' ? '#FFFFFF' : '#475569',
              transition: 'all 0.15s ease',
              flex: '1 1 auto',
              whiteSpace: 'nowrap',
            }}
          >
            <Calendar size={13} />
            <span>Specific Month</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setCompareMode('month_wise');
              if (chartView === 'radar') setChartView('progression');
            }}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '5px',
              border: 'none',
              padding: '6px 10px',
              borderRadius: '8px',
              fontSize: '0.76rem',
              fontWeight: 700,
              cursor: 'pointer',
              background: compareMode === 'month_wise' ? '#1B4332' : 'transparent',
              color: compareMode === 'month_wise' ? '#FFFFFF' : '#475569',
              transition: 'all 0.15s ease',
              flex: '1 1 auto',
              whiteSpace: 'nowrap',
            }}
          >
            <TrendingUp size={13} />
            <span>Month-Wise</span>
          </button>
        </div>

        {/* Visual Switcher */}
        <div style={{ display: 'flex', background: '#FFFFFF', border: '1px solid #E2E8F0', padding: '3px', borderRadius: '10px', gap: '3px', flexWrap: 'wrap', maxWidth: '100%' }}>
          <button
            type="button"
            onClick={() => setChartView('radar')}
            style={{
              border: 'none',
              padding: '5px 11px',
              borderRadius: '7px',
              fontSize: '0.78rem',
              fontWeight: 700,
              cursor: 'pointer',
              background: chartView === 'radar' ? '#ECFDF5' : 'transparent',
              color: chartView === 'radar' ? '#047857' : '#64748B',
            }}
          >
            Wheel View
          </button>
          <button
            type="button"
            onClick={() => setChartView('progression')}
            style={{
              border: 'none',
              padding: '5px 11px',
              borderRadius: '7px',
              fontSize: '0.78rem',
              fontWeight: 700,
              cursor: 'pointer',
              background: chartView === 'progression' ? '#ECFDF5' : 'transparent',
              color: chartView === 'progression' ? '#047857' : '#64748B',
            }}
          >
            Bar Comparison
          </button>
          {compareMode === 'month_wise' && (
            <button
              type="button"
              onClick={() => setChartView('trend')}
              style={{
                border: 'none',
                padding: '5px 11px',
                borderRadius: '7px',
                fontSize: '0.78rem',
                fontWeight: 700,
                cursor: 'pointer',
                background: chartView === 'trend' ? '#ECFDF5' : 'transparent',
                color: chartView === 'trend' ? '#047857' : '#64748B',
              }}
            >
              Trend Line
            </button>
          )}
        </div>
      </div>

      {/* ── Secondary Filter Strip (Month Selector OR Month-Wise Sub-Filters) ── */}
      {compareMode === 'specific_month' ? (
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
          <span style={{ fontSize: '0.78rem', fontWeight: 700, color: '#475569', marginRight: '4px' }}>
            Select Month:
          </span>
          {monthsWithDataDesc.map((m) => {
            const mObj = normalizedMonthly[m] || {};
            const isActive = selectedMonth === m;
            return (
              <button
                key={m}
                type="button"
                onClick={() => setSelectedMonth(m)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '6px 12px',
                  borderRadius: '999px',
                  fontSize: '0.78rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                  border: isActive ? '1.5px solid #1B4332' : '1px solid #E2E8F0',
                  background: isActive ? '#E8F5E9' : '#FFFFFF',
                  color: isActive ? '#1B4332' : '#475569',
                }}
              >
                <span>{formatMonthShort(m)}</span>
                <span style={{ fontSize: '0.68rem', opacity: 0.85, fontWeight: 600 }}>
                  {mObj.pre && mObj.post ? 'Pre & Post' : mObj.pre ? 'Pre only' : 'Post only'}
                </span>
              </button>
            );
          })}
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
            <span style={{ fontSize: '0.78rem', fontWeight: 700, color: '#475569', marginRight: '4px' }}>
              Compare Across Months:
            </span>
            {[
              { key: 'latest', label: 'Latest per Month' },
              { key: 'post', label: 'Post vs Post' },
              { key: 'pre', label: 'Pre vs Pre' },
              { key: 'all_tests', label: 'All Tests (Pre & Post)' },
              { key: 'custom_pair', label: 'Pick Any 2 Tests' },
            ].map((opt) => (
              <button
                key={opt.key}
                type="button"
                onClick={() => setMonthWiseFilter(opt.key)}
                style={{
                  padding: '5px 11px',
                  borderRadius: '999px',
                  fontSize: '0.76rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                  border: monthWiseFilter === opt.key ? '1.5px solid #1B4332' : '1px solid #E2E8F0',
                  background: monthWiseFilter === opt.key ? '#E8F5E9' : '#FFFFFF',
                  color: monthWiseFilter === opt.key ? '#1B4332' : '#475569',
                }}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {monthWiseFilter === 'custom_pair' && chronologicalTests.length > 0 && (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.65rem',
                flexWrap: 'wrap',
                padding: '0.65rem 0.85rem',
                background: '#FFFFFF',
                border: '1px solid #E2E8F0',
                borderRadius: '10px',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <span style={{ fontSize: '0.75rem', fontWeight: 700, color: '#0284c7' }}>Test A:</span>
                <select
                  value={pairAId}
                  onChange={(e) => setPairAId(e.target.value)}
                  style={{
                    padding: '5px 10px',
                    borderRadius: '8px',
                    border: '1px solid #CBD5E1',
                    fontSize: '0.8rem',
                    fontWeight: 600,
                    color: '#0F172A',
                    background: '#F8FAFC',
                  }}
                >
                  {chronologicalTests.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.label} (Avg {t.avg}/10)
                    </option>
                  ))}
                </select>
              </div>

              <ArrowRight size={15} color="#94A3B8" />

              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <span style={{ fontSize: '0.75rem', fontWeight: 700, color: '#10b981' }}>Test B:</span>
                <select
                  value={pairBId}
                  onChange={(e) => setPairBId(e.target.value)}
                  style={{
                    padding: '5px 10px',
                    borderRadius: '8px',
                    border: '1px solid #CBD5E1',
                    fontSize: '0.8rem',
                    fontWeight: 600,
                    color: '#0F172A',
                    background: '#F8FAFC',
                  }}
                >
                  {chronologicalTests.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.label} (Avg {t.avg}/10)
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ── Summary Delta Strip (when comparing 2+ points) ── */}
      {comparisonSeries.length > 0 && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.75rem',
            flexWrap: 'wrap',
          }}
        >
          {comparisonSeries.map((s) => (
            <div
              key={s.key}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '8px',
                padding: '6px 12px',
                borderRadius: '10px',
                background: '#FFFFFF',
                border: '1px solid #E2E8F0',
                fontSize: '0.78rem',
              }}
            >
              <span style={{ width: 10, height: 10, borderRadius: '3px', background: s.color, flexShrink: 0 }} />
              <span style={{ color: '#475569', fontWeight: 600 }}>{s.name}</span>
              <strong style={{ color: '#0F172A', fontWeight: 800 }}>{Number(s.avg || 0).toFixed(1)} / 10</strong>
            </div>
          ))}

          {firstSeries && lastSeries && (() => {
            const delta = Number((lastSeries.avg - firstSeries.avg).toFixed(1));
            const isPos = delta > 0;
            const isNeg = delta < 0;
            return (
              <div
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '5px',
                  padding: '6px 12px',
                  borderRadius: '10px',
                  background: isPos ? '#ECFDF5' : isNeg ? '#FEF2F2' : '#F1F5F9',
                  border: `1px solid ${isPos ? '#A7F3D0' : isNeg ? '#FECACA' : '#CBD5E1'}`,
                  color: isPos ? '#047857' : isNeg ? '#B91C1C' : '#475569',
                  fontSize: '0.78rem',
                  fontWeight: 800,
                }}
              >
                <span>Change ({firstSeries.shortLabel} → {lastSeries.shortLabel}):</span>
                <span>{isPos ? `+${delta}` : `${delta}`}</span>
              </div>
            );
          })()}
        </div>
      )}

      {/* ── Main Content Grid: Chart + Dimension Breakdown ── */}
      {comparisonSeries.length === 0 ? (
        <div
          style={{
            padding: '2rem 1rem',
            textAlign: 'center',
            background: '#F9FAFB',
            borderRadius: '12px',
            border: '1px dashed #D1D5DB',
            color: '#6B7280',
            fontSize: '0.85rem',
          }}
        >
          No matching evaluations found for this filter. Try switching to another month or filter option.
        </div>
      ) : (
        <div
          style={
            compact
              ? {
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 340px), 1fr))',
                  gap: '1.25rem',
                  alignItems: 'start',
                  width: '100%',
                  minWidth: 0,
                }
              : undefined
          }
          className={compact ? undefined : 'pupa-wol-charts-grid'}
        >
          {/* Left: Chart Render Box */}
          <div className="pupa-chart-render-box" style={{ minWidth: 0 }}>
            {chartView === 'radar' && (
              <WheelOfLifeChart
                series={comparisonSeries}
                hideMid={true}
                title={
                  compareMode === 'specific_month'
                    ? `${formatMonthLong(selectedMonth)} — Wheel of Life`
                    : 'Month-Wise Wheel of Life'
                }
              />
            )}

            {chartView === 'progression' && (
              <div style={{ background: '#FFFFFF', borderRadius: '14px', padding: '1rem', border: '1px solid #F1F5F9' }}>
                <div style={{ marginBottom: '0.5rem' }}>
                  <h4 style={{ margin: 0, fontSize: '0.96rem', fontWeight: 800, color: '#0F172A' }}>
                    {compareMode === 'specific_month'
                      ? `${formatMonthLong(selectedMonth)} — Pre vs Post Dimension Comparison`
                      : 'Month-Wise Dimension Comparison'}
                  </h4>
                  <p style={{ margin: '2px 0 0', fontSize: '0.76rem', color: '#64748B' }}>
                    Side-by-side scores across all 8 Wheel of Life dimensions (/ 10)
                  </p>
                </div>
                <ProgressionChart series={comparisonSeries} hideMid={true} />
              </div>
            )}

            {chartView === 'trend' && (
              <div style={{ background: '#FFFFFF', borderRadius: '14px', padding: '1rem', border: '1px solid #F1F5F9' }}>
                <div style={{ marginBottom: '0.75rem' }}>
                  <h4 style={{ margin: 0, fontSize: '0.96rem', fontWeight: 800, color: '#0F172A' }}>
                    Overall Wheel Average Progression Trend
                  </h4>
                  <p style={{ margin: '2px 0 0', fontSize: '0.76rem', color: '#64748B' }}>
                    Tracks average score across all 8 dimensions over time
                  </p>
                </div>
                <div style={{ width: '100%', height: 320 }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={trendData} margin={{ top: 15, right: 20, left: -15, bottom: 15 }}>
                      <defs>
                        <linearGradient id="wolTrendFill" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#10b981" stopOpacity={0.32} />
                          <stop offset="95%" stopColor="#10b981" stopOpacity={0.02} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F1F5F9" />
                      <XAxis dataKey="name" tick={{ fill: '#475569', fontSize: 11, fontWeight: 600 }} />
                      <YAxis domain={[0, 10]} ticks={[0, 2, 4, 6, 8, 10]} tick={{ fill: '#94A3B8', fontSize: 11 }} />
                      <Tooltip
                        formatter={(val) => [`${val} / 10`, 'Overall Avg']}
                        contentStyle={{
                          background: '#FFFFFF',
                          border: '1px solid #E2E8F0',
                          borderRadius: '10px',
                          boxShadow: '0 8px 20px -4px rgba(0,0,0,0.08)',
                        }}
                      />
                      <Area
                        type="monotone"
                        dataKey="average"
                        stroke="#059669"
                        strokeWidth={3}
                        fill="url(#wolTrendFill)"
                        dot={{ r: 5, fill: '#059669', stroke: '#FFFFFF', strokeWidth: 2 }}
                        activeDot={{ r: 7 }}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}
          </div>

          {/* Right: 8-Dimension Breakdown with Pre/Post or Month-to-Month Deltas */}
          <div className="pupa-dimensions-breakdown" style={{ minWidth: 0 }}>
            <h4 style={{ margin: '0 0 0.75rem', fontSize: '0.95rem', fontWeight: 800, color: '#0F172A' }}>
              {compareMode === 'specific_month'
                ? `${formatMonthShort(selectedMonth)} Dimension Scores`
                : 'Dimension Comparison Breakdown'}
            </h4>
            <div className="pupa-dimensions-list">
              {Object.keys(wheelOfLifeDimensions).map((dimKey) => {
                const dimMeta = wheelOfLifeDimensions[dimKey];
                const firstVal = firstSeries?.dimensions?.[dimKey] ?? null;
                const lastVal = lastSeries?.dimensions?.[dimKey] ?? null;
                const displayVal = lastVal !== null ? Number(lastVal) : (firstVal !== null ? Number(firstVal) : null);
                const delta = firstVal !== null && lastVal !== null
                  ? Number((Number(lastVal) - Number(firstVal)).toFixed(1))
                  : null;

                return (
                  <div key={dimKey} className="pupa-dim-item">
                    <div className="pupa-dim-top" style={{ gap: '8px' }}>
                      <span className="pupa-dim-name" style={{ minWidth: 0 }}>{dimMeta?.name || dimKey}</span>
                      <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', flexShrink: 0, whiteSpace: 'nowrap' }}>
                        {delta !== null && (
                          <span
                            style={{
                              fontSize: '0.7rem',
                              fontWeight: 800,
                              padding: '1px 6px',
                              borderRadius: '999px',
                              background: delta > 0 ? '#DCFCE7' : delta < 0 ? '#FEE2E2' : '#F1F5F9',
                              color: delta > 0 ? '#15803D' : delta < 0 ? '#B91C1C' : '#64748B',
                              whiteSpace: 'nowrap',
                            }}
                          >
                            {delta > 0 ? `+${delta}` : delta}
                          </span>
                        )}
                        <span className="pupa-dim-score" style={{ color: displayVal !== null ? 'inherit' : '#9CA3AF', whiteSpace: 'nowrap' }}>
                          {displayVal !== null ? `${displayVal.toFixed(1)} / 10` : '—'}
                        </span>
                      </div>
                    </div>

                    <div className="pupa-dim-progress-track">
                      <div
                        className="pupa-dim-progress-fill"
                        style={{
                          width: displayVal !== null ? `${Math.min(100, Math.max(5, displayVal * 10))}%` : '0%',
                          backgroundColor: dimMeta?.color || '#10b981',
                        }}
                      />
                    </div>

                    <div
                      className="pupa-dim-stages-row"
                      style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '6px' }}
                    >
                      {compareMode === 'specific_month' ? (
                        <>
                          <span>
                            Pre:{' '}
                            {normalizedMonthly[selectedMonth]?.pre
                              ? Number(getSubDims(normalizedMonthly[selectedMonth].pre)?.[dimKey] ?? 0).toFixed(1)
                              : '—'}
                          </span>
                          <span>
                            Post:{' '}
                            {normalizedMonthly[selectedMonth]?.post
                              ? Number(getSubDims(normalizedMonthly[selectedMonth].post)?.[dimKey] ?? 0).toFixed(1)
                              : '—'}
                          </span>
                        </>
                      ) : (
                        comparisonSeries.slice(-4).map((s) => (
                          <span key={s.key}>
                            {s.shortLabel}: {s.dimensions?.[dimKey] !== undefined ? Number(s.dimensions[dimKey]).toFixed(1) : '—'}
                          </span>
                        ))
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
