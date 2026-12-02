import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { env } from './config/env.js';
import { errorHandler } from './middleware/errorHandler.js';
import { apiRateLimiter } from './middleware/rateLimiter.js';
import { apiRouter } from './routes/index.js';

export function createApp() {
  const app = express();

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    })
  );

  const allowedOrigins = env.CLIENT_ORIGIN.split(',')
    .map((o) => o.trim())
    .filter(Boolean);

  app.use(
    cors({
      origin: (origin, callback) => {
        const isDevLan =
          env.NODE_ENV === 'development' &&
          Boolean(
            origin &&
              /^https?:\/\/(localhost|127\.0\.0\.1|192\.168\.\d+\.\d+|10\.\d+\.\d+\.\d+)(:\d+)?$/i.test(
                origin
              )
          );
        if (!origin || allowedOrigins.includes(origin) || isDevLan || env.NODE_ENV === 'test') {
          callback(null, true);
          return;
        }
        callback(new Error(`Origin "${origin}" blocked by CORS policy.`));
      },
      credentials: true,
    })
  );

  // Larger JSON limit to accommodate optional base64 image thumbnails in fallback payloads
  app.use(express.json({ limit: '25mb' }));
  app.use(express.urlencoded({ extended: true, limit: '25mb' }));

  app.use('/api', apiRateLimiter, apiRouter);

  app.use((_req, res) => {
    res.status(404).json({
      error: {
        code: 'NOT_FOUND',
        message: 'Requested endpoint was not found.',
      },
    });
  });

  app.use(errorHandler);

  return app;
}
