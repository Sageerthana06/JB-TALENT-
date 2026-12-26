import { closeDatabasePool, pool } from '../db.js';
import { JB_TALENT_VACANCIES } from '../data/vacancies.js';
import { serializeJob } from '../store/dataStore.js';

// Idempotently insert the verified JB TALENT HUB vacancies without overwriting
// administrator edits or touching candidate applications.
async function seedVacancies() {
  const inserted = [];
  const skipped = [];

  for (const job of JB_TALENT_VACANCIES) {
    const { rows: existing } = await pool.query(
      'SELECT id, title FROM jobs WHERE id = $1 OR lower(title) = lower($2) LIMIT 1',
      [job.id, job.title],
    );
    if (existing.length > 0) {
      skipped.push(existing[0].id);
      continue;
    }

    const { rows } = await pool.query(
      `INSERT INTO jobs (
        id, title, company, company_description, location, work_mode, category, type,
        experience_level, salary, featured, urgent, status, deadline, summary, description,
        responsibilities, requirements, skills, image_url, posted_at, created_at, updated_at
      ) VALUES (
        $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23
      ) RETURNING *`,
      [
        job.id,
        job.title,
        job.company,
        job.companyDescription,
        job.location,
        job.workMode,
        job.category,
        job.type,
        job.experienceLevel,
        job.salary,
        Boolean(job.featured),
        Boolean(job.urgent),
        job.status,
        '',
        job.summary,
        job.description,
        job.responsibilities,
        job.requirements,
        job.skills,
        job.imageUrl,
        job.postedAt,
        job.postedAt,
        job.postedAt,
      ],
    );
    inserted.push(serializeJob(rows[0]).id);
  }

  console.log('Seeded JB TALENT HUB vacancies:', { inserted, skipped });
}

try {
  await seedVacancies();
} finally {
  await closeDatabasePool();
}
