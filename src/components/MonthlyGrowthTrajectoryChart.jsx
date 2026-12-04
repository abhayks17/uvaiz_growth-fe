import React from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  BarChart,
  Bar,
} from 'recharts';
import { TrendingUp, Target, Award, Calendar, Sparkles, CheckCircle2, Clock } from 'lucide-react';

const DOMAIN_COLORS = {
  personal: '#10B981',
  professional: '#3B82F6',
  financial: '#F59E0B',
  habitTime: '#8B5CF6',
  total: '#1B4332',
};

// Custom tooltip for daily trajectory
const TrajectoryTooltip = ({ active, payload, label }) => {
  if (active && payload && payload.length) {
    const data = payload[0].payload;
    return (
      <div
        style={{
          background: 'rgba(255, 255, 255, 0.96)',
          backdropFilter: 'blur(8px)',
          border: '1px solid #E5E7EB',
          borderRadius: '10px',
          padding: '10px 14px',
          boxShadow: '0 8px 24px rgba(0, 0, 0, 0.12)',
          fontSize: '0.82rem',
          minWidth: '200px',
        }}
      >
        <div style={{ fontWeight: 800, color: '#111827', marginBottom: '6px', borderBottom: '1px solid #F3F4F6', paddingBottom: '4px' }}>
          📅 Day {data.day} ({data.dateStr})
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
          <span style={{ color: '#4B5563', fontWeight: 600 }}>Total Score:</span>
          <span style={{ fontWeight: 800, color: '#1B4332' }}>{data.averagePoints} / 8 pts</span>
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px' }}>
          <span style={{ color: '#4B5563' }}>Adherence / Submissions:</span>
          <span style={{ fontWeight: 700, color: '#6366F1' }}>{data.totalSubmissions} ({data.complianceRate}%)</span>
        </div>
        <div style={{ borderTop: '1px dashed #E5E7EB', paddingTop: '6px', marginTop: '4px', fontSize: '0.76rem', display: 'flex', flexDirection: 'column', gap: '2px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span style={{ color: DOMAIN_COLORS.personal }}>● Personal:</span>
            <span>{data.domainBreakdown?.personal ?? 0} / 3 pts</span>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span style={{ color: DOMAIN_COLORS.professional }}>● Professional:</span>
            <span>{data.domainBreakdown?.professional ?? 0} / 3 pts</span>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span style={{ color: DOMAIN_COLORS.financial }}>● Financial:</span>
            <span>{data.domainBreakdown?.financial ?? 0} / 1 pt</span>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span style={{ color: DOMAIN_COLORS.habitTime }}>● Habit/Time:</span>
            <span>{data.domainBreakdown?.habitTime ?? 0} / 1 pt</span>
          </div>
        </div>
      </div>
    );
  }
  return null;
};

export default function MonthlyGrowthTrajectoryChart({
  trajectoryData,
  selectedDomain = 'all',
  isLoading = false,
  title = 'Monthly Transformation Growth Trajectory',
}) {
  if (isLoading) {
    return (
      <div style={{ padding: '2.5rem', textAlign: 'center', color: '#6B7280' }}>
        <Clock size={28} className="animate-spin" style={{ margin: '0 auto 8px', color: '#1B4332' }} />
        <p style={{ margin: 0, fontSize: '0.9rem', fontWeight: 600 }}>Loading monthly trajectory analytics...</p>
      </div>
    );
  }

  const dailyTrajectory = trajectoryData?.dailyTrajectory || [];
  const totalSubmissions = trajectoryData?.totalSubmissions || 0;
  const avgMonthScore = trajectoryData?.avgMonthScore || 0;
  const totalEnrolled = trajectoryData?.totalEnrolled || 0;
  const month = trajectoryData?.month || '';

  // Max score reference
  const maxPotential = selectedDomain === 'personal' || selectedDomain === 'professional' ? 3 : selectedDomain === 'all' ? 8 : 1;

  // Domain distribution calculations
  const domainTotals = trajectoryData?.domainTotals;
  const domainStats = [
    { name: 'Personal', key: 'personal', total: domainTotals?.personal?.count || 0, maxPerDay: 3, color: DOMAIN_COLORS.personal },
    { name: 'Professional', key: 'professional', total: domainTotals?.professional?.count || 0, maxPerDay: 3, color: DOMAIN_COLORS.professional },
    { name: 'Financial', key: 'financial', total: domainTotals?.financial?.count || 0, maxPerDay: 1, color: DOMAIN_COLORS.financial },
    { name: 'Habit / Time', key: 'habitTime', total: domainTotals?.habitTime?.count || 0, maxPerDay: 1, color: DOMAIN_COLORS.habitTime },
  ];

  return (
    <div className="pupa-monthly-trajectory-container" style={{ width: '100%' }}>
      {/* KPI Header Grid */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
          gap: '12px',
          marginBottom: '1.25rem',
        }}
      >
        <div style={{ background: '#ECFDF5', border: '1px solid #A7F3D0', padding: '12px 16px', borderRadius: '10px' }}>
          <div style={{ fontSize: '0.72rem', fontWeight: 600, color: '#047857', textTransform: 'uppercase' }}>Month Avg Score</div>
          <div style={{ fontSize: '1.4rem', fontWeight: 700, color: '#065F46', marginTop: '2px' }}>
            {avgMonthScore} <span style={{ fontSize: '0.8rem', fontWeight: 500, color: '#059669' }}>/ 8 pts</span>
          </div>
          <div style={{ fontSize: '0.72rem', color: '#047857', marginTop: '2px' }}>Daily points average</div>
        </div>

        <div style={{ background: '#FFFFFF', border: '1px solid #E2E8F0', padding: '12px 16px', borderRadius: '10px' }}>
          <div style={{ fontSize: '0.72rem', fontWeight: 600, color: '#64748B', textTransform: 'uppercase' }}>Total Submissions</div>
          <div style={{ fontSize: '1.4rem', fontWeight: 700, color: '#0F172A', marginTop: '2px' }}>
            {totalSubmissions}
          </div>
          <div style={{ fontSize: '0.72rem', color: '#64748B', marginTop: '2px' }}>Logged transformations this month</div>
        </div>

        <div style={{ background: '#FFFFFF', border: '1px solid #E2E8F0', padding: '12px 16px', borderRadius: '10px' }}>
          <div style={{ fontSize: '0.72rem', fontWeight: 600, color: '#64748B', textTransform: 'uppercase' }}>Total Cohort Enrolled</div>
          <div style={{ fontSize: '1.4rem', fontWeight: 700, color: '#0F172A', marginTop: '2px' }}>
            {totalEnrolled}
          </div>
          <div style={{ fontSize: '0.72rem', color: '#64748B', marginTop: '2px' }}>Active employees in filter</div>
        </div>

        <div style={{ background: '#FFFFFF', border: '1px solid #E2E8F0', padding: '12px 16px', borderRadius: '10px' }}>
          <div style={{ fontSize: '0.72rem', fontWeight: 600, color: '#64748B', textTransform: 'uppercase' }}>Month Period</div>
          <div style={{ fontSize: '1.2rem', fontWeight: 600, color: '#0F172A', marginTop: '3px' }}>
            {month || 'Current'}
          </div>
          <div style={{ fontSize: '0.72rem', color: '#64748B', marginTop: '2px' }}>30-day transformation cycle</div>
        </div>
      </div>

      {/* Main Area Chart: Trajectory Curve */}
      <div style={{ background: '#FFFFFF', border: '1px solid #E2E8F0', borderRadius: '12px', padding: '1.25rem', marginBottom: '1.25rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
          <div>
            <h4 style={{ margin: 0, fontSize: '0.98rem', fontWeight: 600, color: '#0F172A', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <TrendingUp size={17} color="#059669" /> {title}
            </h4>
            <p style={{ margin: '3px 0 0', fontSize: '0.78rem', color: '#64748B' }}>
              Day-by-day score progression (0 to {maxPotential} points) across {month}
            </p>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.76rem', color: '#64748B' }}>
            <span style={{ display: 'inline-block', width: '8px', height: '8px', borderRadius: '50%', background: '#059669' }} />
            <span>Score Curve</span>
          </div>
        </div>

        <div style={{ width: '100%', height: 280, minHeight: 280, minWidth: 0 }}>
          <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={280}>
            <AreaChart data={dailyTrajectory} margin={{ top: 10, right: 15, left: -20, bottom: 0 }}>
              <defs>
                <linearGradient id="scoreGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#059669" stopOpacity={0.25} />
                  <stop offset="95%" stopColor="#059669" stopOpacity={0.0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" vertical={false} />
              <XAxis
                dataKey="day"
                tick={{ fontSize: 11, fill: '#64748B' }}
                tickFormatter={(val) => `D${val}`}
                axisLine={{ stroke: '#E2E8F0' }}
              />
              <YAxis
                domain={[0, maxPotential]}
                tick={{ fontSize: 11, fill: '#64748B' }}
                axisLine={{ stroke: '#E2E8F0' }}
              />
              <Tooltip content={<TrajectoryTooltip />} />
              <Area
                type="monotone"
                dataKey="displayScore"
                stroke="#059669"
                strokeWidth={2}
                fillOpacity={1}
                fill="url(#scoreGradient)"
                dot={{ r: 3, fill: '#059669' }}
                activeDot={{ r: 5, stroke: '#FFFFFF', strokeWidth: 2 }}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Domain Breakdown Bars */}
      <div style={{ background: '#FFFFFF', border: '1px solid #E5E7EB', borderRadius: '14px', padding: '1.25rem' }}>
        <h4 style={{ margin: '0 0 0.85rem', fontSize: '0.95rem', fontWeight: 600, color: '#111827', display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Award size={18} color="#059669" /> 4-Domain Transformation Balance
        </h4>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '12px' }}>
          {domainStats.map((d) => (
            <div
              key={d.key}
              style={{
                border: '1px solid #E5E7EB',
                borderRadius: '10px',
                padding: '12px',
                background: '#FAFAFA',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                <span style={{ fontSize: '0.82rem', fontWeight: 700, color: d.color }}>● {d.name}</span>
                <span style={{ fontSize: '0.78rem', fontWeight: 800, color: '#111827' }}>{d.total} completions</span>
              </div>
              <div style={{ width: '100%', height: '6px', background: '#E5E7EB', borderRadius: '999px', overflow: 'hidden' }}>
                <div
                  style={{
                    height: '100%',
                    background: d.color,
                    borderRadius: '999px',
                    width: `${Math.min(100, Math.max(5, (d.total / Math.max(1, totalSubmissions * d.maxPerDay)) * 100))}%`,
                  }}
                />
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.7rem', color: '#6B7280', marginTop: '4px' }}>
                <span>Weight: {d.maxPerDay} pt{d.maxPerDay > 1 ? 's' : ''}/day</span>
                <span>{Math.round((d.total / Math.max(1, totalSubmissions * d.maxPerDay)) * 100)}% adherence</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
