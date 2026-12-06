import { createMessageSchema } from '@clubbin/shared';
import { Router } from 'express';
import { prisma } from '../../config/prisma';
import { requireAuth } from '../../middleware/auth';
import { validateBody } from '../../middleware/validate';
import { getIO } from '../../realtime/socketState';
import { asyncHandler } from '../../utils/errors';
import * as chatService from './chat.service';

const router = Router();

router.use(requireAuth);

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const conversations = await chatService.listUserConversations(req.user!.id);
    res.json({ success: true, data: conversations });
  })
);

router.get(
  '/:id/messages',
  asyncHandler(async (req, res) => {
    const cursor = typeof req.query.cursor === 'string' ? req.query.cursor : undefined;
    const limit = Math.min(80, Math.max(1, Number(req.query.limit || 40)));
    const messages = await chatService.getConversationMessages(
      String(req.params.id),
      req.user!.id,
      cursor,
      limit
    );
    res.json({ success: true, data: messages });
  })
);

router.post(
  '/:id/messages',
  validateBody(createMessageSchema),
  asyncHandler(async (req, res) => {
    const conversationId = String(req.params.id);
    const message = await chatService.sendMessage(
      conversationId,
      req.user!.id,
      req.body.content
    );

    const io = getIO();
    if (io) {
      io.to(`conversation:${conversationId}`).emit('message:new', message);
    }

    res.status(201).json({ success: true, data: message });
  })
);

router.post(
  '/:id/read',
  asyncHandler(async (req, res) => {
    const conversationId = String(req.params.id);
    await chatService.assertConversationMember(conversationId, req.user!.id);
    const readAt = new Date();
    await prisma.conversationMember.update({
      where: {
        conversationId_userId: { conversationId, userId: req.user!.id },
      },
      data: { lastReadAt: readAt },
    });

    const io = getIO();
    if (io) {
      io.to(`conversation:${conversationId}`).emit('message:read', {
        conversationId,
        userId: req.user!.id,
        readAt,
      });
    }
    res.json({ success: true });
  })
);

export const chatRouter = router;
