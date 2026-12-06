import crypto from 'crypto';
import request from 'supertest';
import { afterAll, describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app';
import { prisma } from '../src/config/prisma';

const app = createApp();

function uniqueEmail(prefix: string) {
  return `${prefix}.${Date.now()}.${Math.random().toString(36).slice(2, 6)}@test.clubbin.in`;
}

describe('CLUBBIN API End-to-End Integration', () => {
  const createdEmails: string[] = [];

  afterAll(async () => {
    if (createdEmails.length > 0) {
      await prisma.user.deleteMany({
        where: { email: { in: createdEmails } },
      });
    }
    await prisma.$disconnect();
  });

  it('GET /health reports database connected', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(res.body.database).toBe('connected');
  });

  it('rejects underage registration (< 21)', async () => {
    const res = await request(app).post('/api/v1/auth/register').send({
      email: uniqueEmail('underage'),
      password: 'Password1',
      confirmPassword: 'Password1',
      dateOfBirth: '2012-01-01',
      acceptedTerms: true,
    });
    expect(res.status).toBe(400);
  });

  it('covers registration, email verification, onboarding, plans, matchmaking, chat, groups, safety, payments & admin RBAC', async () => {
    const citiesRes = await request(app).get('/api/v1/locations/cities');
    expect(citiesRes.status).toBe(200);
    const pune = citiesRes.body.data.find((c: { slug: string }) => c.slug === 'pune');
    expect(pune).toBeTruthy();
    const areaId = pune.areas[0].id;

    // 1. Register User A & User B
    const emailA = uniqueEmail('alice');
    const emailB = uniqueEmail('bob');
    createdEmails.push(emailA, emailB);

    const agentA = request.agent(app);
    const agentB = request.agent(app);

    const regA = await agentA.post('/api/v1/auth/register').send({
      email: emailA,
      password: 'Password1',
      confirmPassword: 'Password1',
      dateOfBirth: '1999-05-15',
      acceptedTerms: true,
    });
    expect(regA.status).toBe(201);
    const userAId = regA.body.data.user.id;
    const tokenA = regA.body.data.devVerificationToken;
    expect(tokenA).toBeTruthy();

    // 2. Verify email
    const verifyRes = await agentA.post('/api/v1/auth/verify-email').send({ token: tokenA });
    expect(verifyRes.status).toBe(200);
    expect(verifyRes.body.data.verified).toBe(true);

    const regB = await agentB.post('/api/v1/auth/register').send({
      email: emailB,
      password: 'Password1',
      confirmPassword: 'Password1',
      dateOfBirth: '1998-06-20',
      acceptedTerms: true,
    });
    expect(regB.status).toBe(201);
    const userBId = regB.body.data.user.id;

    // 3. Complete Onboarding for both (illustrated avatarId + personality quiz, zero budget/photoUrl)
    const onboardA = await agentA.post('/api/v1/users/onboarding').send({
      nickname: 'AliceQA',
      gender: 'WOMAN',
      showGenderOnProfile: true,
      bio: 'Quiet until the bass hits.',
      avatarId: 'violet-aria',
      cityId: pune.id,
      preferredAreaIds: [areaId],
      musicPreferences: ['Techno', 'House'],
      interests: ['Afterhours', 'Vinyl Sets'],
      socialEnergy: 'Extrovert with no battery limit',
      personalityAnswers: [
        {
          questionId: 'green_flag',
          prompt: "What's your biggest green flag in a person?",
          answer: 'Matching energy.',
        },
      ],
      lookingFor: ['INDIVIDUAL_PARTNER', 'JOIN_GROUP'],
      preferredAgeMin: 21,
      preferredAgeMax: 35,
    });
    expect(onboardA.status).toBe(200);
    expect(onboardA.body.data.avatarId).toBe('violet-aria');

    // Photo upload endpoint is disabled
    const photoDisabled = await agentA.post('/api/v1/users/avatar');
    expect(photoDisabled.status).toBe(410);

    const onboardB = await agentB.post('/api/v1/users/onboarding').send({
      nickname: 'BobQA',
      gender: 'MAN',
      showGenderOnProfile: true,
      bio: 'House & techno nights in KP',
      avatarId: 'coral-kabir',
      cityId: pune.id,
      preferredAreaIds: [areaId],
      musicPreferences: ['Techno', 'House'],
      interests: ['Vinyl Sets'],
      socialEnergy: 'Quiet initially, chaotic later',
      lookingFor: ['INDIVIDUAL_PARTNER', 'CREATE_GROUP'],
      preferredAgeMin: 21,
      preferredAgeMax: 35,
    });
    expect(onboardB.status).toBe(200);

    // 4. Create clubbing plan (no budget required)
    const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const planRes = await agentA.post('/api/v1/plans').send({
      title: 'Friday KP Techno Session',
      cityId: pune.id,
      areaId,
      planDate: tomorrow,
      startTime: '22:00',
      endTime: '02:00',
      planType: 'INDIVIDUAL',
      musicGenres: ['Techno'],
      desiredParticipants: 2,
      description: 'Looking for a techno fan to hit KP around 10 PM.',
    });
    expect(planRes.status).toBe(201);

    // 5. Discover compatible users & ensure private matching filters are never exposed
    const discoverRes = await agentA.get(`/api/v1/matchmaking/discover?cityId=${pune.id}`);
    expect(discoverRes.status).toBe(200);
    const foundBob = discoverRes.body.data.candidates.find(
      (c: { id: string }) => c.id === userBId
    );
    expect(foundBob).toBeTruthy();
    expect(foundBob.avatarId).toBe('coral-kabir');
    expect(foundBob.preferredAgeMin).toBeUndefined();
    expect(foundBob.preferredPartnerGenders).toBeUndefined();

    // Ensure private info is not leaked on public profile
    const publicProfileRes = await agentA.get(`/api/v1/users/public/${userBId}`);
    expect(publicProfileRes.status).toBe(200);
    expect(publicProfileRes.body.data.email).toBeUndefined();
    expect(publicProfileRes.body.data.dateOfBirth).toBeUndefined();
    expect(publicProfileRes.body.data.avatarUrl).toBeUndefined();

    // 6. Mutual Like -> Match + Chat Conversation
    const likeA = await agentA
      .post('/api/v1/matchmaking/swipe')
      .send({ targetUserId: userBId, direction: 'LIKE' });
    expect(likeA.status).toBe(200);
    expect(likeA.body.data.matched).toBe(false);

    const likeB = await agentB
      .post('/api/v1/matchmaking/swipe')
      .send({ targetUserId: userAId, direction: 'LIKE' });
    expect(likeB.status).toBe(200);
    expect(likeB.body.data.matched).toBe(true);
    const convId = likeB.body.data.conversationId;
    expect(convId).toBeTruthy();

    // Prevent self-swipe
    const selfSwipe = await agentA
      .post('/api/v1/matchmaking/swipe')
      .send({ targetUserId: userAId, direction: 'LIKE' });
    expect(selfSwipe.status).toBe(400);

    // 7. Send & receive messages
    const msgRes = await agentA
      .post(`/api/v1/chat/${convId}/messages`)
      .send({ content: 'Hey Bob, ready for Friday at 10 PM?' });
    expect(msgRes.status).toBe(201);

    const msgsB = await agentB.get(`/api/v1/chat/${convId}/messages`);
    expect(msgsB.status).toBe(200);
    expect(msgsB.body.data.some((m: { content: string }) => m.content.includes('Friday'))).toBe(
      true
    );

    // Non-member cannot read private conversation
    const outsiderRes = await request(app).get(`/api/v1/chat/${convId}/messages`);
    expect(outsiderRes.status).toBe(401);

    // 8. Group creation (no budget), join request, accept
    const groupRes = await agentB.post('/api/v1/groups').send({
      name: 'KP Saturday Crew',
      description: 'Four-person crew heading to Koregaon Park this weekend.',
      cityId: pune.id,
      areaId,
      targetDate: tomorrow,
      startTime: '22:00',
      preferredMusic: ['Techno', 'House'],
      desiredSize: 4,
      requiresApproval: true,
    });
    expect(groupRes.status).toBe(201);
    const groupId = groupRes.body.data.id;

    const joinReq = await agentA
      .post(`/api/v1/groups/${groupId}/join`)
      .send({ message: 'Count me in!' });
    expect(joinReq.status).toBe(201);
    const requestId = joinReq.body.data.id;

    // Non-owner cannot accept
    const unauthorizedReview = await agentA
      .post(`/api/v1/groups/${groupId}/requests/${requestId}/review`)
      .send({ decision: 'ACCEPT' });
    expect(unauthorizedReview.status).toBe(403);

    // Owner accepts
    const acceptRes = await agentB
      .post(`/api/v1/groups/${groupId}/requests/${requestId}/review`)
      .send({ decision: 'ACCEPT' });
    expect(acceptRes.status).toBe(200);

    // 9. Report & Block
    const reportRes = await agentA.post('/api/v1/safety/report').send({
      targetType: 'USER',
      targetUserId: userBId,
      reason: 'OTHER',
      details: 'Automated QA report verification test.',
    });
    expect(reportRes.status).toBe(201);

    const blockRes = await agentA.post('/api/v1/safety/block').send({ userId: userBId });
    expect(blockRes.status).toBe(201);

    // Blocked conversation becomes inaccessible
    const blockedChat = await agentA.get(`/api/v1/chat/${convId}/messages`);
    expect(blockedChat.status).toBe(403);

    // 10. Admin RBAC: normal user rejected, seeded admin allowed
    const forbiddenAdmin = await agentA.get('/api/v1/admin/overview');
    expect(forbiddenAdmin.status).toBe(403);

    const adminAgent = request.agent(app);
    const adminLogin = await adminAgent.post('/api/v1/auth/login').send({
      email: 'admin@clubbin.in',
      password: 'Admin@1234',
    });
    expect(adminLogin.status).toBe(200);

    const adminOverview = await adminAgent.get('/api/v1/admin/overview');
    expect(adminOverview.status).toBe(200);
    expect(adminOverview.body.data.totalUsers).toBeGreaterThan(0);

    // 11. Subscription Payment verification security check
    const fakeVerify = await agentA.post('/api/v1/payments/verify').send({
      razorpay_order_id: 'order_nonexistent',
      razorpay_payment_id: 'pay_123',
      razorpay_signature: crypto.randomBytes(32).toString('hex'),
    });
    expect(fakeVerify.status).toBe(404);
  });

  it('Google OAuth: state generation, CSRF validation, cancelled consent, new user, existing user linking, session persistence & logout', async () => {
    const integrations = await request(app).get('/api/v1/auth/integrations');
    expect(integrations.status).toBe(200);
    expect(integrations.body.data.googleOAuth).toBe(true);

    // 1. Start Google OAuth -> verifies redirect URL + state + HttpOnly state cookie
    const agent = request.agent(app);
    const startRes = await agent.get('/api/v1/auth/google');
    expect(startRes.status).toBe(302);
    const locationUrl = new URL(startRes.headers.location);
    expect(locationUrl.origin).toBe('https://accounts.google.com');
    expect(locationUrl.searchParams.get('redirect_uri')).toBe(
      'http://localhost:4000/api/v1/auth/google/callback'
    );
    expect(locationUrl.searchParams.get('prompt')).toBe('select_account');
    const state = locationUrl.searchParams.get('state');
    expect(state).toBeTruthy();

    // 2. Cancelled consent
    const cancelRes = await agent.get('/api/v1/auth/google/callback?error=access_denied');
    expect(cancelRes.status).toBe(302);
    expect(cancelRes.headers.location).toContain('/login?oauth=cancelled');

    // 3. Invalid / missing state
    const badStateRes = await agent.get('/api/v1/auth/google/callback?code=abc&state=wrong-state');
    expect(badStateRes.status).toBe(302);
    expect(badStateRes.headers.location).toContain('/login?oauth=invalid_state');

    // 4. Valid state + new Google user registration -> onboarding + session persistence + logout
    const startRes2 = await agent.get('/api/v1/auth/google');
    const validState = new URL(startRes2.headers.location).searchParams.get('state')!;
    const googleEmail = uniqueEmail('google.new');
    const googleSub = `sub_${Date.now()}`;
    createdEmails.push(googleEmail);

    const originalFetch = globalThis.fetch;
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: string | URL) => {
        const url = String(input);
        if (url.includes('oauth2.googleapis.com/token')) {
          return new Response(
            JSON.stringify({ access_token: 'mock_google_access_token' }),
            { status: 200, headers: { 'Content-Type': 'application/json' } }
          );
        }
        if (url.includes('googleapis.com/oauth2/v3/userinfo')) {
          return new Response(
            JSON.stringify({
              sub: googleSub,
              email: googleEmail,
              email_verified: true,
              name: 'Google QA User',
              picture: 'https://lh3.googleusercontent.com/a/default-user',
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } }
          );
        }
        return originalFetch(input);
      })
    );

    try {
      const cbRes = await agent.get(
        `/api/v1/auth/google/callback?code=valid_code&state=${encodeURIComponent(validState)}`
      );
      expect(cbRes.status).toBe(302);
      expect(cbRes.headers.location).toMatch(/\/onboarding$/);

      const cookies = cbRes.headers['set-cookie'] as string[];
      expect(cookies.some((c) => c.startsWith('clubbin_access=') && c.includes('HttpOnly'))).toBe(
        true
      );
      expect(cookies.some((c) => c.startsWith('clubbin_refresh=') && c.includes('HttpOnly'))).toBe(
        true
      );

      // Session persists across requests & NEVER exposes Google full name or photo URL
      const sessionRes = await agent.get('/api/v1/auth/session');
      expect(sessionRes.status).toBe(200);
      expect(sessionRes.body.data.email).toBe(googleEmail);
      expect(sessionRes.body.data.profile.nickname).toBe('Night Owl');
      expect(sessionRes.body.data.profile.avatarUrl).toBeNull();
      expect(sessionRes.body.data.profile.avatarId).toBeTruthy();

      // Logout destroys session
      const logoutRes = await agent.post('/api/v1/auth/logout');
      expect(logoutRes.status).toBe(200);
      const afterLogout = await agent.get('/api/v1/auth/session');
      expect(afterLogout.body.data).toBeNull();

      // 5. Existing user (same Google account) logs back in without duplicate user
      const startRes3 = await agent.get('/api/v1/auth/google');
      const state3 = new URL(startRes3.headers.location).searchParams.get('state')!;
      const cbRes2 = await agent.get(
        `/api/v1/auth/google/callback?code=valid_code&state=${encodeURIComponent(state3)}`
      );
      expect(cbRes2.status).toBe(302);
      const count = await prisma.user.count({ where: { email: googleEmail } });
      expect(count).toBe(1);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
