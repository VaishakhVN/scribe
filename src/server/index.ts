import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createApp } from './app.js';
import { loadConfig } from './config.js';
import { createPool } from './db.js';
import { initDatabase } from './schema.js';

async function main() {
  const config = loadConfig();

  // Resolves to dist/client when running the compiled server.
  const builtClient = fileURLToPath(new URL('../client', import.meta.url));
  if (config.isProduction && !existsSync(`${builtClient}/index.html`)) {
    throw new Error('Compiled frontend not found. Run "npm run build" first.');
  }

  const db = createPool(config.databaseUrl);
  await initDatabase(db);

  const app = createApp({
    db,
    secureCookies: config.isProduction,
    clientDir: config.isProduction ? builtClient : undefined,
  });
  const server = app.listen(config.port, (err) => {
    if (err) {
      console.error('Could not start the server:', err.message);
      process.exit(1);
    }
    console.log(`Draftspace API listening on http://localhost:${config.port}`);
  });

  const shutdown = () => {
    server.close(() => void db.end().then(() => process.exit(0)));
  };
  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}

main().catch((err: unknown) => {
  // A refused connection is an AggregateError with an empty message.
  const reason = err instanceof Error ? err.message || (err as NodeJS.ErrnoException).code : err;
  console.error('Draftspace failed to start:', reason);
  process.exit(1);
});
