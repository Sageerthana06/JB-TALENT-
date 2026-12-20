import { useEffect, useState } from 'react';
import { getJobs } from './jobs';

// The public API uses Active for published jobs. Draft and Closed are admin-only.
export function isActiveJob(job) {
  return job?.status === 'Active' && Boolean(job.id && job.title);
}

function newestFirst(a, b) {
  return (Date.parse(b.postedAt) || 0) - (Date.parse(a.postedAt) || 0);
}

export function useVacancies(params) {
  const [result, setResult] = useState({ jobs: [], categories: [], types: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(false);
    getJobs(params && {
      q: params.get('q'),
      location: params.get('location'),
      category: params.get('category'),
      type: params.get('type'),
    }, () => active && setError(true)).then((jobs) => {
      if (!active) return;
      if (!Array.isArray(jobs)) throw new Error('Invalid vacancy response');
      const categories = [...new Set(jobs.map((job) => job.category).filter(Boolean))];
      const types = [...new Set(jobs.map((job) => job.type).filter(Boolean))];
      setResult({
        jobs: jobs.filter(isActiveJob).sort(newestFirst),
        categories,
        types,
      });
    }).catch(() => {
      if (active) setError(true);
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [params, attempt]);

  return { ...result, loading, error, retry: () => setAttempt((n) => n + 1) };
}
