import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';

// Use the project's test-host checks and a private schema, even on a shared test instance.
export async function prepareApplicationDatabase() {
  if (process.env.NODE_ENV !== 'test' || !process.env.TEST_DATABASE_URL) {
    throw new Error('A dedicated TEST_DATABASE_URL is required.');
  }
  const { pool, closeDatabasePool } = await import('../db.js');
  const schema = 'jb_test_' + randomUUID().replaceAll('-', '');
  pool.options.options = '-c search_path=' + schema;
  const sql = await readFile(new URL('../db/schema.sql', import.meta.url), 'utf8');
  const cleanup = async () => {
    try {
      await pool.query('DROP SCHEMA IF EXISTS ' + schema + ' CASCADE');
    } finally {
      await closeDatabasePool();
    }
  };
  await pool.query('CREATE SCHEMA ' + schema);
  try {
    const result = await pool.query('SELECT current_schema() AS name');
    if (result.rows[0].name !== schema) throw new Error('Test schema was not selected.');
    await pool.query(sql);
    return { pool, cleanup };
  } catch (error) {
    await cleanup();
    throw error;
  }
}
