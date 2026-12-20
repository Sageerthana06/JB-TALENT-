import { fetchJobs } from './api';

export async function getJobs(params, onError) {
  try {
    const data = await fetchJobs(params);
    return Array.isArray(data?.jobs) ? data.jobs : [];
  } catch {
    if (typeof onError === 'function') onError();
    return [];
  }
}
