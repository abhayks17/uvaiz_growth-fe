import React, { useState, useEffect, useMemo } from 'react';
import {
  Compass,
  ArrowLeft,
  CheckCircle,
  XCircle,
  ChevronDown,
  ChevronUp,
  Eye,
  FileDown,
  Upload,
  Trash2,
  Filter,
  Search,
  Sparkles,
  Calendar,
  Building2,
  Users,
  Lock,
  Unlock,
} from 'lucide-react';
import * as XLSX from 'xlsx';
import pupaApi from '../services/pupaApi';
import { wheelOfLifeDimensions, wheelOfLifeQuestions } from '../data/qns.js';
import WheelOfLifeChart from './WheelOfLifeChart';
import ProgressionChart from './ProgressionChart';
import MonthCalendarPicker from './MonthCalendarPicker';
import MonthlyWheelComparisonPanel, { formatMonthShort, formatMonthLong } from './MonthlyWheelComparisonPanel';
import { AdminLoader, SkeletonBox } from './AdminLoadingState';

const getCurrentMonthKey = () => new Date().toISOString().slice(0, 7);

export default function PupaWheelOfLifeSection({
  organizations = [],
  selectedOrgId,
  onSelectOrgId,
  readOnly = false,
}) {
  const [activePhase, setActivePhase] = useState('pre'); // 'pre' | 'mid' | 'post' ('mid' disabled for general_clients)
  const [selectedMonth, setSelectedMonth] = useState(getCurrentMonthKey); // "YYYY-MM" for general_clients
  const [availableMonths, setAvailableMonths] = useState([getCurrentMonthKey()]);
  const [activeRoleFilter, setActiveRoleFilter] = useState('All'); // 'All' | 'Senior managers' | 'Managers' | 'Team lead' | 'Team members'
  const [searchQuery, setSearchQuery] = useState('');

  const [divisionsSummary, setDivisionsSummary] = useState([]);
  const [orgTiers, setOrgTiers] = useState([
    'Senior managers',
    'Managers',
    'Team lead',
    'Team members',
  ]);
  const [config, setConfig] = useState(null);
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(true);
  const [updatingPublish, setUpdatingPublish] = useState(false);
  const [expandedEmployeeId, setExpandedEmployeeId] = useState(null);
  const [viewModes, setViewModes] = useState({}); // employeeId -> 'radar' | 'progression'

  const currentOrg = organizations.find((o) => o._id === selectedOrgId);
  const isGeneralClients = currentOrg?.organizationType === 'general_clients';

  useEffect(() => {
    if (isGeneralClients && activeRoleFilter !== 'All') {
      setActiveRoleFilter('All');
    }
    if (isGeneralClients && activePhase === 'mid') {
      setActivePhase('pre');
    }
  }, [isGeneralClients, activeRoleFilter, activePhase]);

  useEffect(() => {
    if (selectedOrgId) {
      if (isGeneralClients && activePhase === 'mid') return;
      loadData();
      if (!isGeneralClients) {
        pupaApi
          .getOrganizationTiers(selectedOrgId)
          .then((res) => {
            if (res.data?.success && Array.isArray(res.data.tiers)) {
              setOrgTiers(res.data.tiers);
            }
          })
          .catch((e) => console.error('Error fetching org tiers for WOL:', e));
      }
    }
  }, [selectedOrgId, activePhase, selectedMonth, activeRoleFilter, searchQuery, isGeneralClients]);

  const loadData = async () => {
    if (!selectedOrgId) return;
    setLoading(true);
    try {
      // 1. Load config
      const configRes = await pupaApi.getEvaluationConfig(selectedOrgId);
      if (configRes.data?.success) {
        setConfig(configRes.data.config);
        if (Array.isArray(configRes.data.availableMonths) && configRes.data.availableMonths.length > 0) {
          setAvailableMonths(configRes.data.availableMonths);
        }
      }

      // 2. Load results
      const params = {};
      if (!isGeneralClients && activeRoleFilter !== 'All') {
        params.division = activeRoleFilter;
      }
      if (isGeneralClients && selectedMonth) {
        params.month = selectedMonth;
      }
      if (searchQuery) {
        params.search = searchQuery;
      }

      const effectivePhase = isGeneralClients && activePhase === 'mid' ? 'pre' : activePhase;
      const resultsRes = await pupaApi.getEvaluationResults(selectedOrgId, effectivePhase, params);
      if (resultsRes.data?.success) {
        setResults(resultsRes.data.data);
        if (resultsRes.data.divisionsSummary) {
          setDivisionsSummary(resultsRes.data.divisionsSummary);
        }
        if (Array.isArray(resultsRes.data.availableMonths) && resultsRes.data.availableMonths.length > 0) {
          setAvailableMonths(resultsRes.data.availableMonths);
        }
      }
    } catch (err) {
      console.error('Error loading evaluation data:', err);
    } finally {
      setLoading(false);
    }
  };

  const isDivisionUnlocked = (divName) => {
    if (!config) return false;
    const isPublished = Boolean(config[`${activePhase}Published`]);
    if (!isPublished) return false;
    const targetRoles = (config[`${activePhase}TargetRoles`] || ['All']).map((r) => String(r).toLowerCase().trim());
    if (targetRoles.includes('all')) return true;
    return targetRoles.includes(String(divName).toLowerCase().trim());
  };

  const availableDivisions = useMemo(() => {
    const summaryNames = (divisionsSummary || []).map((d) => d.name);
    const combined = Array.from(new Set([...orgTiers, ...summaryNames]));

    return combined.map((divName) => {
      const summaryItem = (divisionsSummary || []).find(
        (s) => s.name.toLowerCase().trim() === divName.toLowerCase().trim()
      );
      return {
        name: divName,
        total: summaryItem ? summaryItem.total : 0,
        submitted: summaryItem ? summaryItem.submitted : 0,
        isUnlocked: isDivisionUnlocked(divName),
      };
    });
  }, [orgTiers, divisionsSummary, config, activePhase]);

  const totalAllEmployees = useMemo(() => {
    return (divisionsSummary || []).reduce((acc, d) => acc + (d.total || 0), 0);
  }, [divisionsSummary]);

  // Monthly cycle helpers for General Clients (Pre & Post only)
  const activeMonthCycle = useMemo(() => {
    if (!isGeneralClients || !config) return null;
    const found = (config.monthlyCycles || []).find((c) => c.month === selectedMonth);
    if (found) return found;
    // Legacy fallback if no monthlyCycles exist yet
    if ((!config.monthlyCycles || config.monthlyCycles.length === 0) && selectedMonth === getCurrentMonthKey()) {
      return {
        month: selectedMonth,
        prePublished: false,
        postPublished: false,
        preUnlockedEmployees: config.preUnlockedEmployees || [],
        postUnlockedEmployees: config.postUnlockedEmployees || [],
      };
    }
    return {
      month: selectedMonth,
      prePublished: false,
      postPublished: false,
      preUnlockedEmployees: [],
      postUnlockedEmployees: [],
    };
  }, [isGeneralClients, config, selectedMonth]);

  const isMonthPublishedToAll = useMemo(() => {
    if (!isGeneralClients || !activeMonthCycle) return false;
    return Boolean(activeMonthCycle[`${activePhase}Published`]);
  }, [isGeneralClients, activeMonthCycle, activePhase]);

  const isClientUnlocked = (employeeId, phaseOverride = activePhase) => {
    if (!config || !employeeId) return false;
    const ph = phaseOverride || activePhase;
    if (isGeneralClients) {
      if (Boolean(activeMonthCycle?.[`${ph}Published`])) return true;
      const list = (activeMonthCycle?.[`${ph}UnlockedEmployees`] || []).map((id) => String(id));
      return list.includes(String(employeeId));
    }
    const list = (config[`${ph}UnlockedEmployees`] || []).map((id) => String(id));
    return list.includes(String(employeeId));
  };

  const handleSetMonthAccessForAll = async (shouldPublish) => {
    if (updatingPublish || !selectedOrgId) return;
    setUpdatingPublish(true);
    try {
      const allClientIds = results.map((r) => String(r.employee._id));
      const payload = {
        month: selectedMonth,
        [`${activePhase}Published`]: shouldPublish,
        [`${activePhase}UnlockedEmployees`]: shouldPublish ? allClientIds : [],
      };
      const res = await pupaApi.updateEvaluationConfig(selectedOrgId, payload);
      if (res.data?.success) {
        setConfig(res.data.config);
        if (Array.isArray(res.data.availableMonths) && res.data.availableMonths.length > 0) {
          setAvailableMonths(res.data.availableMonths);
        }
      }
    } catch (err) {
      console.error('Error updating monthly publish status:', err);
      alert('Failed to update monthly publish status.');
    } finally {
      setUpdatingPublish(false);
    }
  };

  const handleToggleClientLock = async (employeeId, e, phaseOverride = activePhase) => {
    if (e) e.stopPropagation();
    if (updatingPublish || !config || !selectedOrgId || !employeeId) return;
    setUpdatingPublish(true);

    try {
      const ph = phaseOverride || activePhase;
      const field = `${ph}UnlockedEmployees`;
      const targetId = String(employeeId);

      if (isGeneralClients) {
        const allClientIds = results.map((r) => String(r.employee._id));
        const phasePublished = Boolean(activeMonthCycle?.[`${ph}Published`]);
        const currentList = (activeMonthCycle?.[field] || []).map((id) => String(id));
        const isCurrentlyUnlocked = phasePublished || currentList.includes(targetId);

        let updatedPublished = phasePublished;
        let updatedList = currentList;

        if (isCurrentlyUnlocked) {
          // Locking this specific client
          updatedPublished = false;
          const baseSet = phasePublished ? allClientIds : currentList;
          updatedList = baseSet.filter((id) => id !== targetId);
        } else {
          // Unlocking this specific client
          updatedList = Array.from(new Set([...currentList, targetId]));
        }

        const payload = {
          month: selectedMonth,
          [`${ph}Published`]: updatedPublished,
          [field]: updatedList,
        };

        const res = await pupaApi.updateEvaluationConfig(selectedOrgId, payload);
        if (res.data?.success) {
          setConfig(res.data.config);
          if (Array.isArray(res.data.availableMonths) && res.data.availableMonths.length > 0) {
            setAvailableMonths(res.data.availableMonths);
          }
        }
      } else {
        const currentList = (config[field] || []).map((id) => String(id));
        const isCurrentlyUnlocked = currentList.includes(targetId);

        const updatedList = isCurrentlyUnlocked
          ? currentList.filter((id) => id !== targetId)
          : Array.from(new Set([...currentList, targetId]));

        const payload = {
          ...config,
          [field]: updatedList,
        };

        const res = await pupaApi.updateEvaluationConfig(selectedOrgId, payload);
        if (res.data?.success) {
          setConfig(res.data.config);
        }
      }
    } catch (err) {
      console.error('Error toggling client assessment lock:', err);
      alert('Failed to update client lock status.');
    } finally {
      setUpdatingPublish(false);
    }
  };

  const handleToggleDivisionLock = async (divName) => {
    if (updatingPublish || !config || !selectedOrgId) return;
    setUpdatingPublish(true);

    try {
      const isCurrentlyUnlocked = isDivisionUnlocked(divName);
      const isPublished = Boolean(config[`${activePhase}Published`]);
      const currentTargetRoles = config[`${activePhase}TargetRoles`] || ['All'];
      const hasAll = currentTargetRoles.map((r) => String(r).toLowerCase().trim()).includes('all');

      let newPublished = true;
      let newTargetRoles = [];
      const allNames = availableDivisions.map((d) => d.name);

      if (isCurrentlyUnlocked) {
        // Lock this division
        if (hasAll) {
          newTargetRoles = allNames.filter((n) => n.toLowerCase().trim() !== divName.toLowerCase().trim());
        } else {
          newTargetRoles = currentTargetRoles.filter((r) => r.toLowerCase().trim() !== divName.toLowerCase().trim());
        }
        if (newTargetRoles.length === 0) {
          newPublished = false;
        }
      } else {
        // Unlock this division
        if (hasAll) {
          newTargetRoles = ['All'];
        } else {
          const cleaned = currentTargetRoles.filter((r) => r.toLowerCase().trim() !== 'all');
          newTargetRoles = Array.from(new Set([...cleaned, divName]));
        }
        newPublished = true;
      }

      const payload = {
        ...config,
        [`${activePhase}Published`]: newPublished,
        [`${activePhase}TargetRoles`]: newTargetRoles,
      };

      const res = await pupaApi.updateEvaluationConfig(selectedOrgId, payload);
      if (res.data?.success) {
        setConfig(res.data.config);
      }
    } catch (err) {
      console.error('Error toggling division lock:', err);
      alert('Failed to update division lock status.');
    } finally {
      setUpdatingPublish(false);
    }
  };

  const handleSetAllDivisionsAccess = async (shouldUnlock) => {
    if (updatingPublish || !config || !selectedOrgId) return;
    setUpdatingPublish(true);

    try {
      const payload = {
        ...config,
        [`${activePhase}Published`]: shouldUnlock,
        [`${activePhase}TargetRoles`]: shouldUnlock ? ['All'] : [],
      };

      const res = await pupaApi.updateEvaluationConfig(selectedOrgId, payload);
      if (res.data?.success) {
        setConfig(res.data.config);
      }
    } catch (err) {
      console.error('Error updating all divisions access:', err);
      alert('Failed to update access for all divisions.');
    } finally {
      setUpdatingPublish(false);
    }
  };

  const handleTogglePublish = async () => {
    if (updatingPublish || !config || !selectedOrgId) return;
    setUpdatingPublish(true);

    try {
      const field = `${activePhase}Published`;
      const newVal = !config[field];
      const payload = {
        ...config,
        [field]: newVal,
      };

      const res = await pupaApi.updateEvaluationConfig(selectedOrgId, payload);
      if (res.data?.success) {
        setConfig(res.data.config);
      }
    } catch (e) {
      console.error(e);
      alert('Failed to update publish settings.');
    } finally {
      setUpdatingPublish(false);
    }
  };

  const handleUpdateTargetRoles = async (rolesArray) => {
    if (updatingPublish || !config || !selectedOrgId) return;
    setUpdatingPublish(true);

    try {
      const field = `${activePhase}TargetRoles`;
      const payload = {
        ...config,
        [field]: rolesArray,
      };

      const res = await pupaApi.updateEvaluationConfig(selectedOrgId, payload);
      if (res.data?.success) {
        setConfig(res.data.config);
      }
    } catch (e) {
      console.error(e);
      alert('Failed to update target roles.');
    } finally {
      setUpdatingPublish(false);
    }
  };

  const handleDeleteEvaluation = async (employeeId, employeeName) => {
    const monthLabel = isGeneralClients ? ` (${formatMonthShort(selectedMonth)})` : '';
    const confirmed = window.confirm(
      `Delete ${activePhase.toUpperCase()}${monthLabel} evaluation for ${employeeName}?\n\n` +
      `The participant will be able to retake this phase.`
    );
    if (!confirmed) return;

    try {
      const params = isGeneralClients ? { month: selectedMonth } : {};
      const res = await pupaApi.deleteEvaluationSubmission(selectedOrgId, activePhase, employeeId, params);
      if (res.data?.success) {
        alert(`${activePhase.toUpperCase()}${monthLabel} evaluation deleted successfully.`);
        await loadData();
        setExpandedEmployeeId(null);
      }
    } catch (error) {
      console.error('Delete evaluation error:', error);
      alert(error.response?.data?.message || 'Failed to delete evaluation.');
    }
  };

  // --- Excel Export & Import Handlers (matching AdminStudentEvaluation.jsx) ---
  const handleDownloadTemplate = () => {
    if (!results || results.length === 0) {
      alert('No employees found in this organisation to create a template.');
      return;
    }

    const columns = ['Employee ID', 'Name', 'Email', 'Division', 'Position'];
    wheelOfLifeQuestions.forEach((q) => {
      columns.push(`${q.id.toUpperCase()}: ${q.text}`);
    });

    const aoa = [columns];
    results.forEach((item) => {
      const row = [
        item.employee._id,
        `${item.employee.firstName} ${item.employee.lastName}`,
        item.employee.email,
        item.employee.division,
        item.employee.position,
      ];
      wheelOfLifeQuestions.forEach((q) => {
        const val = item.submission?.answers?.[q.id] || '';
        row.push(val);
      });
      aoa.push(row);
    });

    const ws = XLSX.utils.aoa_to_sheet(aoa);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Evaluation_Template');
    XLSX.writeFile(wb, `Pupa_WheelOfLife_${activePhase.toUpperCase()}_Template.xlsx`);
  };

  const handleExportPhaseData = () => {
    if (!results || results.length === 0) {
      alert('No data available to export.');
      return;
    }

    const headers = ['Name', 'Email', 'Position', 'Division', 'Status', 'Submission Date'];
    Object.keys(wheelOfLifeDimensions).forEach((k) => {
      headers.push(`${wheelOfLifeDimensions[k].shortName} (Score / 10)`);
    });
    headers.push('Overall Average / 10');

    const rows = [headers];
    results.forEach((item) => {
      const sub = item.submission;
      const row = [
        `${item.employee.firstName} ${item.employee.lastName}`,
        item.employee.email,
        item.employee.position,
        item.employee.division,
        item.submitted ? 'Submitted' : 'Pending',
        sub?.submittedAt ? new Date(sub.submittedAt).toLocaleDateString() : '',
      ];

      Object.keys(wheelOfLifeDimensions).forEach((k) => {
        row.push(sub?.dimensions?.[k] ?? '');
      });
      row.push(sub?.totalAverage ?? '');
      rows.push(row);
    });

    const ws = XLSX.utils.aoa_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, `${activePhase.toUpperCase()} Phase Export`);
    XLSX.writeFile(wb, `Pupa_WheelOfLife_${activePhase.toUpperCase()}_Export.xlsx`);
  };

  const handleBulkImportMarks = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (evt) => {
      try {
        const bstr = evt.target?.result;
        const workbook = XLSX.read(bstr, { type: 'binary' });
        const ws = workbook.Sheets[workbook.SheetNames[0]];
        const rawJson = XLSX.utils.sheet_to_json(ws, { header: 1 });

        if (!rawJson || rawJson.length < 2) {
          alert('Uploaded file contains no rows.');
          return;
        }

        const headers = rawJson[0];
        const rows = rawJson.slice(1);
        const submissionsPayload = [];

        rows.forEach((row) => {
          const empId = row[0];
          if (!empId) return;

          const answers = {};
          const dimensionScores = {};
          const dimensionKeys = Object.keys(wheelOfLifeDimensions);

          wheelOfLifeQuestions.forEach((q) => {
            const colIdx = headers.findIndex((h) => String(h).toLowerCase().startsWith(q.id.toLowerCase()));
            if (colIdx !== -1 && row[colIdx] !== undefined) {
              answers[q.id] = Math.min(2, Math.max(0, Number(row[colIdx]) || 0));
            } else {
              answers[q.id] = 0;
            }
          });

          dimensionKeys.forEach((k) => {
            const dQs = wheelOfLifeQuestions.filter((q) => q.dimension === k);
            const sum = dQs.reduce((acc, q) => acc + (answers[q.id] !== undefined ? Number(answers[q.id]) : 0), 0);
            dimensionScores[k] = Math.min(10, Math.max(0, sum));
          });

          const dimValues = Object.values(dimensionScores);
          const totalAverage = Number((dimValues.reduce((a, b) => a + b, 0) / dimValues.length).toFixed(1));

          submissionsPayload.push({
            employeeId: empId,
            answers,
            dimensions: dimensionScores,
            totalAverage,
          });
        });

        if (submissionsPayload.length === 0) {
          alert('No matching employee rows found in file.');
          return;
        }

        if (window.confirm(`Proceed with importing evaluation marks for ${submissionsPayload.length} employees?`)) {
          const res = await pupaApi.bulkImportEvaluationScores(selectedOrgId, activePhase, {
            submissions: submissionsPayload,
            ...(isGeneralClients ? { month: selectedMonth } : {}),
          });
          if (res.data?.success) {
            alert(`Successfully imported scores for ${res.data.count} employees!`);
            loadData();
          }
        }
      } catch (err) {
        console.error(err);
        alert('Failed to parse Excel file. Make sure it matches the downloaded template.');
      }
    };
    reader.readAsBinaryString(file);
    e.target.value = null;
  };

  const isPublished = config ? config[`${activePhase}Published`] : false;
  const currentTargetRoles = config ? (config[`${activePhase}TargetRoles`] || ['All']) : ['All'];

  const submittedCount = results.filter((r) => r.submitted).length;
  const totalCount = results.length;
  const completionRate = totalCount > 0 ? Math.round((submittedCount / totalCount) * 100) : 0;

  return (
    <div style={{ padding: '0.5rem 0' }}>
      {/* Organisation Switcher (commented out for now)
      <div
        style={{
          background: '#FFFFFF',
          border: '1px solid #E5E7EB',
          borderRadius: '16px',
          padding: '1.25rem 1.75rem',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '1rem',
          flexWrap: 'wrap',
          marginBottom: '1.5rem',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
          <div className="donezo-org-icon" style={{ width: 44, height: 44 }}>
            <Building2 size={22} color="#1B4332" />
          </div>
          <div>
            <span style={{ fontSize: '0.78rem', color: '#6B7280', textTransform: 'uppercase', letterSpacing: '0.5px', fontWeight: 700 }}>
              Active Organisation
            </span>
            <select
              style={{
                display: 'block',
                border: 'none',
                fontSize: '1.15rem',
                fontWeight: 800,
                color: '#111827',
                background: 'transparent',
                cursor: 'pointer',
                outline: 'none',
                padding: '2px 0',
              }}
              value={selectedOrgId}
              onChange={(e) => onSelectOrgId(e.target.value)}
            >
              {organizations.map((org) => (
                <option key={org._id} value={org._id}>
                  {org.name} ({org.code})
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>
      */}

      {/* --- DIRECT EVALUATION DASHBOARD --- */}
      <section>
        {/* Header & Phase Switcher */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-start',
            marginBottom: '1.25rem',
            flexWrap: 'wrap',
            gap: '1rem',
          }}
        >
          <div>
            <h2 style={{ fontSize: '1.65rem', fontWeight: 800, color: '#111827', margin: 0 }}>
              Wheel of Life Evaluation Dashboard
            </h2>
            <p style={{ color: '#6B7280', marginTop: '0.4rem', fontSize: '0.9rem' }}>
              {isGeneralClients ? (
                <>Lock or unlock Wheel of Life access and review 8-dimensional transformation progression for <strong>{currentOrg?.name}</strong></>
              ) : (
                <>Select a division to lock/unlock Wheel of Life access and review 8-dimensional transformation progression for <strong>{currentOrg?.name}</strong></>
              )}
            </p>
          </div>

          {/* Phase Selector Tabs (Pre & Post only for General Clients; Pre, Mid & Post for Corporate) */}
          <div style={{ display: 'flex', background: '#EAEFF2', padding: '4px', borderRadius: '12px', gap: '4px' }}>
            {(isGeneralClients ? ['pre', 'post'] : ['pre', 'mid', 'post']).map((ph) => (
              <button
                key={ph}
                type="button"
                onClick={() => {
                  setActivePhase(ph);
                  setExpandedEmployeeId(null);
                }}
                style={{
                  border: 'none',
                  background: activePhase === ph ? '#FFFFFF' : 'transparent',
                  color: activePhase === ph ? '#1B4332' : '#4B5563',
                  padding: '8px 18px',
                  borderRadius: '8px',
                  fontWeight: 700,
                  fontSize: '0.88rem',
                  cursor: 'pointer',
                  boxShadow: activePhase === ph ? '0 2px 6px rgba(0,0,0,0.05)' : 'none',
                }}
              >
                {ph.toUpperCase()}-EVALUATION
              </button>
            ))}
          </div>
        </div>

        {/* Monthly Cycle Selector & Published Months Overview (General Clients Only) */}
        {isGeneralClients && (
          <div
            style={{
              background: '#FFFFFF',
              border: '1.5px solid #E5E7EB',
              borderRadius: '16px',
              padding: '1.15rem 1.35rem',
              marginBottom: '1.15rem',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.9rem',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.85rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                <Calendar size={17} color="#1B4332" />
                <div>
                  <span style={{ fontSize: '0.8rem', fontWeight: 800, color: '#1B4332', textTransform: 'uppercase', letterSpacing: '0.5px', display: 'block' }}>
                    Monthly Wheel of Life Publishing
                  </span>
                  <span style={{ fontSize: '0.76rem', color: '#6B7280' }}>
                    Choose any month to publish or manage its Pre &amp; Post evaluations independently
                  </span>
                </div>
              </div>

              <MonthCalendarPicker
                value={selectedMonth}
                onChange={(m) => {
                  setSelectedMonth(m);
                  setExpandedEmployeeId(null);
                }}
                label="Select Month:"
              />
            </div>

            {/* Quick Chips for Active / Configured Months */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
              <span style={{ fontSize: '0.75rem', fontWeight: 700, color: '#64748B', marginRight: '4px' }}>
                Months:
              </span>
              {Array.from(new Set([selectedMonth, ...availableMonths])).sort().reverse().map((mKey) => {
                const cycle = (config?.monthlyCycles || []).find((c) => c.month === mKey);
                const preOpen = Boolean(cycle?.prePublished) || (cycle?.preUnlockedEmployees?.length || 0) > 0;
                const postOpen = Boolean(cycle?.postPublished) || (cycle?.postUnlockedEmployees?.length || 0) > 0;
                const isSelected = mKey === selectedMonth;
                return (
                  <button
                    key={mKey}
                    type="button"
                    onClick={() => {
                      setSelectedMonth(mKey);
                      setExpandedEmployeeId(null);
                    }}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '6px',
                      padding: '6px 12px',
                      borderRadius: '10px',
                      fontSize: '0.78rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                      border: isSelected ? '2px solid #1B4332' : '1px solid #E2E8F0',
                      background: isSelected ? '#E8F5E9' : '#F8FAFC',
                      color: isSelected ? '#1B4332' : '#475569',
                    }}
                  >
                    <span>{formatMonthShort(mKey)}</span>
                    <span
                      style={{
                        fontSize: '0.66rem',
                        padding: '1px 6px',
                        borderRadius: '999px',
                        fontWeight: 800,
                        background: preOpen ? '#DCFCE7' : '#F1F5F9',
                        color: preOpen ? '#15803D' : '#94A3B8',
                      }}
                    >
                      PRE {preOpen ? '●' : '○'}
                    </span>
                    <span
                      style={{
                        fontSize: '0.66rem',
                        padding: '1px 6px',
                        borderRadius: '999px',
                        fontWeight: 800,
                        background: postOpen ? '#DCFCE7' : '#F1F5F9',
                        color: postOpen ? '#15803D' : '#94A3B8',
                      }}
                    >
                      POST {postOpen ? '●' : '○'}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Division Chooser Tabs (Corporate Only) */}
        {!isGeneralClients && (
        <div
          style={{
            background: '#FFFFFF',
            border: '1.5px solid #E5E7EB',
            borderRadius: '16px',
            padding: '1.15rem 1.35rem',
            marginBottom: '1.25rem',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.75rem', flexWrap: 'wrap', gap: '0.5rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <Users size={16} color="#1B4332" />
              <span style={{ fontSize: '0.8rem', fontWeight: 800, color: '#1B4332', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                Select Division to Manage & View
              </span>
            </div>
            <span style={{ fontSize: '0.76rem', color: '#6B7280' }}>
              Choose a division to unlock or lock access and view enrolled employees
            </span>
          </div>

          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
            {/* All Divisions Tab */}
            <button
              type="button"
              onClick={() => {
                setActiveRoleFilter('All');
                setExpandedEmployeeId(null);
              }}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '8px',
                padding: '8px 16px',
                borderRadius: '10px',
                fontSize: '0.82rem',
                fontWeight: 700,
                cursor: 'pointer',
                border: activeRoleFilter === 'All' ? '2px solid #1B4332' : '1px solid #E5E7EB',
                background: activeRoleFilter === 'All' ? '#E8F5E9' : '#FFFFFF',
                color: activeRoleFilter === 'All' ? '#1B4332' : '#4B5563',
                transition: 'all 0.15s ease',
              }}
            >
              <span>All Divisions</span>
              <span
                style={{
                  fontSize: '0.72rem',
                  background: activeRoleFilter === 'All' ? '#C7E8D6' : '#F1F5F9',
                  color: activeRoleFilter === 'All' ? '#1B4332' : '#4B5563',
                  padding: '1px 7px',
                  borderRadius: '999px',
                  fontWeight: 800,
                }}
              >
                {totalAllEmployees || results.length}
              </span>
            </button>

            {/* Individual Division Tabs */}
            {availableDivisions.map((div) => {
              const isSelected = activeRoleFilter.toLowerCase().trim() === div.name.toLowerCase().trim();
              const isUnlocked = div.isUnlocked;

              return (
                <button
                  key={div.name}
                  type="button"
                  onClick={() => {
                    setActiveRoleFilter(div.name);
                    setExpandedEmployeeId(null);
                  }}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '7px',
                    padding: '8px 15px',
                    borderRadius: '10px',
                    fontSize: '0.82rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                    border: isSelected ? '2px solid #1B4332' : '1px solid #E5E7EB',
                    background: isSelected ? '#E8F5E9' : '#FFFFFF',
                    color: isSelected ? '#1B4332' : '#4B5563',
                    transition: 'all 0.15s ease',
                  }}
                >
                  <span>{div.name}</span>
                  <span
                    style={{
                      fontSize: '0.72rem',
                      background: isSelected ? '#C7E8D6' : '#F1F5F9',
                      color: isSelected ? '#1B4332' : '#4B5563',
                      padding: '1px 6px',
                      borderRadius: '999px',
                      fontWeight: 800,
                    }}
                  >
                    {div.total}
                  </span>
                  <span
                    title={isUnlocked ? `${div.name} is Unlocked (Open)` : `${div.name} is Locked (Closed)`}
                    style={{
                      fontSize: '0.68rem',
                      padding: '2px 7px',
                      borderRadius: '999px',
                      fontWeight: 800,
                      background: isUnlocked ? '#DCFCE7' : '#FEE2E2',
                      color: isUnlocked ? '#15803D' : '#991B1B',
                      border: `1px solid ${isUnlocked ? '#86EFAC' : '#FCA5A5'}`,
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '3px',
                    }}
                  >
                    {isUnlocked ? <Unlock size={10} /> : <Lock size={10} />}
                    <span>{isUnlocked ? 'Open' : 'Locked'}</span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>
        )}

        {/* Access & Publishing Control Card */}
        {isGeneralClients ? (
          <div
            style={{
              background: '#FFFFFF',
              border: '1.5px solid #E5E7EB',
              borderRadius: '16px',
              padding: '1.15rem 1.4rem',
              marginBottom: '1.5rem',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '1rem',
            }}
          >
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', flexWrap: 'wrap' }}>
                <h3 style={{ margin: 0, fontSize: '1.02rem', fontWeight: 800, color: '#111827' }}>
                  {formatMonthLong(selectedMonth)} — {activePhase.toUpperCase()}-Evaluation Access
                </h3>
                {(() => {
                  const unlockedCount = results.filter((r) => isClientUnlocked(r.employee._id)).length;
                  const badgeBg = isMonthPublishedToAll
                    ? '#DCFCE7'
                    : unlockedCount > 0
                      ? '#FEF3C7'
                      : '#FEE2E2';
                  const badgeColor = isMonthPublishedToAll
                    ? '#15803D'
                    : unlockedCount > 0
                      ? '#B45309'
                      : '#991B1B';
                  const badgeBorder = isMonthPublishedToAll
                    ? '#86EFAC'
                    : unlockedCount > 0
                      ? '#FDE68A'
                      : '#FCA5A5';
                  const badgeText = isMonthPublishedToAll
                    ? 'Published to All Clients'
                    : unlockedCount > 0
                      ? `${unlockedCount} / ${results.length} Clients Unlocked`
                      : 'Locked (Draft)';
                  return (
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 4,
                        padding: '2px 9px',
                        borderRadius: '999px',
                        fontSize: '0.73rem',
                        fontWeight: 800,
                        background: badgeBg,
                        color: badgeColor,
                        border: `1px solid ${badgeBorder}`,
                      }}
                    >
                      {isMonthPublishedToAll || unlockedCount > 0 ? <Unlock size={11} /> : <Lock size={11} />}
                      {badgeText}
                    </span>
                  );
                })()}
              </div>
              <p style={{ margin: '0.25rem 0 0', fontSize: '0.82rem', color: '#6B7280' }}>
                Publish {formatMonthShort(selectedMonth)} {activePhase.toUpperCase()} for all clients at once, or lock/unlock individual clients below.
              </p>
            </div>

            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', alignItems: 'center' }}>
              {!readOnly && (
                <>
                  <button
                    type="button"
                    disabled={updatingPublish}
                    onClick={() => handleSetMonthAccessForAll(true)}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '5px',
                      background: '#1B4332',
                      color: '#FFFFFF',
                      border: 'none',
                      padding: '7px 13px',
                      borderRadius: '8px',
                      fontSize: '0.78rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    <Unlock size={14} /> Publish {formatMonthShort(selectedMonth)} to All
                  </button>
                  <button
                    type="button"
                    disabled={updatingPublish}
                    onClick={() => handleSetMonthAccessForAll(false)}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '5px',
                      background: '#FEF2F2',
                      color: '#991B1B',
                      border: '1px solid #FECACA',
                      padding: '7px 12px',
                      borderRadius: '8px',
                      fontSize: '0.78rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    <Lock size={14} /> Lock All
                  </button>
                </>
              )}

              <button type="button" className="donezo-btn-secondary" onClick={handleDownloadTemplate}>
                <FileDown size={14} /> Template
              </button>

              {!readOnly && (
                <label className="donezo-btn-secondary" style={{ cursor: 'pointer' }}>
                  <Upload size={14} /> Bulk Import
                  <input type="file" accept=".xlsx, .xls" style={{ display: 'none' }} onChange={handleBulkImportMarks} />
                </label>
              )}

              <button type="button" className="donezo-btn-primary" onClick={handleExportPhaseData}>
                <FileDown size={14} /> Export All
              </button>
            </div>
          </div>
        ) : activeRoleFilter !== 'All' ? (
          /* Specific Division Selected View */
          <div
            style={{
              background: '#FFFFFF',
              border: '1.5px solid #E5E7EB',
              borderRadius: '16px',
              padding: '1.35rem 1.5rem',
              marginBottom: '1.5rem',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '1.25rem',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', flexWrap: 'wrap' }}>
              <div
                style={{
                  width: 48,
                  height: 48,
                  borderRadius: '12px',
                  background: isDivisionUnlocked(activeRoleFilter) ? '#DCFCE7' : '#F1F5F9',
                  color: isDivisionUnlocked(activeRoleFilter) ? '#15803D' : '#64748B',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                {isDivisionUnlocked(activeRoleFilter) ? <Unlock size={24} /> : <Lock size={24} />}
              </div>

              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                  <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 800, color: '#111827' }}>
                    {activeRoleFilter}
                  </h3>
                  <span
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 4,
                      padding: '2px 9px',
                      borderRadius: '999px',
                      fontSize: '0.75rem',
                      fontWeight: 800,
                      background: isDivisionUnlocked(activeRoleFilter) ? '#DCFCE7' : '#FEE2E2',
                      color: isDivisionUnlocked(activeRoleFilter) ? '#15803D' : '#991B1B',
                      border: `1px solid ${isDivisionUnlocked(activeRoleFilter) ? '#86EFAC' : '#FCA5A5'}`,
                    }}
                  >
                    {isDivisionUnlocked(activeRoleFilter) ? '🟢 UNLOCKED (Submissions Open)' : '🔒 LOCKED (Submissions Closed)'}
                  </span>
                </div>
                <p style={{ margin: '0.25rem 0 0', fontSize: '0.82rem', color: '#6B7280' }}>
                  {isDivisionUnlocked(activeRoleFilter)
                    ? `Employees in ${activeRoleFilter} can access and submit their ${activePhase.toUpperCase()} Wheel of Life evaluation.`
                    : `Wheel of Life is currently locked for ${activeRoleFilter}. Employees cannot view or submit until unlocked.`}
                </p>
              </div>

              {!readOnly && (
                <button
                  type="button"
                  onClick={() => handleToggleDivisionLock(activeRoleFilter)}
                  disabled={updatingPublish}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    padding: '0.55rem 1.25rem',
                    borderRadius: '10px',
                    fontWeight: 800,
                    fontSize: '0.84rem',
                    cursor: 'pointer',
                    transition: 'all 0.15s ease',
                    background: isDivisionUnlocked(activeRoleFilter) ? '#FEF2F2' : '#1B4332',
                    color: isDivisionUnlocked(activeRoleFilter) ? '#991B1B' : '#FFFFFF',
                    border: isDivisionUnlocked(activeRoleFilter) ? '1.5px solid #F87171' : 'none',
                    boxShadow: isDivisionUnlocked(activeRoleFilter) ? 'none' : '0 2px 6px rgba(27,67,50,0.2)',
                  }}
                  title={isDivisionUnlocked(activeRoleFilter) ? `Lock ${activeRoleFilter}` : `Unlock ${activeRoleFilter}`}
                >
                  {isDivisionUnlocked(activeRoleFilter) ? (
                    <>
                      <Lock size={15} />
                      <span>Lock {activeRoleFilter}</span>
                    </>
                  ) : (
                    <>
                      <Unlock size={15} />
                      <span>Unlock {activeRoleFilter}</span>
                    </>
                  )}
                </button>
              )}
            </div>

            {/* Action Buttons (Template / Bulk Import / Export) */}
            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
              <button type="button" className="donezo-btn-secondary" onClick={handleDownloadTemplate} title="Download Excel template for this division">
                <FileDown size={14} /> Template
              </button>

              {!readOnly && (
                <label className="donezo-btn-secondary" style={{ cursor: 'pointer' }} title="Import marks from Excel">
                  <Upload size={14} /> Bulk Import
                  <input type="file" accept=".xlsx, .xls" style={{ display: 'none' }} onChange={handleBulkImportMarks} />
                </label>
              )}

              <button type="button" className="donezo-btn-primary" onClick={handleExportPhaseData} title="Export data for this division">
                <FileDown size={14} /> Export {activeRoleFilter}
              </button>
            </div>
          </div>
        ) : (
          /* All Divisions Overview Matrix */
          <div
            style={{
              background: '#FFFFFF',
              border: '1.5px solid #E5E7EB',
              borderRadius: '16px',
              padding: '1.35rem 1.5rem',
              marginBottom: '1.5rem',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', flexWrap: 'wrap', gap: '0.75rem' }}>
              <div>
                <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 800, color: '#111827' }}>
                  Division-by-Division Access Status
                </h3>
                <p style={{ margin: '0.2rem 0 0', fontSize: '0.8rem', color: '#6B7280' }}>
                  Independently lock or unlock Wheel of Life for each division or use master controls
                </p>
              </div>

              <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                {!readOnly && (
                  <>
                    <button
                      type="button"
                      onClick={() => handleSetAllDivisionsAccess(true)}
                      disabled={updatingPublish}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '5px',
                        background: '#E8F5E9',
                        color: '#1B4332',
                        border: '1px solid #A7F3D0',
                        padding: '6px 12px',
                        borderRadius: '8px',
                        fontSize: '0.78rem',
                        fontWeight: 700,
                        cursor: 'pointer',
                      }}
                    >
                      <Unlock size={14} /> Unlock All
                    </button>

                    <button
                      type="button"
                      onClick={() => handleSetAllDivisionsAccess(false)}
                      disabled={updatingPublish}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '5px',
                        background: '#FEF2F2',
                        color: '#991B1B',
                        border: '1px solid #FECACA',
                        padding: '6px 12px',
                        borderRadius: '8px',
                        fontSize: '0.78rem',
                        fontWeight: 700,
                        cursor: 'pointer',
                      }}
                    >
                      <Lock size={14} /> Lock All
                    </button>
                  </>
                )}

                <button type="button" className="donezo-btn-secondary" onClick={handleDownloadTemplate} title="Download Excel template">
                  <FileDown size={14} /> Template
                </button>

                {!readOnly && (
                  <label className="donezo-btn-secondary" style={{ cursor: 'pointer' }} title="Import marks from Excel">
                    <Upload size={14} /> Bulk Import
                    <input type="file" accept=".xlsx, .xls" style={{ display: 'none' }} onChange={handleBulkImportMarks} />
                  </label>
                )}

                <button type="button" className="donezo-btn-primary" onClick={handleExportPhaseData} title="Export all division data">
                  <FileDown size={14} /> Export All
                </button>
              </div>
            </div>

            {/* Division Matrix Cards */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '0.75rem' }}>
              {availableDivisions.map((div) => {
                const isUnlocked = div.isUnlocked;
                return (
                  <div
                    key={div.name}
                    style={{
                      background: isUnlocked ? '#F0FDF4' : '#F9FAFB',
                      border: `1.5px solid ${isUnlocked ? '#BBF7D0' : '#E5E7EB'}`,
                      borderRadius: '12px',
                      padding: '0.85rem 1rem',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                    }}
                  >
                    <div>
                      <div style={{ fontWeight: 800, fontSize: '0.88rem', color: '#111827' }}>
                        {div.name}
                      </div>
                      <div style={{ fontSize: '0.74rem', color: '#6B7280', marginTop: '2px' }}>
                        {div.total} participants • {div.submitted} submitted
                      </div>
                      <div style={{ marginTop: '5px' }}>
                        <span
                          style={{
                            fontSize: '0.7rem',
                            padding: '1px 7px',
                            borderRadius: '999px',
                            fontWeight: 800,
                            background: isUnlocked ? '#DCFCE7' : '#FEE2E2',
                            color: isUnlocked ? '#15803D' : '#991B1B',
                            border: `1px solid ${isUnlocked ? '#86EFAC' : '#FCA5A5'}`,
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '3px',
                          }}
                        >
                          {isUnlocked ? <Unlock size={10} /> : <Lock size={10} />}
                          <span>{isUnlocked ? 'Unlocked' : 'Locked'}</span>
                        </span>
                      </div>
                    </div>

                    {!readOnly && (
                      <button
                        type="button"
                        onClick={() => handleToggleDivisionLock(div.name)}
                        disabled={updatingPublish}
                        style={{
                          background: isUnlocked ? '#FEF2F2' : '#1B4332',
                          color: isUnlocked ? '#991B1B' : '#FFFFFF',
                          border: isUnlocked ? '1px solid #F87171' : 'none',
                          padding: '5px 10px',
                          borderRadius: '8px',
                          fontSize: '0.74rem',
                          fontWeight: 700,
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '4px',
                        }}
                      >
                        {isUnlocked ? <Lock size={12} /> : <Unlock size={12} />}
                        <span>{isUnlocked ? 'Lock' : 'Unlock'}</span>
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Metrics Row */}
        <div className="donezo-metrics-grid" style={{ marginBottom: '1.5rem' }}>
          <div className="donezo-metric-card">
            <span className="metric-title">{isGeneralClients ? 'Enrolled Clients' : 'Enrolled Participants'}</span>
            <div className="metric-value">
              {loading ? <SkeletonBox width="60px" height="32px" /> : totalCount}
            </div>
            <span className="metric-sub">
              {isGeneralClients ? 'General Clients' : `In ${activeRoleFilter === 'All' ? 'all divisions' : activeRoleFilter}`}
            </span>
          </div>
          <div className="donezo-metric-card">
            <span className="metric-title">Submitted</span>
            <div className="metric-value" style={{ color: '#1B4332' }}>
              {loading ? <SkeletonBox width="60px" height="32px" /> : submittedCount}
            </div>
            <span className="metric-sub">Evaluations recorded</span>
          </div>
          <div className="donezo-metric-card">
            <span className="metric-title">Pending</span>
            <div className="metric-value" style={{ color: '#D97706' }}>
              {loading ? <SkeletonBox width="60px" height="32px" /> : totalCount - submittedCount}
            </div>
            <span className="metric-sub">Awaiting completion</span>
          </div>
          <div className="donezo-metric-card">
            <span className="metric-title">Completion Rate</span>
            <div className="metric-value">
              {loading ? <SkeletonBox width="74px" height="32px" /> : `${completionRate}%`}
            </div>
            <span className="metric-sub">Participation progress</span>
          </div>
        </div>

        {/* Search & Header Bar */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem', gap: '1rem', flexWrap: 'wrap' }}>
          <div>
            <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 800, color: '#111827' }}>
              {isGeneralClients
                ? 'General Clients'
                : `Employees in ${activeRoleFilter === 'All' ? 'All Divisions' : activeRoleFilter}`}
            </h3>
            <span style={{ fontSize: '0.78rem', color: '#6B7280' }}>
              Showing {results.length} {isGeneralClients ? 'client' : 'participant'}{results.length !== 1 ? 's' : ''}
            </span>
          </div>

          <div className="donezo-search-wrapper" style={{ maxWidth: '340px' }}>
            <Search size={16} className="donezo-search-icon" />
            <input
              type="text"
              className="donezo-search-input"
              placeholder={isGeneralClients ? 'Search clients...' : `Search employees in ${activeRoleFilter}...`}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
        </div>

          {/* Accordion Table (Identical structure to AdminStudentEvaluation.jsx) */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            {loading ? (
              <div style={{ background: '#FFFFFF', borderRadius: '16px', border: '1px solid #E5E7EB' }}>
                <AdminLoader label="Loading evaluations..." minHeight="200px" />
              </div>
            ) : results.length === 0 ? (
              <div style={{ background: '#FFFFFF', padding: '3rem', textAlign: 'center', borderRadius: '16px', color: '#9CA3AF' }}>
                No participants found for this selection.
              </div>
            ) : (
              results.map((item) => {
                const isExpanded = expandedEmployeeId === item.employee._id;
                const sub = item.submission;
                const viewMode = viewModes[item.employee._id] || 'radar';

                return (
                  <div key={item.employee._id} className="eval-card-item">
                    {/* Header */}
                    <div
                      className={`eval-card-header ${isExpanded ? 'expanded' : ''}`}
                      onClick={() => setExpandedEmployeeId(isExpanded ? null : item.employee._id)}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                        <div
                          style={{
                            width: 40,
                            height: 40,
                            borderRadius: '50%',
                            background: item.submitted ? '#E8F5E9' : '#F3F4F6',
                            color: item.submitted ? '#1B4332' : '#6B7280',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontWeight: 800,
                            fontSize: '0.95rem',
                          }}
                        >
                          {item.employee.firstName[0]}
                          {item.employee.lastName[0]}
                        </div>
                        <div>
                          <div style={{ fontWeight: 800, color: '#111827', fontSize: '0.98rem' }}>
                            {item.employee.firstName} {item.employee.lastName}
                          </div>
                          <div style={{ fontSize: '0.8rem', color: '#6B7280' }}>
                            {item.employee.email} • <strong>{item.employee.position}</strong>
                          </div>
                        </div>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.9rem', flexWrap: 'wrap' }}>
                        {isGeneralClients ? (
                          <div
                            style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}
                            onClick={(e) => e.stopPropagation()}
                          >
                            {['pre', 'post'].map((ph) => {
                              const unlocked = isClientUnlocked(item.employee._id, ph);
                              const label = ph === 'pre' ? 'Pre' : 'Post';
                              return !readOnly ? (
                                <button
                                  key={ph}
                                  type="button"
                                  disabled={updatingPublish}
                                  onClick={(e) => handleToggleClientLock(item.employee._id, e, ph)}
                                  title={
                                    unlocked
                                      ? `Click to Lock ${formatMonthShort(selectedMonth)} ${label} for ${item.employee.firstName}`
                                      : `Click to Unlock ${formatMonthShort(selectedMonth)} ${label} for ${item.employee.firstName}`
                                  }
                                  style={{
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: 4,
                                    padding: '4px 10px',
                                    borderRadius: '8px',
                                    fontSize: '0.73rem',
                                    fontWeight: 700,
                                    cursor: 'pointer',
                                    background: unlocked ? '#DCFCE7' : '#F3F4F6',
                                    color: unlocked ? '#15803D' : '#374151',
                                    border: `1px solid ${unlocked ? '#86EFAC' : '#D1D5DB'}`,
                                  }}
                                >
                                  {unlocked ? <Unlock size={11} /> : <Lock size={11} />}
                                  <span>{unlocked ? `${label}: Open` : `Unlock ${label}`}</span>
                                </button>
                              ) : (
                                <span
                                  key={ph}
                                  style={{
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: 4,
                                    padding: '3px 9px',
                                    borderRadius: '999px',
                                    fontSize: '0.72rem',
                                    fontWeight: 800,
                                    background: unlocked ? '#DCFCE7' : '#FEE2E2',
                                    color: unlocked ? '#15803D' : '#991B1B',
                                    border: `1px solid ${unlocked ? '#86EFAC' : '#FCA5A5'}`,
                                  }}
                                >
                                  {unlocked ? <Unlock size={10} /> : <Lock size={10} />}
                                  {label}: {unlocked ? 'Open' : 'Locked'}
                                </span>
                              );
                            })}
                          </div>
                        ) : (
                          <span className={`donezo-badge donezo-badge-${item.employee.division.toLowerCase().replace(/[^a-z]/g, '')}`}>
                            {item.employee.division}
                          </span>
                        )}

                        {item.submitted ? (
                          <span style={{ color: '#059669', fontSize: '0.82rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: 4 }}>
                            <CheckCircle size={15} /> Submitted
                            {sub?.submittedAt && ` (${new Date(sub.submittedAt).toLocaleDateString()})`}
                          </span>
                        ) : (
                          <span style={{ color: '#D97706', fontSize: '0.82rem', fontWeight: 600 }}>
                            Pending
                          </span>
                        )}

                        {item.submitted && (
                          <div style={{ fontSize: '0.9rem', fontWeight: 800, color: '#1B4332', background: '#D8F3DC', padding: '0.25rem 0.65rem', borderRadius: '8px' }}>
                            {sub?.totalAverage || 0} / 10
                          </div>
                        )}

                        <button
                          type="button"
                          style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: '#6B7280' }}
                        >
                          {isExpanded ? <ChevronUp size={20} /> : <ChevronDown size={20} />}
                        </button>
                      </div>
                    </div>

                    {/* Expanded Body (Radar, Bar progression, Answers) */}
                    {isExpanded && (
                      <div className="eval-card-body">
                        {isGeneralClients ? (
                          <div>
                            {/* Action Header for General Clients */}
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem', marginBottom: '1rem' }}>
                              <div style={{ fontSize: '0.84rem', color: '#475569', fontWeight: 600 }}>
                                {item.submitted
                                  ? `${formatMonthShort(selectedMonth)} ${activePhase.toUpperCase()}-Evaluation Submitted (Avg: ${sub?.totalAverage || 0} / 10)`
                                  : `Not yet submitted for ${formatMonthShort(selectedMonth)} ${activePhase.toUpperCase()}-Evaluation`}
                              </div>

                              {item.submitted && !readOnly && (
                                <button
                                  type="button"
                                  onClick={() => handleDeleteEvaluation(item.employee._id, `${item.employee.firstName} ${item.employee.lastName}`)}
                                  style={{
                                    background: '#FEF2F2',
                                    color: '#DC2626',
                                    border: '1px solid #FECACA',
                                    padding: '0.4rem 0.85rem',
                                    borderRadius: '8px',
                                    fontSize: '0.78rem',
                                    fontWeight: 700,
                                    cursor: 'pointer',
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: 4,
                                  }}
                                >
                                  <Trash2 size={14} /> Delete {formatMonthShort(selectedMonth)} {activePhase.toUpperCase()} (Allow Retake)
                                </button>
                              )}
                            </div>

                            {/* Interactive Specific-Month & Month-Wise Comparison Panel */}
                            <MonthlyWheelComparisonPanel
                              monthlySubmissions={item.monthlySubmissions || {}}
                              allSubmissions={item.allSubmissions || []}
                              defaultMonth={selectedMonth}
                              compact={true}
                            />

                            {/* Detailed Question Responses Table for Selected Month & Phase */}
                            {item.submitted && (
                              <div style={{ marginTop: '1.25rem' }}>
                                <h4 style={{ margin: '1rem 0 0.5rem', fontSize: '0.9rem', fontWeight: 700, color: '#374151' }}>
                                  Detailed Question Responses — {formatMonthShort(selectedMonth)} {activePhase.toUpperCase()} (0 = No/Never, 1 = Sometimes, 2 = Yes/Consistently)
                                </h4>
                                <div style={{ maxHeight: '240px', overflowY: 'auto', border: '1px solid #E5E7EB', borderRadius: '10px' }}>
                                  <table className="donezo-table" style={{ fontSize: '0.8rem' }}>
                                    <thead>
                                      <tr>
                                        <th>#</th>
                                        <th>Dimension</th>
                                        <th>Question Statement</th>
                                        <th style={{ textAlign: 'right' }}>Score (0–2)</th>
                                      </tr>
                                    </thead>
                                    <tbody>
                                      {wheelOfLifeQuestions.map((q, idx) => {
                                        const scoreVal = sub?.answers?.[q.id] ?? (typeof sub?.answers?.get === 'function' ? sub?.answers?.get(q.id) : 0);
                                        const label = scoreVal === 2 ? 'Yes' : scoreVal === 1 ? 'Sometimes' : 'No';
                                        return (
                                          <tr key={q.id}>
                                            <td>{idx + 1}</td>
                                            <td><strong>{wheelOfLifeDimensions[q.dimension]?.shortName}</strong></td>
                                            <td>{q.text}</td>
                                            <td style={{ textAlign: 'right', fontWeight: 700, color: '#1B4332' }}>
                                              {scoreVal} / 2 ({label})
                                            </td>
                                          </tr>
                                        );
                                      })}
                                    </tbody>
                                  </table>
                                </div>
                              </div>
                            )}
                          </div>
                        ) : item.submitted ? (
                          <div>
                            {/* Toggle between Radar Chart & Progression */}
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
                              <div style={{ display: 'flex', gap: '0.5rem' }}>
                                <button
                                  type="button"
                                  className={`donezo-filter-pill ${viewMode === 'radar' ? 'active' : ''}`}
                                  onClick={() => setViewModes({ ...viewModes, [item.employee._id]: 'radar' })}
                                >
                                  Current Phase Wheel of Life
                                </button>
                                <button
                                  type="button"
                                  className={`donezo-filter-pill ${viewMode === 'progression' ? 'active' : ''}`}
                                  onClick={() => setViewModes({ ...viewModes, [item.employee._id]: 'progression' })}
                                >
                                  3-Phase Progression Trajectory
                                </button>
                              </div>

                              {!readOnly && (
                                <button
                                  type="button"
                                  onClick={() => handleDeleteEvaluation(item.employee._id, `${item.employee.firstName} ${item.employee.lastName}`)}
                                  style={{
                                    background: '#FEF2F2',
                                    color: '#DC2626',
                                    border: '1px solid #FECACA',
                                    padding: '0.4rem 0.85rem',
                                    borderRadius: '8px',
                                    fontSize: '0.78rem',
                                    fontWeight: 700,
                                    cursor: 'pointer',
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: 4,
                                  }}
                                >
                                  <Trash2 size={14} /> Delete Submission (Allow Retake)
                                </button>
                              )}
                            </div>

                            {/* Charts */}
                            {viewMode === 'radar' ? (
                              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(380px, 1fr))', gap: '1.5rem', marginBottom: '1.5rem' }}>
                                <WheelOfLifeChart activeDimensions={sub?.dimensions} title={`${activePhase.toUpperCase()} Wheel of Life`} />
                                <div>
                                  <h4 style={{ margin: '0 0 1rem', fontSize: '0.95rem', fontWeight: 700 }}>
                                    8 Dimension Scores (/ 10)
                                  </h4>
                                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem' }}>
                                    {Object.keys(wheelOfLifeDimensions).map((k) => {
                                      const dim = wheelOfLifeDimensions[k];
                                      return (
                                        <div key={k} style={{ padding: '0.65rem 0.85rem', background: '#F8F9FA', borderRadius: '8px', border: '1px solid #E5E7EB', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                          <span style={{ fontSize: '0.8rem', fontWeight: 600 }}>{dim.shortName}</span>
                                          <strong style={{ color: dim.color }}>{sub?.dimensions?.[k] || 0}</strong>
                                        </div>
                                      );
                                    })}
                                  </div>
                                </div>
                              </div>
                            ) : (
                              <div style={{ marginBottom: '1.5rem' }}>
                                <ProgressionChart
                                  preDimensions={item.submissions?.pre?.dimensions}
                                  midDimensions={item.submissions?.mid?.dimensions}
                                  postDimensions={item.submissions?.post?.dimensions}
                                />
                              </div>
                            )}

                            {/* Detailed Question Answers Table */}
                            <div>
                              <h4 style={{ margin: '1rem 0 0.5rem', fontSize: '0.9rem', fontWeight: 700, color: '#374151' }}>
                                Detailed Question Responses (0 = No/Never, 1 = Sometimes, 2 = Yes/Consistently)
                              </h4>
                              <div style={{ maxHeight: '240px', overflowY: 'auto', border: '1px solid #E5E7EB', borderRadius: '10px' }}>
                                <table className="donezo-table" style={{ fontSize: '0.8rem' }}>
                                  <thead>
                                    <tr>
                                      <th>#</th>
                                      <th>Dimension</th>
                                      <th>Question Statement</th>
                                      <th style={{ textAlign: 'right' }}>Score (0–2)</th>
                                    </tr>
                                  </thead>
                                  <tbody>
                                    {wheelOfLifeQuestions.map((q, idx) => {
                                      const scoreVal = sub?.answers?.[q.id] ?? (typeof sub?.answers?.get === 'function' ? sub?.answers?.get(q.id) : 0);
                                      const label = scoreVal === 2 ? 'Yes' : scoreVal === 1 ? 'Sometimes' : 'No';
                                      return (
                                        <tr key={q.id}>
                                          <td>{idx + 1}</td>
                                          <td><strong>{wheelOfLifeDimensions[q.dimension]?.shortName}</strong></td>
                                          <td>{q.text}</td>
                                          <td style={{ textAlign: 'right', fontWeight: 700, color: '#1B4332' }}>
                                            {scoreVal} / 2 ({label})
                                          </td>
                                        </tr>
                                      );
                                    })}
                                  </tbody>
                                </table>
                              </div>
                            </div>
                          </div>
                        ) : (
                          <div style={{ padding: '1.5rem', textAlign: 'center', color: '#6B7280' }}>
                            This participant has not yet submitted their {activePhase.toUpperCase()}-Evaluation.
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </section>
    </div>
  );
}
