import cookieParser from 'cookie-parser';
import cors from 'cors';
import express, { Request } from 'express';
import helmet from 'helmet';
import { env } from './config/env';
import { prisma } from './config/prisma';
import { csrfProtection, optionalAuth } from './middleware/auth';
import { errorHandler } from './middleware/errorHandler';
import { apiRateLimiter } from './middleware/rateLimit';
import { adminRouter } from './modules/admin/admin.routes';
import { authRouter } from './modules/auth/auth.routes';
import { chatRouter } from './modules/chat/chat.routes';
import { groupsRouter } from './modules/groups/groups.routes';
import { locationsRouter } from './modules/locations/locations.routes';
import { matchmakingRouter } from './modules/matchmaking/matchmaking.routes';
import { notificationsRouter } from './modules/notifications/notifications.routes';
import { paymentsRouter } from './modules/payments/payments.routes';
import { plansRouter } from './modules/plans/plans.routes';
import { safetyRouter } from './modules/safety/safety.routes';
import { usersRouter } from './modules/users/users.routes';

export function createApp() {
  const app = express();
  const allowedOrigins = env.CORS_ORIGINS.split(',').map((o) => o.trim());

  app.set('trust proxy', 1);

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    })
  );

  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin || allowedOrigins.includes(origin)) {
          callback(null, true);
        } else {
          callback(new Error('CORS origin not allowed'));
        }
      },
      credentials: true,
    })
  );

  app.use(
    express.json({
      limit: '2mb',
      verify: (req: Request & { rawBody?: Buffer }, _res, buf) => {
        if (req.originalUrl.startsWith('/api/v1/payments/webhook')) {
          req.rawBody = buf;
        }
      },
    })
  );
  app.use(express.urlencoded({ extended: true }));
  app.use(cookieParser(env.COOKIE_SECRET));

  app.use('/api', apiRateLimiter);
  app.use(optionalAuth);
  app.use(csrfProtection);

  // Health Check
  app.get('/health', async (_req, res) => {
    try {
      await prisma.$queryRaw`SELECT 1`;
      res.json({
        status: 'ok',
        service: 'clubbin-api',
        database: 'connected',
        timestamp: new Date().toISOString(),
      });
    } catch {
      res.status(503).json({
        status: 'degraded',
        service: 'clubbin-api',
        database: 'disconnected',
        timestamp: new Date().toISOString(),
      });
    }
  });

  // API v1 Routes
  app.use('/api/v1/auth', authRouter);
  app.use('/api/v1/users', usersRouter);
  app.use('/api/v1/locations', locationsRouter);
  app.use('/api/v1/plans', plansRouter);
  app.use('/api/v1/groups', groupsRouter);
  app.use('/api/v1/matchmaking', matchmakingRouter);
  app.use('/api/v1/chat', chatRouter);
  app.use('/api/v1/safety', safetyRouter);
  app.use('/api/v1/notifications', notificationsRouter);
  app.use('/api/v1/payments', paymentsRouter);
  app.use('/api/v1/admin', adminRouter);

  app.use((_req, res) => {
    res.status(404).json({
      success: false,
      error: { code: 'NOT_FOUND', message: 'API route not found' },
    });
  });

  app.use(errorHandler);
  return app;
}
