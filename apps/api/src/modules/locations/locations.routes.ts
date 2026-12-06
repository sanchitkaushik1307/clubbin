import { Router } from 'express';
import { prisma } from '../../config/prisma';
import { asyncHandler, AppError } from '../../utils/errors';
import { haversineDistanceKm } from '../../utils/geo';

const router = Router();

router.get(
  '/cities',
  asyncHandler(async (_req, res) => {
    const cities = await prisma.city.findMany({
      where: { isActive: true },
      orderBy: { sortOrder: 'asc' },
      include: {
        areas: {
          orderBy: [{ isTrending: 'desc' }, { name: 'asc' }],
        },
      },
    });
    res.json({ success: true, data: cities });
  })
);

router.get(
  '/venues',
  asyncHandler(async (req, res) => {
    const cityId = typeof req.query.cityId === 'string' ? req.query.cityId : undefined;
    const areaId = typeof req.query.areaId === 'string' ? req.query.areaId : undefined;
    const music = typeof req.query.music === 'string' ? req.query.music : undefined;
    const venueType = typeof req.query.venueType === 'string' ? req.query.venueType : undefined;
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : undefined;
    const lat = req.query.lat ? Number(req.query.lat) : undefined;
    const lng = req.query.lng ? Number(req.query.lng) : undefined;
    const radiusKm = req.query.radiusKm ? Number(req.query.radiusKm) : undefined;
    const page = Math.max(1, Number(req.query.page || 1));
    const limit = Math.min(30, Math.max(1, Number(req.query.limit || 12)));

    const where: Record<string, unknown> = {
      ...(cityId ? { cityId } : {}),
      ...(areaId ? { areaId } : {}),
      ...(venueType ? { venueType } : {}),
      ...(music ? { musicCategories: { has: music } } : {}),
      ...(q
        ? {
            OR: [
              { name: { contains: q, mode: 'insensitive' } },
              { description: { contains: q, mode: 'insensitive' } },
              { area: { name: { contains: q, mode: 'insensitive' } } },
            ],
          }
        : {}),
    };

    const now = new Date();
    const venuesRaw = await prisma.venue.findMany({
      where,
      include: {
        city: { select: { id: true, name: true, slug: true } },
        area: { select: { id: true, name: true, slug: true } },
        entryPolicy: true,
        images: { orderBy: { sortOrder: 'asc' }, take: 3 },
        promotions: {
          where: {
            status: 'ACTIVE',
            startsAt: { lte: now },
            endsAt: { gte: now },
          },
          take: 1,
        },
        _count: {
          select: {
            plans: { where: { status: 'ACTIVE', expiresAt: { gt: now }, deletedAt: null } },
          },
        },
      },
      orderBy: [{ verificationStatus: 'asc' }, { name: 'asc' }],
    });

    let mapped = venuesRaw.map((v) => {
      const distanceKm =
        lat !== undefined && lng !== undefined && !Number.isNaN(lat) && !Number.isNaN(lng)
          ? haversineDistanceKm(lat, lng, v.latitude, v.longitude)
          : null;
      return {
        ...v,
        distanceKm,
        activePlanCount: v._count.plans,
        activePromotion: v.promotions[0] ?? null,
      };
    });

    if (radiusKm !== undefined && !Number.isNaN(radiusKm) && lat !== undefined && lng !== undefined) {
      mapped = mapped.filter((v) => v.distanceKm !== null && v.distanceKm <= radiusKm);
      mapped.sort((a, b) => (a.distanceKm ?? 999) - (b.distanceKm ?? 999));
    } else {
      // Featured promotions first, then active plans
      mapped.sort((a, b) => {
        const promoDiff = (b.activePromotion ? 1 : 0) - (a.activePromotion ? 1 : 0);
        if (promoDiff !== 0) return promoDiff;
        return b.activePlanCount - a.activePlanCount;
      });
    }

    const total = mapped.length;
    const paginated = mapped.slice((page - 1) * limit, page * limit);

    res.json({
      success: true,
      data: {
        venues: paginated,
        pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
      },
    });
  })
);

router.get(
  '/venues/:id',
  asyncHandler(async (req, res) => {
    const now = new Date();
    const venue = await prisma.venue.findUnique({
      where: { id: String(req.params.id) },
      include: {
        city: { select: { id: true, name: true, slug: true, timezone: true } },
        area: { select: { id: true, name: true, slug: true } },
        entryPolicy: true,
        images: { orderBy: { sortOrder: 'asc' } },
        promotions: {
          where: { status: 'ACTIVE', startsAt: { lte: now }, endsAt: { gte: now } },
        },
        plans: {
          where: { status: 'ACTIVE', expiresAt: { gt: now }, deletedAt: null },
          orderBy: { planDate: 'asc' },
          take: 10,
          include: {
            creator: {
              select: {
                id: true,
                profile: { select: { nickname: true, avatarUrl: true, isIdentityVerified: true } },
              },
            },
          },
        },
      },
    });

    if (!venue) {
      throw new AppError(404, 'Venue not found', 'VENUE_NOT_FOUND');
    }

    // Track promotion click/impression if active
    if (venue.promotions[0]) {
      await prisma.promotion.update({
        where: { id: venue.promotions[0].id },
        data: { clicks: { increment: 1 } },
      });
    }

    res.json({ success: true, data: venue });
  })
);

export const locationsRouter = router;
