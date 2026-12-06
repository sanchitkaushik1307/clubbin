import {
  calculateAge,
  DEFAULT_MATCH_WEIGHTS,
  Gender,
  MatchWeights,
  PersonalityAnswer,
} from '@clubbin/shared';
import { prisma } from '../../config/prisma';
import { AppError } from '../../utils/errors';
import { haversineDistanceKm } from '../../utils/geo';
import { createNotification } from '../notifications/notifications.service';

export async function getMatchmakingWeights(): Promise<MatchWeights> {
  const row = await prisma.systemConfig.findUnique({
    where: { key: 'matchmaking_weights' },
  });
  if (row && typeof row.value === 'object' && row.value !== null) {
    const v = row.value as Partial<MatchWeights>;
    return {
      location: Number(v.location ?? DEFAULT_MATCH_WEIGHTS.location),
      dateTime: Number(v.dateTime ?? DEFAULT_MATCH_WEIGHTS.dateTime),
      music: Number(v.music ?? DEFAULT_MATCH_WEIGHTS.music),
      nightlife: Number(v.nightlife ?? DEFAULT_MATCH_WEIGHTS.nightlife),
      personality: Number(v.personality ?? DEFAULT_MATCH_WEIGHTS.personality),
    };
  }
  return { ...DEFAULT_MATCH_WEIGHTS };
}

function overlapRatio(a: string[], b: string[]): number {
  if (a.length === 0 || b.length === 0) return 0;
  const setB = new Set(b.map((x) => x.toLowerCase()));
  const shared = a.filter((x) => setB.has(x.toLowerCase())).length;
  return shared / Math.max(Math.min(a.length, b.length), 1);
}

function matchesTimeWindow(startTime: string, window?: 'ANY' | 'EARLY' | 'PEAK' | 'LATE'): boolean {
  if (!window || window === 'ANY') return true;
  const hour = Number(startTime.split(':')[0]);
  if (Number.isNaN(hour)) return true;
  if (window === 'EARLY') return hour >= 17 && hour < 21;
  if (window === 'PEAK') return hour >= 21 && hour < 23;
  if (window === 'LATE') return hour >= 23 || hour < 4;
  return true;
}

export async function discoverMatches(
  viewerId: string,
  filters: {
    cityId?: string;
    areaId?: string;
    date?: string;
    timeWindow?: 'ANY' | 'EARLY' | 'PEAK' | 'LATE';
    venueId?: string;
    music?: string;
    ageMin?: number;
    ageMax?: number;
    mode?: 'ALL' | 'INDIVIDUAL' | 'GROUP';
    partnerGender?: Gender;
    socialEnergy?: string;
    page?: number;
    limit?: number;
  }
) {
  const viewer = await prisma.user.findUnique({
    where: { id: viewerId },
    include: {
      profile: { include: { city: true } },
      preferences: true,
      preferredAreas: true,
      musicPreferences: { include: { genre: true } },
      interests: { include: { interest: true } },
      plans: {
        where: { status: 'ACTIVE', deletedAt: null, expiresAt: { gt: new Date() } },
        take: 3,
      },
    },
  });

  if (!viewer || !viewer.profile || !viewer.preferences) {
    throw new AppError(400, 'Complete onboarding before discovering matches', 'ONBOARDING_REQUIRED');
  }

  const viewerAge = calculateAge(viewer.dateOfBirth);
  const targetCityId = filters.cityId || viewer.profile.cityId;
  const weights = await getMatchmakingWeights();

  const [blocks, existingLikes] = await Promise.all([
    prisma.block.findMany({
      where: { OR: [{ blockerId: viewerId }, { blockedId: viewerId }] },
      select: { blockerId: true, blockedId: true },
    }),
    prisma.like.findMany({
      where: { fromUserId: viewerId },
      select: { toUserId: true },
    }),
  ]);

  const excludedIds = new Set<string>([viewerId]);
  for (const b of blocks) {
    excludedIds.add(b.blockerId === viewerId ? b.blockedId : b.blockerId);
  }
  for (const l of existingLikes) {
    excludedIds.add(l.toUserId);
  }

  const candidates = await prisma.user.findMany({
    where: {
      id: { notIn: Array.from(excludedIds) },
      status: 'ACTIVE',
      deletedAt: null,
      onboardingCompleted: true,
      profile: {
        isDiscoverable: true,
        cityId: targetCityId,
      },
    },
    include: {
      profile: {
        include: { city: { select: { id: true, name: true, slug: true } } },
      },
      preferences: true,
      preferredAreas: {
        include: { area: { select: { id: true, name: true } } },
      },
      musicPreferences: { include: { genre: { select: { name: true } } } },
      interests: { include: { interest: { select: { name: true } } } },
      plans: {
        where: { status: 'ACTIVE', deletedAt: null, expiresAt: { gt: new Date() } },
        orderBy: { planDate: 'asc' },
        take: 2,
        include: {
          venue: { select: { id: true, name: true } },
          area: { select: { id: true, name: true } },
        },
      },
    },
  });

  const viewerAreaIds = new Set(viewer.preferredAreas.map((a) => a.areaId));
  const viewerMusic = viewer.musicPreferences.map((m) => m.genre.name);
  const viewerInterests = viewer.interests.map((i) => i.interest.name);
  const viewerNightlife = viewer.preferences.nightlifeStyles;
  const viewerPlanDates = new Set(
    viewer.plans.map((p) => p.planDate.toISOString().slice(0, 10))
  );

  const scoredCandidates = [];

  for (const cand of candidates) {
    if (!cand.profile || !cand.preferences) continue;
    const candAge = calculateAge(cand.dateOfBirth);

    // Private age & partner gender compatibility checks (never exposed publicly)
    const minAgeFilter = filters.ageMin ?? viewer.preferences.preferredAgeMin;
    const maxAgeFilter = filters.ageMax ?? viewer.preferences.preferredAgeMax;
    if (candAge < minAgeFilter || candAge > maxAgeFilter) continue;
    if (viewerAge < cand.preferences.preferredAgeMin || viewerAge > cand.preferences.preferredAgeMax) {
      continue;
    }

    const viewerPreferredGenders = filters.partnerGender
      ? [filters.partnerGender]
      : viewer.preferences.preferredPartnerGenders;
    if (
      viewerPreferredGenders.length > 0 &&
      !viewerPreferredGenders.includes(cand.profile.gender)
    ) {
      continue;
    }
    if (
      cand.preferences.preferredPartnerGenders.length > 0 &&
      !cand.preferences.preferredPartnerGenders.includes(viewer.profile.gender)
    ) {
      continue;
    }

    const candAreaIds = cand.preferredAreas.map((a) => a.areaId);
    if (filters.areaId && !candAreaIds.includes(filters.areaId)) continue;

    const candMusic = cand.musicPreferences.map((m) => m.genre.name);
    if (filters.music && !candMusic.includes(filters.music)) continue;

    if (filters.socialEnergy && cand.profile.socialEnergy !== filters.socialEnergy) {
      continue;
    }

    if (filters.mode === 'INDIVIDUAL' && !cand.preferences.lookingFor.includes('INDIVIDUAL_PARTNER')) {
      continue;
    }
    if (
      filters.mode === 'GROUP' &&
      !cand.preferences.lookingFor.includes('JOIN_GROUP') &&
      !cand.preferences.lookingFor.includes('CREATE_GROUP')
    ) {
      continue;
    }

    if (filters.venueId) {
      const hasVenuePlan = cand.plans.some((p) => p.venueId === filters.venueId);
      if (!hasVenuePlan) continue;
    }

    if (filters.date) {
      const targetDateStr = filters.date.slice(0, 10);
      const hasDatePlan = cand.plans.some(
        (p) => p.planDate.toISOString().slice(0, 10) === targetDateStr
      );
      if (!hasDatePlan) continue;
    }

    if (filters.timeWindow && filters.timeWindow !== 'ANY') {
      const matchesWindow = cand.plans.some((p) =>
        matchesTimeWindow(p.startTime, filters.timeWindow)
      );
      if (!matchesWindow) continue;
    }

    // Weighted compatibility score from non-monetary attributes
    const sharedAreaCount = candAreaIds.filter((id) => viewerAreaIds.has(id)).length;
    let locationScore = sharedAreaCount > 0 ? weights.location * 0.85 : weights.location * 0.35;
    if (
      viewer.profile.allowLocationProximity &&
      cand.profile.allowLocationProximity &&
      viewer.profile.approximateLat &&
      viewer.profile.approximateLng &&
      cand.profile.approximateLat &&
      cand.profile.approximateLng
    ) {
      const distKm = haversineDistanceKm(
        viewer.profile.approximateLat,
        viewer.profile.approximateLng,
        cand.profile.approximateLat,
        cand.profile.approximateLng
      );
      if (distKm <= 5) locationScore = weights.location;
      else if (distKm <= 12) locationScore = Math.max(locationScore, weights.location * 0.75);
    }

    let dateScore = 0;
    const candPlanDates = cand.plans.map((p) => p.planDate.toISOString().slice(0, 10));
    const exactSamePlanDate = candPlanDates.some((d) => viewerPlanDates.has(d));
    if (exactSamePlanDate) {
      dateScore = weights.dateTime;
    } else if (cand.plans.length > 0 && viewer.plans.length > 0) {
      dateScore = weights.dateTime * 0.65;
    } else if (cand.plans.length > 0) {
      dateScore = weights.dateTime * 0.5;
    }

    const musicScore = weights.music * overlapRatio(viewerMusic, candMusic);
    const nightlifeScore =
      weights.nightlife * overlapRatio(viewerNightlife, cand.preferences.nightlifeStyles);

    const candInterests = cand.interests.map((i) => i.interest.name);
    let personalityScore = weights.personality * overlapRatio(viewerInterests, candInterests);
    if (
      viewer.preferences.preferredSocialEnergies.length > 0 &&
      cand.profile.socialEnergy &&
      viewer.preferences.preferredSocialEnergies.includes(cand.profile.socialEnergy)
    ) {
      personalityScore = Math.min(weights.personality, personalityScore + weights.personality * 0.5);
    }

    const totalScore = Math.round(
      locationScore + dateScore + musicScore + nightlifeScore + personalityScore
    );

    const primaryPlan = cand.plans[0] ?? null;
    const answers = Array.isArray(cand.profile.personalityAnswers)
      ? (cand.profile.personalityAnswers as PersonalityAnswer[])
      : [];

    scoredCandidates.push({
      id: cand.id,
      nickname: cand.profile.nickname,
      age: cand.profile.showAgeOnProfile ? candAge : null,
      gender: cand.profile.showGenderOnProfile ? cand.profile.gender : null,
      bio: cand.profile.bio,
      avatarId: cand.profile.avatarId,
      socialEnergy: cand.profile.socialEnergy ?? null,
      personalityAnswers: answers,
      city: cand.profile.city,
      areas: cand.preferredAreas.map((pa) => pa.area),
      musicPreferences: candMusic,
      nightlifePreferences: cand.preferences.nightlifeStyles,
      interests: candInterests,
      lookingFor: cand.preferences.lookingFor,
      isIdentityVerified: cand.profile.isIdentityVerified,
      emailVerified: cand.emailVerified,
      isDemo: cand.isDemo,
      activePlan: primaryPlan
        ? {
            id: primaryPlan.id,
            title: primaryPlan.title,
            planDate: primaryPlan.planDate.toISOString().slice(0, 10),
            startTime: primaryPlan.startTime,
            planType: primaryPlan.planType,
            venueName: primaryPlan.venue?.name ?? primaryPlan.customVenueName ?? null,
            areaName: primaryPlan.area?.name ?? null,
          }
        : null,
      compatibility: {
        score: totalScore,
        breakdown: {
          location: Math.round(locationScore),
          dateTime: Math.round(dateScore),
          music: Math.round(musicScore),
          nightlife: Math.round(nightlifeScore),
          personality: Math.round(personalityScore),
        },
      },
    });
  }

  scoredCandidates.sort((a, b) => b.compatibility.score - a.compatibility.score);

  const page = Math.max(1, filters.page ?? 1);
  const limit = Math.min(30, Math.max(1, filters.limit ?? 20));
  const total = scoredCandidates.length;
  const paginated = scoredCandidates.slice((page - 1) * limit, page * limit);

  return {
    candidates: paginated,
    weights,
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
  };
}

export async function recordSwipe(
  fromUserId: string,
  toUserId: string,
  direction: 'LIKE' | 'PASS'
) {
  if (fromUserId === toUserId) {
    throw new AppError(400, 'You cannot match with yourself', 'SELF_SWIPE');
  }

  const block = await prisma.block.findFirst({
    where: {
      OR: [
        { blockerId: fromUserId, blockedId: toUserId },
        { blockerId: toUserId, blockedId: fromUserId },
      ],
    },
  });
  if (block) {
    throw new AppError(403, 'Cannot interact with a blocked user', 'USER_BLOCKED');
  }

  const existing = await prisma.like.findUnique({
    where: { fromUserId_toUserId: { fromUserId, toUserId } },
  });
  if (existing) {
    throw new AppError(409, 'You have already responded to this profile', 'DUPLICATE_SWIPE');
  }

  const [fromUser, toUser] = await Promise.all([
    prisma.user.findUnique({
      where: { id: fromUserId },
      include: { profile: true, preferences: true },
    }),
    prisma.user.findUnique({
      where: { id: toUserId },
      include: { profile: true, preferences: true },
    }),
  ]);

  if (!fromUser || !toUser || toUser.deletedAt || toUser.status !== 'ACTIVE') {
    throw new AppError(404, 'Target user unavailable', 'TARGET_UNAVAILABLE');
  }

  const fromAge = calculateAge(fromUser.dateOfBirth);
  const toAge = calculateAge(toUser.dateOfBirth);
  if (
    fromUser.preferences &&
    (toAge < fromUser.preferences.preferredAgeMin || toAge > fromUser.preferences.preferredAgeMax)
  ) {
    throw new AppError(400, 'Age preferences are incompatible', 'AGE_INCOMPATIBLE');
  }
  if (
    toUser.preferences &&
    (fromAge < toUser.preferences.preferredAgeMin || fromAge > toUser.preferences.preferredAgeMax)
  ) {
    throw new AppError(400, 'Age preferences are incompatible', 'AGE_INCOMPATIBLE');
  }

  const txResult = await prisma.$transaction(async (tx) => {
    await tx.like.create({
      data: { fromUserId, toUserId, direction },
    });

    if (direction === 'PASS') {
      return { matched: false as const };
    }

    const reciprocal = await tx.like.findUnique({
      where: { fromUserId_toUserId: { fromUserId: toUserId, toUserId: fromUserId } },
    });

    if (!reciprocal || reciprocal.direction !== 'LIKE') {
      return { matched: false as const, likeRecorded: true as const };
    }

    const [userAId, userBId] = [fromUserId, toUserId].sort();
    const existingMatch = await tx.match.findUnique({
      where: { userAId_userBId: { userAId, userBId } },
      include: { conversation: true },
    });

    if (existingMatch) {
      if (existingMatch.status !== 'ACTIVE') {
        await tx.match.update({
          where: { id: existingMatch.id },
          data: { status: 'ACTIVE' },
        });
      }
      return {
        matched: true as const,
        matchId: existingMatch.id,
        conversationId: existingMatch.conversation?.id,
      };
    }

    const match = await tx.match.create({
      data: {
        userAId,
        userBId,
        status: 'ACTIVE',
        conversation: {
          create: {
            type: 'DIRECT_MATCH',
            members: {
              create: [{ userId: userAId }, { userId: userBId }],
            },
          },
        },
      },
      include: { conversation: true },
    });

    return {
      matched: true as const,
      matchId: match.id,
      conversationId: match.conversation?.id,
    };
  });

  if (txResult.matched) {
    const fromName = fromUser.profile?.nickname ?? 'Someone';
    const toName = toUser.profile?.nickname ?? 'Someone';

    await Promise.all([
      createNotification({
        userId: toUserId,
        type: 'MATCH_CREATED',
        title: `You matched with ${fromName}`,
        body: 'Say hello and coordinate your night out.',
        actionUrl: `/chat/${txResult.conversationId}`,
        emailSubject: `New CLUBBIN match with ${fromName}`,
      }),
      createNotification({
        userId: fromUserId,
        type: 'MATCH_CREATED',
        title: `You matched with ${toName}`,
        body: 'Say hello and coordinate your night out.',
        actionUrl: `/chat/${txResult.conversationId}`,
      }),
    ]);
  } else if (direction === 'LIKE') {
    await createNotification({
      userId: toUserId,
      type: 'INCOMING_LIKE',
      title: 'Someone wants to go out',
      body: 'Swipe or check your matches to connect.',
      actionUrl: '/matches',
    });
  }

  return txResult;
}
