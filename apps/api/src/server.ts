import http from 'http';
import { createApp } from './app';
import { env } from './config/env';
import { logger } from './config/logger';
import { prisma } from './config/prisma';
import { expireOutdatedPlans } from './modules/plans/plans.service';
import { attachSocketServer } from './realtime/socketServer';

const app = createApp();
const server = http.createServer(app);
attachSocketServer(server);

// Periodically expire outdated clubbing plans & groups (every 10 minutes)
const expiryTimer = setInterval(() => {
  expireOutdatedPlans().catch((err) => {
    logger.warn('Plan expiry sweep failed', {
      error: err instanceof Error ? err.message : String(err),
    });
  });
}, 10 * 60 * 1000);

server.listen(env.PORT, () => {
  logger.info(`CLUBBIN API listening on port ${env.PORT}`, {
    env: env.NODE_ENV,
    appUrl: env.APP_URL,
  });
});

async function gracefulShutdown(signal: string) {
  logger.info(`Received ${signal}, shutting down gracefully...`);
  clearInterval(expiryTimer);
  server.close(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 10000);
}

process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));
