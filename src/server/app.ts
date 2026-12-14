import cookieParser from 'cookie-parser';
import express from 'express';
import helmet from 'helmet';
import type { Db } from './db.js';
import { ApiError, errorHandler } from './errors.js';
import { documentRoutes } from './routes/documents.js';
import { sessionRoutes } from './routes/session.js';

interface AppOptions {
  db: Db;
  secureCookies?: boolean;
  /** Directory of the compiled frontend. Omitted in development, where Vite serves it. */
  clientDir?: string;
}

export function createApp({ db, secureCookies = false, clientDir }: AppOptions) {
  const app = express();
  app.use(
    helmet({
      // The host enforces HTTPS. This directive would break plain http:// local runs in Safari.
      contentSecurityPolicy: { directives: { upgradeInsecureRequests: null } },
    }),
  );
  app.use('/api', (_req, res, next) => {
    // Responses depend on the signed-in user, so no cache may reuse them.
    res.set('Cache-Control', 'no-store');
    next();
  });

  // Liveness, polled by the host. It skips the database so that polling does
  // not keep a serverless database awake or restart the app during an outage.
  app.get('/api/health/live', (_req, res) => {
    res.json({ status: 'ok' });
  });

  app.get('/api/health', async (_req, res) => {
    try {
      await db.query('SELECT 1');
      res.json({ status: 'ok', database: 'up' });
    } catch (err) {
      console.error('Health check failed:', (err as Error).message);
      res.status(503).json({ status: 'error', database: 'down' });
    }
  });

  app.use('/api', express.json({ limit: '1mb' }), cookieParser());
  app.use('/api/documents', documentRoutes(db));
  app.use('/api', sessionRoutes(db, secureCookies));
  app.use('/api', () => {
    throw new ApiError(404, 'NOT_FOUND', 'That API route does not exist.');
  });

  if (clientDir) {
    app.use(express.static(clientDir));
    app.get('/{*path}', (_req, res) => res.sendFile('index.html', { root: clientDir }));
  }

  app.use(errorHandler);
  return app;
}
