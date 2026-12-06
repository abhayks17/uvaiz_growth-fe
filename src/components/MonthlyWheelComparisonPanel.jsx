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
import {
  Calendar,
  TrendingUp,
  Sparkles,
  ArrowRight,
  ArrowLeftRight,
  Award,
  Target,
  Zap,
  SlidersHorizontal,
} from 'lucide-react';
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

const getScoreStatus = (score) => {
  if (score >= 8.5) return { label: 'Flourishing', bg: '#DCFCE7', color: '#15803D' };
  if (score >= 7.0) return { label: 'Strong', bg: '#ECFDF5', color: '#047857' };
  if (score >= 5.0) return { label: 'Steady', bg: '#FEF3C7', color: '#B45309' };
  return { label: 'Focus Area', bg: '#FEE2E2', color: '#B91C1C' };
};

export default function MonthlyWheelComparisonPanel({
  monthlySubmissions = {},
  allSubmissions = [],
  defaultMonth = '',
  compact = false,
}) {
  // Normalize submissions into { "YYYY-MM": { pre, post } }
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

  // Months with at least one submission
  const monthsWithDataAsc = useMemo(() => {
    return Object.keys(normalizedMonthly)
      .filter((m) => normalizedMonthly[m]?.pre || normalizedMonthly[m]?.post)
      .sort();
  }, [normalizedMonthly]);

  const monthsWithDataDesc = useMemo(() => [...monthsWithDataAsc].reverse(), [monthsWithDataAsc]);

  // All completed tests chronologically (oldest -> newest, pre before post within month)
  const chronologicalTests = useMemo(() => {
    const list = [];
    monthsWithDataAsc.forEach((m) => {
      const mObj = normalizedMonthly[m];
      if (mObj?.pre) {
        const dims = getSubDims(mObj.pre);
        list.push({
          id: `${m}::pre`,
          month: m,
          phase: 'pre',
          label: `${formatMonthShort(m)} Pre`,
          shortLabel: monthsWithDataAsc.length === 1 ? 'Pre' : `${formatMonthShort(m)} Pre`,
          sub: mObj.pre,
          dimensions: dims,
          avg: mObj.pre.totalAverage ?? computeAvg(dims),
        });
      }
      if (mObj?.post) {
        const dims = getSubDims(mObj.post);
        list.push({
          id: `${m}::post`,
          month: m,
          phase: 'post',
          label: `${formatMonthShort(m)} Post`,
          shortLabel: monthsWithDataAsc.length === 1 ? 'Post' : `${formatMonthShort(m)} Post`,
          sub: mObj.post,
          dimensions: dims,
          avg: mObj.post.totalAverage ?? computeAvg(dims),
        });
      }
    });
    return list;
  }, [monthsWithDataAsc, normalizedMonthly]);

  // Default = Combined across ALL months & ALL phases (whether 1 month or multiple months)
  const [selectedMonth, setSelectedMonth] = useState('all'); // 'all' | 'YYYY-MM'
  const [selectedPhase, setSelectedPhase] = useState('all'); // 'all' | 'pre' | 'post'
  const [comparePairMode, setComparePairMode] = useState(false);
  const [pairAId, setPairAId] = useState('');
  const [pairBId, setPairBId] = useState('');
  const [chartView, setChartView] = useState('radar'); // 'radar' | 'progression' | 'trend'

  // Reset selectedMonth if the filtered month no longer exists
  useEffect(() => {
    if (selectedMonth !== 'all' && !monthsWithDataAsc.includes(selectedMonth)) {
      setSelectedMonth('all');
    }
  }, [monthsWithDataAsc, selectedMonth]);

  // Initialize head-to-head pair selectors when 2+ tests exist
  useEffect(() => {
    if (chronologicalTests.length === 0) return;
    if (!pairAId || !chronologicalTests.some((t) => t.id === pairAId)) {
      setPairAId(chronologicalTests[0].id);
    }
    if (!pairBId || !chronologicalTests.some((t) => t.id === pairBId)) {
      setPairBId(chronologicalTests[chronologicalTests.length - 1].id);
    }
  }, [chronologicalTests, pairAId, pairBId]);

  // Build active series from unified filters
  const activeSeries = useMemo(() => {
    if (comparePairMode && chronologicalTests.length >= 2) {
      const tA = chronologicalTests.find((t) => t.id === pairAId);
      const tB = chronologicalTests.find((t) => t.id === pairBId);
      const list = [];
      if (tA) {
        list.push({
          key: `pairA_${tA.id}`,
          id: tA.id,
          month: tA.month,
          phase: tA.phase,
          label: tA.label,
          shortLabel: tA.label,
          name: tA.label,
          color: '#0284c7',
          dimensions: tA.dimensions,
          avg: tA.avg,
        });
      }
      if (tB && tB.id !== tA?.id) {
        list.push({
          key: `pairB_${tB.id}`,
          id: tB.id,
          month: tB.month,
          phase: tB.phase,
          label: tB.label,
          shortLabel: tB.label,
          name: tB.label,
          color: '#10b981',
          dimensions: tB.dimensions,
          avg: tB.avg,
        });
      }
      return list;
    }

    const filtered = chronologicalTests.filter((t) => {
      if (selectedMonth !== 'all' && t.month !== selectedMonth) return false;
      if (selectedPhase !== 'all' && t.phase !== selectedPhase) return false;
      return true;
    });

    const singleMonthView = selectedMonth !== 'all' || monthsWithDataAsc.length === 1;
    return filtered.map((t, idx) => ({
      key: t.id,
      id: t.id,
      month: t.month,
      phase: t.phase,
      label: t.label,
      shortLabel: singleMonthView ? (t.phase === 'pre' ? 'Pre' : 'Post') : t.label,
      name: t.label,
      color: singleMonthView
        ? (t.phase === 'pre' ? '#0284c7' : '#10b981')
        : SERIES_PALETTE[idx % SERIES_PALETTE.length],
      dimensions: t.dimensions,
      avg: t.avg,
    }));
  }, [comparePairMode, pairAId, pairBId, chronologicalTests, selectedMonth, selectedPhase, monthsWithDataAsc.length]);

  // If Trend tab is active but fewer than 2 tests match the filter, switch back to Wheel
  useEffect(() => {
    if (chartView === 'trend' && activeSeries.length < 2) {
      setChartView('radar');
    }
  }, [chartView, activeSeries.length]);

  // Compute combined/averaged dimension scores & explainable insights across activeSeries
  const insights = useMemo(() => {
    const dimKeys = Object.keys(wheelOfLifeDimensions);
    const combinedDims = {};

    dimKeys.forEach((k) => {
      const vals = activeSeries
        .map((s) => s.dimensions?.[k])
        .filter((v) => v !== undefined && v !== null)
        .map(Number);
      combinedDims[k] = vals.length > 0
        ? Number((vals.reduce((a, b) => a + b, 0) / vals.length).toFixed(1))
        : 0;
    });

    const overallAvg = computeAvg(combinedDims);
    const first = activeSeries[0] || null;
    const latest = activeSeries.length > 1 ? activeSeries[activeSeries.length - 1] : null;
    const overallDelta = first && latest ? Number((latest.avg - first.avg).toFixed(1)) : null;

    let strongest = null;
    let focus = null;
    let biggestGain = null;

    if (activeSeries.length > 0) {
      dimKeys.forEach((k) => {
        const val = combinedDims[k];
        if (!strongest || val > strongest.score) {
          strongest = { key: k, meta: wheelOfLifeDimensions[k], score: val };
        }
        if (!focus || val < focus.score) {
          focus = { key: k, meta: wheelOfLifeDimensions[k], score: val };
        }
        if (first && latest) {
          const fVal = Number(first.dimensions?.[k] ?? 0);
          const lVal = Number(latest.dimensions?.[k] ?? 0);
          const diff = Number((lVal - fVal).toFixed(1));
          if (!biggestGain || diff > biggestGain.delta) {
            biggestGain = { key: k, meta: wheelOfLifeDimensions[k], delta: diff, from: fVal, to: lVal };
          }
        }
      });
    }

    return {
      combinedDims,
      overallAvg,
      overallDelta,
      first,
      latest,
      strongest,
      focus,
      biggestGain,
    };
  }, [activeSeries]);

  // Plain-English explanation of what is currently displayed
  const viewExplanation = useMemo(() => {
    if (activeSeries.length === 0) {
      return 'No completed evaluations match the selected filter.';
    }
    if (comparePairMode && activeSeries.length === 2) {
      const [a, b] = activeSeries;
      const diff = Number((b.avg - a.avg).toFixed(1));
      const diffWord = diff > 0 ? `+${diff} growth` : diff < 0 ? `${diff} change` : 'no net change';
      return `Comparing ${a.name} (${Number(a.avg).toFixed(1)}/10) vs ${b.name} (${Number(b.avg).toFixed(1)}/10) — ${diffWord}.`;
    }
    if (activeSeries.length === 1) {
      const only = activeSeries[0];
      return `Showing ${only.name} baseline across 8 life dimensions (Overall ${Number(only.avg).toFixed(1)} / 10).`;
    }
    const scopeText =
      selectedMonth === 'all'
        ? (monthsWithDataAsc.length === 1
            ? `${formatMonthLong(monthsWithDataAsc[0])} (all completed phases)`
            : `all ${monthsWithDataAsc.length} months`)
        : formatMonthLong(selectedMonth);
    const phaseText =
      selectedPhase === 'all'
        ? 'Pre & Post'
        : selectedPhase === 'pre'
          ? 'Pre only'
          : 'Post only';
    return `Showing combined average across ${activeSeries.length} assessments in ${scopeText} (${phaseText}).`;
  }, [activeSeries, comparePairMode, selectedMonth, selectedPhase, monthsWithDataAsc]);

  const trendData = useMemo(() => {
    return activeSeries.map((s) => ({
      name: s.name,
      average: Number(s.avg || 0),
    }));
  }, [activeSeries]);

  const wheelTitle = useMemo(() => {
    if (comparePairMode && activeSeries.length === 2) {
      return `${activeSeries[0].name} vs ${activeSeries[1].name}`;
    }
    if (selectedMonth !== 'all') {
      const phaseSuffix = selectedPhase === 'all' ? 'Combined' : selectedPhase.toUpperCase();
      return `${formatMonthLong(selectedMonth)} — ${phaseSuffix} Wheel`;
    }
    if (monthsWithDataAsc.length === 1) {
      return `${formatMonthLong(monthsWithDataAsc[0])} — Wheel of Life`;
    }
    return selectedPhase === 'all'
      ? 'Combined Wheel of Life (All Months)'
      : `Combined ${selectedPhase.toUpperCase()} Wheel (All Months)`;
  }, [comparePairMode, activeSeries, selectedMonth, selectedPhase, monthsWithDataAsc]);

  const hasPreTests = chronologicalTests.some((t) => t.phase === 'pre');
  const hasPostTests = chronologicalTests.some((t) => t.phase === 'post');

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
          Complete a monthly Pre or Post assessment to unlock your combined Wheel of Life, insights, and comparisons.
        </p>
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: compact ? '0.95rem' : '1.15rem', width: '100%', minWidth: 0 }}>
      {/* ── 1. Unified Filter & Visual Control Bar ── */}
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: '0.7rem',
          padding: '0.8rem 0.9rem',
          background: '#F8FAFC',
          border: '1px solid #E2E8F0',
          borderRadius: '12px',
          width: '100%',
          boxSizing: 'border-box',
        }}
      >
        {/* Row 1: Filter Header + Compare 2 + Chart View Switcher */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '0.6rem',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', fontSize: '0.76rem', fontWeight: 800, color: '#334155', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
              <SlidersHorizontal size={13} color="#1B4332" />
              Filter View
            </span>

            {/* Phase Filter Pills (hidden during Compare 2) */}
            {!comparePairMode && (
              <div style={{ display: 'inline-flex', background: '#E2E8F0', padding: '3px', borderRadius: '9px', gap: '2px' }}>
                {[
                  { key: 'all', label: 'All (Pre + Post)' },
                  ...(hasPreTests ? [{ key: 'pre', label: 'Pre' }] : []),
                  ...(hasPostTests ? [{ key: 'post', label: 'Post' }] : []),
                ].map((ph) => (
                  <button
                    key={ph.key}
                    type="button"
                    onClick={() => setSelectedPhase(ph.key)}
                    style={{
                      border: 'none',
                      padding: '4px 10px',
                      borderRadius: '7px',
                      fontSize: '0.74rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                      background: selectedPhase === ph.key ? '#1B4332' : 'transparent',
                      color: selectedPhase === ph.key ? '#FFFFFF' : '#475569',
                      whiteSpace: 'nowrap',
                      transition: 'all 0.15s ease',
                    }}
                  >
                    {ph.label}
                  </button>
                ))}
              </div>
            )}

            {/* Compare Any 2 Tests Toggle (when 2+ tests exist) */}
            {chronologicalTests.length >= 2 && (
              <button
                type="button"
                onClick={() => setComparePairMode((prev) => !prev)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '5px',
                  padding: '5px 10px',
                  borderRadius: '8px',
                  fontSize: '0.74rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                  border: comparePairMode ? '1.5px solid #1B4332' : '1px solid #CBD5E1',
                  background: comparePairMode ? '#E8F5E9' : '#FFFFFF',
                  color: comparePairMode ? '#1B4332' : '#475569',
                  whiteSpace: 'nowrap',
                }}
              >
                <ArrowLeftRight size={13} />
                <span>{comparePairMode ? 'Exit Compare 2' : 'Compare 2'}</span>
              </button>
            )}
          </div>

          {/* Visual Switcher: Wheel | Bars | Trend */}
          <div style={{ display: 'inline-flex', background: '#FFFFFF', border: '1px solid #E2E8F0', padding: '3px', borderRadius: '9px', gap: '3px' }}>
            <button
              type="button"
              onClick={() => setChartView('radar')}
              style={{
                border: 'none',
                padding: '5px 10px',
                borderRadius: '7px',
                fontSize: '0.75rem',
                fontWeight: 700,
                cursor: 'pointer',
                background: chartView === 'radar' ? '#ECFDF5' : 'transparent',
                color: chartView === 'radar' ? '#047857' : '#64748B',
                whiteSpace: 'nowrap',
              }}
            >
              Wheel
            </button>
            <button
              type="button"
              onClick={() => setChartView('progression')}
              style={{
                border: 'none',
                padding: '5px 10px',
                borderRadius: '7px',
                fontSize: '0.75rem',
                fontWeight: 700,
                cursor: 'pointer',
                background: chartView === 'progression' ? '#ECFDF5' : 'transparent',
                color: chartView === 'progression' ? '#047857' : '#64748B',
                whiteSpace: 'nowrap',
              }}
            >
              Bars
            </button>
            {activeSeries.length >= 2 && (
              <button
                type="button"
                onClick={() => setChartView('trend')}
                style={{
                  border: 'none',
                  padding: '5px 10px',
                  borderRadius: '7px',
                  fontSize: '0.75rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                  background: chartView === 'trend' ? '#ECFDF5' : 'transparent',
                  color: chartView === 'trend' ? '#047857' : '#64748B',
                  whiteSpace: 'nowrap',
                }}
              >
                Trend
              </button>
            )}
          </div>
        </div>

        {/* Row 2: Month Filter Chips OR Compare-2 Dropdowns */}
        {comparePairMode && chronologicalTests.length >= 2 ? (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.6rem',
              flexWrap: 'wrap',
              paddingTop: '0.35rem',
              borderTop: '1px solid #E2E8F0',
            }}
          >
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
              <span style={{ fontSize: '0.74rem', fontWeight: 800, color: '#0284c7' }}>Test A:</span>
              <select
                value={pairAId}
                onChange={(e) => setPairAId(e.target.value)}
                style={{
                  padding: '5px 10px',
                  borderRadius: '8px',
                  border: '1px solid #CBD5E1',
                  fontSize: '0.78rem',
                  fontWeight: 600,
                  color: '#0F172A',
                  background: '#FFFFFF',
                }}
              >
                {chronologicalTests.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.label} (Avg {Number(t.avg).toFixed(1)}/10)
                  </option>
                ))}
              </select>
            </div>

            <ArrowRight size={14} color="#94A3B8" />

            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
              <span style={{ fontSize: '0.74rem', fontWeight: 800, color: '#10b981' }}>Test B:</span>
              <select
                value={pairBId}
                onChange={(e) => setPairBId(e.target.value)}
                style={{
                  padding: '5px 10px',
                  borderRadius: '8px',
                  border: '1px solid #CBD5E1',
                  fontSize: '0.78rem',
                  fontWeight: 600,
                  color: '#0F172A',
                  background: '#FFFFFF',
                }}
              >
                {chronologicalTests.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.label} (Avg {Number(t.avg).toFixed(1)}/10)
                  </option>
                ))}
              </select>
            </div>
          </div>
        ) : (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.45rem',
              flexWrap: 'wrap',
              paddingTop: '0.35rem',
              borderTop: '1px solid #E2E8F0',
            }}
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '0.74rem', fontWeight: 700, color: '#64748B', marginRight: '2px' }}>
              <Calendar size={13} color="#059669" />
              Month:
            </span>

            {/* All Months (Combined Default) */}
            <button
              type="button"
              onClick={() => setSelectedMonth('all')}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                padding: '5px 11px',
                borderRadius: '999px',
                fontSize: '0.75rem',
                fontWeight: 700,
                cursor: 'pointer',
                border: selectedMonth === 'all' ? '1.5px solid #1B4332' : '1px solid #CBD5E1',
                background: selectedMonth === 'all' ? '#1B4332' : '#FFFFFF',
                color: selectedMonth === 'all' ? '#FFFFFF' : '#475569',
              }}
            >
              <span>{monthsWithDataAsc.length > 1 ? `All Months (${monthsWithDataAsc.length})` : 'All Combined'}</span>
            </button>

            {/* Individual Month Chips */}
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
                    gap: '5px',
                    padding: '5px 11px',
                    borderRadius: '999px',
                    fontSize: '0.75rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                    border: isActive ? '1.5px solid #1B4332' : '1px solid #E2E8F0',
                    background: isActive ? '#E8F5E9' : '#FFFFFF',
                    color: isActive ? '#1B4332' : '#475569',
                  }}
                >
                  <span>{formatMonthShort(m)}</span>
                  <span style={{ fontSize: '0.67rem', opacity: 0.8, fontWeight: 600 }}>
                    {mObj.pre && mObj.post ? 'Pre & Post' : mObj.pre ? 'Pre' : 'Post'}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* ── 2. Explainable Context & Key Insights Strip ── */}
      {activeSeries.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
          {/* Plain-English Context Line + Included Test Chips */}
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '0.5rem',
              padding: '0.65rem 0.9rem',
              background: '#F0FDF4',
              border: '1px solid #BBF7D0',
              borderRadius: '10px',
            }}
          >
            <div style={{ fontSize: '0.8rem', fontWeight: 600, color: '#065F46' }}>
              {viewExplanation}
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
              {activeSeries.map((s) => (
                <span
                  key={s.key}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '5px',
                    padding: '3px 9px',
                    borderRadius: '999px',
                    background: '#FFFFFF',
                    border: '1px solid #D1FAE5',
                    fontSize: '0.72rem',
                    fontWeight: 700,
                    color: '#0F172A',
                    whiteSpace: 'nowrap',
                  }}
                >
                  <span style={{ width: 8, height: 8, borderRadius: '2px', background: s.color, flexShrink: 0 }} />
                  <span>{s.name}:</span>
                  <strong style={{ color: '#047857' }}>{Number(s.avg || 0).toFixed(1)}</strong>
                </span>
              ))}
            </div>
          </div>

          {/* 3–4 Explainable Insight Summary Cards */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 165px), 1fr))',
              gap: '0.65rem',
            }}
          >
            {/* Card 1: Overall Combined / Active Score */}
            <div style={{ background: '#FFFFFF', border: '1px solid #E2E8F0', borderRadius: '11px', padding: '0.75rem 0.85rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '5px', fontSize: '0.7rem', fontWeight: 700, color: '#64748B', textTransform: 'uppercase', letterSpacing: '0.03em' }}>
                <TrendingUp size={13} color="#059669" />
                <span>{activeSeries.length > 1 ? 'Combined Average' : 'Overall Score'}</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'baseline', gap: '6px', marginTop: '4px', flexWrap: 'wrap' }}>
                <span style={{ fontSize: '1.25rem', fontWeight: 900, color: '#0F172A' }}>
                  {insights.overallAvg.toFixed(1)}
                  <span style={{ fontSize: '0.76rem', fontWeight: 600, color: '#94A3B8' }}> / 10</span>
                </span>
                {insights.overallDelta !== null && (
                  <span
                    style={{
                      fontSize: '0.7rem',
                      fontWeight: 800,
                      padding: '1px 6px',
                      borderRadius: '999px',
                      background: insights.overallDelta > 0 ? '#DCFCE7' : insights.overallDelta < 0 ? '#FEE2E2' : '#F1F5F9',
                      color: insights.overallDelta > 0 ? '#15803D' : insights.overallDelta < 0 ? '#B91C1C' : '#64748B',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {insights.overallDelta > 0 ? `+${insights.overallDelta}` : insights.overallDelta}
                  </span>
                )}
              </div>
              <div style={{ fontSize: '0.7rem', color: '#64748B', marginTop: '2px' }}>
                {insights.overallDelta !== null
                  ? `${insights.first.shortLabel} → ${insights.latest.shortLabel}`
                  : getScoreStatus(insights.overallAvg).label}
              </div>
            </div>

            {/* Card 2: Strongest Domain */}
            {insights.strongest && (
              <div style={{ background: '#FFFFFF', border: '1px solid #E2E8F0', borderRadius: '11px', padding: '0.75rem 0.85rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '5px', fontSize: '0.7rem', fontWeight: 700, color: '#64748B', textTransform: 'uppercase', letterSpacing: '0.03em' }}>
                  <Award size={13} color="#0284c7" />
                  <span>Strongest Area</span>
                </div>
                <div style={{ fontSize: '0.9rem', fontWeight: 800, color: '#0F172A', marginTop: '5px', lineHeight: 1.25 }}>
                  {insights.strongest.meta?.shortName || insights.strongest.key}
                </div>
                <div style={{ fontSize: '0.74rem', fontWeight: 800, color: insights.strongest.meta?.color || '#059669', marginTop: '2px' }}>
                  {insights.strongest.score.toFixed(1)} / 10
                </div>
              </div>
            )}

            {/* Card 3: Top Focus Area */}
            {insights.focus && (
              <div style={{ background: '#FFFFFF', border: '1px solid #E2E8F0', borderRadius: '11px', padding: '0.75rem 0.85rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '5px', fontSize: '0.7rem', fontWeight: 700, color: '#64748B', textTransform: 'uppercase', letterSpacing: '0.03em' }}>
                  <Target size={13} color="#D97706" />
                  <span>Top Focus Area</span>
                </div>
                <div style={{ fontSize: '0.9rem', fontWeight: 800, color: '#0F172A', marginTop: '5px', lineHeight: 1.25 }}>
                  {insights.focus.meta?.shortName || insights.focus.key}
                </div>
                <div style={{ fontSize: '0.74rem', fontWeight: 800, color: '#B45309', marginTop: '2px' }}>
                  {insights.focus.score.toFixed(1)} / 10 · Priority to grow
                </div>
              </div>
            )}

            {/* Card 4: Biggest Improvement (only when 2+ tests are in view) */}
            {insights.biggestGain && (
              <div style={{ background: '#FFFFFF', border: '1px solid #E2E8F0', borderRadius: '11px', padding: '0.75rem 0.85rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '5px', fontSize: '0.7rem', fontWeight: 700, color: '#64748B', textTransform: 'uppercase', letterSpacing: '0.03em' }}>
                  <Zap size={13} color="#10b981" />
                  <span>Biggest Shift</span>
                </div>
                <div style={{ fontSize: '0.9rem', fontWeight: 800, color: '#0F172A', marginTop: '5px', lineHeight: 1.25 }}>
                  {insights.biggestGain.meta?.shortName || insights.biggestGain.key}
                </div>
                <div
                  style={{
                    fontSize: '0.74rem',
                    fontWeight: 800,
                    color: insights.biggestGain.delta > 0 ? '#047857' : insights.biggestGain.delta < 0 ? '#B91C1C' : '#64748B',
                    marginTop: '2px',
                  }}
                >
                  {insights.biggestGain.delta > 0 ? `+${insights.biggestGain.delta}` : insights.biggestGain.delta} ({insights.biggestGain.from} → {insights.biggestGain.to})
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── 3. Main Content Grid: Synchronized Chart + Explainable 8-Dimension Breakdown ── */}
      {activeSeries.length === 0 ? (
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
          No assessments match this filter. Try switching Month to <strong>All Months</strong> or Phase to <strong>All (Pre + Post)</strong>.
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
          {/* Left: Chart Box */}
          <div className="pupa-chart-render-box" style={{ minWidth: 0 }}>
            {chartView === 'radar' && (
              <WheelOfLifeChart
                series={activeSeries}
                hideMid={true}
                title={wheelTitle}
              />
            )}

            {chartView === 'progression' && (
              <div style={{ background: '#FFFFFF', borderRadius: '14px', padding: '1rem', border: '1px solid #F1F5F9' }}>
                <div style={{ marginBottom: '0.5rem' }}>
                  <h4 style={{ margin: 0, fontSize: '0.96rem', fontWeight: 800, color: '#0F172A' }}>
                    {wheelTitle} — Bar Comparison
                  </h4>
                  <p style={{ margin: '2px 0 0', fontSize: '0.76rem', color: '#64748B' }}>
                    Side-by-side comparison across all 8 life dimensions (/ 10)
                  </p>
                </div>
                <ProgressionChart series={activeSeries} hideMid={true} />
              </div>
            )}

            {chartView === 'trend' && (
              <div style={{ background: '#FFFFFF', borderRadius: '14px', padding: '1rem', border: '1px solid #F1F5F9' }}>
                <div style={{ marginBottom: '0.75rem' }}>
                  <h4 style={{ margin: 0, fontSize: '0.96rem', fontWeight: 800, color: '#0F172A' }}>
                    Overall Wheel Growth Trend
                  </h4>
                  <p style={{ margin: '2px 0 0', fontSize: '0.76rem', color: '#64748B' }}>
                    How your overall 8-dimension average changed across the filtered assessments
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

          {/* Right: Explainable 8-Dimension Breakdown */}
          <div className="pupa-dimensions-breakdown" style={{ minWidth: 0 }}>
            <div style={{ marginBottom: '0.75rem' }}>
              <h4 style={{ margin: 0, fontSize: '0.95rem', fontWeight: 800, color: '#0F172A' }}>
                {activeSeries.length > 1 ? 'Combined Dimension Breakdown' : 'Dimension Breakdown'}
              </h4>
              <p style={{ margin: '2px 0 0', fontSize: '0.74rem', color: '#64748B' }}>
                {activeSeries.length > 1
                  ? `Average across ${activeSeries.length} tests with change (${insights.first.shortLabel} → ${insights.latest.shortLabel})`
                  : 'Score & mastery level for each of the 8 dimensions'}
              </p>
            </div>

            <div className="pupa-dimensions-list">
              {Object.keys(wheelOfLifeDimensions).map((dimKey) => {
                const dimMeta = wheelOfLifeDimensions[dimKey];
                const avgVal = insights.combinedDims[dimKey] ?? 0;
                const status = getScoreStatus(avgVal);
                const firstVal = insights.first?.dimensions?.[dimKey];
                const lastVal = insights.latest?.dimensions?.[dimKey];
                const delta =
                  insights.first && insights.latest && firstVal !== undefined && lastVal !== undefined
                    ? Number((Number(lastVal) - Number(firstVal)).toFixed(1))
                    : null;

                return (
                  <div key={dimKey} className="pupa-dim-item">
                    <div className="pupa-dim-top" style={{ gap: '8px' }}>
                      <span className="pupa-dim-name" style={{ minWidth: 0 }}>
                        {dimMeta?.name || dimKey}
                      </span>
                      <div style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', flexShrink: 0, whiteSpace: 'nowrap' }}>
                        {delta !== null && (
                          <span
                            style={{
                              fontSize: '0.68rem',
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
                        <span
                          style={{
                            fontSize: '0.66rem',
                            fontWeight: 700,
                            padding: '1px 6px',
                            borderRadius: '999px',
                            background: status.bg,
                            color: status.color,
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {status.label}
                        </span>
                        <span className="pupa-dim-score" style={{ whiteSpace: 'nowrap' }}>
                          {avgVal.toFixed(1)} / 10
                        </span>
                      </div>
                    </div>

                    <div className="pupa-dim-progress-track">
                      <div
                        className="pupa-dim-progress-fill"
                        style={{
                          width: `${Math.min(100, Math.max(5, avgVal * 10))}%`,
                          backgroundColor: dimMeta?.color || '#10b981',
                        }}
                      />
                    </div>

                    {/* Transparent Score Trail of Included Tests */}
                    <div
                      className="pupa-dim-stages-row"
                      style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '6px' }}
                    >
                      {activeSeries.slice(-4).map((s) => (
                        <span key={s.key} style={{ whiteSpace: 'nowrap' }}>
                          <span style={{ color: s.color, fontWeight: 700 }}>●</span>{' '}
                          {s.shortLabel}: {s.dimensions?.[dimKey] !== undefined ? Number(s.dimensions[dimKey]).toFixed(1) : '—'}
                        </span>
                      ))}
                      {activeSeries.length > 4 && (
                        <span style={{ color: '#94A3B8', fontStyle: 'italic' }}>
                          +{activeSeries.length - 4} earlier
                        </span>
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
