import * as dotenv from 'dotenv';
import { defineConfig } from 'prisma/config';

dotenv.config({ path: process.env.ENV_FILE ?? '../.env' });

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations', seed: 'node prisma/seed.cjs' },
  // Client generation does not need a live connection URL.
  // Database commands require DATABASE_URL to be set in the environment.
  datasource: { url: process.env.DATABASE_URL ?? '' },
});
