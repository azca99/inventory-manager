import path from 'node:path';
import express from 'express';
import { securityHeaders } from './middlewares/securityHeaders.js';
import { errorHandler } from './middlewares/errorHandler.js';
import { createApiRouter } from './routes/index.js';

const PUBLIC_DIR = path.resolve(import.meta.dirname, '../public');

/**
 * Crea y configura la aplicación Express sin iniciar la escucha HTTP.
 * @param {import('node:sqlite').DatabaseSync} db
 */
export function createApp(db) {
  const app = express();

  app.disable('x-powered-by');
  app.use(securityHeaders);
  app.use(express.json({ limit: '16kb' }));

  app.use('/api', createApiRouter(db));
  app.use(express.static(PUBLIC_DIR));

  app.use(errorHandler);

  return app;
}
