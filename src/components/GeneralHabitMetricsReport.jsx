import React, { useState, useEffect } from 'react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import { Calendar, BarChart3, CheckCircle2, Filter, Archive } from 'lucide-react';

export function getScoreCellStyle(score) {
  if (score === null || score === undefined || score === '') {
    return { background: '#FAF6E8', color: '#9CA3AF', borderColor: '#E7E0C9' };
  }
  const n = Number(score);
  if (n >= 9) return { background: '#86EFAC', color: '#14532D', borderColor: '#4ADE80' };
  if (n >= 7) return { background: '#BBF7D0', color: '#166534', borderColor: '#86EFAC' };
  if (n >= 5) return { background: '#FEF08A', color: '#854D0E', borderColor: '#FDE047' };
  if (n >= 3) return { background: '#FED7AA', color: '#9A3412', borderColor: '#FDBA74' };
  return { background: '#FECACA', color: '#991B1B', borderColor: '#FCA5A5' };
}

function formatReadableDate(ymd) {
  if (!ymd) return '—';
  const [y, m, d] = ymd.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  if (Number.isNaN(dt.getTime())) return ymd;
  return dt.toLocaleDateString('en-GB', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function shiftYmd(ymd, offsetDays) {
  const [y, m, d] = ymd.split('-').map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, (d || 1) + offsetDays));
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(dt.getUTCDate()).padStart(2, '0')}`;
}

export default function GeneralHabitMetricsReport({
  report,
  onChangeDateRange,
  editableStartDate = false,
  onUpdateStartDate,
  isClientView = false,
}) {
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [showOldTasks, setShowOldTasks] = useState(false);
  const [fromInput, setFromInput] = useState(report?.dateRange?.from || '');
  const [toInput, setToInput] = useState(report?.dateRange?.to || '');

  useEffect(() => {
    setShowOldTasks(false);
    setSelectedCategory('all');
  }, [report?.client?._id]);

  useEffect(() => {
    if (report?.dateRange) {
      setFromInput(report.dateRange.from || '');
      setToInput(report.dateRange.to || '');
    }
  }, [report?.dateRange?.from, report?.dateRange?.to]);

  if (!report) return null;

  const {
    client,
    startDate,
    todayDateStr,
    dateRange = {},
    categoryReports = [],
    taskReports = [],
    summary = {},
  } = report;

  const activeTaskReports = taskReports.filter((t) => !t.archived);
  const oldTaskReports = taskReports.filter((t) => Boolean(t.archived));
  const modeTasks = showOldTasks ? oldTaskReports : activeTaskReports;

  const filteredTasks =
    selectedCategory === 'all'
      ? modeTasks
      : modeTasks.filter((t) => t.categoryKey === selectedCategory);

  const applyPreset = (daysBack) => {
    if (!onChangeDateRange) return;
    const to = todayDateStr || new Date().toISOString().split('T')[0];
    let from;
    if (daysBack === 'start') {
      from = startDate || shiftYmd(to, -29);
    } else {
      const candidate = shiftYmd(to, -(daysBack - 1));
      from = startDate && startDate > candidate && startDate <= to ? startDate : candidate;
    }
    setFromInput(from);
    setToInput(to);
    onChangeDateRange({ from, to });
  };

  const handleApplyCustomRange = (e) => {
    e.preventDefault();
    if (!onChangeDateRange || !fromInput || !toInput) return;
    onChangeDateRange({ from: fromInput, to: toInput });
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.15rem' }}>
      {/* Top Habit Metrics Header & Date Filter Bar */}
      <div
        style={{
          background: '#FFFFFF',
          borderRadius: '16px',
          border: '1px solid #D1D5DB',
          overflow: 'hidden',
          boxShadow: '0 2px 10px rgba(15, 23, 42, 0.04)',
        }}
      >
        <div
          style={{
            background: '#0F3D34',
            color: '#FFFFFF',
            padding: '1rem 1.35rem',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '0.75rem',
          }}
        >
          <div>
            <div style={{ fontSize: '1.15rem', fontWeight: 800, letterSpacing: '0.01em' }}>
              Habit Metrics — Per-Task Growth Report
            </div>
            <div style={{ fontSize: '0.78rem', color: '#D1FAE5', marginTop: 2 }}>
              Showing {dateRange.totalDays || 0} days ({dateRange.from} to {dateRange.to})
            </div>
          </div>
        </div>

        {/* Info Row */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))',
            gap: '0.85rem',
            padding: '0.95rem 1.35rem',
            background: '#F8FAF8',
            borderBottom: '1px solid #E5E7EB',
            alignItems: 'center',
          }}
        >
          <div style={{ background: '#E6F0EC', padding: '0.55rem 0.9rem', borderRadius: '10px' }}>
            <div style={{ fontSize: '0.67rem', fontWeight: 700, color: '#4B5563', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
              {isClientView ? 'Name' : 'Client Name'}
            </div>
            <div style={{ fontSize: '0.94rem', fontWeight: 800, color: '#111827', marginTop: 2 }}>
              {client?.fullName || 'Member'}
            </div>
          </div>

          {!isClientView && (
            <div style={{ background: '#E6F0EC', padding: '0.55rem 0.9rem', borderRadius: '10px' }}>
              <div style={{ fontSize: '0.67rem', fontWeight: 700, color: '#4B5563', textTransform: 'uppercase', letterSpacing: '0.05em', display: 'flex', alignItems: 'center', gap: 4 }}>
                <Calendar size={12} /> Client Start Date
              </div>
              {editableStartDate && onUpdateStartDate ? (
                <input
                  type="date"
                  value={startDate || ''}
                  onChange={(e) => e.target.value && onUpdateStartDate(e.target.value)}
                  style={{
                    marginTop: 3,
                    border: '1px solid #CBD5E1',
                    borderRadius: '6px',
                    padding: '2px 6px',
                    fontSize: '0.82rem',
                    fontWeight: 700,
                    background: '#FFFFFF',
                    color: '#111827',
                  }}
                />
              ) : (
                <div style={{ fontSize: '0.88rem', fontWeight: 700, color: '#111827', marginTop: 2 }}>
                  {formatReadableDate(startDate)}
                </div>
              )}
            </div>
          )}

          <div style={{ background: '#ECFDF5', padding: '0.55rem 0.9rem', borderRadius: '10px', border: '1px solid #A7F3D0' }}>
            <div style={{ fontSize: '0.67rem', fontWeight: 700, color: '#065F46', textTransform: 'uppercase', letterSpacing: '0.05em', display: 'flex', alignItems: 'center', gap: 4 }}>
              <CheckCircle2 size={12} /> Period Avg &amp; Logged Days
            </div>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.55rem', marginTop: 2 }}>
              <span style={{ fontSize: '1.02rem', fontWeight: 900, color: '#1B4332' }}>
                {summary.overallAverage !== null && summary.overallAverage !== undefined
                  ? `${summary.overallAverage} / 10`
                  : '—'}
              </span>
              <span style={{ fontSize: '0.75rem', color: '#047857', fontWeight: 600 }}>
                ({summary.daysSubmitted || 0} / {dateRange.totalDays || 0} days)
              </span>
            </div>
          </div>
        </div>

        {/* Adjustable Date Range Filter Bar */}
        {onChangeDateRange && (
          <form
            onSubmit={handleApplyCustomRange}
            style={{
              padding: '0.85rem 1.35rem',
              background: '#FFFFFF',
              borderBottom: '1px solid #E5E7EB',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '0.75rem',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
              <span style={{ fontSize: '0.76rem', fontWeight: 700, color: '#475569', display: 'inline-flex', alignItems: 'center', gap: 4, marginRight: 4 }}>
                <Filter size={13} /> Date Range:
              </span>
              {[
                { label: 'Last 7 Days', val: 7 },
                { label: 'Last 14 Days', val: 14 },
                { label: 'Last 30 Days', val: 30 },
                ...(!isClientView ? [{ label: 'Since Start Date', val: 'start' }] : []),
              ].map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => applyPreset(preset.val)}
                  style={{
                    padding: '4px 10px',
                    borderRadius: '999px',
                    border: '1px solid #CBD5E1',
                    background: '#F8FAFC',
                    color: '#334155',
                    fontSize: '0.74rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  {preset.label}
                </button>
              ))}
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
              <label style={{ fontSize: '0.74rem', fontWeight: 700, color: '#475569' }}>From:</label>
              <input
                type="date"
                value={fromInput}
                onChange={(e) => setFromInput(e.target.value)}
                style={{ padding: '4px 7px', borderRadius: '7px', border: '1px solid #CBD5E1', fontSize: '0.78rem' }}
              />
              <label style={{ fontSize: '0.74rem', fontWeight: 700, color: '#475569' }}>To:</label>
              <input
                type="date"
                value={toInput}
                onChange={(e) => setToInput(e.target.value)}
                style={{ padding: '4px 7px', borderRadius: '7px', border: '1px solid #CBD5E1', fontSize: '0.78rem' }}
              />
              <button
                type="submit"
                style={{
                  padding: '5px 12px',
                  borderRadius: '8px',
                  border: 'none',
                  background: '#1B4332',
                  color: '#FFFFFF',
                  fontSize: '0.76rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                Apply
              </button>
            </div>
          </form>
        )}

        {/* Category Filter Pills (All Tasks | PERSONAL | PROFESSIONAL | Custom...) */}
        <div
          style={{
            padding: '0.75rem 1.35rem',
            background: '#FAFAFA',
            display: 'flex',
            alignItems: 'center',
            gap: '0.45rem',
            flexWrap: 'wrap',
          }}
        >
          <button
            type="button"
            onClick={() => setSelectedCategory('all')}
            style={{
              padding: '5px 12px',
              borderRadius: '999px',
              border: selectedCategory === 'all' ? '1.5px solid #1B4332' : '1px solid #D1D5DB',
              background: selectedCategory === 'all' ? '#1B4332' : '#FFFFFF',
              color: selectedCategory === 'all' ? '#FFFFFF' : '#374151',
              fontSize: '0.76rem',
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            {showOldTasks ? `All Old Tasks (${modeTasks.length})` : `All Task Charts (${modeTasks.length})`}
          </button>

          {categoryReports.map((cat) => {
            const catModeTasks = modeTasks.filter((t) => t.categoryKey === cat.key);
            if (catModeTasks.length === 0) return null;
            const isActive = selectedCategory === cat.key;
            const scoredCatTasks = catModeTasks.filter((t) => t.average !== null && t.average !== undefined);
            const modeCatAvg = showOldTasks
              ? (scoredCatTasks.length > 0
                  ? scoredCatTasks.reduce((acc, t) => acc + t.average, 0) / scoredCatTasks.length
                  : null)
              : cat.average;
            return (
              <button
                key={cat.key}
                type="button"
                onClick={() => setSelectedCategory(cat.key)}
                style={{
                  padding: '5px 12px',
                  borderRadius: '999px',
                  border: isActive ? `1.5px solid ${cat.color}` : '1px solid #D1D5DB',
                  background: isActive ? cat.color : '#FFFFFF',
                  color: isActive ? '#FFFFFF' : '#374151',
                  fontSize: '0.76rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                }}
              >
                <span>{cat.name}</span>
                <span style={{ opacity: 0.85 }}>
                  ({catModeTasks.length} • Avg {modeCatAvg !== null && modeCatAvg !== undefined ? modeCatAvg.toFixed(1) : '—'})
                </span>
              </button>
            );
          })}

          {(oldTaskReports.length > 0 || showOldTasks) && (
            <button
              type="button"
              onClick={() => {
                setShowOldTasks((prev) => !prev);
                setSelectedCategory('all');
              }}
              style={{
                marginLeft: 'auto',
                padding: '5px 12px',
                borderRadius: '999px',
                border: showOldTasks ? '1.5px solid #B45309' : '1px solid #D1D5DB',
                background: showOldTasks ? '#FEF3C7' : '#FFFFFF',
                color: showOldTasks ? '#92400E' : '#4B5563',
                fontSize: '0.76rem',
                fontWeight: 700,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
              }}
            >
              <Archive size={13} />
              <span>
                {showOldTasks
                  ? `Showing Old Tasks (${oldTaskReports.length}) — Back to Current`
                  : `Show Old Tasks (${oldTaskReports.length})`}
              </span>
            </button>
          )}
        </div>
      </div>

      {/* Individual Chart Card for EVERY SINGLE TASK */}
      {filteredTasks.length === 0 ? (
        <div
          style={{
            background: '#FFFFFF',
            borderRadius: '16px',
            border: '1px dashed #CBD5E1',
            padding: '2.5rem',
            textAlign: 'center',
            color: '#64748B',
          }}
        >
          <BarChart3 size={32} style={{ marginBottom: 8, opacity: 0.5 }} />
          <div style={{ fontWeight: 700, color: '#334155' }}>No tasks in this category</div>
        </div>
      ) : (
        filteredTasks.map((task) => {
          const minTableWidth = Math.max(680, (task.dailySeries?.length || 1) * 34 + 120);

          return (
            <div
              key={task.key}
              style={{
                background: '#FFFFFF',
                borderRadius: '16px',
                border: '1px solid #D1D5DB',
                overflow: 'hidden',
                boxShadow: '0 2px 8px rgba(15, 23, 42, 0.04)',
              }}
            >
              {/* Task Chart Header: CATEGORY BADGE | TASK TITLE | AVERAGE */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: '0.75rem',
                  borderBottom: '1px solid #E5E7EB',
                  background: '#FAF6E8',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'stretch', flexWrap: 'wrap' }}>
                  <div
                    style={{
                      background: task.categoryColor || '#1B4332',
                      color: '#FFFFFF',
                      padding: '0.65rem 1.15rem',
                      fontWeight: 800,
                      fontSize: '0.82rem',
                      letterSpacing: '0.06em',
                      minWidth: '150px',
                      display: 'flex',
                      alignItems: 'center',
                    }}
                  >
                    {task.categoryName}
                  </div>
                  <div
                    style={{
                      padding: '0.65rem 1rem',
                      fontWeight: 800,
                      fontSize: '0.94rem',
                      color: '#111827',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.5rem',
                    }}
                  >
                    <span>{task.title}</span>
                    {task.archived && (
                      <span
                        style={{
                          fontSize: '0.66rem',
                          fontWeight: 800,
                          padding: '2px 7px',
                          borderRadius: '999px',
                          background: '#FEF3C7',
                          color: '#92400E',
                          border: '1px solid #FDE68A',
                        }}
                      >
                        Old / Deleted
                      </span>
                    )}
                    {!task.isDefault && (
                      <span
                        style={{
                          fontSize: '0.66rem',
                          fontWeight: 800,
                          padding: '2px 7px',
                          borderRadius: '999px',
                          background: '#EEF2FF',
                          color: '#4338CA',
                        }}
                      >
                        Custom Task
                      </span>
                    )}
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', padding: '0.45rem 1rem' }}>
                  <span style={{ fontSize: '0.72rem', fontWeight: 700, color: '#374151', letterSpacing: '0.05em' }}>
                    AVERAGE
                  </span>
                  <span
                    style={{
                      background: '#CBD5E1',
                      color: '#0F172A',
                      padding: '0.26rem 0.72rem',
                      borderRadius: '6px',
                      fontWeight: 900,
                      fontSize: '0.92rem',
                      minWidth: '52px',
                      textAlign: 'center',
                    }}
                  >
                    {task.average !== null && task.average !== undefined ? task.average.toFixed(1) : '—'}
                  </span>
                </div>
              </div>

              {/* Horizontal Date & Score (1–10) Strip */}
              <div style={{ overflowX: 'auto', borderBottom: '1px solid #E5E7EB' }}>
                <table
                  style={{
                    width: '100%',
                    borderCollapse: 'collapse',
                    minWidth: `${minTableWidth}px`,
                    tableLayout: 'fixed',
                  }}
                >
                  <thead>
                    <tr style={{ background: '#9FB3AD', color: '#0F172A' }}>
                      <th
                        style={{
                          width: '112px',
                          padding: '6px 10px',
                          fontSize: '0.72rem',
                          fontWeight: 800,
                          textAlign: 'left',
                          borderRight: '1px solid #CBD5E1',
                        }}
                      >
                        Date
                      </th>
                      {task.dailySeries.map((pt) => (
                        <th
                          key={pt.dateStr}
                          title={`${pt.dateStr}${pt.dayNum ? ` (Day ${pt.dayNum})` : ''}`}
                          style={{
                            padding: '5px 2px',
                            fontSize: '0.66rem',
                            fontWeight: 800,
                            textAlign: 'center',
                            borderRight: '1px solid rgba(255,255,255,0.35)',
                          }}
                        >
                          {pt.shortDate.replace(' ', '\n').split('\n')[0]}
                          <div style={{ fontSize: '0.58rem', fontWeight: 600, opacity: 0.85 }}>
                            {pt.shortDate.split(' ')[1]}
                          </div>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td
                        style={{
                          padding: '7px 10px',
                          fontSize: '0.7rem',
                          fontWeight: 700,
                          color: '#374151',
                          background: '#E5ECE9',
                          borderRight: '1px solid #CBD5E1',
                        }}
                      >
                        Score (1–10)
                      </td>
                      {task.dailySeries.map((pt) => {
                        const st = getScoreCellStyle(pt.score);
                        return (
                          <td
                            key={pt.dateStr}
                            title={`${pt.dateStr}: ${pt.score !== null ? `${pt.score} / 10` : 'No entry'}`}
                            style={{
                              padding: '6px 2px',
                              fontSize: '0.72rem',
                              fontWeight: 800,
                              textAlign: 'center',
                              background: st.background,
                              color: st.color,
                              borderRight: `1px solid ${st.borderColor}`,
                            }}
                          >
                            {pt.score !== null ? pt.score : ''}
                          </td>
                        );
                      })}
                    </tr>
                  </tbody>
                </table>
              </div>

              {/* Dedicated Line Graph for THIS Task */}
              <div style={{ padding: '0.9rem 1.2rem 0.65rem', background: '#FFFFFF' }}>
                <div style={{ width: '100%', height: 195 }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={task.dailySeries} margin={{ top: 8, right: 16, left: -14, bottom: 4 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                      <XAxis
                        dataKey="shortDate"
                        tick={{ fontSize: 10, fill: '#475569' }}
                        interval="preserveStartEnd"
                      />
                      <YAxis
                        domain={[1, 10]}
                        ticks={[1, 2, 4, 6, 8, 10]}
                        tick={{ fontSize: 10, fill: '#475569' }}
                      />
                      <Tooltip
                        formatter={(value) => [`${value} / 10`, task.title]}
                        labelFormatter={(label, payload) => {
                          const pt = payload?.[0]?.payload;
                          return `${pt?.dateStr || label}${pt?.dayNum ? ` (Day ${pt.dayNum})` : ''}`;
                        }}
                        contentStyle={{
                          borderRadius: '10px',
                          border: '1px solid #E2E8F0',
                          fontSize: '0.8rem',
                        }}
                      />
                      <Line
                        type="linear"
                        dataKey="score"
                        stroke={task.categoryColor || '#1B4332'}
                        strokeWidth={2.5}
                        dot={{ r: 3.8, fill: '#1E293B', stroke: task.categoryColor || '#1B4332', strokeWidth: 2 }}
                        activeDot={{ r: 6 }}
                        connectNulls={false}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          );
        })
      )}
    </div>
  );
}
