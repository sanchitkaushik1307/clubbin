import { createVenueSchema } from '@clubbin/shared';
import { Router } from 'express';
import { prisma } from '../../config/prisma';
import { requireAuth, requireRole } from '../../middleware/auth';
import { validateBody } from '../../middleware/validate';
import { AppError, asyncHandler } from '../../utils/errors';

const router = Router();

router.use(requireAuth, requireRole('ADMIN', 'MODERATOR'));

async function writeAuditLog(params: {
  adminId: string;
  action: string;
  entityType: string;
  entityId?: string;
  details?: Record<string, unknown>;
  ipAddress?: string;
}) {
  await prisma.adminAuditLog.create({
    data: {
      adminId: params.adminId,
      action: params.action,
      entityType: params.entityType,
      entityId: params.entityId,
      details: (params.details ?? {}) as object,
      ipAddress: params.ipAddress,
    },
  });
}

router.get(
  '/overview',
  asyncHandler(async (_req, res) => {
    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    const [
      totalUsers,
      activeUsers,
      activePlans,
      totalMatches,
      activeGroups,
      openReports,
      activeSubscriptions,
      capturedRevenue,
    ] = await Promise.all([
      prisma.user.count({ where: { deletedAt: null } }),
      prisma.user.count({ where: { deletedAt: null, lastActiveAt: { gte: sevenDaysAgo } } }),
      prisma.clubbingPlan.count({ where: { status: 'ACTIVE', deletedAt: null, expiresAt: { gt: new Date() } } }),
      prisma.match.count({ where: { status: 'ACTIVE' } }),
      prisma.group.count({ where: { status: { in: ['OPEN', 'FULL'] }, deletedAt: null } }),
      prisma.report.count({ where: { status: { in: ['OPEN', 'UNDER_REVIEW'] } } }),
      prisma.subscription.count({ where: { status: 'ACTIVE', currentPeriodEnd: { gt: new Date() } } }),
      prisma.payment.aggregate({
        where: { status: 'CAPTURED' },
        _sum: { amountInr: true },
      }),
    ]);

    res.json({
      success: true,
      data: {
        totalUsers,
        activeUsers,
        activePlans,
        totalMatches,
        activeGroups,
        openReports,
        activeSubscriptions,
        totalRevenueInr: capturedRevenue._sum.amountInr ?? 0,
      },
    });
  })
);

router.get(
  '/users',
  asyncHandler(async (req, res) => {
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const users = await prisma.user.findMany({
      where: {
        deletedAt: null,
        ...(q
          ? {
              OR: [
                { email: { contains: q, mode: 'insensitive' } },
                { profile: { nickname: { contains: q, mode: 'insensitive' } } },
              ],
            }
          : {}),
      },
      take: 50,
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        email: true,
        role: true,
        status: true,
        emailVerified: true,
        onboardingCompleted: true,
        isDemo: true,
        lastActiveAt: true,
        createdAt: true,
        profile: {
          select: {
            nickname: true,
            isIdentityVerified: true,
            city: { select: { name: true } },
          },
        },
        _count: {
          select: {
            reportsAgainst: true,
            plans: true,
          },
        },
      },
    });
    res.json({ success: true, data: users });
  })
);

router.patch(
  '/users/:id/status',
  asyncHandler(async (req, res) => {
    const status = req.body?.status;
    if (status !== 'ACTIVE' && status !== 'SUSPENDED') {
      throw new AppError(400, 'Status must be ACTIVE or SUSPENDED', 'INVALID_STATUS');
    }
    const id = String(req.params.id);
    if (id === req.user!.id) {
      throw new AppError(400, 'Cannot suspend your own admin account', 'SELF_MODERATION');
    }

    const updated = await prisma.user.update({
      where: { id },
      data: { status },
      select: { id: true, email: true, status: true },
    });

    if (status === 'SUSPENDED') {
      await prisma.refreshSession.updateMany({
        where: { userId: id, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    }

    await writeAuditLog({
      adminId: req.user!.id,
      action: status === 'SUSPENDED' ? 'USER_SUSPENDED' : 'USER_REACTIVATED',
      entityType: 'User',
      entityId: id,
      details: { reason: req.body?.reason ?? '' },
      ipAddress: req.ip,
    });

    res.json({ success: true, data: updated });
  })
);

router.get(
  '/reports',
  asyncHandler(async (req, res) => {
    const status = typeof req.query.status === 'string' ? req.query.status : undefined;
    const reports = await prisma.report.findMany({
      where: status ? { status: status as never } : {},
      orderBy: { createdAt: 'desc' },
      take: 60,
      include: {
        reporter: { select: { id: true, profile: { select: { nickname: true } } } },
        targetUser: { select: { id: true, status: true, profile: { select: { nickname: true } } } },
        targetMessage: { select: { id: true, content: true } },
        targetGroup: { select: { id: true, name: true, status: true } },
        targetPlan: { select: { id: true, title: true, status: true } },
      },
    });
    res.json({ success: true, data: reports });
  })
);

router.patch(
  '/reports/:id',
  asyncHandler(async (req, res) => {
    const status = req.body?.status;
    if (!['OPEN', 'UNDER_REVIEW', 'RESOLVED', 'DISMISSED'].includes(status)) {
      throw new AppError(400, 'Invalid report status', 'INVALID_STATUS');
    }
    const updated = await prisma.report.update({
      where: { id: String(req.params.id) },
      data: {
        status,
        moderatorNotes: typeof req.body?.moderatorNotes === 'string' ? req.body.moderatorNotes : undefined,
        resolvedAt: ['RESOLVED', 'DISMISSED'].includes(status) ? new Date() : null,
      },
    });
    await writeAuditLog({
      adminId: req.user!.id,
      action: `REPORT_${status}`,
      entityType: 'Report',
      entityId: updated.id,
      ipAddress: req.ip,
    });
    res.json({ success: true, data: updated });
  })
);

router.post(
  '/venues',
  validateBody(createVenueSchema),
  asyncHandler(async (req, res) => {
    const b = req.body;
    const slug = `${b.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${Date.now().toString(36)}`;
    const venue = await prisma.venue.create({
      data: {
        name: b.name,
        slug,
        cityId: b.cityId,
        areaId: b.areaId,
        address: b.address,
        latitude: b.latitude,
        longitude: b.longitude,
        description: b.description,
        coverImageUrl: b.coverImageUrl || null,
        musicCategories: b.musicCategories,
        venueType: b.venueType,
        websiteUrl: b.websiteUrl || null,
        operatingHours: b.operatingHours,
        entryInfo: b.entryInfo,
        officialGuestlistUrl: b.officialGuestlistUrl || null,
        verificationStatus: b.verificationStatus,
        entryPolicy: {
          create: {
            sourceStatus: b.verificationStatus,
          },
        },
      },
    });

    await writeAuditLog({
      adminId: req.user!.id,
      action: 'VENUE_CREATED',
      entityType: 'Venue',
      entityId: venue.id,
      ipAddress: req.ip,
    });

    res.status(201).json({ success: true, data: venue });
  })
);

router.patch(
  '/venues/:id',
  asyncHandler(async (req, res) => {
    const updated = await prisma.venue.update({
      where: { id: String(req.params.id) },
      data: {
        ...(req.body.verificationStatus ? { verificationStatus: req.body.verificationStatus } : {}),
        ...(req.body.entryInfo ? { entryInfo: req.body.entryInfo } : {}),
        ...(req.body.operatingHours ? { operatingHours: req.body.operatingHours } : {}),
      },
    });
    await writeAuditLog({
      adminId: req.user!.id,
      action: 'VENUE_UPDATED',
      entityType: 'Venue',
      entityId: updated.id,
      ipAddress: req.ip,
    });
    res.json({ success: true, data: updated });
  })
);

router.get(
  '/plans',
  asyncHandler(async (_req, res) => {
    const plans = await prisma.clubbingPlan.findMany({
      where: { deletedAt: null },
      orderBy: { createdAt: 'desc' },
      take: 60,
      include: {
        city: { select: { name: true } },
        venue: { select: { name: true } },
        creator: { select: { email: true, profile: { select: { nickname: true } } } },
      },
    });
    res.json({ success: true, data: plans });
  })
);

router.post(
  '/cities',
  asyncHandler(async (req, res) => {
    const name = String(req.body?.name || '').trim();
    const state = String(req.body?.state || '').trim();
    const latitude = Number(req.body?.latitude || 0);
    const longitude = Number(req.body?.longitude || 0);
    if (!name || !state) {
      throw new AppError(400, 'City name and state are required', 'INVALID_CITY');
    }
    const city = await prisma.city.create({
      data: {
        name,
        slug: name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
        state,
        latitude,
        longitude,
      },
    });
    await writeAuditLog({
      adminId: req.user!.id,
      action: 'CITY_CREATED',
      entityType: 'City',
      entityId: city.id,
      ipAddress: req.ip,
    });
    res.status(201).json({ success: true, data: city });
  })
);

router.post(
  '/areas',
  asyncHandler(async (req, res) => {
    const cityId = String(req.body?.cityId || '');
    const name = String(req.body?.name || '').trim();
    const latitude = Number(req.body?.latitude || 0);
    const longitude = Number(req.body?.longitude || 0);
    if (!cityId || !name) {
      throw new AppError(400, 'cityId and area name are required', 'INVALID_AREA');
    }
    const area = await prisma.area.create({
      data: {
        cityId,
        name,
        slug: name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
        latitude,
        longitude,
        isTrending: Boolean(req.body?.isTrending),
      },
    });
    res.status(201).json({ success: true, data: area });
  })
);

router.get(
  '/promotions',
  asyncHandler(async (_req, res) => {
    const promotions = await prisma.promotion.findMany({
      orderBy: { createdAt: 'desc' },
      include: {
        venue: { select: { id: true, name: true, city: { select: { name: true } } } },
      },
    });
    res.json({ success: true, data: promotions });
  })
);

router.post(
  '/promotions',
  asyncHandler(async (req, res) => {
    const { venueId, title, tagline, isFeatured, isSponsored, startsAt, endsAt } = req.body;
    if (!venueId || !title || !startsAt || !endsAt) {
      throw new AppError(400, 'venueId, title, startsAt, and endsAt are required', 'INVALID_PROMOTION');
    }
    const promo = await prisma.promotion.create({
      data: {
        venueId,
        title,
        tagline: tagline || '',
        isFeatured: Boolean(isFeatured),
        isSponsored: Boolean(isSponsored),
        status: 'ACTIVE',
        startsAt: new Date(startsAt),
        endsAt: new Date(endsAt),
      },
    });
    await writeAuditLog({
      adminId: req.user!.id,
      action: 'PROMOTION_CREATED',
      entityType: 'Promotion',
      entityId: promo.id,
      ipAddress: req.ip,
    });
    res.status(201).json({ success: true, data: promo });
  })
);

router.get(
  '/payments',
  asyncHandler(async (_req, res) => {
    const payments = await prisma.payment.findMany({
      orderBy: { createdAt: 'desc' },
      take: 60,
      include: {
        user: { select: { email: true, profile: { select: { nickname: true } } } },
      },
    });
    res.json({ success: true, data: payments });
  })
);

router.get(
  '/audit-logs',
  asyncHandler(async (_req, res) => {
    const logs = await prisma.adminAuditLog.findMany({
      orderBy: { createdAt: 'desc' },
      take: 80,
      include: {
        admin: { select: { email: true, profile: { select: { nickname: true } } } },
      },
    });
    res.json({ success: true, data: logs });
  })
);

router.put(
  '/match-weights',
  asyncHandler(async (req, res) => {
    const weights = req.body;
    const saved = await prisma.systemConfig.upsert({
      where: { key: 'matchmaking_weights' },
      create: { key: 'matchmaking_weights', value: weights },
      update: { value: weights },
    });
    await writeAuditLog({
      adminId: req.user!.id,
      action: 'MATCH_WEIGHTS_UPDATED',
      entityType: 'SystemConfig',
      entityId: 'matchmaking_weights',
      details: weights,
      ipAddress: req.ip,
    });
    res.json({ success: true, data: saved });
  })
);

export const adminRouter = router;
