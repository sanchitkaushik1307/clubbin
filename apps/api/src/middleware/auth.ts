import { AccountStatus, UserRole } from '@prisma/client';
import { NextFunction, Request, Response } from 'express';
import { env } from '../config/env';
import { prisma } from '../config/prisma';
import { verifyAccessToken } from '../utils/crypto';
import { AppError } from '../utils/errors';

export interface AuthenticatedUser {
  id: string;
  email: string;
  role: UserRole;
  status: AccountStatus;
  emailVerified: boolean;
  onboardingCompleted: boolean;
  sessionId: string;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthenticatedUser;
    }
  }
}

export const ACCESS_COOKIE_NAME = 'clubbin_access';
export const REFRESH_COOKIE_NAME = 'clubbin_refresh';
export const CSRF_COOKIE_NAME = 'clubbin_csrf';

function extractToken(req: Request): string | null {
  const cookieToken = req.cookies?.[ACCESS_COOKIE_NAME];
  if (cookieToken && typeof cookieToken === 'string') {
    return cookieToken;
  }
  const authHeader = req.headers.authorization;
  if (authHeader?.startsWith('Bearer ')) {
    return authHeader.slice(7);
  }
  return null;
}

export async function resolveUserFromRequest(req: Request): Promise<AuthenticatedUser | null> {
  const token = extractToken(req);
  if (!token) return null;

  try {
    const payload = verifyAccessToken(token);
    const session = await prisma.refreshSession.findUnique({
      where: { id: payload.sessionId },
      select: { revokedAt: true, expiresAt: true },
    });
    if (!session || session.revokedAt || session.expiresAt < new Date()) {
      return null;
    }

    const user = await prisma.user.findUnique({
      where: { id: payload.sub },
      select: {
        id: true,
        email: true,
        role: true,
        status: true,
        emailVerified: true,
        onboardingCompleted: true,
        deletedAt: true,
      },
    });
    if (!user || user.deletedAt || user.status !== 'ACTIVE') {
      return null;
    }

    return {
      id: user.id,
      email: user.email,
      role: user.role,
      status: user.status,
      emailVerified: user.emailVerified,
      onboardingCompleted: user.onboardingCompleted,
      sessionId: payload.sessionId,
    };
  } catch {
    return null;
  }
}

export async function optionalAuth(req: Request, _res: Response, next: NextFunction) {
  req.user = (await resolveUserFromRequest(req)) ?? undefined;
  next();
}

export async function requireAuth(req: Request, _res: Response, next: NextFunction) {
  const user = await resolveUserFromRequest(req);
  if (!user) {
    return next(new AppError(401, 'Authentication required', 'UNAUTHORIZED'));
  }
  req.user = user;
  next();
}

export function requireRole(...roles: UserRole[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) {
      return next(new AppError(401, 'Authentication required', 'UNAUTHORIZED'));
    }
    if (!roles.includes(req.user.role)) {
      return next(new AppError(403, 'Insufficient permissions', 'FORBIDDEN'));
    }
    next();
  };
}

export function requireOnboarding(req: Request, _res: Response, next: NextFunction) {
  if (!req.user) {
    return next(new AppError(401, 'Authentication required', 'UNAUTHORIZED'));
  }
  if (!req.user.onboardingCompleted) {
    return next(
      new AppError(403, 'Complete onboarding to access this feature', 'ONBOARDING_REQUIRED')
    );
  }
  next();
}

/**
 * Double-submit cookie / origin check for state-changing requests authenticated via cookies.
 */
export function csrfProtection(req: Request, _res: Response, next: NextFunction) {
  if (!env.CSRF_ENABLED || env.NODE_ENV === 'test') {
    return next();
  }
  const safeMethods = ['GET', 'HEAD', 'OPTIONS'];
  if (safeMethods.includes(req.method)) {
    return next();
  }
  // Webhook routes use cryptographic signatures instead of CSRF cookies
  if (req.path.startsWith('/api/v1/payments/webhook')) {
    return next();
  }
  // If using Bearer token explicitly (non-cookie API clients), skip cookie CSRF check
  if (req.headers.authorization?.startsWith('Bearer ')) {
    return next();
  }
  const hasSessionCookie = Boolean(req.cookies?.[ACCESS_COOKIE_NAME] || req.cookies?.[REFRESH_COOKIE_NAME]);
  if (!hasSessionCookie) {
    return next();
  }
  const csrfCookie = req.cookies?.[CSRF_COOKIE_NAME];
  const csrfHeader = req.headers['x-csrf-token'];
  if (!csrfCookie || !csrfHeader || csrfCookie !== csrfHeader) {
    return next(new AppError(403, 'Invalid or missing CSRF token', 'CSRF_MISMATCH'));
  }
  next();
}
