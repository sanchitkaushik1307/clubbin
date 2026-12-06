import { calculateAge, getRandomAvatarId, MINIMUM_USER_AGE } from '@clubbin/shared';
import { Response } from 'express';
import { env, integrationStatus } from '../../config/env';
import { sendTransactionalEmail } from '../../config/integrations';
import { prisma } from '../../config/prisma';
import {
  ACCESS_COOKIE_NAME,
  CSRF_COOKIE_NAME,
  REFRESH_COOKIE_NAME,
} from '../../middleware/auth';
import {
  generateOpaqueToken,
  hashPassword,
  sha256,
  signAccessToken,
  signRefreshToken,
  verifyPassword,
  verifyRefreshToken,
} from '../../utils/crypto';
import { AppError } from '../../utils/errors';

const ACCESS_TTL_MS = 30 * 60 * 1000;
const REFRESH_TTL_MS = 14 * 24 * 60 * 60 * 1000;

export function setAuthCookies(
  res: Response,
  accessToken: string,
  refreshToken: string,
  csrfToken: string
) {
  const isProd = env.NODE_ENV === 'production';
  const baseOptions = {
    secure: isProd,
    sameSite: isProd ? ('none' as const) : ('lax' as const),
    path: '/',
    ...(env.COOKIE_DOMAIN && env.COOKIE_DOMAIN !== 'localhost' ? { domain: env.COOKIE_DOMAIN } : {}),
  };

  res.cookie(ACCESS_COOKIE_NAME, accessToken, {
    ...baseOptions,
    httpOnly: true,
    maxAge: ACCESS_TTL_MS,
  });

  res.cookie(REFRESH_COOKIE_NAME, refreshToken, {
    ...baseOptions,
    httpOnly: true,
    maxAge: REFRESH_TTL_MS,
  });

  res.cookie(CSRF_COOKIE_NAME, csrfToken, {
    ...baseOptions,
    httpOnly: false,
    maxAge: REFRESH_TTL_MS,
  });
}

export function clearAuthCookies(res: Response) {
  const isProd = env.NODE_ENV === 'production';
  const baseOptions = {
    secure: isProd,
    sameSite: isProd ? ('none' as const) : ('lax' as const),
    path: '/',
    ...(env.COOKIE_DOMAIN && env.COOKIE_DOMAIN !== 'localhost' ? { domain: env.COOKIE_DOMAIN } : {}),
  };

  res.clearCookie(ACCESS_COOKIE_NAME, baseOptions);
  res.clearCookie(REFRESH_COOKIE_NAME, baseOptions);
  res.clearCookie(CSRF_COOKIE_NAME, baseOptions);
}

export async function createUserSession(params: {
  userId: string;
  role: string;
  userAgent?: string;
  ipAddress?: string;
}) {
  const rawRefreshSecret = generateOpaqueToken(32);
  const session = await prisma.refreshSession.create({
    data: {
      userId: params.userId,
      tokenHash: sha256(rawRefreshSecret),
      userAgent: params.userAgent,
      ipAddress: params.ipAddress,
      expiresAt: new Date(Date.now() + REFRESH_TTL_MS),
    },
  });

  const payload = {
    sub: params.userId,
    role: params.role,
    sessionId: session.id,
  };

  const accessToken = signAccessToken(payload);
  const refreshToken = signRefreshToken(payload);
  const csrfToken = generateOpaqueToken(24);

  return { accessToken, refreshToken, csrfToken, sessionId: session.id };
}

export async function registerUser(input: {
  email: string;
  password: string;
  dateOfBirth: string;
  userAgent?: string;
  ipAddress?: string;
}) {
  const existing = await prisma.user.findUnique({ where: { email: input.email } });
  if (existing && !existing.deletedAt) {
    throw new AppError(409, 'An account with this email already exists', 'EMAIL_EXISTS');
  }

  const dob = new Date(input.dateOfBirth);
  if (calculateAge(dob) < MINIMUM_USER_AGE) {
    throw new AppError(
      400,
      `You must be at least ${MINIMUM_USER_AGE} years old to join CLUBBIN`,
      'AGE_REQUIREMENT_FAILED'
    );
  }

  const passwordHash = await hashPassword(input.password);
  const rawEmailToken = generateOpaqueToken(32);

  const user = await prisma.$transaction(async (tx) => {
    const created = await tx.user.create({
      data: {
        email: input.email,
        passwordHash,
        dateOfBirth: dob,
        acceptedTermsAt: new Date(),
        verifications: {
          create: {
            type: 'AGE_SELF_ATTESTED',
            status: 'VERIFIED',
            verifiedAt: new Date(),
            metadata: { attestedMinimumAge: MINIMUM_USER_AGE },
          },
        },
        emailTokens: {
          create: {
            tokenHash: sha256(rawEmailToken),
            expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
          },
        },
      },
      select: {
        id: true,
        email: true,
        role: true,
        emailVerified: true,
        onboardingCompleted: true,
      },
    });
    return created;
  });

  const verifyUrl = `${env.APP_URL}/verify-email?token=${rawEmailToken}`;
  await sendTransactionalEmail({
    to: user.email,
    subject: 'Verify your CLUBBIN account',
    text: `Welcome to CLUBBIN.\n\nVerify your email by opening: ${verifyUrl}`,
    html: `<div style="font-family:Inter,sans-serif;background:#090A0C;color:#F5F5F3;padding:28px;border-radius:8px"><h2 style="color:#D7FF64;margin:0 0 12px">clubbin.</h2><p>Confirm your email address to unlock nightlife discovery and plans.</p><p style="margin:24px 0"><a href="${verifyUrl}" style="background:#D7FF64;color:#090A0C;padding:12px 20px;border-radius:6px;text-decoration:none;font-weight:600">Verify email</a></p><p style="color:#92969F;font-size:13px">If you did not create this account, you can ignore this email.</p></div>`,
  });

  const session = await createUserSession({
    userId: user.id,
    role: user.role,
    userAgent: input.userAgent,
    ipAddress: input.ipAddress,
  });

  return {
    user,
    session,
    ...(env.NODE_ENV !== 'production' && !integrationStatus.resend
      ? { devVerificationToken: rawEmailToken }
      : {}),
  };
}

export async function loginUser(input: {
  email: string;
  password: string;
  userAgent?: string;
  ipAddress?: string;
}) {
  const user = await prisma.user.findUnique({
    where: { email: input.email },
    select: {
      id: true,
      email: true,
      passwordHash: true,
      role: true,
      status: true,
      emailVerified: true,
      onboardingCompleted: true,
      deletedAt: true,
    },
  });

  if (!user || user.deletedAt || !user.passwordHash) {
    throw new AppError(401, 'Invalid email or password', 'INVALID_CREDENTIALS');
  }
  if (user.status === 'SUSPENDED') {
    throw new AppError(403, 'This account has been suspended by moderation', 'ACCOUNT_SUSPENDED');
  }

  const valid = await verifyPassword(input.password, user.passwordHash);
  if (!valid) {
    throw new AppError(401, 'Invalid email or password', 'INVALID_CREDENTIALS');
  }

  await prisma.user.update({
    where: { id: user.id },
    data: { lastActiveAt: new Date() },
  });

  const session = await createUserSession({
    userId: user.id,
    role: user.role,
    userAgent: input.userAgent,
    ipAddress: input.ipAddress,
  });

  return {
    user: {
      id: user.id,
      email: user.email,
      role: user.role,
      emailVerified: user.emailVerified,
      onboardingCompleted: user.onboardingCompleted,
    },
    session,
  };
}

export async function refreshUserSession(refreshToken: string) {
  let payload;
  try {
    payload = verifyRefreshToken(refreshToken);
  } catch {
    throw new AppError(401, 'Invalid refresh token', 'INVALID_REFRESH');
  }

  const session = await prisma.refreshSession.findUnique({
    where: { id: payload.sessionId },
    include: {
      user: {
        select: {
          id: true,
          email: true,
          role: true,
          status: true,
          emailVerified: true,
          onboardingCompleted: true,
          deletedAt: true,
        },
      },
    },
  });

  if (!session || session.revokedAt || session.expiresAt < new Date()) {
    throw new AppError(401, 'Session expired. Please log in again.', 'SESSION_EXPIRED');
  }

  if (session.user.deletedAt || session.user.status !== 'ACTIVE') {
    throw new AppError(403, 'Account is unavailable', 'ACCOUNT_UNAVAILABLE');
  }

  const accessToken = signAccessToken({
    sub: session.user.id,
    role: session.user.role,
    sessionId: session.id,
  });
  const newRefreshToken = signRefreshToken({
    sub: session.user.id,
    role: session.user.role,
    sessionId: session.id,
  });
  const csrfToken = generateOpaqueToken(24);

  return {
    user: {
      id: session.user.id,
      email: session.user.email,
      role: session.user.role,
      emailVerified: session.user.emailVerified,
      onboardingCompleted: session.user.onboardingCompleted,
    },
    accessToken,
    refreshToken: newRefreshToken,
    csrfToken,
  };
}

export async function verifyEmailToken(rawToken: string) {
  const tokenHash = sha256(rawToken);
  const record = await prisma.emailVerificationToken.findUnique({
    where: { tokenHash },
  });

  if (!record || record.usedAt || record.expiresAt < new Date()) {
    throw new AppError(400, 'Verification link is invalid or expired', 'INVALID_TOKEN');
  }

  await prisma.$transaction([
    prisma.emailVerificationToken.update({
      where: { id: record.id },
      data: { usedAt: new Date() },
    }),
    prisma.user.update({
      where: { id: record.userId },
      data: { emailVerified: true },
    }),
    prisma.verification.create({
      data: {
        userId: record.userId,
        type: 'EMAIL',
        status: 'VERIFIED',
        verifiedAt: new Date(),
      },
    }),
  ]);

  return { verified: true };
}

export async function resendVerificationEmail(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, email: true, emailVerified: true },
  });
  if (!user) throw new AppError(404, 'User not found', 'NOT_FOUND');
  if (user.emailVerified) return { alreadyVerified: true };

  const rawToken = generateOpaqueToken(32);
  await prisma.emailVerificationToken.create({
    data: {
      userId: user.id,
      tokenHash: sha256(rawToken),
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
    },
  });

  const verifyUrl = `${env.APP_URL}/verify-email?token=${rawToken}`;
  await sendTransactionalEmail({
    to: user.email,
    subject: 'Verify your CLUBBIN email',
    text: `Verify your email: ${verifyUrl}`,
    html: `<p>Click <a href="${verifyUrl}">here</a> to verify your CLUBBIN email address.</p>`,
  });

  return {
    sent: true,
    ...(env.NODE_ENV !== 'production' && !integrationStatus.resend
      ? { devVerificationToken: rawToken }
      : {}),
  };
}

export async function requestPasswordReset(email: string) {
  const user = await prisma.user.findUnique({
    where: { email },
    select: { id: true, email: true, deletedAt: true },
  });

  // Always return generic success to avoid email enumeration
  if (!user || user.deletedAt) {
    return { sent: true };
  }

  const rawToken = generateOpaqueToken(32);
  await prisma.passwordResetToken.create({
    data: {
      userId: user.id,
      tokenHash: sha256(rawToken),
      expiresAt: new Date(Date.now() + 60 * 60 * 1000),
    },
  });

  const resetUrl = `${env.APP_URL}/reset-password?token=${rawToken}`;
  await sendTransactionalEmail({
    to: user.email,
    subject: 'Reset your CLUBBIN password',
    text: `Reset your password (valid for 1 hour): ${resetUrl}`,
    html: `<p>Use this link within 1 hour to reset your password: <a href="${resetUrl}">${resetUrl}</a></p>`,
  });

  return {
    sent: true,
    ...(env.NODE_ENV !== 'production' && !integrationStatus.resend
      ? { devResetToken: rawToken }
      : {}),
  };
}

export async function resetPasswordWithToken(rawToken: string, newPassword: string) {
  const record = await prisma.passwordResetToken.findUnique({
    where: { tokenHash: sha256(rawToken) },
  });

  if (!record || record.usedAt || record.expiresAt < new Date()) {
    throw new AppError(400, 'Password reset link is invalid or expired', 'INVALID_TOKEN');
  }

  const passwordHash = await hashPassword(newPassword);

  await prisma.$transaction([
    prisma.passwordResetToken.update({
      where: { id: record.id },
      data: { usedAt: new Date() },
    }),
    prisma.user.update({
      where: { id: record.userId },
      data: { passwordHash },
    }),
    // Revoke active sessions on password reset
    prisma.refreshSession.updateMany({
      where: { userId: record.userId, revokedAt: null },
      data: { revokedAt: new Date() },
    }),
  ]);

  return { reset: true };
}

export interface GoogleProfileInput {
  sub: string;
  email: string;
  emailVerified: boolean;
  name?: string;
  picture?: string;
}

export async function authenticateWithGoogleProfile(profile: GoogleProfileInput) {
  if (!profile.sub || !profile.email) {
    throw new AppError(400, 'Google profile missing required identity fields', 'GOOGLE_INVALID_PROFILE');
  }
  if (!profile.emailVerified) {
    throw new AppError(403, 'Google account email must be verified', 'GOOGLE_UNVERIFIED_EMAIL');
  }

  const normalizedEmail = profile.email.toLowerCase().trim();

  let user = await prisma.user.findUnique({
    where: { googleId: profile.sub },
    include: { profile: true },
  });

  if (!user) {
    user = await prisma.user.findUnique({
      where: { email: normalizedEmail },
      include: { profile: true },
    });
  }

  if (user) {
    if (user.deletedAt || user.status === 'SUSPENDED') {
      throw new AppError(403, 'This account is suspended or unavailable', 'ACCOUNT_SUSPENDED');
    }

    user = await prisma.$transaction(async (tx) => {
      const updated = await tx.user.update({
        where: { id: user!.id },
        data: {
          googleId: user!.googleId ?? profile.sub,
          emailVerified: true,
          lastActiveAt: new Date(),
        },
        include: { profile: true },
      });

      if (!user!.emailVerified) {
        await tx.verification.create({
          data: {
            userId: updated.id,
            type: 'EMAIL',
            status: 'VERIFIED',
            verifiedAt: new Date(),
            metadata: { provider: 'google' },
          },
        });
      }

      return updated;
    });
  } else {
    const defaultCity = await prisma.city.findFirst({
      where: { isActive: true },
      orderBy: { sortOrder: 'asc' },
      select: { id: true },
    });

    const defaultAdultDob = new Date();
    defaultAdultDob.setFullYear(defaultAdultDob.getFullYear() - 22);
    const assignedAvatarId = getRandomAvatarId();

    user = await prisma.$transaction(async (tx) => {
      return tx.user.create({
        data: {
          email: normalizedEmail,
          googleId: profile.sub,
          emailVerified: true,
          onboardingCompleted: false,
          dateOfBirth: defaultAdultDob,
          acceptedTermsAt: new Date(),
          lastActiveAt: new Date(),
          verifications: {
            create: {
              type: 'EMAIL',
              status: 'VERIFIED',
              verifiedAt: new Date(),
              metadata: { provider: 'google' },
            },
          },
          ...(defaultCity
            ? {
                profile: {
                  create: {
                    // Never expose Google full name or Google photo publicly
                    nickname: 'Night Owl',
                    gender: 'PREFER_NOT_TO_SAY',
                    showGenderOnProfile: true,
                    bio: '',
                    avatarId: assignedAvatarId,
                    avatarUrl: null,
                    cityId: defaultCity.id,
                    isDiscoverable: false,
                  },
                },
              }
            : {}),
        },
        include: { profile: true },
      });
    });
  }

  return user;
}
