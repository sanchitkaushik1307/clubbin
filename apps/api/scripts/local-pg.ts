import { PGlite } from '@electric-sql/pglite';
import { PGLiteSocketServer } from '@electric-sql/pglite-socket';
import fs from 'fs';
import path from 'path';

const dataDir = path.resolve(process.cwd(), '../../.local-pg/data');
fs.mkdirSync(dataDir, { recursive: true });

process.on('uncaughtException', (err) => {
  // Guard against abrupt client TCP disconnects (e.g., ECONNRESET)
  if ((err as NodeJS.ErrnoException).code === 'ECONNRESET') {
    return;
  }
  console.error('Local PG uncaught exception:', err);
});

async function main() {
  const db = await PGlite.create(dataDir);
  const server = new PGLiteSocketServer({
    db,
    host: '127.0.0.1',
    port: 5432,
    connectionQueueTimeout: 20000,
  });

  await server.start();
  console.log(`Local PostgreSQL (PGlite) listening on 127.0.0.1:5432 (data: ${dataDir})`);

  const shutdown = async () => {
    await server.stop();
    await db.close();
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

main().catch((err) => {
  console.error('Failed to start local PostgreSQL:', err);
  process.exit(1);
});
