import { createGroupSchema } from '@clubbin/shared';
import { Router } from 'express';
import { prisma } from '../../config/prisma';
import { requireAuth, requireOnboarding } from '../../middleware/auth';
import { validateBody } from '../../middleware/validate';
import { AppError, asyncHandler } from '../../utils/errors';
import * as groupsService from './groups.service';

const router = Router();

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const result = await groupsService.listGroups({
      cityId: typeof req.query.cityId === 'string' ? req.query.cityId : undefined,
      areaId: typeof req.query.areaId === 'string' ? req.query.areaId : undefined,
      music: typeof req.query.music === 'string' ? req.query.music : undefined,
      date: typeof req.query.date === 'string' ? req.query.date : undefined,
      viewerId: req.user?.id,
      page: req.query.page ? Number(req.query.page) : 1,
      limit: req.query.limit ? Number(req.query.limit) : 12,
    });
    res.json({ success: true, data: result });
  })
);

router.get(
  '/mine',
  requireAuth,
  asyncHandler(async (req, res) => {
    const memberships = await prisma.groupMember.findMany({
      where: { userId: req.user!.id, group: { deletedAt: null } },
      include: {
        group: {
          include: {
            city: { select: { id: true, name: true } },
            area: { select: { id: true, name: true } },
            venue: { select: { id: true, name: true } },
            conversation: { select: { id: true } },
            members: {
              include: {
                user: {
                  select: {
                    id: true,
                    profile: { select: { nickname: true, avatarId: true, isIdentityVerified: true } },
                  },
                },
              },
            },
            joinRequests: {
              where: { status: 'PENDING' },
              include: {
                user: {
                  select: {
                    id: true,
                    profile: { select: { nickname: true, avatarId: true, bio: true } },
                  },
                },
              },
            },
          },
        },
      },
      orderBy: { joinedAt: 'desc' },
    });

    res.json({
      success: true,
      data: memberships.map((m) => ({
        role: m.role,
        group: {
          ...m.group,
          joinRequests: ['OWNER', 'ADMIN'].includes(m.role) ? m.group.joinRequests : [],
        },
      })),
    });
  })
);

router.post(
  '/',
  requireAuth,
  requireOnboarding,
  validateBody(createGroupSchema),
  asyncHandler(async (req, res) => {
    const group = await groupsService.createGroup(req.user!.id, req.body);
    res.status(201).json({ success: true, data: group });
  })
);

router.post(
  '/:id/join',
  requireAuth,
  requireOnboarding,
  asyncHandler(async (req, res) => {
    const request = await groupsService.requestToJoinGroup(
      String(req.params.id),
      req.user!.id,
      typeof req.body?.message === 'string' ? req.body.message.slice(0, 300) : ''
    );
    res.status(201).json({ success: true, data: request });
  })
);

router.post(
  '/:id/requests/:requestId/review',
  requireAuth,
  asyncHandler(async (req, res) => {
    const decision = req.body?.decision;
    if (decision !== 'ACCEPT' && decision !== 'REJECT') {
      throw new AppError(400, 'Decision must be ACCEPT or REJECT', 'INVALID_DECISION');
    }
    const result = await groupsService.reviewJoinRequest({
      groupId: String(req.params.id),
      requestId: String(req.params.requestId),
      reviewerId: req.user!.id,
      decision,
    });
    res.json({ success: true, data: result });
  })
);

router.post(
  '/:id/leave',
  requireAuth,
  asyncHandler(async (req, res) => {
    const result = await groupsService.leaveGroup(String(req.params.id), req.user!.id);
    res.json({ success: true, data: result });
  })
);

router.post(
  '/:id/close',
  requireAuth,
  asyncHandler(async (req, res) => {
    const group = await prisma.group.findUnique({ where: { id: String(req.params.id) } });
    if (!group || group.deletedAt) {
      throw new AppError(404, 'Group not found', 'GROUP_NOT_FOUND');
    }
    if (group.ownerId !== req.user!.id && req.user!.role !== 'ADMIN') {
      throw new AppError(403, 'Only the group owner can close this group', 'FORBIDDEN');
    }
    const closed = await prisma.group.update({
      where: { id: group.id },
      data: { status: 'CLOSED' },
    });
    res.json({ success: true, data: closed });
  })
);

export const groupsRouter = router;
