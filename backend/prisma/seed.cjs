const { Pool } = require('pg');
const dotenv = require('dotenv');
const path = require('node:path');

async function seedHoneypotTypes(pool) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    // Serialize seed runs even when multiple processes start together.
    await client.query('SELECT pg_advisory_xact_lock($1)', [7328401]);
    for (const name of ['SSH', 'HTTP']) {
      await client.query(
        'INSERT INTO honeypot_types (type_name) SELECT $1::text WHERE NOT EXISTS (SELECT 1 FROM honeypot_types WHERE type_name = $1::text)',
        [name],
      );
    }
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

if (require.main === module) {
  dotenv.config({
    path: process.env.ENV_FILE ?? path.resolve(__dirname, '../../.env'),
    quiet: true,
  });
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is required');
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  seedHoneypotTypes(pool)
    .catch((error) => {
      console.error('Seed failed:', error.message);
      process.exitCode = 1;
    })
    .finally(() => pool.end());
}

module.exports = { seedHoneypotTypes };
