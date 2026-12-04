import React, { useState, useEffect } from 'react';
import { X, FileSpreadsheet, Download, UploadCloud, CheckCircle2, AlertTriangle } from 'lucide-react';
import * as XLSX from 'xlsx';
import pupaApi from '../services/pupaApi';

const DEFAULT_DIVISIONS = [
  'Senior managers',
  'Managers',
  'Team lead',
  'Team members',
];

export default function BulkImportModal({ isOpen, onClose, onImported, organizations, defaultOrgId }) {
  const [selectedOrgId, setSelectedOrgId] = useState(defaultOrgId || (organizations?.[0]?._id || ''));
  const [selectedDivisionOverride, setSelectedDivisionOverride] = useState('');
  const [fetchedTiers, setFetchedTiers] = useState([]);
  const [parsedRows, setParsedRows] = useState([]);
  const [fileName, setFileName] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [importResult, setImportResult] = useState(null);

  useEffect(() => {
    if (defaultOrgId) {
      setSelectedOrgId(defaultOrgId);
    } else if (!selectedOrgId && organizations?.length > 0) {
      setSelectedOrgId(organizations[0]._id);
    }
  }, [defaultOrgId, organizations]);

  useEffect(() => {
    if (!selectedOrgId) {
      setFetchedTiers([]);
      return;
    }
    pupaApi
      .getOrganizationTiers(selectedOrgId)
      .then((res) => {
        if (res.data?.success && Array.isArray(res.data.tiers)) {
          setFetchedTiers(res.data.tiers);
        }
      })
      .catch(() => {
        setFetchedTiers([]);
      });
  }, [selectedOrgId]);

  if (!isOpen) return null;

  const currentOrg = organizations?.find((o) => o._id === selectedOrgId);
  const orgCustomTiers = currentOrg?.customTiers || [];
  const validDivisions = Array.from(
    new Set([...DEFAULT_DIVISIONS, ...orgCustomTiers, ...fetchedTiers])
  );

  const validateRow = (rowObj, divisionValue, allowedDivisions = validDivisions) => {
    const errors = [];
    if (!rowObj.firstName) errors.push('First Name is required');
    if (!rowObj.lastName) errors.push('Last Name is required');
    if (!rowObj.email || !rowObj.email.includes('@')) errors.push('Valid Email is required');
    if (!rowObj.position) errors.push('Position is required');
    if (
      !allowedDivisions.some((d) => d.toLowerCase() === String(divisionValue || '').toLowerCase())
    ) {
      errors.push(`Division must be one of: ${allowedDivisions.join(', ')}`);
    }
    return {
      ...rowObj,
      division: divisionValue,
      errors,
      isValid: errors.length === 0,
    };
  };

  const handleDivisionOverrideChange = (newDiv) => {
    setSelectedDivisionOverride(newDiv);
    if (parsedRows.length > 0) {
      setParsedRows((prev) =>
        prev.map((row) => {
          const targetDiv = newDiv || row.excelDivision || 'Team members';
          return validateRow(row, targetDiv, validDivisions);
        })
      );
    }
  };

  const handleRowDivisionChange = (rowIndex, newDiv) => {
    setParsedRows((prev) =>
      prev.map((row, i) => (i === rowIndex ? validateRow(row, newDiv, validDivisions) : row))
    );
  };

  // 1. Download sample Excel template
  const handleDownloadTemplate = () => {
    const chosenDiv = selectedDivisionOverride || 'Senior managers';
    const templateData = [
      {
        'First Name': 'Rajesh',
        'Last Name': 'Kumar',
        'Email': 'rajesh.kumar@example.com',
        'Phone': '+91 9876543210',
        'Position': 'Vice President Operations',
        'Division': chosenDiv,
        'Sub-Group': 'Executive Core',
      },
      {
        'First Name': 'Priya',
        'Last Name': 'Nair',
        'Email': 'priya.nair@example.com',
        'Phone': '+91 9876543211',
        'Position': 'Operations Manager',
        'Division': selectedDivisionOverride || 'Managers',
        'Sub-Group': 'Ops Squad A',
      },
      {
        'First Name': 'Vikram',
        'Last Name': 'Singh',
        'Email': 'vikram.singh@example.com',
        'Phone': '+91 9876543212',
        'Position': 'Clinical Team Lead',
        'Division': selectedDivisionOverride || 'Team lead',
        'Sub-Group': 'Clinical Team 1',
      },
      {
        'First Name': 'Amit',
        'Last Name': 'Sharma',
        'Email': 'amit.sharma@example.com',
        'Phone': '+91 9876543213',
        'Position': 'Healthcare Associate',
        'Division': selectedDivisionOverride || 'Team members',
        'Sub-Group': 'Clinical Team 1',
      },
    ];

    const worksheet = XLSX.utils.json_to_sheet(templateData);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Employees_Template');
    XLSX.writeFile(workbook, 'Pupa_Employees_Import_Template.xlsx');
  };

  // 2. Parse uploaded Excel / CSV file
  const handleFileUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setFileName(file.name);
    setError('');
    setImportResult(null);

    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const bstr = evt.target?.result;
        const workbook = XLSX.read(bstr, { type: 'binary' });
        const firstSheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[firstSheetName];
        const rawJson = XLSX.utils.sheet_to_json(worksheet, { defval: '' });

        if (!rawJson.length) {
          setError('Uploaded file contains no rows.');
          return;
        }

        const normalizeDiv = (divStr) => {
          if (!divStr) return 'Team members';
          const match = validDivisions.find((v) => v.toLowerCase() === divStr.trim().toLowerCase());
          return match || divStr.trim();
        };

        const validated = rawJson.map((row, idx) => {
          const firstName = String(row['First Name'] || row.firstName || '').trim();
          const lastName = String(row['Last Name'] || row.lastName || '').trim();
          const email = String(row['Email'] || row.email || '').trim().toLowerCase();
          const phone = String(row['Phone'] || row['Phone Number'] || row.phone || '').trim();
          const position = String(row['Position'] || row['Designation'] || row.position || '').trim();
          const rawDivision = String(row['Division'] || row['Tier'] || row.division || 'Team members').trim();
          const subGroup = String(row['Sub-Group'] || row['Sub Group'] || row.subGroup || '').trim() || null;

          const excelDivision = normalizeDiv(rawDivision);
          const effectiveDivision = selectedDivisionOverride || excelDivision;

          return validateRow(
            {
              rowIdx: idx + 2,
              firstName,
              lastName,
              email,
              phone,
              position,
              excelDivision,
              subGroup,
            },
            effectiveDivision,
            validDivisions
          );
        });

        setParsedRows(validated);
      } catch (err) {
        console.error(err);
        setError('Error reading Excel file. Please ensure it is a valid .xlsx or .csv.');
      }
    };

    reader.readAsBinaryString(file);
  };

  // 3. Submit parsed rows to backend
  const handleImportSubmit = async () => {
    if (!selectedOrgId) {
      setError('Please select an Organisation to import employees into.');
      return;
    }

    const validRows = parsedRows.filter((r) => r.isValid);
    if (!validRows.length) {
      setError('No valid rows found to import.');
      return;
    }

    setLoading(true);
    setError('');

    try {
      const res = await pupaApi.bulkUploadEmployees({
        organizationId: selectedOrgId,
        employees: validRows,
      });

      if (res.data?.success) {
        setImportResult(res.data.results);
        onImported();
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to bulk import employees');
    } finally {
      setLoading(false);
    }
  };

  const handleReset = () => {
    setParsedRows([]);
    setFileName('');
    setSelectedDivisionOverride('');
    setError('');
    setImportResult(null);
    onClose();
  };

  return (
    <div className="donezo-modal-backdrop" onClick={handleReset}>
      <div className="donezo-modal-card" style={{ maxWidth: '820px' }} onClick={(e) => e.stopPropagation()}>
        <div className="donezo-modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <div className="donezo-org-icon" style={{ width: 40, height: 40, background: '#E8F5E9' }}>
              <FileSpreadsheet size={22} color="#1B4332" />
            </div>
            <div>
              <h3 className="donezo-modal-title">Bulk Import Employees via Excel</h3>
              <p style={{ margin: 0, fontSize: '0.82rem', color: '#6B7280' }}>
                Quickly add cohorts divided into Senior managers, Managers, Team lead, Team members, or custom tiers
              </p>
            </div>
          </div>
          <button onClick={handleReset} style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: '#9CA3AF' }}>
            <X size={20} />
          </button>
        </div>

        {importResult ? (
          <div style={{ textAlign: 'center', padding: '1rem 0' }}>
            <div style={{ width: 56, height: 56, background: '#D8F3DC', borderRadius: '50%', margin: '0 auto 1rem', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <CheckCircle2 size={32} color="#1B4332" />
            </div>
            <h4 style={{ fontSize: '1.25rem', fontWeight: 700, margin: '0 0 0.5rem', color: '#1B4332' }}>
              Import Completed!
            </h4>
            <p style={{ color: '#4B5563', fontSize: '0.9rem', marginBottom: '1.5rem' }}>
              Successfully created <strong>{importResult.importedCount}</strong> employee accounts.
              {importResult.failedCount > 0 && ` (${importResult.failedCount} rows skipped due to duplicate emails or errors).`}
            </p>

            {importResult.errors?.length > 0 && (
              <div style={{ textAlign: 'left', background: '#FFFBEB', border: '1px solid #FDE68A', borderRadius: '12px', padding: '1rem', marginBottom: '1.5rem', maxHeight: '150px', overflowY: 'auto' }}>
                <strong style={{ color: '#92400E', fontSize: '0.85rem' }}>Skipped Rows:</strong>
                <ul style={{ margin: '0.5rem 0 0 1.25rem', padding: 0, fontSize: '0.82rem', color: '#B45309' }}>
                  {importResult.errors.map((err, idx) => (
                    <li key={idx}>Row {err.row} ({err.email || 'N/A'}): {err.reason}</li>
                  ))}
                </ul>
              </div>
            )}

            <button className="donezo-btn-primary" onClick={handleReset}>
              Close & View Directory
            </button>
          </div>
        ) : (
          <div>
            {error && (
              <div style={{ padding: '0.75rem', background: '#FEF2F2', color: '#DC2626', borderRadius: '10px', marginBottom: '1rem', fontSize: '0.85rem' }}>
                {error}
              </div>
            )}

            {/* Target Organisation, Target Division & Download Template */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr auto', gap: '0.85rem', alignItems: 'flex-end', marginBottom: '1.5rem' }}>
              <div className="donezo-form-group" style={{ margin: 0 }}>
                <label className="donezo-label">
                  Target Organisation <span className="req">*</span>
                </label>
                <select
                  className="donezo-select"
                  value={selectedOrgId}
                  onChange={(e) => {
                    setSelectedOrgId(e.target.value);
                    setSelectedDivisionOverride('');
                  }}
                >
                  <option value="">Select Organisation...</option>
                  {organizations.map((org) => (
                    <option key={org._id} value={org._id}>
                      {org.name} ({org.code})
                    </option>
                  ))}
                </select>
              </div>

              <div className="donezo-form-group" style={{ margin: 0 }}>
                <label className="donezo-label">
                  Select Division / Tier
                </label>
                <select
                  className="donezo-select"
                  value={selectedDivisionOverride}
                  onChange={(e) => handleDivisionOverrideChange(e.target.value)}
                >
                  <option value="">Use Division Column from Excel</option>
                  {validDivisions.map((div) => (
                    <option key={div} value={div}>
                      {div}
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="button"
                className="donezo-btn-secondary"
                style={{ height: '42px', justifyContent: 'center', whiteSpace: 'nowrap' }}
                onClick={handleDownloadTemplate}
              >
                <Download size={16} /> Download Template (.xlsx)
              </button>
            </div>

            {/* File Upload Dropzone */}
            <label className="donezo-dropzone" style={{ display: 'block', marginBottom: '1.5rem' }}>
              <input
                type="file"
                accept=".xlsx, .xls, .csv"
                style={{ display: 'none' }}
                onChange={handleFileUpload}
              />
              <UploadCloud size={36} color="#2D6A4F" style={{ margin: '0 auto 0.5rem' }} />
              <div style={{ fontWeight: 600, fontSize: '0.95rem', color: '#1B4332' }}>
                {fileName ? fileName : 'Click or drag Excel/CSV file here'}
              </div>
              <div style={{ fontSize: '0.8rem', color: '#6B7280', marginTop: '0.25rem' }}>
                Required columns: First Name, Last Name, Email, Position, Division
              </div>
            </label>

            {/* Parsed Rows Preview */}
            {parsedRows.length > 0 && (
              <div style={{ marginBottom: '1.5rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                  <span style={{ fontSize: '0.85rem', fontWeight: 600, color: '#374151' }}>
                    Preview ({parsedRows.filter((r) => r.isValid).length} ready to import, {parsedRows.filter((r) => !r.isValid).length} issues)
                  </span>
                </div>

                <div style={{ maxHeight: '220px', overflowY: 'auto', border: '1px solid #E5E7EB', borderRadius: '12px' }}>
                  <table className="donezo-table" style={{ fontSize: '0.8rem' }}>
                    <thead>
                      <tr>
                        <th>Row</th>
                        <th>Name</th>
                        <th>Email</th>
                        <th>Position</th>
                        <th>Division</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {parsedRows.map((r, i) => (
                        <tr key={i} style={{ background: r.isValid ? 'transparent' : '#FEF2F2' }}>
                          <td>#{r.rowIdx}</td>
                          <td><strong>{r.firstName} {r.lastName}</strong></td>
                          <td>{r.email}</td>
                          <td>{r.position}</td>
                          <td>
                            <select
                              value={r.division}
                              onChange={(e) => handleRowDivisionChange(i, e.target.value)}
                              style={{
                                padding: '4px 8px',
                                borderRadius: '8px',
                                border: '1px solid #D1D5DB',
                                background: '#FFFFFF',
                                fontSize: '0.78rem',
                                fontWeight: 600,
                                color: '#1B4332',
                                cursor: 'pointer',
                              }}
                            >
                              {Array.from(new Set([...validDivisions, ...(r.division ? [r.division] : [])])).map((div) => (
                                <option key={div} value={div}>
                                  {div}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td>
                            {r.isValid ? (
                              <span style={{ color: '#059669', display: 'flex', alignItems: 'center', gap: 4 }}>
                                <CheckCircle2 size={14} /> Ready
                              </span>
                            ) : (
                              <span style={{ color: '#DC2626', display: 'flex', alignItems: 'center', gap: 4 }} title={r.errors.join(', ')}>
                                <AlertTriangle size={14} /> {r.errors[0]}
                              </span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
              <button type="button" className="donezo-btn-secondary" onClick={handleReset}>
                Cancel
              </button>
              <button
                type="button"
                className="donezo-btn-primary"
                disabled={loading || parsedRows.filter((r) => r.isValid).length === 0}
                onClick={handleImportSubmit}
              >
                {loading ? 'Importing...' : `Import ${parsedRows.filter((r) => r.isValid).length} Employees`}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
