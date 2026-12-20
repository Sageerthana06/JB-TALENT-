import { sampleJobs, sampleMode } from '../data/jobs';

const API_BASE = '/api';

async function parseResponse(response) {
  const contentType = response.headers.get('content-type') || '';
  const data = contentType.includes('application/json') ? await response.json() : null;
  if (!response.ok) {
    const error = new Error(data?.error || `Request failed with status ${response.status}`);
    error.status = response.status;
    error.errors = data?.errors || null;
    throw error;
  }
  return data;
}

function getAuthHeaders(token) {
  return token ? { Authorization: `Bearer ${token}` } : {};
}

// Public API
export async function fetchJobs(params = {}) {
  if (sampleMode) {
    const q = params.q?.trim().toLowerCase();
    const location = params.location?.trim().toLowerCase();
    const jobs = sampleJobs.filter((job) => {
      const keywords = [job.title, job.company, job.category, job.description, ...job.skills].join(' ').toLowerCase();
      return (!q || keywords.includes(q))
        && (!location || job.location.toLowerCase().includes(location))
        && (!params.category || params.category === 'All' || job.category === params.category)
        && (!params.type || params.type === 'All' || job.type === params.type);
    });
    const options = (field) => [...new Set(sampleJobs.map((job) => job[field]))];
    return { jobs, total: jobs.length, categories: options('category'), types: options('type').sort() };
  }
  const searchParams = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '' && value !== 'All') {
      searchParams.set(key, String(value));
    }
  });
  const qs = searchParams.toString();
  const res = await fetch(`${API_BASE}/jobs${qs ? `?${qs}` : ''}`);
  return parseResponse(res);
}

export async function fetchCategories() {
  const res = await fetch(`${API_BASE}/jobs/categories`);
  return parseResponse(res);
}

export async function fetchJobById(id) {
  if (sampleMode) {
    const job = sampleJobs.find((item) => item.id === id);
    if (!job) throw Object.assign(new Error('Unknown sample vacancy'), { status: 404 });
    return { job, relatedJobs: [] };
  }
  const res = await fetch(`${API_BASE}/jobs/${encodeURIComponent(id)}`);
  return parseResponse(res);
}

export async function submitApplication(formData) {
  const res = await fetch(`${API_BASE}/applications`, {
    method: 'POST',
    body: formData,
  });
  return parseResponse(res);
}

// Admin API
export async function adminLogin(email, password) {
  const res = await fetch(`${API_BASE}/admin/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify({ email, password }),
  });
  return parseResponse(res);
}

export async function fetchAdminSession(signal) {
  const res = await fetch(`${API_BASE}/admin/session`, {
    credentials: 'include', signal,
  });
  return parseResponse(res);
}

export async function fetchAdminOverview(token) {
  const res = await fetch(`${API_BASE}/admin/overview`, {
    credentials: 'include',
    headers: getAuthHeaders(token),
  });
  return parseResponse(res);
}

export async function fetchAdminApplications(token, params = {}) {
  const searchParams = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '' && value !== 'All') {
      searchParams.set(key, String(value));
    }
  });
  const qs = searchParams.toString();
  const res = await fetch(`${API_BASE}/admin/applications${qs ? `?${qs}` : ''}`, {
    credentials: 'include',
    headers: getAuthHeaders(token),
  });
  return parseResponse(res);
}

export async function updateApplicationStatus(token, id, status, notes) {
  const res = await fetch(`${API_BASE}/admin/applications/${encodeURIComponent(id)}/status`, {
    method: 'PATCH',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...getAuthHeaders(token),
    },
    body: JSON.stringify({ status, notes }),
  });
  return parseResponse(res);
}

export async function downloadApplicationCv(token, applicationOrId, fallbackName = 'Candidate_CV.pdf') {
  const id = typeof applicationOrId === 'object' && applicationOrId !== null
    ? applicationOrId.id
    : applicationOrId;

  const res = await fetch(`${API_BASE}/admin/applications/${encodeURIComponent(id)}/cv`, {
    credentials: 'include',
    headers: getAuthHeaders(token),
  });
  if (!res.ok) {
    throw new Error('Failed to download candidate CV.');
  }
  const blob = await res.blob();
  const disposition = res.headers.get('content-disposition') || '';
  const match = disposition.match(/filename="([^"]+)"/i);
  const filename = match?.[1] || fallbackName;

  const url = window.URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
}

export async function downloadApplicantsCsvReport(token) {
  const res = await fetch(`${API_BASE}/admin/applicants/export`, {
    credentials: 'include',
    headers: getAuthHeaders(token),
  });
  if (!res.ok) {
    throw new Error('Failed to export applicants report.');
  }
  const blob = await res.blob();
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'jb-talent-applicants-report.csv';
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
}

export async function fetchAdminJobs(token) {
  const res = await fetch(`${API_BASE}/admin/jobs`, {
    credentials: 'include',
    headers: getAuthHeaders(token),
  });
  return parseResponse(res);
}

export async function createAdminJob(token, payload) {
  const res = await fetch(`${API_BASE}/admin/jobs`, {
    method: 'POST',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...getAuthHeaders(token),
    },
    body: JSON.stringify(payload),
  });
  return parseResponse(res);
}

export async function updateAdminJob(token, id, payload) {
  const res = await fetch(`${API_BASE}/admin/jobs/${encodeURIComponent(id)}`, {
    method: 'PUT',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...getAuthHeaders(token),
    },
    body: JSON.stringify(payload),
  });
  return parseResponse(res);
}

export async function deleteAdminJob(token, id) {
  const res = await fetch(`${API_BASE}/admin/jobs/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    credentials: 'include',
    headers: getAuthHeaders(token),
  });
  return parseResponse(res);
}
