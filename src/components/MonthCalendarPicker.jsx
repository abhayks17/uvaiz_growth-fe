import React, { useState, useRef, useEffect } from 'react';
import { Calendar, ChevronLeft, ChevronRight, ChevronDown, Check, RotateCcw } from 'lucide-react';

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];

const MONTH_SHORT = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'
];

/**
 * MonthCalendarPicker
 * Interactive point-and-click calendar month selection with year navigator,
 * month grid, prev/next quick steppers, and quick-jump to current month.
 *
 * @param {string} value - "YYYY-MM" (e.g. "2026-10")
 * @param {function} onChange - (monthStr: string) => void
 * @param {string} [label] - Optional prefix label
 */
export default function MonthCalendarPicker({
  value,
  onChange,
  label = 'Month:',
  className = '',
  style = {},
}) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef(null);

  // Parse initial YYYY-MM
  const parseValue = (val) => {
    if (!val || typeof val !== 'string' || !val.includes('-')) {
      const now = new Date();
      return { year: now.getFullYear(), monthIndex: now.getMonth() };
    }
    const [y, m] = val.split('-');
    const year = parseInt(y, 10) || new Date().getFullYear();
    const monthIndex = Math.max(0, Math.min(11, (parseInt(m, 10) || 1) - 1));
    return { year, monthIndex };
  };

  const { year: currentYear, monthIndex: currentMonthIndex } = parseValue(value);
  const [viewYear, setViewYear] = useState(currentYear);

  // Sync viewYear when value changes
  useEffect(() => {
    setViewYear(currentYear);
  }, [currentYear]);

  // Click outside to close
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    };
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen]);

  const formatMonthStr = (y, mIdx) => {
    return `${y}-${String(mIdx + 1).padStart(2, '0')}`;
  };

  // Quick navigation: 1 month back
  const handleStepPrev = (e) => {
    e.stopPropagation();
    let newM = currentMonthIndex - 1;
    let newY = currentYear;
    if (newM < 0) {
      newM = 11;
      newY -= 1;
    }
    onChange(formatMonthStr(newY, newM));
  };

  // Quick navigation: 1 month forward
  const handleStepNext = (e) => {
    e.stopPropagation();
    let newM = currentMonthIndex + 1;
    let newY = currentYear;
    if (newM > 11) {
      newM = 0;
      newY += 1;
    }
    onChange(formatMonthStr(newY, newM));
  };

  // Select a specific month in the grid
  const handleSelectMonth = (mIdx) => {
    onChange(formatMonthStr(viewYear, mIdx));
    setIsOpen(false);
  };

  // Quick jump to today's month
  const handleJumpToCurrent = (e) => {
    e.stopPropagation();
    const now = new Date();
    onChange(formatMonthStr(now.getFullYear(), now.getMonth()));
    setViewYear(now.getFullYear());
    setIsOpen(false);
  };

  const now = new Date();
  const realCurrentYear = now.getFullYear();
  const realCurrentMonthIndex = now.getMonth();

  return (
    <div
      ref={containerRef}
      className={`pupa-month-calendar-picker ${className}`}
      style={{
        position: 'relative',
        display: 'inline-flex',
        alignItems: 'center',
        gap: '8px',
        ...style,
      }}
    >
      {label && (
        <span style={{ fontSize: '0.82rem', fontWeight: 800, color: '#374151', whiteSpace: 'nowrap' }}>
          {label}
        </span>
      )}

      {/* Main Trigger & Stepper Control */}
      <div
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          background: '#FFFFFF',
          border: '1.5px solid #CBD5E1',
          borderRadius: '10px',
          padding: '2px 4px',
          boxShadow: '0 1px 3px rgba(0, 0, 0, 0.05)',
          transition: 'all 0.15s ease',
        }}
      >
        {/* Step Prev Button */}
        <button
          type="button"
          onClick={handleStepPrev}
          title="Previous Month"
          style={{
            background: 'none',
            border: 'none',
            padding: '5px 7px',
            borderRadius: '6px',
            color: '#475569',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            transition: 'background 0.15s ease',
          }}
          onMouseEnter={(e) => (e.currentTarget.style.background = '#F1F5F9')}
          onMouseLeave={(e) => (e.currentTarget.style.background = 'none')}
        >
          <ChevronLeft size={16} />
        </button>

        {/* Central Calendar Button */}
        <button
          type="button"
          onClick={() => setIsOpen(!isOpen)}
          style={{
            background: isOpen ? '#ECFDF5' : 'transparent',
            border: 'none',
            padding: '5px 12px',
            borderRadius: '6px',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            cursor: 'pointer',
            color: '#0F172A',
            fontSize: '0.85rem',
            fontWeight: 800,
            transition: 'all 0.15s ease',
          }}
          onMouseEnter={(e) => {
            if (!isOpen) e.currentTarget.style.background = '#F8FAFC';
          }}
          onMouseLeave={(e) => {
            if (!isOpen) e.currentTarget.style.background = 'transparent';
          }}
        >
          <Calendar size={15} color="#10B981" />
          <span>
            {MONTH_NAMES[currentMonthIndex]} {currentYear}
          </span>
          <ChevronDown
            size={14}
            color="#64748B"
            style={{
              transform: isOpen ? 'rotate(180deg)' : 'rotate(0deg)',
              transition: 'transform 0.2s ease',
            }}
          />
        </button>

        {/* Step Next Button */}
        <button
          type="button"
          onClick={handleStepNext}
          title="Next Month"
          style={{
            background: 'none',
            border: 'none',
            padding: '5px 7px',
            borderRadius: '6px',
            color: '#475569',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            transition: 'background 0.15s ease',
          }}
          onMouseEnter={(e) => (e.currentTarget.style.background = '#F1F5F9')}
          onMouseLeave={(e) => (e.currentTarget.style.background = 'none')}
        >
          <ChevronRight size={16} />
        </button>
      </div>

      {/* Calendar Dropdown Popover */}
      {isOpen && (
        <div
          style={{
            position: 'absolute',
            top: 'calc(100% + 6px)',
            left: 0,
            zIndex: 9999,
            background: '#FFFFFF',
            border: '1px solid #E2E8F0',
            borderRadius: '14px',
            boxShadow: '0 12px 30px rgba(0, 0, 0, 0.15), 0 4px 10px rgba(0, 0, 0, 0.05)',
            padding: '14px',
            width: '270px',
            animation: 'fadeIn 0.15s ease-out',
          }}
        >
          {/* Year Navigator Header */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginBottom: '12px',
              paddingBottom: '8px',
              borderBottom: '1px solid #F1F5F9',
            }}
          >
            <button
              type="button"
              onClick={() => setViewYear((prev) => prev - 1)}
              style={{
                background: '#F8FAFC',
                border: '1px solid #E2E8F0',
                borderRadius: '8px',
                padding: '4px 8px',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                color: '#334155',
              }}
            >
              <ChevronLeft size={16} />
            </button>

            <span style={{ fontSize: '0.95rem', fontWeight: 900, color: '#0F172A' }}>
              {viewYear}
            </span>

            <button
              type="button"
              onClick={() => setViewYear((prev) => prev + 1)}
              style={{
                background: '#F8FAFC',
                border: '1px solid #E2E8F0',
                borderRadius: '8px',
                padding: '4px 8px',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                color: '#334155',
              }}
            >
              <ChevronRight size={16} />
            </button>
          </div>

          {/* 12-Month Calendar Grid */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(3, 1fr)',
              gap: '6px',
              marginBottom: '12px',
            }}
          >
            {MONTH_SHORT.map((mShort, idx) => {
              const isSelected = viewYear === currentYear && idx === currentMonthIndex;
              const isRealCurrent = viewYear === realCurrentYear && idx === realCurrentMonthIndex;

              return (
                <button
                  key={mShort}
                  type="button"
                  onClick={() => handleSelectMonth(idx)}
                  style={{
                    padding: '8px 4px',
                    borderRadius: '8px',
                    border: isSelected
                      ? '1.5px solid #10B981'
                      : isRealCurrent
                      ? '1.5px dashed #10B981'
                      : '1px solid #F1F5F9',
                    background: isSelected
                      ? '#10B981'
                      : isRealCurrent
                      ? '#F0FDF4'
                      : '#FAFAFA',
                    color: isSelected ? '#FFFFFF' : isRealCurrent ? '#065F46' : '#1E293B',
                    fontSize: '0.8rem',
                    fontWeight: isSelected || isRealCurrent ? 800 : 600,
                    cursor: 'pointer',
                    transition: 'all 0.15s ease',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '4px',
                  }}
                  onMouseEnter={(e) => {
                    if (!isSelected) {
                      e.currentTarget.style.background = '#ECFDF5';
                      e.currentTarget.style.borderColor = '#A7F3D0';
                    }
                  }}
                  onMouseLeave={(e) => {
                    if (!isSelected) {
                      e.currentTarget.style.background = isRealCurrent ? '#F0FDF4' : '#FAFAFA';
                      e.currentTarget.style.borderColor = isRealCurrent ? '#10B981' : '#F1F5F9';
                    }
                  }}
                >
                  {isSelected && <Check size={12} strokeWidth={3} />}
                  <span>{mShort}</span>
                </button>
              );
            })}
          </div>

          {/* Quick Action Footer */}
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              borderTop: '1px solid #F1F5F9',
              paddingTop: '8px',
            }}
          >
            <button
              type="button"
              onClick={handleJumpToCurrent}
              style={{
                background: 'none',
                border: 'none',
                padding: '4px 6px',
                color: '#059669',
                fontSize: '0.74rem',
                fontWeight: 800,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '4px',
                borderRadius: '6px',
              }}
              onMouseEnter={(e) => (e.currentTarget.style.background = '#F0FDF4')}
              onMouseLeave={(e) => (e.currentTarget.style.background = 'none')}
            >
              <RotateCcw size={12} /> Current Month
            </button>

            <button
              type="button"
              onClick={() => setIsOpen(false)}
              style={{
                background: '#F1F5F9',
                border: 'none',
                padding: '4px 10px',
                borderRadius: '6px',
                fontSize: '0.74rem',
                fontWeight: 700,
                color: '#475569',
                cursor: 'pointer',
              }}
            >
              Done
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
