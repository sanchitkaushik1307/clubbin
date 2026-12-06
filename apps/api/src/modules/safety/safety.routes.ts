import { createReportSchema } from '@clubbin/shared';
import { Router } from 'express';
import { prisma } from '../../config/prisma';
import { requireAuth } from '../../middleware/auth';
import { validateBody } from '../../middleware/validate';
import { AppError, asyncHandler } from '../../utils/errors';

const router = Router();

router.use(requireAuth);

router.get(
  '/blocks',
  asyncHandler(async (req, res) => {
    const blocks = await prisma.block.findMany({
      where: { blockerId: req.user!.id },
      orderBy: { createdAt: 'desc' },
      include: {
        blocked: {
          select: {
            id: true,
            profile: { select: { nickname: true, avatarUrl: true } },
          },
        },
      },
    });
    res.json({ success: true, data: blocks });
  })
);

router.post(
  '/block',
  asyncHandler(async (req, res) => {
    const blockedId = String(req.body?.userId || '');
    const reason = typeof req.body?.reason === 'string' ? req.body.reason.slice(0, 200) : undefined;
    if (!blockedId || blockedId === req.user!.id) {
      throw new AppError(400, 'Invalid user to block', 'INVALID_BLOCK_TARGET');
    }

    const [userAId, userBId] = [req.user!.id, blockedId].sort();

    await prisma.$transaction(async (tx) => {
      await tx.block.upsert({
        where: { blockerId_blockedId: { blockerId: req.user!.id, blockedId } },
        create: { blockerId: req.user!.id, blockedId, reason },
        update: { reason },
      });

      await tx.match.updateMany({
        where: { userAId, userBId, status: 'ACTIVE' },
        data: { status: 'BLOCKED' },
      });
    });

    res.status(201).json({ success: true });
  })
);

router.delete(
  '/block/:blockedId',
  asyncHandler(async (req, res) => {
    await prisma.block.deleteMany({
      where: { blockerId: req.user!.id, blockedId: String(req.params.blockedId) },
    });
    res.json({ success: true });
  })
);

router.post(
  '/report',
  validateBody(createReportSchema),
  asyncHandler(async (req, res) => {
    const b = req.body;
    const report = await prisma.report.create({
      data: {
        reporterId: req.user!.id,
        targetType: b.targetType,
        targetUserId: b.targetUserId ?? null,
        targetMessageId: b.targetMessageId ?? null,
        targetGroupId: b.targetGroupId ?? null,
        targetPlanId: b.targetPlanId ?? null,
        reason: b.reason,
        details: b.details,
      },
    });

    res.status(201).json({ success: true, data: report });
  })
);

export const safetyRouter = router;
