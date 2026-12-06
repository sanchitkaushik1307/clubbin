import { prisma } from '../../config/prisma';
import { generateOpaqueToken } from '../../utils/crypto';
import { AppError } from '../../utils/errors';

/**
 * Computes plan expiry timestamp in Asia/Kolkata (+05:30).
 * If endTime is earlier than startTime (e.g. 22:00 to 03:00), it rolls over to the next morning.
 */
export function computePlanExpiresAt(
  planDateStr: string,
  startTime: string,
  endTime?: string | null
): Date {
  const datePart = planDateStr.slice(0, 10);
  const effectiveEnd = endTime || '04:00';
  const [startH] = startTime.split(':').map(Number);
  const [endH] = effectiveEnd.split(':').map(Number);

  const base = new Date(`${datePart}T${effectiveEnd}:00+05:30`);
  if (!endTime || endH < startH) {
    base.setDate(base.getDate() + 1);
  }
  return base;
}

export async function expireOutdatedPlans() {
  const now = new Date();
  await prisma.clubbingPlan.updateMany({
    where: {
      status: 'ACTIVE',
      expiresAt: { lt: now },
    },
    data: { status: 'EXPIRED' },
  });

  await prisma.group.updateMany({
    where: {
      status: { in: ['OPEN', 'FULL'] },
      expiresAt: { lt: now },
    },
    data: { status: 'EXPIRED' },
  });
}

export async function getActivePlans(filters: {
  cityId?: string;
  areaId?: string;
  venueId?: string;
  music?: string;
  planType?: 'INDIVIDUAL' | 'GROUP';
  tonightOnly?: boolean;
  viewerId?: string;
  page?: number;
  limit?: number;
}) {
  await expireOutdatedPlans();
  const now = new Date();
  const page = Math.max(1, filters.page ?? 1);
  const limit = Math.min(30, Math.max(1, filters.limit ?? 12));

  let blockedIds: string[] = [];
  if (filters.viewerId) {
    const blocks = await prisma.block.findMany({
      where: {
        OR: [{ blockerId: filters.viewerId }, { blockedId: filters.viewerId }],
      },
      select: { blockerId: true, blockedId: true },
    });
    blockedIds = blocks.map((b) => (b.blockerId === filters.viewerId ? b.blockedId : b.blockerId));
  }

  // Compute IST today date range if tonightOnly is set
  const istOffsetMs = 5.5 * 60 * 60 * 1000;
  const istNow = new Date(now.getTime() + istOffsetMs);
  const istTodayStr = istNow.toISOString().slice(0, 10);

  const where: Record<string, unknown> = {
    status: 'ACTIVE',
    deletedAt: null,
    expiresAt: { gt: now },
    creator: {
      status: 'ACTIVE',
      deletedAt: null,
    },
    ...(filters.cityId ? { cityId: filters.cityId } : {}),
    ...(filters.areaId ? { areaId: filters.areaId } : {}),
    ...(filters.venueId ? { venueId: filters.venueId } : {}),
    ...(filters.planType ? { planType: filters.planType } : {}),
    ...(filters.music ? { musicGenres: { has: filters.music } } : {}),
    ...(blockedIds.length > 0 ? { creatorId: { notIn: blockedIds } } : {}),
    ...(filters.tonightOnly
      ? {
          planDate: {
            gte: new Date(`${istTodayStr}T00:00:00.000Z`),
            lte: new Date(`${istTodayStr}T23:59:59.999Z`),
          },
        }
      : {}),
  };

  const [plans, total] = await Promise.all([
    prisma.clubbingPlan.findMany({
      where,
      skip: (page - 1) * limit,
      take: limit,
      orderBy: [{ planDate: 'asc' }, { createdAt: 'desc' }],
      include: {
        city: { select: { id: true, name: true, slug: true } },
        area: { select: { id: true, name: true, slug: true } },
        venue: { select: { id: true, name: true, coverImageUrl: true, verificationStatus: true } },
        preference: true,
        creator: {
          select: {
            id: true,
            profile: {
              select: {
                nickname: true,
                avatarId: true,
                socialEnergy: true,
                isIdentityVerified: true,
              },
            },
          },
        },
      },
    }),
    prisma.clubbingPlan.count({ where }),
  ]);

  return {
    plans,
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
  };
}

export async function createPlanShareLink(planId: string, userId: string, contactName: string) {
  const plan = await prisma.clubbingPlan.findUnique({ where: { id: planId } });
  if (!plan || plan.deletedAt) {
    throw new AppError(404, 'Plan not found', 'PLAN_NOT_FOUND');
  }

  const token = generateOpaqueToken(20);
  const share = await prisma.planShareToken.create({
    data: {
      planId,
      userId,
      token,
      contactName,
      expiresAt: plan.expiresAt,
    },
  });

  return share;
}
