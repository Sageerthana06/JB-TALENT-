import { sampleJobs, sampleMode } from '../data/jobs';

const API_BASE = '/api';

async function parseResponse(response) {
  const contentType = response.headers.get('content-type') || '';
  const data = contentType.includes('application/json') ? await response.json() : null;
  if (!response.ok) {
    if (response.status === 401 && response.url.includes('/api/admin/') && !response.url.endsWith('/login')) {
      window.dispatchEvent(new Event('admin-session-expired'));
    }
    const error = new Error(data?.error || `Request failed with status ${response.status}`);
    error.status = response.status;
    error.errors = data?.errors || null;
    throw error;
  }
  return data;
}

async function fetchWithRetry(url, options) {
  try {
    const res = await fetch(url, options);
    if (res.status >= 502 && (!options?.method || options.method === 'GET')) {
      await new Promise((resolve) => setTimeout(resolve, 600));
      return fetch(url, options);
    }
    return res;
  } catch (error) {
    if (options?.method && options.method !== 'GET') throw error;
    await new Promise((resolve) => setTimeout(resolve, 600));
    return fetch(url, options);
  }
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
  const res = await fetchWithRetry(`${API_BASE}/jobs${qs ? `?${qs}` : ''}`);
  return parseResponse(res);
}

export async function fetchCategories() {
  const res = await fetchWithRetry(`${API_BASE}/jobs/categories`);
  return parseResponse(res);
}

export async function fetchJobById(id) {
  if (sampleMode) {
    const job = sampleJobs.find((item) => item.id === id);
    if (!job) throw Object.assign(new Error('Unknown sample vacancy'), { status: 404 });
    return { job, relatedJobs: [] };
  }
  const res = await fetchWithRetry(`${API_BASE}/jobs/${encodeURIComponent(id)}`);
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

export async function adminLogout(csrfToken) {
  const res = await fetch(`${API_BASE}/admin/logout`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'X-CSRF-Token': csrfToken },
  });
  if (res.status === 401) return; // Already expired or signed out in another tab.
  return parseResponse(res);
}

export async function fetchAdminOverview(signal) {
  const res = await fetch(`${API_BASE}/admin/dashboard`, {
    credentials: 'include', signal,
  });
  return parseResponse(res);
}

export async function fetchAdminApplications(params = {}, signal) {
  const searchParams = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '' && !(key === 'status' && value === 'All')) {
      searchParams.set(key, String(value));
    }
  });
  const qs = searchParams.toString();
  const res = await fetch(`${API_BASE}/admin/applications${qs ? `?${qs}` : ''}`, {
    credentials: 'include', signal,
  });
  return parseResponse(res);
}

export async function fetchAdminApplication(id, signal) {
  const res = await fetch(`${API_BASE}/admin/applications/${encodeURIComponent(id)}`, {
    credentials: 'include', signal,
  });
  return parseResponse(res);
}

export async function updateApplicationStatus(csrfToken, id, status, notes) {
  const res = await fetch(`${API_BASE}/admin/applications/${encodeURIComponent(id)}/status`, {
    method: 'PATCH',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      'X-CSRF-Token': csrfToken,
    },
    body: JSON.stringify({ status, notes }),
  });
  return parseResponse(res);
}

export async function downloadApplicationCv(applicationOrId, fallbackName = 'Candidate_CV.pdf') {
  const id = typeof applicationOrId === 'object' && applicationOrId !== null
    ? applicationOrId.id
    : applicationOrId;

  const res = await fetch(`${API_BASE}/admin/applications/${encodeURIComponent(id)}/cv`, {
    credentials: 'include',
  });
  if (!res.ok) return parseResponse(res);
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

export async function downloadApplicantsCsvReport() {
  const res = await fetch(`${API_BASE}/admin/applicants/export`, {
    credentials: 'include',
  });
  if (!res.ok) return parseResponse(res);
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

export async function fetchAdminJobs() {
  const res = await fetch(`${API_BASE}/admin/jobs`, {
    credentials: 'include',
  });
  return parseResponse(res);
}

export async function createAdminJob(csrfToken, payload) {
  const res = await fetch(`${API_BASE}/admin/jobs`, {
    method: 'POST',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      'X-CSRF-Token': csrfToken,
    },
    body: JSON.stringify(payload),
  });
  return parseResponse(res);
}

export async function updateAdminJob(csrfToken, id, payload) {
  const res = await fetch(`${API_BASE}/admin/jobs/${encodeURIComponent(id)}`, {
    method: 'PUT',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      'X-CSRF-Token': csrfToken,
    },
    body: JSON.stringify(payload),
  });
  return parseResponse(res);
}

export async function deleteAdminJob(csrfToken, id) {
  const res = await fetch(`${API_BASE}/admin/jobs/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    credentials: 'include',
    headers: { 'X-CSRF-Token': csrfToken },
  });
  return parseResponse(res);
}
