import {
  onboardingSchema,
  privacySettingsSchema,
  updateProfileSchema,
} from '@clubbin/shared';
import { Router } from 'express';
import { prisma } from '../../config/prisma';
import { requireAuth } from '../../middleware/auth';
import { validateBody } from '../../middleware/validate';
import { AppError, asyncHandler } from '../../utils/errors';
import { clearAuthCookies } from '../auth/auth.service';
import * as usersService from './users.service';

const router = Router();

router.get(
  '/public/:id',
  asyncHandler(async (req, res) => {
    const profile = await usersService.getPublicUserProfile(String(req.params.id), req.user?.id);
    res.json({ success: true, data: profile });
  })
);

router.use(requireAuth);

router.post(
  '/onboarding',
  validateBody(onboardingSchema),
  asyncHandler(async (req, res) => {
    const profile = await usersService.completeOnboarding(req.user!.id, req.body);
    res.json({ success: true, data: profile });
  })
);

router.patch(
  '/profile',
  validateBody(updateProfileSchema),
  asyncHandler(async (req, res) => {
    const userId = req.user!.id;
    const existing = await prisma.userProfile.findUnique({ where: { userId } });
    if (!existing) {
      throw new AppError(400, 'Complete onboarding before editing profile', 'ONBOARDING_REQUIRED');
    }

    const body = req.body;
    await prisma.$transaction(async (tx) => {
      await tx.userProfile.update({
        where: { userId },
        data: {
          ...(body.nickname !== undefined ? { nickname: body.nickname } : {}),
          ...(body.gender !== undefined ? { gender: body.gender } : {}),
          ...(body.showGenderOnProfile !== undefined
            ? { showGenderOnProfile: body.showGenderOnProfile }
            : {}),
          ...(body.bio !== undefined ? { bio: body.bio } : {}),
          ...(body.avatarId !== undefined ? { avatarId: body.avatarId, avatarUrl: null } : {}),
          ...(body.socialEnergy !== undefined ? { socialEnergy: body.socialEnergy } : {}),
          ...(body.personalityAnswers !== undefined
            ? { personalityAnswers: body.personalityAnswers as object }
            : {}),
          ...(body.cityId !== undefined ? { cityId: body.cityId } : {}),
          ...(body.isDiscoverable !== undefined ? { isDiscoverable: body.isDiscoverable } : {}),
        },
      });

      if (
        body.nightlifePreferences ||
        body.lookingFor ||
        body.preferredAgeMin !== undefined ||
        body.preferredAgeMax !== undefined ||
        body.preferredPartnerGenders ||
        body.preferredSocialEnergies
      ) {
        await tx.userPreference.update({
          where: { userId },
          data: {
            ...(body.nightlifePreferences ? { nightlifeStyles: body.nightlifePreferences } : {}),
            ...(body.lookingFor ? { lookingFor: body.lookingFor } : {}),
            ...(body.preferredAgeMin !== undefined ? { preferredAgeMin: body.preferredAgeMin } : {}),
            ...(body.preferredAgeMax !== undefined ? { preferredAgeMax: body.preferredAgeMax } : {}),
            ...(body.preferredPartnerGenders
              ? { preferredPartnerGenders: body.preferredPartnerGenders }
              : {}),
            ...(body.preferredSocialEnergies
              ? { preferredSocialEnergies: body.preferredSocialEnergies }
              : {}),
          },
        });
      }

      if (body.preferredAreaIds) {
        await tx.userPreferredArea.deleteMany({ where: { userId } });
        await tx.userPreferredArea.createMany({
          data: body.preferredAreaIds.map((areaId: string) => ({ userId, areaId })),
        });
      }

      if (body.musicPreferences) {
        await tx.userMusicPreference.deleteMany({ where: { userId } });
        for (const name of body.musicPreferences) {
          const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
          const genre = await tx.musicGenre.upsert({
            where: { slug },
            create: { name, slug },
            update: {},
          });
          await tx.userMusicPreference.create({ data: { userId, genreId: genre.id } });
        }
      }

      if (body.interests) {
        await tx.userInterest.deleteMany({ where: { userId } });
        for (const name of body.interests) {
          const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
          const interest = await tx.interest.upsert({
            where: { slug },
            create: { name, slug },
            update: {},
          });
          await tx.userInterest.create({ data: { userId, interestId: interest.id } });
        }
      }
    });

    const updated = await usersService.getPublicUserProfile(userId, userId);
    res.json({ success: true, data: updated });
  })
);

router.patch(
  '/settings',
  validateBody(privacySettingsSchema),
  asyncHandler(async (req, res) => {
    const userId = req.user!.id;
    const b = req.body;

    await prisma.$transaction(async (tx) => {
      await tx.userProfile.updateMany({
        where: { userId },
        data: {
          ...(b.isDiscoverable !== undefined ? { isDiscoverable: b.isDiscoverable } : {}),
          ...(b.showGenderOnProfile !== undefined
            ? { showGenderOnProfile: b.showGenderOnProfile }
            : {}),
          ...(b.showAgeOnProfile !== undefined ? { showAgeOnProfile: b.showAgeOnProfile } : {}),
          ...(b.allowLocationProximity !== undefined
            ? { allowLocationProximity: b.allowLocationProximity }
            : {}),
          ...(b.trustedContactName !== undefined
            ? { trustedContactName: b.trustedContactName }
            : {}),
          ...(b.trustedContactPhone !== undefined
            ? { trustedContactPhone: b.trustedContactPhone }
            : {}),
        },
      });

      await tx.userPreference.updateMany({
        where: { userId },
        data: {
          ...(b.notifyOnMatch !== undefined ? { notifyOnMatch: b.notifyOnMatch } : {}),
          ...(b.notifyOnLike !== undefined ? { notifyOnLike: b.notifyOnLike } : {}),
          ...(b.notifyOnMessage !== undefined ? { notifyOnMessage: b.notifyOnMessage } : {}),
          ...(b.notifyOnGroup !== undefined ? { notifyOnGroup: b.notifyOnGroup } : {}),
          ...(b.notifyOnPlan !== undefined ? { notifyOnPlan: b.notifyOnPlan } : {}),
          ...(b.emailNotifications !== undefined
            ? { emailNotifications: b.emailNotifications }
            : {}),
        },
      });
    });

    res.json({ success: true });
  })
);

router.post('/avatar', (_req, _res, next) => {
  next(
    new AppError(
      410,
      'Personal photo uploads are disabled. Select an illustrated Clubbin avatar instead.',
      'PHOTO_UPLOAD_DISABLED'
    )
  );
});

router.post(
  '/verification-request',
  asyncHandler(async (req, res) => {
    const existing = await prisma.verification.findFirst({
      where: {
        userId: req.user!.id,
        type: 'IDENTITY_PROVIDER',
        status: { in: ['PENDING', 'VERIFIED'] },
      },
    });
    if (existing) {
      return res.json({ success: true, data: existing });
    }
    const verification = await prisma.verification.create({
      data: {
        userId: req.user!.id,
        type: 'IDENTITY_PROVIDER',
        status: 'PENDING',
        metadata: {
          note: 'Pending third-party KYC provider confirmation. CLUBBIN does not collect Aadhaar or identity documents directly.',
        },
      },
    });
    res.status(201).json({ success: true, data: verification });
  })
);

router.get(
  '/data-export',
  asyncHandler(async (req, res) => {
    const data = await prisma.user.findUnique({
      where: { id: req.user!.id },
      select: {
        id: true,
        email: true,
        role: true,
        emailVerified: true,
        acceptedTermsAt: true,
        privacyPolicyVersion: true,
        createdAt: true,
        profile: true,
        preferences: true,
        plans: true,
        notifications: { take: 50, orderBy: { createdAt: 'desc' } },
      },
    });
    res.json({ success: true, data });
  })
);

router.delete(
  '/account',
  asyncHandler(async (req, res) => {
    const userId = req.user!.id;
    const anonymizedEmail = `deleted_${userId.slice(0, 8)}@deleted.clubbin.local`;

    await prisma.$transaction([
      prisma.refreshSession.updateMany({
        where: { userId },
        data: { revokedAt: new Date() },
      }),
      prisma.clubbingPlan.updateMany({
        where: { creatorId: userId },
        data: { status: 'CANCELLED', deletedAt: new Date() },
      }),
      prisma.userProfile.updateMany({
        where: { userId },
        data: {
          nickname: 'Deleted User',
          bio: '',
          avatarUrl: null,
          personalityAnswers: [],
          isDiscoverable: false,
          approximateLat: null,
          approximateLng: null,
          trustedContactName: null,
          trustedContactPhone: null,
        },
      }),
      prisma.user.update({
        where: { id: userId },
        data: {
          email: anonymizedEmail,
          passwordHash: null,
          googleId: null,
          status: 'DELETED',
          deletedAt: new Date(),
        },
      }),
    ]);

    clearAuthCookies(res);
    res.json({ success: true, message: 'Account deleted and personal data anonymized.' });
  })
);

export const usersRouter = router;
