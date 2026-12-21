import { Router } from 'express';
import { getJobById, getJobs } from '../store/dataStore.js';

const router = Router();

// GET /api/jobs - Public active job vacancies with filtering
router.get('/', async (req, res) => {
  try {
    const { q = '', location = '', category = '', type = '', featured = '' } = req.query;
    const searchTerm = String(q).trim().toLowerCase();
    const locationTerm = String(location).trim().toLowerCase();
    const categoryFilter = String(category).trim();
    const typeFilter = String(type).trim();

    const allActiveJobs = await getJobs({ openOnly: true });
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

    return res.json({
      jobs,
      total: jobs.length,
      categories,
      types,
    });
  } catch {
    return res.status(500).json({ error: 'Unable to load job vacancies.' });
  }
});

// GET /api/jobs/categories - Live category breakdown from published active jobs only
router.get('/categories', async (_req, res) => {
  try {
    const activeJobs = await getJobs({ openOnly: true });
    const counts = new Map();
    for (const job of activeJobs) {
      if (!job.category) continue;
      counts.set(job.category, (counts.get(job.category) || 0) + 1);
    }
    const categories = Array.from(counts.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));

    return res.json({ categories, totalOpenRoles: activeJobs.length });
  } catch {
    return res.status(500).json({ error: 'Unable to load job categories.' });
  }
});

// GET /api/jobs/:id - Single active job detail + related active roles
router.get('/:id', async (req, res) => {
  try {
    const job = await getJobById(req.params.id, { openOnly: true });
    if (!job) {
      return res.status(404).json({ error: 'Job vacancy not found or no longer active.' });
    }
    const jobs = await getJobs({ openOnly: true });
    const relatedJobs = jobs
      .filter((item) => item.id !== job.id && item.category === job.category)
      .slice(0, 3);

    return res.json({ job, relatedJobs });
  } catch {
    return res.status(500).json({ error: 'Unable to load job vacancy.' });
  }
});

export default router;
