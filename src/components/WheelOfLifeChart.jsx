import React, { useState, useEffect, useMemo } from 'react';
import { wheelOfLifeDimensions } from '../data/qns.js';
import { Sparkles, Layers, CheckCircle2, ChevronRight, HelpCircle, ZoomIn, ZoomOut, RotateCcw, X, Info } from 'lucide-react';

// Exact clockwise sequence matching standard executive transformation:
// Top: Growth -> Harmony -> Community -> Family -> Emotional -> Health -> Finance -> Career
const DIMENSION_ORDER = [
  'personalGrowth',
  'workLifeHarmony',
  'socialConnection',
  'relationshipsFamily',
  'emotionalWellbeing',
  'physicalHealth',
  'financialWellbeing',
  'careerGrowth',
];

// Helper: Convert polar degrees to Cartesian coordinates
function polarToCartesian(centerX, centerY, radius, angleInDegrees) {
  const angleInRadians = ((angleInDegrees - 90) * Math.PI) / 180.0;
  return {
    x: centerX + radius * Math.cos(angleInRadians),
    y: centerY + radius * Math.sin(angleInRadians),
  };
}

// Helper: Generate an SVG annular sector path for an arc band
function createAnnularSectorPath(cx, cy, innerR, outerR, startAngle, endAngle) {
  const p1 = polarToCartesian(cx, cy, outerR, startAngle);
  const p2 = polarToCartesian(cx, cy, outerR, endAngle);
  const p3 = polarToCartesian(cx, cy, innerR, endAngle);
  const p4 = polarToCartesian(cx, cy, innerR, startAngle);

  return [
    `M ${p1.x.toFixed(2)} ${p1.y.toFixed(2)}`,
    `A ${outerR} ${outerR} 0 0 1 ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`,
    `L ${p3.x.toFixed(2)} ${p3.y.toFixed(2)}`,
    `A ${innerR} ${innerR} 0 0 0 ${p4.x.toFixed(2)} ${p4.y.toFixed(2)}`,
    'Z',
  ].join(' ');
}

export default function WheelOfLifeChart({
  preDimensions,
  midDimensions,
  postDimensions,
  activeDimensions,
  preSubmission,
  midSubmission,
  postSubmission,
  series = null, // Optional custom array: [{ key, label, shortLabel, color, dimensions }]
  hideMid = false,
  title = '',
}) {
  const [selectedPhase, setSelectedPhase] = useState('all'); // 'all' | 'pre' | 'mid' | 'post'
  const [hoveredSlice, setHoveredSlice] = useState(null); // dimensionKey
  const [hoveredLevel, setHoveredLevel] = useState(null); // level 1..10
  const [zoom, setZoom] = useState(1);
  const [popupSlice, setPopupSlice] = useState(null);
  const [isMobile, setIsMobile] = useState(
    typeof window !== 'undefined' ? window.innerWidth < 640 : false
  );

  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth < 640);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Normalize scores whether passed as custom series, objects, or submission documents
  const pre = preDimensions || preSubmission?.dimensionScores || preSubmission?.dimensions || null;
  const mid = hideMid ? null : (midDimensions || midSubmission?.dimensionScores || midSubmission?.dimensions || null);
  const post = postDimensions || postSubmission?.dimensionScores || postSubmission?.dimensions || null;
  const active = activeDimensions || null;

  const customSeries = useMemo(() => {
    if (!Array.isArray(series) || series.length === 0) return null;
    return series.filter((s) => s && s.dimensions);
  }, [series]);

  const availablePhases = useMemo(() => {
    if (customSeries) {
      return customSeries.map((s) => ({
        key: s.key,
        label: s.label,
        shortLabel: s.shortLabel || s.label,
        color: s.color || '#1B4332',
        dimensions: s.dimensions,
      }));
    }
    const list = [];
    if (pre) list.push({ key: 'pre', label: 'Pre-Assessment', shortLabel: 'Pre', color: '#0284c7', dimensions: pre });
    if (mid && !hideMid) list.push({ key: 'mid', label: 'Mid-Assessment', shortLabel: 'Mid', color: '#d97706', dimensions: mid });
    if (post) list.push({ key: 'post', label: 'Post-Assessment', shortLabel: 'Post', color: '#10b981', dimensions: post });
    if (active && list.length === 0) list.push({ key: 'active', label: 'Current Assessment', shortLabel: 'Current', color: '#1B4332', dimensions: active });
    return list;
  }, [customSeries, pre, mid, post, active, hideMid]);

  const hasAnyData = availablePhases.length > 0;

  // If selected phase isn't available, default to 'all' or first available
  useEffect(() => {
    if (selectedPhase !== 'all' && !availablePhases.some((p) => p.key === selectedPhase)) {
      setSelectedPhase(availablePhases.length > 0 ? (availablePhases.length > 1 ? 'all' : availablePhases[0].key) : 'all');
    }
  }, [availablePhases, selectedPhase]);

  // Compute active dimension scores according to selected view
  const currentScores = useMemo(() => {
    const scores = {};
    DIMENSION_ORDER.forEach((dimKey) => {
      if (selectedPhase !== 'all') {
        const matched = availablePhases.find((p) => p.key === selectedPhase);
        if (matched?.dimensions) {
          scores[dimKey] = Number(matched.dimensions[dimKey] ?? 0);
          return;
        }
      }
      // 'all' -> Average across available phases/series
      const availableVals = [];
      availablePhases.forEach((p) => {
        if (p.dimensions && p.dimensions[dimKey] !== undefined) {
          availableVals.push(Number(p.dimensions[dimKey]));
        }
      });

      if (availableVals.length > 0) {
        const sum = availableVals.reduce((a, b) => a + b, 0);
        scores[dimKey] = Number((sum / availableVals.length).toFixed(1));
      } else {
        scores[dimKey] = 0;
      }
    });
    return scores;
  }, [selectedPhase, availablePhases]);

  // Compute Overall Wheel Average
  const overallAverage = useMemo(() => {
    const values = Object.values(currentScores);
    if (values.length === 0) return 0;
    const sum = values.reduce((a, b) => a + b, 0);
    return Number((sum / values.length).toFixed(1));
  }, [currentScores]);

  if (!hasAnyData) {
    return (
      <div
        style={{
          width: '100%',
          minHeight: 380,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          background: '#F8FAFC',
          borderRadius: '16px',
          border: '1px dashed #CBD5E1',
          padding: '2.5rem 1.5rem',
          textAlign: 'center',
          color: '#64748B',
        }}
      >
        <Sparkles size={40} color="#94A3B8" style={{ marginBottom: '0.85rem' }} />
        <h4 style={{ margin: '0 0 0.35rem 0', fontWeight: 800, fontSize: '1.05rem', color: '#0F172A' }}>
          No Wheel of Life Evaluation Found
        </h4>
        <p style={{ margin: 0, fontSize: '0.84rem', maxWidth: '360px', color: '#64748B' }}>
          Complete your Pre-Assessment to generate your personalized 8-slice transformation wheel.
        </p>
      </div>
    );
  }

  // Geometry configuration
  const size = 560;
  const cx = size / 2;
  const cy = size / 2;
  const innerHubRadius = 46;
  const outerRimRadius = 206;
  const totalLevels = 10;
  const levelThickness = (outerRimRadius - innerHubRadius) / totalLevels; // 16px
  const angularSpan = 45; // 360 / 8
  const angularGap = 1.6; // Gap between slices

  const handleSliceClick = (dimKey) => {
    setPopupSlice(dimKey);
    setHoveredSlice(dimKey);
  };

  const handleZoomIn = () => setZoom((prev) => Math.min(2.0, +(prev + 0.25).toFixed(2)));
  const handleZoomOut = () => setZoom((prev) => Math.max(1.0, +(prev - 0.25).toFixed(2)));
  const handleZoomReset = () => setZoom(1);

  return (
    <div
      style={{
        width: '100%',
        minWidth: 0,
        maxWidth: '100%',
        background: '#FFFFFF',
        borderRadius: '16px',
        padding: isMobile ? '0.75rem 0.5rem' : '1rem',
        boxSizing: 'border-box',
        position: 'relative',
      }}
    >
      {/* Header with Title and Assessment Mode Selector */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '0.75rem',
          marginBottom: '0.75rem',
          paddingBottom: '0.75rem',
          borderBottom: '1px solid #F1F5F9',
        }}
      >
        <div>
          {title && (
            <h4 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 800, color: '#0F172A' }}>
              {title}
            </h4>
          )}
          <p style={{ margin: '2px 0 0 0', fontSize: '0.75rem', color: '#64748B' }}>
            8 Dimensions · 10 Levels • <em>Tap any slice to inspect</em>
          </p>
        </div>

        {/* Phase Filter Buttons & Zoom Controls */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          {/* Zoom controls */}
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '2px',
              background: '#F1F5F9',
              padding: '2px 4px',
              borderRadius: '8px',
              border: '1px solid #E2E8F0',
            }}
          >
            <button
              type="button"
              onClick={handleZoomOut}
              disabled={zoom <= 1}
              title="Zoom Out"
              style={{
                border: 'none',
                background: 'transparent',
                color: zoom <= 1 ? '#94A3B8' : '#334155',
                padding: '4px 6px',
                borderRadius: '6px',
                cursor: zoom <= 1 ? 'not-allowed' : 'pointer',
                display: 'flex',
                alignItems: 'center',
              }}
            >
              <ZoomOut size={14} />
            </button>
            <span style={{ fontSize: '0.7rem', fontWeight: 800, color: '#475569', minWidth: '34px', textAlign: 'center' }}>
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={handleZoomIn}
              disabled={zoom >= 2}
              title="Zoom In"
              style={{
                border: 'none',
                background: 'transparent',
                color: zoom >= 2 ? '#94A3B8' : '#334155',
                padding: '4px 6px',
                borderRadius: '6px',
                cursor: zoom >= 2 ? 'not-allowed' : 'pointer',
                display: 'flex',
                alignItems: 'center',
              }}
            >
              <ZoomIn size={14} />
            </button>
            {zoom > 1 && (
              <button
                type="button"
                onClick={handleZoomReset}
                title="Reset Zoom"
                style={{
                  border: 'none',
                  background: '#E2E8F0',
                  color: '#0F172A',
                  padding: '3px 6px',
                  borderRadius: '6px',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  marginLeft: '2px',
                }}
              >
                <RotateCcw size={12} />
              </button>
            )}
          </div>

          {/* Phase Filter Buttons */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '4px', background: '#F1F5F9', padding: '3px', borderRadius: '10px' }}>
            {availablePhases.length > 1 && (
              <button
                type="button"
                onClick={() => setSelectedPhase('all')}
                style={{
                  border: 'none',
                  background: selectedPhase === 'all' ? '#1B4332' : 'transparent',
                  color: selectedPhase === 'all' ? '#FFFFFF' : '#475569',
                  fontSize: '0.74rem',
                  fontWeight: 700,
                  padding: '4px 8px',
                  borderRadius: '8px',
                  cursor: 'pointer',
                  transition: 'all 0.15s ease',
                }}
              >
                All
              </button>
            )}

            {availablePhases.map((phase) => (
              <button
                key={phase.key}
                type="button"
                onClick={() => setSelectedPhase(phase.key)}
                style={{
                  border: 'none',
                  background: selectedPhase === phase.key ? '#1B4332' : 'transparent',
                  color: selectedPhase === phase.key ? '#FFFFFF' : '#475569',
                  fontSize: '0.74rem',
                  fontWeight: 700,
                  padding: '4px 8px',
                  borderRadius: '8px',
                  cursor: 'pointer',
                  transition: 'all 0.15s ease',
                }}
              >
                {phase.shortLabel || phase.label.replace('-Assessment', '')}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* SVG Container with Zoom & Scroll Capability */}
      <div
        style={{
          position: 'relative',
          width: '100%',
          maxWidth: '100%',
          margin: '0 auto',
          display: 'flex',
          justifyContent: 'center',
          overflowX: zoom > 1 ? 'auto' : 'hidden',
          overflowY: zoom > 1 ? 'auto' : 'visible',
          WebkitOverflowScrolling: 'touch',
          padding: zoom > 1 ? '1rem 0' : '0',
          boxSizing: 'border-box',
        }}
      >
        <div
          style={{
            transform: `scale(${zoom})`,
            transformOrigin: 'center center',
            transition: 'transform 0.2s cubic-bezier(0.2, 0, 0, 1)',
            width: isMobile ? '100%' : '560px',
            maxWidth: '100%',
            display: 'flex',
            justifyContent: 'center',
          }}
        >
          <svg
            viewBox={`0 0 ${size} ${size}`}
            style={{
              width: '100%',
              height: 'auto',
              maxHeight: isMobile ? '460px' : '540px',
              overflow: 'visible',
            }}
          >
            <defs>
              <filter id="hubShadow" x="-20%" y="-20%" width="140%" height="140%">
                <feDropShadow dx="0" dy="2" stdDeviation="4" floodOpacity="0.12" />
              </filter>
              <filter id="sliceGlow" x="-20%" y="-20%" width="140%" height="140%">
                <feDropShadow dx="0" dy="0" stdDeviation="4" floodOpacity="0.4" />
              </filter>
            </defs>

            {/* 1. Concentric Background Rings */}
            {Array.from({ length: totalLevels }, (_, idx) => {
              const r = innerHubRadius + (idx + 1) * levelThickness;
              return (
                <circle
                  key={`grid-ring-${idx}`}
                  cx={cx}
                  cy={cy}
                  r={r}
                  fill="none"
                  stroke="#E2E8F0"
                  strokeWidth={idx === totalLevels - 1 ? '1.5' : '0.75'}
                  strokeDasharray={idx < totalLevels - 1 ? '2 3' : 'none'}
                  opacity={0.8}
                />
              );
            })}

            {/* 2. Render 8 Slices x 10 Level Bands */}
            {DIMENSION_ORDER.map((dimKey, sliceIdx) => {
              const dim = wheelOfLifeDimensions[dimKey] || {};
              const score = currentScores[dimKey] ?? 0;
              const fullLevels = Math.floor(score);
              const remainder = score - fullLevels;
              const baseColor = dim.color || '#1B4332';
              const isSliceHovered = hoveredSlice === dimKey;
              const isSliceSelected = popupSlice === dimKey;

              const centerAngle = sliceIdx * angularSpan;
              const startAngle = centerAngle - angularSpan / 2 + angularGap / 2;
              const endAngle = centerAngle + angularSpan / 2 - angularGap / 2;

              return (
                <g
                  key={dimKey}
                  onClick={() => handleSliceClick(dimKey)}
                  onMouseEnter={() => setHoveredSlice(dimKey)}
                  onMouseLeave={() => {
                    setHoveredSlice(null);
                    setHoveredLevel(null);
                  }}
                  style={{ cursor: 'pointer' }}
                  filter={isSliceHovered || isSliceSelected ? 'url(#sliceGlow)' : undefined}
                >
                  {/* 10 Level Bands in this Slice */}
                  {Array.from({ length: totalLevels }, (_, lvlIdx) => {
                    const levelNum = lvlIdx + 1;
                    const innerR = innerHubRadius + lvlIdx * levelThickness;
                    const outerR = innerHubRadius + (lvlIdx + 1) * levelThickness;
                    const pathD = createAnnularSectorPath(cx, cy, innerR, outerR, startAngle, endAngle);

                    const isFilled = levelNum <= fullLevels;
                    const isPartial = !isFilled && levelNum === fullLevels + 1 && remainder > 0;
                    const isLevelHovered = (hoveredSlice === dimKey || popupSlice === dimKey) && hoveredLevel === levelNum;
                    const levelIntensity = 0.32 + (levelNum / totalLevels) * 0.68;

                    let fillColor = '#F8FAFC';
                    let fillOpacity = 0.5;
                    let strokeColor = '#E2E8F0';
                    let strokeWidth = '0.5';

                    if (isFilled) {
                      fillColor = baseColor;
                      fillOpacity = isLevelHovered ? 1 : levelIntensity;
                      strokeColor = '#FFFFFF';
                      strokeWidth = '1';
                    } else if (isPartial) {
                      fillColor = baseColor;
                      fillOpacity = remainder * (0.32 + (levelNum / totalLevels) * 0.68);
                      strokeColor = '#CBD5E1';
                      strokeWidth = '0.5';
                    } else if (isSliceHovered || isSliceSelected) {
                      fillColor = '#F1F5F9';
                      fillOpacity = 0.9;
                    }

                    return (
                      <path
                        key={`band-${dimKey}-${levelNum}`}
                        d={pathD}
                        fill={fillColor}
                        fillOpacity={fillOpacity}
                        stroke={strokeColor}
                        strokeWidth={strokeWidth}
                        onMouseEnter={() => setHoveredLevel(levelNum)}
                        style={{ transition: 'all 0.18s ease' }}
                      >
                        <title>{`${dim.name}: Level ${levelNum}/10 (Score: ${score}/10) - Tap to inspect`}</title>
                      </path>
                    );
                  })}

                  {/* Slice Border Outline when hovered or selected */}
                  {(isSliceHovered || isSliceSelected) && (
                    <path
                      d={createAnnularSectorPath(cx, cy, innerHubRadius, outerRimRadius, startAngle, endAngle)}
                      fill="none"
                      stroke={baseColor}
                      strokeWidth={isSliceSelected ? '3' : '2'}
                      pointerEvents="none"
                    />
                  )}
                </g>
              );
            })}

            {/* 3. Outer Dimension Label Pills Around Rim */}
            {DIMENSION_ORDER.map((dimKey, sliceIdx) => {
              const dim = wheelOfLifeDimensions[dimKey] || {};
              const score = currentScores[dimKey] ?? 0;
              const centerAngle = sliceIdx * angularSpan;
              const isHovered = hoveredSlice === dimKey || popupSlice === dimKey;

              const labelRadius = outerRimRadius + (isMobile ? 30 : 34);
              const pos = polarToCartesian(cx, cy, labelRadius, centerAngle);

              let textAnchor = 'middle';
              let dx = 0;
              if (centerAngle > 20 && centerAngle < 160) {
                textAnchor = 'start';
                dx = 4;
              } else if (centerAngle > 200 && centerAngle < 340) {
                textAnchor = 'end';
                dx = -4;
              }

              return (
                <g
                  key={`label-${dimKey}`}
                  transform={`translate(${pos.x}, ${pos.y})`}
                  onClick={() => handleSliceClick(dimKey)}
                  onMouseEnter={() => setHoveredSlice(dimKey)}
                  onMouseLeave={() => setHoveredSlice(null)}
                  style={{ cursor: 'pointer' }}
                >
                  <text
                    x={dx}
                    y={-5}
                    textAnchor={textAnchor}
                    style={{
                      fontSize: isHovered ? '12px' : (isMobile ? '10px' : '11px'),
                      fontWeight: isHovered ? 800 : 700,
                      fill: isHovered ? dim.color : '#1E293B',
                      transition: 'all 0.15s ease',
                    }}
                  >
                    {dim.shortName || dim.name}
                  </text>

                  <text
                    x={dx}
                    y={11}
                    textAnchor={textAnchor}
                    style={{
                      fontSize: isMobile ? '9px' : '10px',
                      fontWeight: 800,
                      fill: dim.color || '#1B4332',
                    }}
                  >
                    {score} / 10
                  </text>
                </g>
              );
            })}

            {/* 4. Center Hub: Circular Core Badge */}
            <g filter="url(#hubShadow)">
              <circle
                cx={cx}
                cy={cy}
                r={innerHubRadius}
                fill="#FFFFFF"
                stroke="#E2E8F0"
                strokeWidth="2"
              />
              <text
                x={cx}
                y={cy - 4}
                textAnchor="middle"
                style={{
                  fontSize: '18px',
                  fontWeight: 900,
                  fill: '#1B4332',
                  fontFeatureSettings: '"tnum"',
                }}
              >
                {overallAverage}
              </text>
              <text
                x={cx}
                y={cy + 13}
                textAnchor="middle"
                style={{
                  fontSize: '8.5px',
                  fontWeight: 800,
                  fill: '#64748B',
                  letterSpacing: '0.04em',
                }}
              >
                WHEEL AVG
              </text>
            </g>
          </svg>
        </div>
      </div>

      {/* Interactive Tooltip & Details Strip */}
      <div
        style={{
          marginTop: '0.75rem',
          padding: '0.75rem 1rem',
          borderRadius: '12px',
          background: hoveredSlice ? '#F8FAFC' : '#FFFFFF',
          border: '1px solid #E2E8F0',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '0.75rem',
          minHeight: '44px',
          transition: 'all 0.2s ease',
        }}
      >
        {hoveredSlice ? (
          (() => {
            const dim = wheelOfLifeDimensions[hoveredSlice] || {};
            const score = currentScores[hoveredSlice] ?? 0;
            return (
              <div
                style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%', flexWrap: 'wrap', gap: '8px' }}
                onClick={() => handleSliceClick(hoveredSlice)}
                title="Click to view full dimension breakdown"
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                  <div
                    style={{
                      width: '12px',
                      height: '12px',
                      borderRadius: '3px',
                      background: dim.color || '#1B4332',
                      flexShrink: 0,
                    }}
                  />
                  <div>
                    <span style={{ fontWeight: 800, fontSize: '0.88rem', color: '#0F172A' }}>
                      {dim.name}
                    </span>
                    <span style={{ margin: '0 6px', color: '#CBD5E1' }}>•</span>
                    <strong style={{ color: dim.color, fontSize: '0.88rem' }}>
                      {score} / 10
                    </strong>
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <span style={{ fontSize: '0.75rem', color: '#059669', fontWeight: 700, cursor: 'pointer' }}>
                    Tap for details &rarr;
                  </span>
                </div>
              </div>
            );
          })()
        ) : (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '6px', width: '100%', fontSize: '0.78rem', color: '#64748B' }}>
            <span>💡 Tap any slice to open details popup.</span>
            <span style={{ fontWeight: 700, color: '#1B4332', whiteSpace: 'nowrap' }}>
              Overall Wheel Score: {overallAverage} / 10
            </span>
          </div>
        )}
      </div>

      {/* Dimension Pills Grid (Clickable to open popup) */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(110px, 1fr))',
          gap: '6px',
          marginTop: '0.75rem',
        }}
      >
        {DIMENSION_ORDER.map((k) => {
          const dim = wheelOfLifeDimensions[k] || {};
          const score = currentScores[k] ?? 0;
          const isSelected = hoveredSlice === k || popupSlice === k;
          return (
            <div
              key={k}
              onClick={() => handleSliceClick(k)}
              onMouseEnter={() => setHoveredSlice(k)}
              onMouseLeave={() => setHoveredSlice(null)}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '6px 8px',
                borderRadius: '8px',
                background: isSelected ? '#F1F5F9' : '#FAFAFA',
                border: isSelected ? `1.5px solid ${dim.color}` : '1px solid #F1F5F9',
                cursor: 'pointer',
                transition: 'all 0.15s ease',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '5px', minWidth: 0 }}>
                <span style={{ width: '8px', height: '8px', borderRadius: '2px', background: dim.color, flexShrink: 0 }} />
                <span style={{ fontSize: '0.72rem', fontWeight: 600, color: '#334155', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {dim.shortName || dim.name}
                </span>
              </div>
              <strong style={{ fontSize: '0.74rem', color: dim.color, marginLeft: '4px' }}>
                {score}
              </strong>
            </div>
          );
        })}
      </div>

      {/* ── Dimension Slice Details Pop-up Modal ── */}
      {popupSlice && (() => {
        const dim = wheelOfLifeDimensions[popupSlice] || {};
        const score = currentScores[popupSlice] ?? 0;
        const preScore = pre?.[popupSlice] ?? null;
        const midScore = mid?.[popupSlice] ?? null;
        const postScore = post?.[popupSlice] ?? null;
        const sliceIndex = DIMENSION_ORDER.indexOf(popupSlice) + 1;

        const masteryLabel =
          score >= 8.5
            ? 'Mastery / Flourishing'
            : score >= 7
              ? 'High Competence'
              : score >= 5
                ? 'Steady Progress'
                : 'Focus Growth Area';

        return (
          <div
            style={{
              position: 'fixed',
              inset: 0,
              backgroundColor: 'rgba(15, 23, 42, 0.65)',
              backdropFilter: 'blur(3px)',
              zIndex: 99999,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '1rem',
              boxSizing: 'border-box',
            }}
            onClick={() => setPopupSlice(null)}
          >
            <div
              style={{
                background: '#FFFFFF',
                borderRadius: '16px',
                width: '100%',
                maxWidth: '440px',
                boxShadow: '0 20px 40px -10px rgba(0, 0, 0, 0.28)',
                overflow: 'hidden',
                border: '1px solid #E2E8F0',
              }}
              onClick={(e) => e.stopPropagation()}
            >
              {/* Top Accent Strip */}
              <div style={{ height: '6px', background: dim.color || '#1B4332' }} />

              <div style={{ padding: '1.25rem' }}>
                {/* Header */}
                <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '0.75rem', marginBottom: '0.85rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <div
                      style={{
                        width: '32px',
                        height: '32px',
                        borderRadius: '6px',
                        background: dim.color || '#1B4332',
                        color: '#FFFFFF',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: '0.9rem',
                        fontWeight: 800,
                        flexShrink: 0,
                      }}
                    >
                      {sliceIndex}
                    </div>
                    <div>
                      <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 800, color: '#0F172A' }}>
                        {dim.name}
                      </h3>
                      <span style={{ fontSize: '0.75rem', color: '#64748B', fontWeight: 600 }}>
                        Wheel of Life • Dimension #{sliceIndex}
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setPopupSlice(null)}
                    style={{
                      border: 'none',
                      background: '#F1F5F9',
                      color: '#64748B',
                      width: '32px',
                      height: '32px',
                      borderRadius: '8px',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <X size={18} />
                  </button>
                </div>

                {/* Score & Mastery Box */}
                <div
                  style={{
                    background: '#F8FAFC',
                    border: '1px solid #E2E8F0',
                    borderRadius: '12px',
                    padding: '0.85rem 1rem',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    marginBottom: '1rem',
                  }}
                >
                  <div>
                    <div style={{ fontSize: '0.72rem', color: '#64748B', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                      {selectedPhase === 'all'
                        ? 'All (Average) Score'
                        : `${(availablePhases.find((p) => p.key === selectedPhase)?.label || selectedPhase.toUpperCase())} Score`}
                    </div>
                    <div style={{ fontSize: '1.5rem', fontWeight: 900, color: dim.color || '#1B4332', marginTop: '2px' }}>
                      {score} <span style={{ fontSize: '0.88rem', fontWeight: 600, color: '#94A3B8' }}>/ 10</span>
                    </div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <span
                      style={{
                        display: 'inline-block',
                        background: `${dim.color}18`,
                        color: dim.color || '#1B4332',
                        fontSize: '0.74rem',
                        fontWeight: 800,
                        padding: '4px 10px',
                        borderRadius: '6px',
                        border: `1px solid ${dim.color}40`,
                      }}
                    >
                      {masteryLabel}
                    </span>
                    <div style={{ fontSize: '0.72rem', color: '#94A3B8', marginTop: '3px', fontWeight: 600 }}>
                      Level {Math.floor(score)} of 10
                    </div>
                  </div>
                </div>

                {/* Phase / Series Comparison Grid */}
                {customSeries ? (
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: `repeat(${Math.min(3, Math.max(1, availablePhases.length))}, 1fr)`,
                      gap: '8px',
                      marginBottom: '1rem',
                    }}
                  >
                    {availablePhases.map((p) => {
                      const val = p.dimensions?.[popupSlice] ?? null;
                      return (
                        <div key={p.key} style={{ background: '#F8FAFC', padding: '8px', borderRadius: '8px', textAlign: 'center', border: '1px solid #E2E8F0' }}>
                          <div style={{ fontSize: '0.68rem', color: '#64748B', fontWeight: 700 }}>{p.shortLabel || p.label}</div>
                          <div style={{ fontSize: '0.95rem', fontWeight: 800, color: val !== null ? (p.color || '#1B4332') : '#CBD5E1' }}>
                            {val !== null ? `${Number(val).toFixed(1)}` : '—'}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (preScore !== null || (!hideMid && midScore !== null) || postScore !== null) && (
                  <div style={{ display: 'grid', gridTemplateColumns: hideMid ? 'repeat(2, 1fr)' : 'repeat(3, 1fr)', gap: '8px', marginBottom: '1rem' }}>
                    <div style={{ background: '#F8FAFC', padding: '8px', borderRadius: '8px', textAlign: 'center', border: '1px solid #E2E8F0' }}>
                      <div style={{ fontSize: '0.68rem', color: '#64748B', fontWeight: 700 }}>Pre</div>
                      <div style={{ fontSize: '0.95rem', fontWeight: 800, color: preScore !== null ? '#0284c7' : '#CBD5E1' }}>
                        {preScore !== null ? `${Number(preScore).toFixed(1)}` : '—'}
                      </div>
                    </div>
                    {!hideMid && (
                      <div style={{ background: '#F8FAFC', padding: '8px', borderRadius: '8px', textAlign: 'center', border: '1px solid #E2E8F0' }}>
                        <div style={{ fontSize: '0.68rem', color: '#64748B', fontWeight: 700 }}>Mid</div>
                        <div style={{ fontSize: '0.95rem', fontWeight: 800, color: midScore !== null ? '#d97706' : '#CBD5E1' }}>
                          {midScore !== null ? `${Number(midScore).toFixed(1)}` : '—'}
                        </div>
                      </div>
                    )}
                    <div style={{ background: '#F8FAFC', padding: '8px', borderRadius: '8px', textAlign: 'center', border: '1px solid #E2E8F0' }}>
                      <div style={{ fontSize: '0.68rem', color: '#64748B', fontWeight: 700 }}>Post</div>
                      <div style={{ fontSize: '0.95rem', fontWeight: 800, color: postScore !== null ? '#10b981' : '#CBD5E1' }}>
                        {postScore !== null ? `${Number(postScore).toFixed(1)}` : '—'}
                      </div>
                    </div>
                  </div>
                )}

                {/* Description */}
                <div style={{ marginBottom: '1.25rem' }}>
                  <div style={{ fontSize: '0.74rem', fontWeight: 700, color: '#334155', marginBottom: '4px' }}>
                    What this dimension measures:
                  </div>
                  <p style={{ margin: 0, fontSize: '0.84rem', color: '#475569', lineHeight: 1.5 }}>
                    {dim.description}
                  </p>
                </div>

                {/* Action button */}
                <button
                  type="button"
                  onClick={() => setPopupSlice(null)}
                  style={{
                    width: '100%',
                    padding: '10px',
                    borderRadius: '8px',
                    border: 'none',
                    background: '#1B4332',
                    color: '#FFFFFF',
                    fontWeight: 700,
                    fontSize: '0.88rem',
                    cursor: 'pointer',
                    transition: 'background 0.15s ease',
                  }}
                >
                  Close Dimension Details
                </button>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
