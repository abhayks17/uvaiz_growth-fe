import axios from 'axios';
import * as XLSX from 'xlsx';

export const API_BASE = 'https://uvaiz-growth-be.onrender.com/api';
export const API_ORIGIN = API_BASE.replace(/\/api\/?$/, '');

// Global response interceptor: immediately clear session & redirect to /login on 401 or disabled account
let isRedirectingToLogin = false;
axios.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error?.response?.status;
    const reqUrl = String(error?.config?.url || '');
    const isLoginRequest = reqUrl.includes('/auth/login');
    const isLogoutRequest = reqUrl.includes('/auth/logout');
    const isDisabledAccount = status === 403 && Boolean(error?.response?.data?.accountDisabled);

    if (!isLoginRequest && !isLogoutRequest && (status === 401 || isDisabledAccount)) {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      if (typeof window !== 'undefined' && window.location.pathname !== '/login' && !isRedirectingToLogin) {
        isRedirectingToLogin = true;
        window.location.replace('/login');
      }
    }
    return Promise.reject(error);
  }
);

export const DEFAULT_PUPA_DIVISIONS = [
  'Senior managers',
  'Managers',
  'Team lead',
  'Team members',
];

export const getTierAbbreviation = (tierName, usedAbbrs = new Set()) => {
  if (!tierName) return 'TR';
  const clean = tierName.toString().trim();
  const lower = clean.toLowerCase();
  if (lower === 'senior managers' || lower === 'senior manager') return 'SM';
  if (lower === 'managers' || lower === 'manager') return 'M';
  if (lower === 'team lead' || lower === 'team leads') return 'TL';
  if (lower === 'team members' || lower === 'team member') return 'TM';

  const words = clean.split(/[\s_-]+/).filter(Boolean);
  let abbr = '';
  if (words.length > 1) {
    abbr = words
      .map((w) => (/\d/.test(w) ? w.toUpperCase() : w[0].toUpperCase()))
      .join('')
      .slice(0, 4);
  } else {
    abbr = clean.slice(0, 2).toUpperCase();
    if (!usedAbbrs.has(clean[0].toUpperCase())) {
      abbr = clean[0].toUpperCase();
    }
  }
  if (usedAbbrs.has(abbr) && clean.length >= 2) {
    abbr = clean.slice(0, 2).toUpperCase();
  }
  if (usedAbbrs.has(abbr) && clean.length >= 3) {
    abbr = clean.slice(0, 3).toUpperCase();
  }
  usedAbbrs.add(abbr);
  return abbr;
};

export const getOrgCustomTierBadges = (org) => {
  if (!org) return [];
  const usedAbbrs = new Set(['SM', 'M', 'TL', 'TM']);
  const breakdown = org.stats?.divisionBreakdown || [];
  const divisionMap = org.stats?.divisionMap || {};
  const customFromBreakdown = breakdown.filter(
    (d) => d.isCustom || !DEFAULT_PUPA_DIVISIONS.some((def) => def.toLowerCase() === (d.name || '').toLowerCase())
  );

  const seenNames = new Set();
  const result = [];

  customFromBreakdown.forEach((item) => {
    const key = (item.name || '').trim().toLowerCase();
    if (!key || seenNames.has(key)) return;
    seenNames.add(key);
    result.push({
      name: item.name,
      abbr: item.abbr || getTierAbbreviation(item.name, usedAbbrs),
      count: item.count ?? divisionMap[item.name] ?? 0,
    });
  });

  (org.customTiers || []).forEach((tierName) => {
    const key = (tierName || '').trim().toLowerCase();
    if (!key || seenNames.has(key)) return;
    seenNames.add(key);
    result.push({
      name: tierName,
      abbr: getTierAbbreviation(tierName, usedAbbrs),
      count: divisionMap[tierName] || 0,
    });
  });

  return result;
};

const getAuthHeaders = () => {
  const token = localStorage.getItem('token');
  return {
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
  };
};

export const pupaApi = {
  // --- Auth APIs ---
  login: (data) => axios.post(`${API_BASE}/auth/login`, data),
  getMe: () => axios.get(`${API_BASE}/auth/me`, getAuthHeaders()),
  logout: () => axios.post(`${API_BASE}/auth/logout`, {}, getAuthHeaders()),

  // --- Admin Organization APIs ---
  getOrganizations: () => axios.get(`${API_BASE}/pupa/admin/organizations`, getAuthHeaders()),
  getOrganizationById: (id) => axios.get(`${API_BASE}/pupa/admin/organizations/${id}`, getAuthHeaders()),
  createOrganization: (data) => axios.post(`${API_BASE}/pupa/admin/organizations`, data, getAuthHeaders()),
  updateOrganization: (id, data) => axios.put(`${API_BASE}/pupa/admin/organizations/${id}`, data, getAuthHeaders()),
  deleteOrganization: (id) => axios.delete(`${API_BASE}/pupa/admin/organizations/${id}`, getAuthHeaders()),
  getFacultyList: () => axios.get(`${API_BASE}/pupa/admin/faculty-list`, getAuthHeaders()),
  assignFaculty: (orgId, facultyIds) => axios.put(`${API_BASE}/pupa/admin/organizations/${orgId}/faculty`, { facultyIds }, getAuthHeaders()),
  getFacultyAssignedOrganizations: () => axios.get(`${API_BASE}/pupa/faculty/organizations`, getAuthHeaders()),
  generateSpectatorCode: (orgId) => axios.post(`${API_BASE}/pupa/admin/organizations/${orgId}/spectator-code`, {}, getAuthHeaders()),
  toggleSpectatorAccess: (orgId, enabled) => axios.patch(`${API_BASE}/pupa/admin/organizations/${orgId}/spectator-toggle`, { enabled }, getAuthHeaders()),
  getOrganizationTiers: (orgId) => axios.get(`${API_BASE}/pupa/admin/organizations/${orgId}/tiers`, getAuthHeaders()),
  addOrganizationTier: (orgId, tierName) => axios.post(`${API_BASE}/pupa/admin/organizations/${orgId}/tiers`, { tierName }, getAuthHeaders()),
  deleteOrganizationTier: (orgId, tierName) => axios.delete(`${API_BASE}/pupa/admin/organizations/${orgId}/tiers/${encodeURIComponent(tierName)}`, getAuthHeaders()),
  exportOrganizationEmployees: (orgId) => axios.get(`${API_BASE}/pupa/admin/organizations/${orgId}/export-employees`, getAuthHeaders()),

  // --- Admin Employee APIs ---
  getEmployees: (params) => axios.get(`${API_BASE}/pupa/admin/employees`, { ...getAuthHeaders(), params }),
  createSingleEmployee: (data) => axios.post(`${API_BASE}/pupa/admin/employees`, data, getAuthHeaders()),
  bulkUploadEmployees: (data) => axios.post(`${API_BASE}/pupa/admin/employees/bulk-upload`, data, getAuthHeaders()),
  updateEmployee: (id, data) => axios.put(`${API_BASE}/pupa/admin/employees/${id}`, data, getAuthHeaders()),
  toggleEmployeeStatus: (id) => axios.patch(`${API_BASE}/pupa/admin/employees/${id}/status`, {}, getAuthHeaders()),
  changeEmployeePassword: (id, password) => axios.put(`${API_BASE}/pupa/admin/employees/${id}/password`, { password }, getAuthHeaders()),
  deleteEmployee: (id) => axios.delete(`${API_BASE}/pupa/admin/employees/${id}`, getAuthHeaders()),

  // --- Admin Evaluation Config & Analytics ---
  getEvaluationConfig: (orgId) => axios.get(`${API_BASE}/pupa/admin/organizations/${orgId}/evaluation-config`, getAuthHeaders()),
  updateEvaluationConfig: (orgId, data) => axios.put(`${API_BASE}/pupa/admin/organizations/${orgId}/evaluation-config`, data, getAuthHeaders()),
  getEvaluationAnalytics: (orgId) => axios.get(`${API_BASE}/pupa/admin/organizations/${orgId}/analytics`, getAuthHeaders()),

  // --- Admin Evaluation Results & Management ---
  getEvaluationResults: (orgId, phase, params) => axios.get(`${API_BASE}/pupa/admin/organizations/${orgId}/evaluation-results/${phase}`, { ...getAuthHeaders(), params }),
  deleteEvaluationSubmission: (orgId, phase, employeeId, params) =>
    axios.delete(`${API_BASE}/pupa/admin/organizations/${orgId}/evaluation/${phase}/${employeeId}`, { ...getAuthHeaders(), params }),
  bulkImportEvaluationScores: (orgId, phase, data) => axios.post(`${API_BASE}/pupa/admin/organizations/${orgId}/evaluation-bulk-import/${phase}`, data, getAuthHeaders()),
  migrateTiers: () => axios.post(`${API_BASE}/pupa/admin/migrate-tiers`, {}, getAuthHeaders()),

  // --- Admin Weekly 4-Tasks & Sub-Groups ---
  getWeeklyTaskSets: (orgId, tier) => axios.get(`${API_BASE}/pupa/admin/weekly-tasks/${orgId}`, { ...getAuthHeaders(), params: tier ? { tier } : {} }),
  createWeeklyTaskSet: (data) => axios.post(`${API_BASE}/pupa/admin/weekly-tasks`, data, getAuthHeaders()),
  updateWeeklyTaskSet: (id, data) => axios.put(`${API_BASE}/pupa/admin/weekly-tasks/${id}`, data, getAuthHeaders()),
  deleteWeeklyTaskSet: (id) => axios.delete(`${API_BASE}/pupa/admin/weekly-tasks/${id}`, getAuthHeaders()),
  getTaskSetCompletions: (taskSetId, params) => axios.get(`${API_BASE}/pupa/admin/weekly-tasks/${taskSetId}/completions`, { ...getAuthHeaders(), params }),
  getSubGroups: (orgId, tier) => axios.get(`${API_BASE}/pupa/admin/sub-groups/${orgId}`, { ...getAuthHeaders(), params: tier ? { tier } : {} }),
  createSubGroup: (data) => axios.post(`${API_BASE}/pupa/admin/sub-groups`, data, getAuthHeaders()),
  deleteSubGroup: (id) => axios.delete(`${API_BASE}/pupa/admin/sub-groups/${id}`, getAuthHeaders()),
  assignEmployeeSubGroup: (employeeId, subGroup) => axios.patch(`${API_BASE}/pupa/admin/employees/${employeeId}/sub-group`, { subGroup }, getAuthHeaders()),
  getAdminLeaderboard: (orgId, params) => axios.get(`${API_BASE}/pupa/admin/leaderboard/${orgId}`, { ...getAuthHeaders(), params }),

  // --- Admin Fixed Daily 4-Domains, Start/Freeze & Monthly Trajectory ---
  getDailyTaskProgramStatus: (orgId) => axios.get(`${API_BASE}/pupa/admin/daily-tasks/status/${orgId}`, getAuthHeaders()),
  toggleDailyTaskProgramStatus: (data) => axios.post(`${API_BASE}/pupa/admin/daily-tasks/toggle-status`, data, getAuthHeaders()),
  getAdminMonthlyTrajectory: (orgId, params) => {
    const cleanOrgId = typeof orgId === 'object' && orgId !== null ? (orgId._id || orgId.id) : orgId;
    return axios.get(`${API_BASE}/pupa/admin/daily-tasks/monthly-trajectory/${cleanOrgId}`, { ...getAuthHeaders(), params });
  },
  getAdminDailySubmissions: (orgId, params) => {
    const cleanOrgId = typeof orgId === 'object' && orgId !== null ? (orgId._id || orgId.id) : orgId;
    return axios.get(`${API_BASE}/pupa/admin/daily-tasks/submissions/${cleanOrgId}`, { ...getAuthHeaders(), params });
  },

  // --- Admin Community Feed & Coordinator Management ---
  getAdminFeed: (orgId, params) => {
    const cleanOrgId = typeof orgId === 'object' && orgId !== null ? (orgId._id || orgId.id) : orgId;
    return axios.get(`${API_BASE}/pupa/admin/feed/${cleanOrgId}`, { ...getAuthHeaders(), params });
  },
  createAdminFeedPost: (orgId, formData) => {
    const cleanOrgId = typeof orgId === 'object' && orgId !== null ? (orgId._id || orgId.id) : orgId;
    const token = localStorage.getItem('token');
    return axios.post(`${API_BASE}/pupa/admin/feed/${cleanOrgId}/post`, formData, {
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'multipart/form-data',
      },
    });
  },
  deleteAdminFeedPost: (orgId, postId) => {
    const cleanOrgId = typeof orgId === 'object' && orgId !== null ? (orgId._id || orgId.id) : orgId;
    return axios.delete(`${API_BASE}/pupa/admin/feed/${cleanOrgId}/post/${postId}`, getAuthHeaders());
  },
  getOrgCoordinators: (orgId) => {
    const cleanOrgId = typeof orgId === 'object' && orgId !== null ? (orgId._id || orgId.id) : orgId;
    return axios.get(`${API_BASE}/pupa/admin/organizations/${cleanOrgId}/coordinators`, getAuthHeaders());
  },
  addOrgCoordinator: (orgId, data) => {
    const cleanOrgId = typeof orgId === 'object' && orgId !== null ? (orgId._id || orgId.id) : orgId;
    const token = localStorage.getItem('token');
    const isFormData = typeof FormData !== 'undefined' && data instanceof FormData;
    const headers = {
      Authorization: `Bearer ${token}`,
      ...(isFormData ? { 'Content-Type': 'multipart/form-data' } : {}),
    };
    return axios.post(`${API_BASE}/pupa/admin/organizations/${cleanOrgId}/coordinators`, data, { headers });
  },
  deleteOrgCoordinator: (orgId, coordId) => {
    const cleanOrgId = typeof orgId === 'object' && orgId !== null ? (orgId._id || orgId.id) : orgId;
    return axios.delete(`${API_BASE}/pupa/admin/organizations/${cleanOrgId}/coordinators/${coordId}`, getAuthHeaders());
  },

  // --- Employee APIs ---
  getEmployeeStatus: () => axios.get(`${API_BASE}/pupa/employee/status`, getAuthHeaders()),
  updateProfile: (formData) => {
    const token = localStorage.getItem('token');
    return axios.put(`${API_BASE}/pupa/employee/profile`, formData, {
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'multipart/form-data',
      },
    });
  },
  submitEvaluation: (data) => axios.post(`${API_BASE}/pupa/employee/evaluation`, data, getAuthHeaders()),
  changeEmployeeSelfPassword: (data) => axios.put(`${API_BASE}/pupa/employee/password`, data, getAuthHeaders()),

  // --- Employee Fixed Daily Tasks & Monthly Trajectory ---
  getEmployeeDailyTaskStatus: () => axios.get(`${API_BASE}/pupa/employee/daily-task/status`, getAuthHeaders()),
  submitEmployeeDailyTask: (data) => {
    const cfg = getAuthHeaders();
    // Multipart upload: let the browser set Content-Type with the boundary
    if (data instanceof FormData) delete cfg.headers['Content-Type'];
    return axios.post(`${API_BASE}/pupa/employee/daily-task/submit`, data, cfg);
  },
  getEmployeeMonthlyTrajectory: (orgId, params) => {
    const cleanOrgId = typeof orgId === 'object' && orgId !== null ? (orgId._id || orgId.id) : orgId;
    return axios.get(`${API_BASE}/pupa/employee/daily-tasks/monthly-trajectory/${cleanOrgId}`, { ...getAuthHeaders(), params });
  },

  // --- Employee Cohort & Weekly 4-Tasks & Social Platform ---
  getCurrentSprint: () => axios.get(`${API_BASE}/pupa/employee/sprint`, getAuthHeaders()),
  submitTask: (formData) => {
    const token = localStorage.getItem('token');
    return axios.post(`${API_BASE}/pupa/employee/tasks/submit`, formData, {
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'multipart/form-data',
      },
    });
  },
  postMilestone: (formData) => {
    const token = localStorage.getItem('token');
    return axios.post(`${API_BASE}/pupa/employee/milestone`, formData, {
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'multipart/form-data',
      },
    });
  },
  getSocialFeed: (params) => axios.get(`${API_BASE}/pupa/employee/social-feed`, { ...getAuthHeaders(), params }),
  createFeedPost: (formData) => {
    const token = localStorage.getItem('token');
    return axios.post(`${API_BASE}/pupa/employee/feed/post`, formData, {
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'multipart/form-data',
      },
    });
  },
  deleteFeedPost: (postId) => axios.delete(`${API_BASE}/pupa/employee/feed/post/${postId}`, getAuthHeaders()),
  toggleReaction: (submissionId, reactionType, coordinatorData = {}) =>
    axios.post(`${API_BASE}/pupa/employee/submissions/${submissionId}/react`, { reactionType, ...coordinatorData }, getAuthHeaders()),
  addComment: (submissionId, commentText, coordinatorData = {}) =>
    axios.post(`${API_BASE}/pupa/employee/submissions/${submissionId}/comment`, { commentText, ...coordinatorData }, getAuthHeaders()),
  deleteComment: (submissionId, commentId) =>
    axios.delete(`${API_BASE}/pupa/employee/submissions/${submissionId}/comment/${commentId}`, getAuthHeaders()),
  deleteAdminFeedComment: (orgId, postId, commentId) => {
    const cleanOrgId = typeof orgId === 'object' && orgId !== null ? (orgId._id || orgId.id) : orgId;
    return axios.delete(`${API_BASE}/pupa/admin/feed/${cleanOrgId}/post/${postId}/comment/${commentId}`, getAuthHeaders());
  },
  getLeaderboardAndAnalytics: (params) => axios.get(`${API_BASE}/pupa/employee/leaderboard`, { ...getAuthHeaders(), params }),

  // --- General Clients: 30-Day Scored Habit Tracker & Client Space ---
  getGeneralTracker: (params) => axios.get(`${API_BASE}/pupa/general/tracker`, { ...getAuthHeaders(), params }),
  updateGeneralTrackerConfig: (data) => axios.put(`${API_BASE}/pupa/general/tracker/config`, data, getAuthHeaders()),
  submitGeneralDailyLog: (data) => axios.post(`${API_BASE}/pupa/general/tracker/submit`, data, getAuthHeaders()),
  getGeneralClientSpace: () => axios.get(`${API_BASE}/pupa/general/client-space`, getAuthHeaders()),
  createGeneralClientSpacePost: (data) => {
    const cfg = getAuthHeaders();
    if (typeof FormData !== 'undefined' && data instanceof FormData) {
      delete cfg.headers['Content-Type'];
    }
    return axios.post(`${API_BASE}/pupa/general/client-space`, data, cfg);
  },
  commentGeneralClientSpace: (postId, text) =>
    axios.post(`${API_BASE}/pupa/general/client-space/${postId}/comment`, { text }, getAuthHeaders()),
  deleteGeneralClientSpacePost: (postId) =>
    axios.delete(`${API_BASE}/pupa/general/client-space/${postId}`, getAuthHeaders()),

  // --- Admin General Clients: Client Selector, Growth Graphs & Client Space ---
  getAdminGeneralClients: (orgId) => axios.get(`${API_BASE}/pupa/admin/general/${orgId}/clients`, getAuthHeaders()),
  getAdminGeneralDailyTaskSettings: (orgId) =>
    axios.get(`${API_BASE}/pupa/admin/general/${orgId}/daily-task-settings`, getAuthHeaders()),
  updateAdminGeneralDailyTaskSettings: (orgId, data) =>
    axios.put(`${API_BASE}/pupa/admin/general/${orgId}/daily-task-settings`, data, getAuthHeaders()),
  getAdminGeneralClientTracker: (orgId, employeeId, params) =>
    axios.get(`${API_BASE}/pupa/admin/general/${orgId}/clients/${employeeId}/tracker`, { ...getAuthHeaders(), params }),
  updateAdminGeneralClientStartDate: (orgId, employeeId, data) =>
    axios.put(`${API_BASE}/pupa/admin/general/${orgId}/clients/${employeeId}/start-date`, data, getAuthHeaders()),
  getAdminClientSpace: (orgId, employeeId) =>
    axios.get(`${API_BASE}/pupa/admin/general/${orgId}/client-space/${employeeId}`, getAuthHeaders()),
  createAdminClientSpacePost: (orgId, employeeId, data) => {
    const cfg = getAuthHeaders();
    if (typeof FormData !== 'undefined' && data instanceof FormData) {
      delete cfg.headers['Content-Type'];
    }
    return axios.post(`${API_BASE}/pupa/admin/general/${orgId}/client-space/${employeeId}`, data, cfg);
  },
  commentAdminClientSpace: (orgId, postId, text, profile = {}) =>
    axios.post(
      `${API_BASE}/pupa/admin/general/${orgId}/client-space/post/${postId}/comment`,
      { text, ...profile },
      getAuthHeaders()
    ),
  toggleAdminClientSpacePin: (orgId, postId) =>
    axios.patch(`${API_BASE}/pupa/admin/general/${orgId}/client-space/post/${postId}/pin`, {}, getAuthHeaders()),
  deleteAdminClientSpacePost: (orgId, postId) =>
    axios.delete(`${API_BASE}/pupa/admin/general/${orgId}/client-space/post/${postId}`, getAuthHeaders()),
};

export const exportOrgEmployeesToExcel = async (organization, preloadedEmployees = null, preloadedCustomTiers = null) => {
  if (!organization?._id) {
    throw new Error('Organization is required to export employees');
  }

  let employees = Array.isArray(preloadedEmployees) && preloadedEmployees.length > 0 ? preloadedEmployees : null;
  let customTiers = Array.isArray(preloadedCustomTiers) ? preloadedCustomTiers : (organization.customTiers || []);

  const [empRes, tiersRes] = await Promise.all([
    employees ? Promise.resolve(null) : pupaApi.getEmployees({ organizationId: organization._id }),
    pupaApi.getOrganizationTiers(organization._id).catch(() => null),
  ]);

  if (!employees) {
    employees = empRes?.data?.employees || [];
  }
  if (tiersRes?.data?.success && Array.isArray(tiersRes.data.customTiers)) {
    customTiers = Array.from(new Set([...customTiers, ...tiersRes.data.customTiers]));
  }

  const baseDivisions = [...DEFAULT_PUPA_DIVISIONS, ...customTiers];
  const extraDivisions = [];

  employees.forEach((emp) => {
    const rawDiv = (emp.division || 'Team members').trim();
    if (
      !baseDivisions.some((d) => d.toLowerCase() === rawDiv.toLowerCase()) &&
      !extraDivisions.some((d) => d.toLowerCase() === rawDiv.toLowerCase())
    ) {
      extraDivisions.push(rawDiv);
    }
  });

  const allDivisions = [...baseDivisions, ...extraDivisions];
  const workbook = XLSX.utils.book_new();
  const usedSheetNames = new Set();
  const headers = [
    'S.No',
    'First Name',
    'Last Name',
    'Full Name',
    'Email',
    'Phone',
    'Position',
    'Division',
    'Sub-Group',
    'Pre-Assessment',
    'Account Status',
    'Enrolled Date',
  ];

  allDivisions.forEach((div) => {
    const divEmployees = employees.filter(
      (emp) => (emp.division || 'Team members').trim().toLowerCase() === div.trim().toLowerCase()
    );

    const rows = divEmployees.map((emp, idx) => ({
      'S.No': idx + 1,
      'First Name': emp.firstName || '',
      'Last Name': emp.lastName || '',
      'Full Name': `${emp.firstName || ''} ${emp.lastName || ''}`.trim(),
      'Email': emp.email || '',
      'Phone': emp.phone || '',
      'Position': emp.position || '',
      'Division': emp.division || div,
      'Sub-Group': emp.subGroup || '',
      'Pre-Assessment': emp.onboardingStatus?.preAssessmentCompleted ? 'Completed' : 'Pending',
      'Account Status': emp.userId?.isDisabled ? 'Disabled' : 'Active',
      'Enrolled Date': emp.createdAt ? new Date(emp.createdAt).toLocaleDateString('en-IN') : '',
    }));

    const worksheet = XLSX.utils.json_to_sheet(rows, { header: headers });
    worksheet['!cols'] = [
      { wch: 6 },
      { wch: 18 },
      { wch: 18 },
      { wch: 26 },
      { wch: 30 },
      { wch: 16 },
      { wch: 24 },
      { wch: 18 },
      { wch: 16 },
      { wch: 16 },
      { wch: 15 },
      { wch: 15 },
    ];

    let sheetName = div.replace(/[\\/?*:[\]]/g, '').trim().slice(0, 31) || 'Division';
    let counter = 2;
    while (usedSheetNames.has(sheetName.toLowerCase())) {
      const suffix = `_${counter++}`;
      sheetName = `${div.replace(/[\\/?*:[\]]/g, '').trim().slice(0, 31 - suffix.length)}${suffix}`;
    }
    usedSheetNames.add(sheetName.toLowerCase());
    XLSX.utils.book_append_sheet(workbook, worksheet, sheetName);
  });

  const safeOrgCode = (organization.code || organization.name || 'Organisation').replace(/[^a-zA-Z0-9_-]/g, '_');
  XLSX.writeFile(workbook, `${safeOrgCode}_Employees_By_Division.xlsx`);
};

export default pupaApi;
