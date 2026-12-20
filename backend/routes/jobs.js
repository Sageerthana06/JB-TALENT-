import { Router } from 'express';
import { getJobById, getJobs } from '../store/dataStore.js';

const router = Router();

// GET /api/jobs - Public active job vacancies with filtering
router.get('/', (req, res) => {
  const { q = '', location = '', category = '', type = '', featured = '' } = req.query;
  const searchTerm = String(q).trim().toLowerCase();
  const locationTerm = String(location).trim().toLowerCase();
  const categoryFilter = String(category).trim();
  const typeFilter = String(type).trim();

  const allActiveJobs = getJobs().filter((job) => job.status === 'Active');
  let jobs = [...allActiveJobs];

  if (featured === 'true') {
    jobs = jobs.filter((job) => Boolean(job.featured));
  }

  if (searchTerm) {
    jobs = jobs.filter((job) => {
      const haystack = [
        job.title,
        job.company,
        job.summary,
        job.description,
        job.category,
        ...(job.skills || []),
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(searchTerm);
    });
  }

  if (locationTerm) {
    jobs = jobs.filter((job) => {
      const loc = `${job.location || ''} ${job.workMode || ''}`.toLowerCase();
      return loc.includes(locationTerm);
    });
  }

  if (categoryFilter && categoryFilter !== 'All') {
    jobs = jobs.filter((job) => job.category === categoryFilter);
  }

  if (typeFilter && typeFilter !== 'All') {
    jobs = jobs.filter((job) => job.type === typeFilter || job.workMode === typeFilter);
  }

  const categories = Array.from(new Set(allActiveJobs.map((j) => j.category).filter(Boolean))).sort();
  const types = Array.from(new Set(allActiveJobs.map((j) => j.type).filter(Boolean))).sort();

  res.json({
    jobs,
    total: jobs.length,
    categories,
    types,
  });
});

// GET /api/jobs/categories - Live category breakdown from published active jobs only
router.get('/categories', (_req, res) => {
  const activeJobs = getJobs().filter((job) => job.status === 'Active');
  const counts = new Map();
  for (const job of activeJobs) {
    if (!job.category) continue;
    counts.set(job.category, (counts.get(job.category) || 0) + 1);
  }
  const categories = Array.from(counts.entries())
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));

  res.json({ categories, totalOpenRoles: activeJobs.length });
});

// GET /api/jobs/:id - Single active job detail + related active roles
router.get('/:id', (req, res) => {
  const job = getJobById(req.params.id);
  if (!job || job.status !== 'Active') {
    return res.status(404).json({ error: 'Job vacancy not found or no longer active.' });
  }
  const relatedJobs = getJobs()
    .filter((item) => item.status === 'Active' && item.id !== job.id && item.category === job.category)
    .slice(0, 3);

  res.json({ job, relatedJobs });
});

export default router;
