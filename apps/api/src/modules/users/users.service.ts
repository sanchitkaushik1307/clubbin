import {
  calculateAge,
  Gender,
  getRandomAvatarId,
  LookingForOption,
  PersonalityAnswer,
} from '@clubbin/shared';
import { prisma } from '../../config/prisma';
import { AppError } from '../../utils/errors';

export interface PublicProfileDTO {
  id: string;
  nickname: string;
  age: number | null;
  gender: Gender | null;
  bio: string;
  avatarId: string;
  socialEnergy: string | null;
  personalityAnswers: PersonalityAnswer[];
  city: { id: string; name: string; slug: string };
  areas: { id: string; name: string }[];
  musicPreferences: string[];
  nightlifePreferences: string[];
  interests: string[];
  lookingFor: LookingForOption[];
  isIdentityVerified: boolean;
  emailVerified: boolean;
  isDemo: boolean;
  activePlan?: {
    id: string;
    title: string;
    planDate: string;
    startTime: string;
    planType: string;
    venueName: string | null;
    areaName: string | null;
  } | null;
}

export async function getPublicUserProfile(
  targetUserId: string,
  viewerId?: string
): Promise<PublicProfileDTO> {
  if (viewerId && viewerId !== targetUserId) {
    const block = await prisma.block.findFirst({
      where: {
        OR: [
          { blockerId: viewerId, blockedId: targetUserId },
          { blockerId: targetUserId, blockedId: viewerId },
        ],
      },
    });
    if (block) {
      throw new AppError(404, 'Profile is unavailable', 'PROFILE_UNAVAILABLE');
    }
  }

  const user = await prisma.user.findUnique({
    where: { id: targetUserId },
    select: {
      id: true,
      status: true,
      deletedAt: true,
      emailVerified: true,
      dateOfBirth: true,
      isDemo: true,
      profile: {
        include: {
          city: { select: { id: true, name: true, slug: true } },
        },
      },
      preferences: true,
      preferredAreas: {
        include: { area: { select: { id: true, name: true } } },
      },
      musicPreferences: {
        include: { genre: { select: { name: true } } },
      },
      interests: {
        include: { interest: { select: { name: true } } },
      },
      plans: {
        where: {
          status: 'ACTIVE',
          deletedAt: null,
          expiresAt: { gt: new Date() },
        },
        orderBy: { planDate: 'asc' },
        take: 1,
        include: {
          venue: { select: { name: true } },
          area: { select: { name: true } },
        },
      },
    },
  });

  if (!user || user.deletedAt || user.status !== 'ACTIVE' || !user.profile) {
    throw new AppError(404, 'Profile not found', 'NOT_FOUND');
  }

  const activePlan = user.plans[0];
  const answers = Array.isArray(user.profile.personalityAnswers)
    ? (user.profile.personalityAnswers as PersonalityAnswer[])
    : [];

  return {
    id: user.id,
    nickname: user.profile.nickname,
    age: user.profile.showAgeOnProfile ? calculateAge(user.dateOfBirth) : null,
    gender: user.profile.showGenderOnProfile ? user.profile.gender : null,
    bio: user.profile.bio,
    avatarId: user.profile.avatarId,
    socialEnergy: user.profile.socialEnergy ?? null,
    personalityAnswers: answers,
    city: user.profile.city,
    areas: user.preferredAreas.map((pa) => pa.area),
    musicPreferences: user.musicPreferences.map((mp) => mp.genre.name),
    nightlifePreferences: user.preferences?.nightlifeStyles ?? [],
    interests: user.interests.map((i) => i.interest.name),
    lookingFor: user.preferences?.lookingFor ?? ['INDIVIDUAL_PARTNER'],
    isIdentityVerified: user.profile.isIdentityVerified,
    emailVerified: user.emailVerified,
    isDemo: user.isDemo,
    activePlan: activePlan
      ? {
          id: activePlan.id,
          title: activePlan.title,
          planDate: activePlan.planDate.toISOString().slice(0, 10),
          startTime: activePlan.startTime,
          planType: activePlan.planType,
          venueName: activePlan.venue?.name ?? activePlan.customVenueName ?? null,
          areaName: activePlan.area?.name ?? null,
        }
      : null,
  };
}

function slugify(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

export async function completeOnboarding(
  userId: string,
  input: {
    nickname: string;
    dateOfBirth?: string;
    gender: Gender;
    showGenderOnProfile?: boolean;
    bio?: string;
    avatarId?: string;
    cityId: string;
    preferredAreaIds: string[];
    approximateLat?: number | null;
    approximateLng?: number | null;
    musicPreferences: string[];
    nightlifePreferences?: string[];
    interests?: string[];
    socialEnergy?: string | null;
    personalityAnswers?: PersonalityAnswer[];
    lookingFor: LookingForOption[];
    preferredAgeMin?: number;
    preferredAgeMax?: number;
    preferredPartnerGenders?: Gender[];
    preferredSocialEnergies?: string[];
    isDiscoverable?: boolean;
  }
) {
  const city = await prisma.city.findUnique({ where: { id: input.cityId } });
  if (!city || !city.isActive) {
    throw new AppError(400, 'Selected city is not supported', 'INVALID_CITY');
  }

  const validAreas = await prisma.area.findMany({
    where: { id: { in: input.preferredAreaIds }, cityId: input.cityId },
    select: { id: true },
  });
  if (validAreas.length === 0) {
    throw new AppError(400, 'Select at least one valid area in the chosen city', 'INVALID_AREAS');
  }

  const existingProfile = await prisma.userProfile.findUnique({
    where: { userId },
    select: { avatarId: true },
  });
  const finalAvatarId = input.avatarId || existingProfile?.avatarId || getRandomAvatarId();

  // Extract socialEnergy from personality answers if provided there
  const socialEnergyFromQuiz = input.personalityAnswers?.find(
    (p) => p.questionId === 'social_energy'
  )?.answer;
  const finalSocialEnergy = input.socialEnergy ?? socialEnergyFromQuiz ?? null;

  await prisma.$transaction(async (tx) => {
    if (input.dateOfBirth) {
      await tx.user.update({
        where: { id: userId },
        data: { dateOfBirth: new Date(input.dateOfBirth) },
      });
    }

    await tx.userProfile.upsert({
      where: { userId },
      create: {
        userId,
        nickname: input.nickname,
        gender: input.gender,
        showGenderOnProfile: input.showGenderOnProfile ?? true,
        bio: input.bio ?? '',
        avatarId: finalAvatarId,
        avatarUrl: null,
        socialEnergy: finalSocialEnergy,
        personalityAnswers: (input.personalityAnswers ?? []) as unknown as object,
        cityId: input.cityId,
        approximateLat: input.approximateLat ?? null,
        approximateLng: input.approximateLng ?? null,
        allowLocationProximity: Boolean(input.approximateLat && input.approximateLng),
        isDiscoverable: input.isDiscoverable ?? true,
      },
      update: {
        nickname: input.nickname,
        gender: input.gender,
        showGenderOnProfile: input.showGenderOnProfile ?? true,
        bio: input.bio ?? '',
        avatarId: finalAvatarId,
        avatarUrl: null,
        socialEnergy: finalSocialEnergy,
        personalityAnswers: (input.personalityAnswers ?? []) as unknown as object,
        cityId: input.cityId,
        approximateLat: input.approximateLat ?? null,
        approximateLng: input.approximateLng ?? null,
        allowLocationProximity: Boolean(input.approximateLat && input.approximateLng),
        isDiscoverable: input.isDiscoverable ?? true,
      },
    });

    await tx.userPreference.upsert({
      where: { userId },
      create: {
        userId,
        nightlifeStyles: input.nightlifePreferences ?? ['Nightclubs', 'Rooftops'],
        lookingFor: input.lookingFor,
        preferredAgeMin: input.preferredAgeMin ?? 21,
        preferredAgeMax: Math.max(input.preferredAgeMax ?? 32, input.preferredAgeMin ?? 21),
        preferredPartnerGenders: input.preferredPartnerGenders ?? [],
        preferredSocialEnergies: input.preferredSocialEnergies ?? [],
        budgetMinInr: 0,
        budgetMaxInr: 0,
      },
      update: {
        nightlifeStyles: input.nightlifePreferences ?? ['Nightclubs', 'Rooftops'],
        lookingFor: input.lookingFor,
        preferredAgeMin: input.preferredAgeMin ?? 21,
        preferredAgeMax: Math.max(input.preferredAgeMax ?? 32, input.preferredAgeMin ?? 21),
        preferredPartnerGenders: input.preferredPartnerGenders ?? [],
        preferredSocialEnergies: input.preferredSocialEnergies ?? [],
        budgetMinInr: 0,
        budgetMaxInr: 0,
      },
    });

    await tx.userPreferredArea.deleteMany({ where: { userId } });
    await tx.userPreferredArea.createMany({
      data: validAreas.map((a) => ({ userId, areaId: a.id })),
    });

    await tx.userMusicPreference.deleteMany({ where: { userId } });
    for (const genreName of input.musicPreferences) {
      const genre = await tx.musicGenre.upsert({
        where: { slug: slugify(genreName) },
        create: { name: genreName, slug: slugify(genreName) },
        update: {},
      });
      await tx.userMusicPreference.create({
        data: { userId, genreId: genre.id },
      });
    }

    await tx.userInterest.deleteMany({ where: { userId } });
    for (const interestName of input.interests ?? []) {
      const interest = await tx.interest.upsert({
        where: { slug: slugify(interestName) },
        create: { name: interestName, slug: slugify(interestName) },
        update: {},
      });
      await tx.userInterest.create({
        data: { userId, interestId: interest.id },
      });
    }

    await tx.user.update({
      where: { id: userId },
      data: { onboardingCompleted: true },
    });
  });

  return getPublicUserProfile(userId, userId);
}
