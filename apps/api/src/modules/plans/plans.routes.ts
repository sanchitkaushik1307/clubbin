import { createPlanSchema } from '@clubbin/shared';
import { Router } from 'express';
import { env } from '../../config/env';
import { prisma } from '../../config/prisma';
import { requireAuth, requireOnboarding } from '../../middleware/auth';
import { validateBody } from '../../middleware/validate';
import { AppError, asyncHandler } from '../../utils/errors';
import * as plansService from './plans.service';

const router = Router();

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const result = await plansService.getActivePlans({
      cityId: typeof req.query.cityId === 'string' ? req.query.cityId : undefined,
      areaId: typeof req.query.areaId === 'string' ? req.query.areaId : undefined,
      venueId: typeof req.query.venueId === 'string' ? req.query.venueId : undefined,
      music: typeof req.query.music === 'string' ? req.query.music : undefined,
      planType:
        req.query.planType === 'INDIVIDUAL' || req.query.planType === 'GROUP'
          ? req.query.planType
          : undefined,
      tonightOnly: req.query.tonight === 'true',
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
    await plansService.expireOutdatedPlans();
    const plans = await prisma.clubbingPlan.findMany({
      where: { creatorId: req.user!.id, deletedAt: null },
      orderBy: { planDate: 'desc' },
      include: {
        city: { select: { id: true, name: true } },
        area: { select: { id: true, name: true } },
        venue: { select: { id: true, name: true } },
        preference: true,
      },
    });
    res.json({ success: true, data: plans });
  })
);

router.get(
  '/shared/:token',
  asyncHandler(async (req, res) => {
    const share = await prisma.planShareToken.findUnique({
      where: { token: String(req.params.token) },
      include: {
        user: {
          select: {
            profile: { select: { nickname: true } },
          },
        },
        plan: {
          include: {
            city: { select: { name: true } },
            area: { select: { name: true } },
            venue: { select: { name: true, address: true } },
          },
        },
      },
    });
    if (!share || share.expiresAt < new Date()) {
      throw new AppError(404, 'Shared safety link has expired or is invalid', 'SHARE_EXPIRED');
    }
    res.json({
      success: true,
      data: {
        contactName: share.contactName,
        ownerNickname: share.user.profile?.nickname ?? 'CLUBBIN member',
        plan: {
          title: share.plan.title,
          city: share.plan.city.name,
          area: share.plan.area?.name,
          venue: share.plan.venue?.name ?? share.plan.customVenueName,
          venueAddress: share.plan.venue?.address,
          planDate: share.plan.planDate,
          startTime: share.plan.startTime,
          endTime: share.plan.endTime,
          status: share.plan.status,
        },
      },
    });
  })
);

router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    await plansService.expireOutdatedPlans();
    const plan = await prisma.clubbingPlan.findUnique({
      where: { id: String(req.params.id) },
      include: {
        city: { select: { id: true, name: true, slug: true, timezone: true } },
        area: { select: { id: true, name: true, slug: true } },
        venue: {
          include: { entryPolicy: true },
        },
        preference: true,
        creator: {
          select: {
            id: true,
            emailVerified: true,
            profile: {
              select: {
                nickname: true,
                avatarId: true,
                socialEnergy: true,
                bio: true,
                isIdentityVerified: true,
              },
            },
          },
        },
      },
    });

    if (!plan || plan.deletedAt) {
      throw new AppError(404, 'Clubbing plan not found', 'PLAN_NOT_FOUND');
    }

    res.json({ success: true, data: plan });
  })
);

router.post(
  '/',
  requireAuth,
  requireOnboarding,
  validateBody(createPlanSchema),
  asyncHandler(async (req, res) => {
    const b = req.body;
    const expiresAt = plansService.computePlanExpiresAt(b.planDate, b.startTime, b.endTime);

    if (expiresAt < new Date()) {
      throw new AppError(400, 'Plan date and time must be in the future', 'PAST_PLAN_TIME');
    }

    const plan = await prisma.clubbingPlan.create({
      data: {
        creatorId: req.user!.id,
        title: b.title,
        cityId: b.cityId,
        areaId: b.areaId ?? null,
        venueId: b.venueId ?? null,
        customVenueName: b.customVenueName ?? null,
        planDate: new Date(b.planDate),
        startTime: b.startTime,
        endTime: b.endTime ?? null,
        expiresAt,
        planType: b.planType,
        musicGenres: b.musicGenres,
        budgetPerPersonInr: 0,
        desiredParticipants: b.desiredParticipants,
        entryNotes: b.entryNotes ?? '',
        description: b.description,
        preference: {
          create: {
            preferredAgeMin: b.preferredAgeMin,
            preferredAgeMax: Math.max(b.preferredAgeMax, b.preferredAgeMin),
            preferredGenders: b.preferredGenders ?? [],
          },
        },
      },
      include: {
        city: { select: { id: true, name: true } },
        area: { select: { id: true, name: true } },
        venue: { select: { id: true, name: true } },
        preference: true,
      },
    });

    res.status(201).json({ success: true, data: plan });
  })
);

router.patch(
  '/:id',
  requireAuth,
  validateBody(createPlanSchema.partial()),
  asyncHandler(async (req, res) => {
    const existing = await prisma.clubbingPlan.findUnique({ where: { id: String(req.params.id) } });
    if (!existing || existing.deletedAt) {
      throw new AppError(404, 'Plan not found', 'PLAN_NOT_FOUND');
    }
    if (existing.creatorId !== req.user!.id) {
      throw new AppError(403, 'Only the plan creator can edit this plan', 'FORBIDDEN');
    }

    const b = req.body;
    const planDateStr = b.planDate ?? existing.planDate.toISOString().slice(0, 10);
    const startTime = b.startTime ?? existing.startTime;
    const endTime = b.endTime !== undefined ? b.endTime : existing.endTime;
    const expiresAt = plansService.computePlanExpiresAt(planDateStr, startTime, endTime);

    const updated = await prisma.clubbingPlan.update({
      where: { id: existing.id },
      data: {
        ...(b.title !== undefined ? { title: b.title } : {}),
        ...(b.cityId !== undefined ? { cityId: b.cityId } : {}),
        ...(b.areaId !== undefined ? { areaId: b.areaId } : {}),
        ...(b.venueId !== undefined ? { venueId: b.venueId } : {}),
        ...(b.customVenueName !== undefined ? { customVenueName: b.customVenueName } : {}),
        ...(b.planDate !== undefined ? { planDate: new Date(b.planDate) } : {}),
        ...(b.startTime !== undefined ? { startTime: b.startTime } : {}),
        ...(b.endTime !== undefined ? { endTime: b.endTime } : {}),
        expiresAt,
        ...(b.planType !== undefined ? { planType: b.planType } : {}),
        ...(b.musicGenres !== undefined ? { musicGenres: b.musicGenres } : {}),
        ...(b.desiredParticipants !== undefined
          ? { desiredParticipants: b.desiredParticipants }
          : {}),
        ...(b.entryNotes !== undefined ? { entryNotes: b.entryNotes } : {}),
        ...(b.description !== undefined ? { description: b.description } : {}),
      },
      include: {
        city: { select: { id: true, name: true } },
        area: { select: { id: true, name: true } },
        venue: { select: { id: true, name: true } },
        preference: true,
      },
    });

    res.json({ success: true, data: updated });
  })
);

router.post(
  '/:id/cancel',
  requireAuth,
  asyncHandler(async (req, res) => {
    const existing = await prisma.clubbingPlan.findUnique({ where: { id: String(req.params.id) } });
    if (!existing || existing.deletedAt) {
      throw new AppError(404, 'Plan not found', 'PLAN_NOT_FOUND');
    }
    if (existing.creatorId !== req.user!.id && req.user!.role !== 'ADMIN') {
      throw new AppError(403, 'Not authorized to cancel this plan', 'FORBIDDEN');
    }
    const cancelled = await prisma.clubbingPlan.update({
      where: { id: existing.id },
      data: { status: 'CANCELLED' },
    });
    res.json({ success: true, data: cancelled });
  })
);

router.post(
  '/:id/share-trusted',
  requireAuth,
  asyncHandler(async (req, res) => {
    const profile = await prisma.userProfile.findUnique({
      where: { userId: req.user!.id },
      select: { trustedContactName: true },
    });
    const contactName =
      String(req.body?.contactName || '').trim() || profile?.trustedContactName || 'Trusted Contact';
    const share = await plansService.createPlanShareLink(String(req.params.id), req.user!.id, contactName);
    res.status(201).json({
      success: true,
      data: {
        token: share.token,
        shareUrl: `${env.APP_URL}/safety-share/${share.token}`,
        expiresAt: share.expiresAt,
      },
    });
  })
);

export const plansRouter = router;
