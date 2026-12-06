import {
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
} from '@clubbin/shared';
import crypto from 'crypto';
import { Router } from 'express';
import { env, integrationStatus } from '../../config/env';
import { logger } from '../../config/logger';
import { prisma } from '../../config/prisma';
import {
  ACCESS_COOKIE_NAME,
  REFRESH_COOKIE_NAME,
  requireAuth,
} from '../../middleware/auth';
import { authRateLimiter } from '../../middleware/rateLimit';
import { validateBody } from '../../middleware/validate';
import { generateOpaqueToken, sha256 } from '../../utils/crypto';
import { asyncHandler, AppError } from '../../utils/errors';
import * as authService from './auth.service';

const OAUTH_STATE_COOKIE = 'clubbin_oauth_state';
const OAUTH_STATE_TTL_MS = 10 * 60 * 1000;

const router = Router();

router.get('/integrations', (_req, res) => {
  res.json({
    success: true,
    data: {
      googleOAuth: integrationStatus.googleOAuth,
      cloudinary: integrationStatus.cloudinary,
      razorpay: integrationStatus.razorpay,
      resend: integrationStatus.resend,
    },
  });
});

router.post(
  '/register',
  authRateLimiter,
  validateBody(registerSchema),
  asyncHandler(async (req, res) => {
    const result = await authService.registerUser({
      email: req.body.email,
      password: req.body.password,
      dateOfBirth: req.body.dateOfBirth,
      userAgent: req.headers['user-agent'],
      ipAddress: req.ip,
    });

    authService.setAuthCookies(
      res,
      result.session.accessToken,
      result.session.refreshToken,
      result.session.csrfToken
    );

    res.status(201).json({
      success: true,
      data: {
        user: result.user,
        csrfToken: result.session.csrfToken,
        ...(result.devVerificationToken
          ? { devVerificationToken: result.devVerificationToken }
          : {}),
      },
    });
  })
);

router.post(
  '/login',
  authRateLimiter,
  validateBody(loginSchema),
  asyncHandler(async (req, res) => {
    const result = await authService.loginUser({
      email: req.body.email,
      password: req.body.password,
      userAgent: req.headers['user-agent'],
      ipAddress: req.ip,
    });

    authService.setAuthCookies(
      res,
      result.session.accessToken,
      result.session.refreshToken,
      result.session.csrfToken
    );

    res.json({
      success: true,
      data: {
        user: result.user,
        csrfToken: result.session.csrfToken,
      },
    });
  })
);

router.post(
  '/refresh',
  asyncHandler(async (req, res) => {
    const refreshToken = req.cookies?.[REFRESH_COOKIE_NAME];
    if (!refreshToken) {
      throw new AppError(401, 'Missing refresh session', 'NO_REFRESH_TOKEN');
    }

    const result = await authService.refreshUserSession(refreshToken);
    authService.setAuthCookies(res, result.accessToken, result.refreshToken, result.csrfToken);

    res.json({
      success: true,
      data: {
        user: result.user,
        csrfToken: result.csrfToken,
      },
    });
  })
);

router.post(
  '/logout',
  asyncHandler(async (req, res) => {
    const accessToken = req.cookies?.[ACCESS_COOKIE_NAME];
    if (req.user?.sessionId) {
      await prisma.refreshSession.updateMany({
        where: { id: req.user.sessionId },
        data: { revokedAt: new Date() },
      });
    } else if (accessToken) {
      // Best-effort revocation even if middleware wasn't mounted
      try {
        const { verifyAccessToken } = await import('../../utils/crypto');
        const payload = verifyAccessToken(accessToken);
        await prisma.refreshSession.updateMany({
          where: { id: payload.sessionId },
          data: { revokedAt: new Date() },
        });
      } catch {
        // ignore invalid token during logout
      }
    }
    authService.clearAuthCookies(res);
    res.json({ success: true });
  })
);

router.post(
  '/verify-email',
  asyncHandler(async (req, res) => {
    const token = String(req.body?.token || '');
    if (!token) throw new AppError(400, 'Verification token is required', 'MISSING_TOKEN');
    const result = await authService.verifyEmailToken(token);
    res.json({ success: true, data: result });
  })
);

router.post(
  '/resend-verification',
  requireAuth,
  authRateLimiter,
  asyncHandler(async (req, res) => {
    const result = await authService.resendVerificationEmail(req.user!.id);
    res.json({ success: true, data: result });
  })
);

router.post(
  '/forgot-password',
  authRateLimiter,
  validateBody(forgotPasswordSchema),
  asyncHandler(async (req, res) => {
    const result = await authService.requestPasswordReset(req.body.email);
    res.json({ success: true, data: result });
  })
);

router.post(
  '/reset-password',
  authRateLimiter,
  validateBody(resetPasswordSchema),
  asyncHandler(async (req, res) => {
    const result = await authService.resetPasswordWithToken(req.body.token, req.body.password);
    res.json({ success: true, data: result });
  })
);

router.get('/google', (req, res) => {
  if (!integrationStatus.googleOAuth) {
    return res.redirect(`${env.APP_URL}/login?oauth=unconfigured`);
  }

  const state = generateOpaqueToken(24);
  const isProd = env.NODE_ENV === 'production';
  res.cookie(OAUTH_STATE_COOKIE, sha256(state), {
    httpOnly: true,
    secure: isProd,
    sameSite: 'lax',
    path: '/',
    maxAge: OAUTH_STATE_TTL_MS,
    ...(env.COOKIE_DOMAIN && env.COOKIE_DOMAIN !== 'localhost' ? { domain: env.COOKIE_DOMAIN } : {}),
  });

  const params = new URLSearchParams({
    client_id: env.GOOGLE_CLIENT_ID,
    redirect_uri: env.GOOGLE_CALLBACK_URL,
    response_type: 'code',
    scope: 'openid email profile',
    state,
    prompt: 'select_account',
  });
  void req;
  return res.redirect(`https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`);
});

function clearOAuthStateCookie(res: import('express').Response) {
  const isProd = env.NODE_ENV === 'production';
  res.clearCookie(OAUTH_STATE_COOKIE, {
    httpOnly: true,
    secure: isProd,
    sameSite: 'lax',
    path: '/',
    ...(env.COOKIE_DOMAIN && env.COOKIE_DOMAIN !== 'localhost' ? { domain: env.COOKIE_DOMAIN } : {}),
  });
}

router.get(
  '/google/callback',
  asyncHandler(async (req, res) => {
    if (!integrationStatus.googleOAuth) {
      return res.redirect(`${env.APP_URL}/login?oauth=unconfigured`);
    }

    const oauthError = typeof req.query.error === 'string' ? req.query.error : '';
    const returnedState = typeof req.query.state === 'string' ? req.query.state : '';
    const expectedStateHash =
      typeof req.cookies?.[OAUTH_STATE_COOKIE] === 'string'
        ? req.cookies[OAUTH_STATE_COOKIE]
        : '';

    clearOAuthStateCookie(res);

    if (oauthError) {
      logger.warn('Google OAuth returned error', { oauthError });
      const reason = oauthError === 'access_denied' ? 'cancelled' : 'failed';
      return res.redirect(`${env.APP_URL}/login?oauth=${reason}`);
    }

    if (!returnedState || !expectedStateHash) {
      return res.redirect(`${env.APP_URL}/login?oauth=invalid_state`);
    }

    const returnedHashBuf = Buffer.from(sha256(returnedState), 'utf8');
    const expectedHashBuf = Buffer.from(expectedStateHash, 'utf8');
    if (
      returnedHashBuf.length !== expectedHashBuf.length ||
      !crypto.timingSafeEqual(returnedHashBuf, expectedHashBuf)
    ) {
      logger.warn('Google OAuth state mismatch');
      return res.redirect(`${env.APP_URL}/login?oauth=invalid_state`);
    }

    const code = typeof req.query.code === 'string' ? req.query.code : '';
    if (!code) {
      return res.redirect(`${env.APP_URL}/login?oauth=failed`);
    }

    const tokenResp = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: env.GOOGLE_CLIENT_ID,
        client_secret: env.GOOGLE_CLIENT_SECRET,
        redirect_uri: env.GOOGLE_CALLBACK_URL,
        grant_type: 'authorization_code',
      }),
    });

    if (!tokenResp.ok) {
      logger.warn('Google token exchange failed', { status: tokenResp.status });
      return res.redirect(`${env.APP_URL}/login?oauth=failed`);
    }

    const tokenJson = (await tokenResp.json()) as {
      access_token?: string;
      id_token?: string;
    };
    if (!tokenJson.access_token) {
      return res.redirect(`${env.APP_URL}/login?oauth=failed`);
    }

    // Validate ID token audience & issuer when provided by Google
    if (tokenJson.id_token) {
      const parts = tokenJson.id_token.split('.');
      if (parts.length === 3) {
        try {
          const idPayload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8')) as {
            aud?: string;
            iss?: string;
          };
          const validIss =
            idPayload.iss === 'https://accounts.google.com' ||
            idPayload.iss === 'accounts.google.com';
          if (idPayload.aud !== env.GOOGLE_CLIENT_ID || !validIss) {
            logger.warn('Google ID token audience/issuer mismatch');
            return res.redirect(`${env.APP_URL}/login?oauth=failed`);
          }
        } catch {
          return res.redirect(`${env.APP_URL}/login?oauth=failed`);
        }
      }
    }

    const profileResp = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
      headers: { Authorization: `Bearer ${tokenJson.access_token}` },
    });
    if (!profileResp.ok) {
      logger.warn('Google userinfo fetch failed', { status: profileResp.status });
      return res.redirect(`${env.APP_URL}/login?oauth=failed`);
    }

    const googleUser = (await profileResp.json()) as {
      sub?: string;
      email?: string;
      email_verified?: boolean;
      name?: string;
      picture?: string;
    };

    try {
      const user = await authService.authenticateWithGoogleProfile({
        sub: googleUser.sub || '',
        email: googleUser.email || '',
        emailVerified: Boolean(googleUser.email_verified),
        name: googleUser.name,
        picture: googleUser.picture,
      });

      const session = await authService.createUserSession({
        userId: user.id,
        role: user.role,
        userAgent: req.headers['user-agent'],
        ipAddress: req.ip,
      });
      authService.setAuthCookies(
        res,
        session.accessToken,
        session.refreshToken,
        session.csrfToken
      );

      const nextPath = !user.onboardingCompleted
        ? '/onboarding'
        : user.role === 'ADMIN'
          ? '/admin'
          : '/home';
      return res.redirect(`${env.APP_URL}${nextPath}`);
    } catch (err) {
      if (err instanceof AppError) {
        if (err.code === 'ACCOUNT_SUSPENDED') {
          return res.redirect(`${env.APP_URL}/login?oauth=suspended`);
        }
        if (err.code === 'GOOGLE_UNVERIFIED_EMAIL') {
          return res.redirect(`${env.APP_URL}/login?oauth=unverified_email`);
        }
      }
      logger.error('Google OAuth callback error', {
        error: err instanceof Error ? err.message : String(err),
      });
      return res.redirect(`${env.APP_URL}/login?oauth=failed`);
    }
  })
);

router.get(
  '/session',
  asyncHandler(async (req, res) => {
    if (!req.user) {
      return res.json({ success: true, data: null });
    }
    const user = await prisma.user.findUnique({
      where: { id: req.user.id },
      select: {
        id: true,
        email: true,
        role: true,
        status: true,
        emailVerified: true,
        onboardingCompleted: true,
        dateOfBirth: true,
        createdAt: true,
        profile: {
          include: {
            city: { select: { id: true, name: true, slug: true, timezone: true } },
          },
        },
        preferences: true,
        preferredAreas: {
          include: { area: { select: { id: true, name: true, slug: true } } },
        },
        musicPreferences: {
          include: { genre: { select: { id: true, name: true, slug: true } } },
        },
        interests: {
          include: { interest: { select: { id: true, name: true, slug: true } } },
        },
        subscriptions: {
          where: { status: 'ACTIVE', currentPeriodEnd: { gt: new Date() } },
          orderBy: { currentPeriodEnd: 'desc' },
          take: 1,
        },
      },
    });
    if (!user) return res.json({ success: true, data: null });
    const activeSubscription = user.subscriptions[0] ?? null;
    return res.json({
      success: true,
      data: {
        id: user.id,
        email: user.email,
        role: user.role,
        emailVerified: user.emailVerified,
        onboardingCompleted: user.onboardingCompleted,
        subscriptionTier: activeSubscription ? 'CLUBBIN_PLUS' : 'FREE',
        activeSubscription,
        profile: user.profile,
        preferences: user.preferences,
        preferredAreas: user.preferredAreas.map((pa) => pa.area),
        musicPreferences: user.musicPreferences.map((mp) => mp.genre.name),
        interests: user.interests.map((i) => i.interest.name),
      },
    });
  })
);

router.get(
  '/me',
  requireAuth,
  asyncHandler(async (req, res) => {
    const user = await prisma.user.findUnique({
      where: { id: req.user!.id },
      select: {
        id: true,
        email: true,
        role: true,
        status: true,
        emailVerified: true,
        onboardingCompleted: true,
        dateOfBirth: true,
        createdAt: true,
        profile: {
          include: {
            city: { select: { id: true, name: true, slug: true, timezone: true } },
          },
        },
        preferences: true,
        preferredAreas: {
          include: { area: { select: { id: true, name: true, slug: true } } },
        },
        musicPreferences: {
          include: { genre: { select: { id: true, name: true, slug: true } } },
        },
        interests: {
          include: { interest: { select: { id: true, name: true, slug: true } } },
        },
        subscriptions: {
          where: { status: 'ACTIVE', currentPeriodEnd: { gt: new Date() } },
          orderBy: { currentPeriodEnd: 'desc' },
          take: 1,
        },
      },
    });

    if (!user) throw new AppError(404, 'User not found', 'NOT_FOUND');

    const activeSubscription = user.subscriptions[0] ?? null;

    res.json({
      success: true,
      data: {
        id: user.id,
        email: user.email,
        role: user.role,
        emailVerified: user.emailVerified,
        onboardingCompleted: user.onboardingCompleted,
        subscriptionTier: activeSubscription ? 'CLUBBIN_PLUS' : 'FREE',
        activeSubscription,
        profile: user.profile,
        preferences: user.preferences,
        preferredAreas: user.preferredAreas.map((pa) => pa.area),
        musicPreferences: user.musicPreferences.map((mp) => mp.genre.name),
        interests: user.interests.map((i) => i.interest.name),
      },
    });
  })
);

export const authRouter = router;
