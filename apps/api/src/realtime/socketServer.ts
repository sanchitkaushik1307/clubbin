import http from 'http';
import { Server } from 'socket.io';
import { env } from '../config/env';
import { logger } from '../config/logger';
import { prisma } from '../config/prisma';
import { ACCESS_COOKIE_NAME } from '../middleware/auth';
import * as chatService from '../modules/chat/chat.service';
import { verifyAccessToken } from '../utils/crypto';
import { setIO } from './socketState';

function parseCookieHeader(cookieHeader?: string): Record<string, string> {
  if (!cookieHeader) return {};
  return cookieHeader.split(';').reduce<Record<string, string>>((acc, pair) => {
    const idx = pair.indexOf('=');
    if (idx > -1) {
      const key = pair.slice(0, idx).trim();
      const val = decodeURIComponent(pair.slice(idx + 1).trim());
      acc[key] = val;
    }
    return acc;
  }, {});
}

export function attachSocketServer(httpServer: http.Server): Server {
  const allowedOrigins = env.CORS_ORIGINS.split(',').map((o) => o.trim());

  const io = new Server(httpServer, {
    cors: {
      origin: allowedOrigins,
      credentials: true,
    },
    transports: ['websocket', 'polling'],
  });

  io.use(async (socket, next) => {
    try {
      const cookies = parseCookieHeader(socket.handshake.headers.cookie);
      const token =
        cookies[ACCESS_COOKIE_NAME] ||
        (typeof socket.handshake.auth?.token === 'string' ? socket.handshake.auth.token : null);

      if (!token) {
        return next(new Error('Unauthorized'));
      }

      const payload = verifyAccessToken(token);
      const session = await prisma.refreshSession.findUnique({
        where: { id: payload.sessionId },
        select: { revokedAt: true, expiresAt: true },
      });
      if (!session || session.revokedAt || session.expiresAt < new Date()) {
        return next(new Error('Session expired'));
      }

      const user = await prisma.user.findUnique({
        where: { id: payload.sub },
        select: { id: true, status: true, deletedAt: true },
      });
      if (!user || user.deletedAt || user.status !== 'ACTIVE') {
        return next(new Error('Account unavailable'));
      }

      socket.data.userId = user.id;
      next();
    } catch {
      next(new Error('Invalid authentication token'));
    }
  });

  io.on('connection', (socket) => {
    const userId = socket.data.userId as string;
    socket.join(`user:${userId}`);
    logger.debug('Socket connected', { userId, socketId: socket.id });

    socket.on('conversation:join', async (conversationId: string, ack?: (res: unknown) => void) => {
      try {
        await chatService.assertConversationMember(conversationId, userId);
        socket.join(`conversation:${conversationId}`);
        ack?.({ ok: true });
      } catch (err) {
        ack?.({ ok: false, error: err instanceof Error ? err.message : 'Forbidden' });
      }
    });

    socket.on('conversation:leave', (conversationId: string) => {
      socket.leave(`conversation:${conversationId}`);
    });

    socket.on(
      'message:send',
      async (
        payload: { conversationId: string; content: string },
        ack?: (res: unknown) => void
      ) => {
        try {
          if (!payload?.conversationId || typeof payload?.content !== 'string') {
            return ack?.({ ok: false, error: 'Invalid message payload' });
          }
          const message = await chatService.sendMessage(
            payload.conversationId,
            userId,
            payload.content
          );
          io.to(`conversation:${payload.conversationId}`).emit('message:new', message);
          ack?.({ ok: true, message });
        } catch (err) {
          ack?.({ ok: false, error: err instanceof Error ? err.message : 'Failed to send' });
        }
      }
    );

    socket.on('typing:start', async (conversationId: string) => {
      try {
        await chatService.assertConversationMember(conversationId, userId);
        socket.to(`conversation:${conversationId}`).emit('typing:update', {
          conversationId,
          userId,
          isTyping: true,
        });
      } catch {
        // ignore unauthorized typing event
      }
    });

    socket.on('typing:stop', async (conversationId: string) => {
      try {
        await chatService.assertConversationMember(conversationId, userId);
        socket.to(`conversation:${conversationId}`).emit('typing:update', {
          conversationId,
          userId,
          isTyping: false,
        });
      } catch {
        // ignore unauthorized typing event
      }
    });

    socket.on('message:read', async (conversationId: string) => {
      try {
        await chatService.assertConversationMember(conversationId, userId);
        const readAt = new Date();
        await prisma.conversationMember.update({
          where: { conversationId_userId: { conversationId, userId } },
          data: { lastReadAt: readAt },
        });
        socket.to(`conversation:${conversationId}`).emit('message:read', {
          conversationId,
          userId,
          readAt,
        });
      } catch {
        // ignore unauthorized read receipt
      }
    });
  });

  setIO(io);
  return io;
}
