import { calculateAge, discoveryQuerySchema } from '@clubbin/shared';
import { Router } from 'express';
import { prisma } from '../../config/prisma';
import { requireAuth, requireOnboarding } from '../../middleware/auth';
import { validateQuery } from '../../middleware/validate';
import { AppError, asyncHandler } from '../../utils/errors';
import * as matchmakingService from './matchmaking.service';

const router = Router();

router.use(requireAuth, requireOnboarding);

router.get(
  '/discover',
  validateQuery(discoveryQuerySchema),
  asyncHandler(async (req, res) => {
    const query = req.query as unknown as {
      cityId?: string;
      areaId?: string;
      date?: string;
      timeWindow?: 'ANY' | 'EARLY' | 'PEAK' | 'LATE';
      venueId?: string;
      music?: string;
      ageMin?: number;
      ageMax?: number;
      mode?: 'ALL' | 'INDIVIDUAL' | 'GROUP';
      partnerGender?: 'WOMAN' | 'MAN' | 'NON_BINARY' | 'PREFER_NOT_TO_SAY';
      socialEnergy?: string;
      page?: number;
      limit?: number;
    };

    const result = await matchmakingService.discoverMatches(req.user!.id, query);
    res.json({ success: true, data: result });
  })
);

router.post(
  '/swipe',
  asyncHandler(async (req, res) => {
    const targetUserId = String(req.body?.targetUserId || '');
    const direction = req.body?.direction;
    if (!targetUserId || (direction !== 'LIKE' && direction !== 'PASS')) {
      throw new AppError(
        400,
        'targetUserId and direction (LIKE/PASS) are required',
        'INVALID_SWIPE'
      );
    }

    const result = await matchmakingService.recordSwipe(req.user!.id, targetUserId, direction);
    res.json({ success: true, data: result });
  })
);

router.get(
  '/matches',
  asyncHandler(async (req, res) => {
    const userId = req.user!.id;
    const now = new Date();
    const matches = await prisma.match.findMany({
      where: {
        status: 'ACTIVE',
        OR: [{ userAId: userId }, { userBId: userId }],
      },
      orderBy: { createdAt: 'desc' },
      include: {
        conversation: { select: { id: true } },
        userA: {
          select: {
            id: true,
            dateOfBirth: true,
            profile: {
              include: { city: { select: { name: true } } },
            },
            musicPreferences: { include: { genre: { select: { name: true } } } },
            interests: { include: { interest: { select: { name: true } } } },
            plans: {
              where: { status: 'ACTIVE', deletedAt: null, expiresAt: { gt: now } },
              orderBy: { planDate: 'asc' },
              take: 1,
              include: {
                area: { select: { name: true } },
                venue: { select: { name: true } },
              },
            },
          },
        },
        userB: {
          select: {
            id: true,
            dateOfBirth: true,
            profile: {
              include: { city: { select: { name: true } } },
            },
            musicPreferences: { include: { genre: { select: { name: true } } } },
            interests: { include: { interest: { select: { name: true } } } },
            plans: {
              where: { status: 'ACTIVE', deletedAt: null, expiresAt: { gt: now } },
              orderBy: { planDate: 'asc' },
              take: 1,
              include: {
                area: { select: { name: true } },
                venue: { select: { name: true } },
              },
            },
          },
        },
      },
    });

    const formatted = matches.map((m) => {
      const partner = m.userAId === userId ? m.userB : m.userA;
      const plan = partner.plans[0] ?? null;
      return {
        matchId: m.id,
        conversationId: m.conversation?.id ?? null,
        createdAt: m.createdAt,
        partner: {
          id: partner.id,
          nickname: partner.profile?.nickname ?? 'Member',
          age: partner.profile?.showAgeOnProfile ? calculateAge(partner.dateOfBirth) : null,
          avatarId: partner.profile?.avatarId ?? 'violet-aria',
          city: partner.profile?.city.name ?? '',
          isIdentityVerified: partner.profile?.isIdentityVerified ?? false,
          musicPreferences: partner.musicPreferences.map((mp) => mp.genre.name),
          interests: partner.interests.map((i) => i.interest.name),
          activePlan: plan
            ? {
                id: plan.id,
                title: plan.title,
                planDate: plan.planDate.toISOString().slice(0, 10),
                startTime: plan.startTime,
                areaName: plan.area?.name ?? null,
                venueName: plan.venue?.name ?? plan.customVenueName ?? null,
              }
            : null,
        },
      };
    });

    res.json({ success: true, data: formatted });
  })
);

router.get(
  '/incoming-likes',
  asyncHandler(async (req, res) => {
    const userId = req.user!.id;

    const likes = await prisma.like.findMany({
      where: {
        toUserId: userId,
        direction: 'LIKE',
        fromUser: {
          status: 'ACTIVE',
          deletedAt: null,
          likesReceived: {
            none: { fromUserId: userId },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
      include: {
        fromUser: {
          select: {
            id: true,
            dateOfBirth: true,
            profile: {
              select: {
                nickname: true,
                avatarId: true,
                showAgeOnProfile: true,
                city: { select: { name: true } },
                isIdentityVerified: true,
              },
            },
            musicPreferences: { include: { genre: { select: { name: true } } } },
          },
        },
      },
    });

    return res.json({
      success: true,
      data: {
        count: likes.length,
        likes: likes.map((l) => ({
          id: l.id,
          createdAt: l.createdAt,
          user: {
            id: l.fromUser.id,
            nickname: l.fromUser.profile?.nickname ?? 'Member',
            age: l.fromUser.profile?.showAgeOnProfile
              ? calculateAge(l.fromUser.dateOfBirth)
              : null,
            avatarId: l.fromUser.profile?.avatarId ?? 'violet-aria',
            city: l.fromUser.profile?.city.name ?? '',
            isIdentityVerified: l.fromUser.profile?.isIdentityVerified ?? false,
            musicPreferences: l.fromUser.musicPreferences.map((mp) => mp.genre.name),
          },
        })),
      },
    });
  })
);

router.delete(
  '/matches/:matchId',
  asyncHandler(async (req, res) => {
    const match = await prisma.match.findUnique({ where: { id: String(req.params.matchId) } });
    if (!match || (match.userAId !== req.user!.id && match.userBId !== req.user!.id)) {
      throw new AppError(404, 'Match not found', 'MATCH_NOT_FOUND');
    }
    await prisma.match.update({
      where: { id: match.id },
      data: { status: 'UNMATCHED' },
    });
    res.json({ success: true });
  })
);

export const matchmakingRouter = router;
