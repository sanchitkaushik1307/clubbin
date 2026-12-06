import { prisma } from '../../config/prisma';
import { AppError } from '../../utils/errors';
import { createNotification } from '../notifications/notifications.service';
import { expireOutdatedPlans } from '../plans/plans.service';

export async function createGroup(
  ownerId: string,
  input: {
    name: string;
    description: string;
    cityId: string;
    areaId?: string | null;
    venueId?: string | null;
    targetDate: string;
    startTime?: string;
    preferredMusic: string[];
    desiredSize: number;
    availableSpots?: number;
    requiresApproval?: boolean;
    memberRequirements?: string;
  }
) {
  const targetDateObj = new Date(input.targetDate);
  const expiresAt = new Date(`${input.targetDate.slice(0, 10)}T04:00:00+05:30`);
  expiresAt.setDate(expiresAt.getDate() + 1);

  if (expiresAt < new Date()) {
    throw new AppError(400, 'Group target date must be in the future', 'PAST_GROUP_DATE');
  }

  // Respect availableSpots if specified (e.g. creator already has friends joining)
  const effectiveDesiredSize = input.availableSpots
    ? Math.max(input.desiredSize, input.availableSpots + 1)
    : input.desiredSize;

  return prisma.$transaction(async (tx) => {
    const group = await tx.group.create({
      data: {
        ownerId,
        name: input.name,
        description: input.description,
        photoUrl: null,
        cityId: input.cityId,
        areaId: input.areaId ?? null,
        venueId: input.venueId ?? null,
        targetDate: targetDateObj,
        startTime: input.startTime || '22:00',
        expiresAt,
        preferredMusic: input.preferredMusic,
        desiredSize: effectiveDesiredSize,
        entryBudgetInr: 0,
        requiresApproval: input.requiresApproval ?? true,
        memberRequirements: input.memberRequirements ?? '',
        members: {
          create: {
            userId: ownerId,
            role: 'OWNER',
          },
        },
        conversation: {
          create: {
            type: 'GROUP',
            members: {
              create: {
                userId: ownerId,
              },
            },
          },
        },
      },
      include: {
        city: { select: { id: true, name: true } },
        area: { select: { id: true, name: true } },
        venue: { select: { id: true, name: true } },
        members: {
          include: {
            user: {
              select: {
                id: true,
                profile: {
                  select: { nickname: true, avatarId: true, isIdentityVerified: true },
                },
              },
            },
          },
        },
        conversation: { select: { id: true } },
      },
    });

    return group;
  });
}

export async function listGroups(filters: {
  cityId?: string;
  areaId?: string;
  music?: string;
  date?: string;
  viewerId?: string;
  page?: number;
  limit?: number;
}) {
  await expireOutdatedPlans();
  const now = new Date();
  const page = Math.max(1, filters.page ?? 1);
  const limit = Math.min(30, Math.max(1, filters.limit ?? 20));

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

  const where: Record<string, unknown> = {
    status: { in: ['OPEN', 'FULL'] },
    deletedAt: null,
    expiresAt: { gt: now },
    ...(filters.cityId ? { cityId: filters.cityId } : {}),
    ...(filters.areaId ? { areaId: filters.areaId } : {}),
    ...(filters.music ? { preferredMusic: { has: filters.music } } : {}),
    ...(filters.date
      ? {
          targetDate: {
            gte: new Date(`${filters.date.slice(0, 10)}T00:00:00.000Z`),
            lte: new Date(`${filters.date.slice(0, 10)}T23:59:59.999Z`),
          },
        }
      : {}),
    ...(blockedIds.length > 0 ? { ownerId: { notIn: blockedIds } } : {}),
  };

  const [groups, total] = await Promise.all([
    prisma.group.findMany({
      where,
      skip: (page - 1) * limit,
      take: limit,
      orderBy: [{ targetDate: 'asc' }, { createdAt: 'desc' }],
      include: {
        city: { select: { id: true, name: true } },
        area: { select: { id: true, name: true } },
        venue: { select: { id: true, name: true } },
        owner: {
          select: {
            id: true,
            profile: {
              select: { nickname: true, avatarId: true, isIdentityVerified: true },
            },
          },
        },
        members: {
          include: {
            user: {
              select: {
                id: true,
                profile: { select: { nickname: true, avatarId: true } },
              },
            },
          },
        },
        ...(filters.viewerId
          ? {
              joinRequests: {
                where: { userId: filters.viewerId },
                select: { id: true, status: true },
              },
            }
          : {}),
      },
    }),
    prisma.group.count({ where }),
  ]);

  return {
    groups: groups.map((g) => ({
      ...g,
      currentSize: g.members.length,
      availableSeats: Math.max(0, g.desiredSize - g.members.length),
    })),
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
  };
}

export async function requestToJoinGroup(groupId: string, userId: string, message = '') {
  const group = await prisma.group.findUnique({
    where: { id: groupId },
    include: { members: true, conversation: true },
  });

  if (!group || group.deletedAt) {
    throw new AppError(404, 'Group not found', 'GROUP_NOT_FOUND');
  }
  if (group.status !== 'OPEN') {
    throw new AppError(400, 'This group is not accepting new requests', 'GROUP_NOT_OPEN');
  }
  if (group.members.some((m) => m.userId === userId)) {
    throw new AppError(400, 'You are already a member of this group', 'ALREADY_MEMBER');
  }
  if (group.members.length >= group.desiredSize) {
    throw new AppError(400, 'This group is already full', 'GROUP_FULL');
  }

  const block = await prisma.block.findFirst({
    where: {
      OR: [
        { blockerId: group.ownerId, blockedId: userId },
        { blockerId: userId, blockedId: group.ownerId },
      ],
    },
  });
  if (block) {
    throw new AppError(403, 'Cannot request to join this group', 'BLOCKED');
  }

  const existingReq = await prisma.groupJoinRequest.findUnique({
    where: { groupId_userId: { groupId, userId } },
  });
  if (existingReq && existingReq.status === 'PENDING') {
    throw new AppError(409, 'Join request already pending', 'REQUEST_PENDING');
  }

  // If the group creator set requiresApproval: false, auto-join immediately in transaction
  if (!group.requiresApproval) {
    const joined = await prisma.$transaction(async (tx) => {
      const freshGroup = await tx.group.findUnique({
        where: { id: groupId },
        include: { members: true, conversation: true },
      });
      if (!freshGroup || freshGroup.status !== 'OPEN' || freshGroup.members.length >= freshGroup.desiredSize) {
        throw new AppError(400, 'This group is already full', 'GROUP_FULL');
      }

      const reqRec = await tx.groupJoinRequest.upsert({
        where: { groupId_userId: { groupId, userId } },
        create: { groupId, userId, message, status: 'ACCEPTED', reviewedAt: new Date() },
        update: { message, status: 'ACCEPTED', reviewedAt: new Date() },
      });

      await tx.groupMember.upsert({
        where: { groupId_userId: { groupId, userId } },
        create: { groupId, userId, role: 'MEMBER' },
        update: {},
      });

      if (freshGroup.conversation) {
        await tx.conversationMember.upsert({
          where: {
            conversationId_userId: {
              conversationId: freshGroup.conversation.id,
              userId,
            },
          },
          create: { conversationId: freshGroup.conversation.id, userId },
          update: {},
        });
      }

      if (freshGroup.members.length + 1 >= freshGroup.desiredSize) {
        await tx.group.update({ where: { id: groupId }, data: { status: 'FULL' } });
      }

      return { reqRec, conversationId: freshGroup.conversation?.id };
    });

    await createNotification({
      userId: group.ownerId,
      type: 'GROUP_JOIN_REQUEST',
      title: 'Someone joined your crew',
      body: `A new member joined ${group.name}.`,
      actionUrl: joined.conversationId ? `/chat/${joined.conversationId}` : '/matches',
    });

    return { ...joined.reqRec, autoAccepted: true, conversationId: joined.conversationId };
  }

  const request = await prisma.groupJoinRequest.upsert({
    where: { groupId_userId: { groupId, userId } },
    create: { groupId, userId, message, status: 'PENDING' },
    update: { message, status: 'PENDING', reviewedAt: null },
  });

  const requesterProfile = await prisma.userProfile.findUnique({
    where: { userId },
    select: { nickname: true },
  });

  await createNotification({
    userId: group.ownerId,
    type: 'GROUP_JOIN_REQUEST',
    title: 'New crew join request',
    body: `${requesterProfile?.nickname ?? 'Someone'} requested to join ${group.name}.`,
    actionUrl: '/matches',
    emailSubject: `New request to join ${group.name}`,
  });

  return request;
}

export async function reviewJoinRequest(params: {
  groupId: string;
  requestId: string;
  reviewerId: string;
  decision: 'ACCEPT' | 'REJECT';
}) {
  const membership = await prisma.groupMember.findUnique({
    where: { groupId_userId: { groupId: params.groupId, userId: params.reviewerId } },
  });
  if (!membership || !['OWNER', 'ADMIN'].includes(membership.role)) {
    throw new AppError(403, 'Only group owners or admins can review requests', 'FORBIDDEN');
  }

  const result = await prisma.$transaction(async (tx) => {
    const reqRecord = await tx.groupJoinRequest.findUnique({
      where: { id: params.requestId },
      include: { group: { include: { members: true, conversation: true } } },
    });

    if (!reqRecord || reqRecord.groupId !== params.groupId) {
      throw new AppError(404, 'Join request not found', 'REQUEST_NOT_FOUND');
    }
    if (reqRecord.status !== 'PENDING') {
      throw new AppError(400, 'Join request has already been reviewed', 'ALREADY_REVIEWED');
    }

    if (params.decision === 'REJECT') {
      return tx.groupJoinRequest.update({
        where: { id: reqRecord.id },
        data: { status: 'REJECTED', reviewedAt: new Date() },
      });
    }

    if (reqRecord.group.members.length >= reqRecord.group.desiredSize) {
      throw new AppError(400, 'Group is already at full capacity', 'GROUP_FULL');
    }

    await tx.groupMember.upsert({
      where: {
        groupId_userId: { groupId: params.groupId, userId: reqRecord.userId },
      },
      create: {
        groupId: params.groupId,
        userId: reqRecord.userId,
        role: 'MEMBER',
      },
      update: {},
    });

    if (reqRecord.group.conversation) {
      await tx.conversationMember.upsert({
        where: {
          conversationId_userId: {
            conversationId: reqRecord.group.conversation.id,
            userId: reqRecord.userId,
          },
        },
        create: {
          conversationId: reqRecord.group.conversation.id,
          userId: reqRecord.userId,
        },
        update: {},
      });
    }

    const updatedMembersCount = reqRecord.group.members.length + 1;
    if (updatedMembersCount >= reqRecord.group.desiredSize) {
      await tx.group.update({
        where: { id: params.groupId },
        data: { status: 'FULL' },
      });
    }

    const updated = await tx.groupJoinRequest.update({
      where: { id: reqRecord.id },
      data: { status: 'ACCEPTED', reviewedAt: new Date() },
    });

    return { updated, groupName: reqRecord.group.name, applicantId: reqRecord.userId };
  });

  if (params.decision === 'ACCEPT' && 'applicantId' in result) {
    await createNotification({
      userId: result.applicantId,
      type: 'GROUP_REQUEST_ACCEPTED',
      title: 'Crew request accepted',
      body: `You are now in ${result.groupName}. Jump into the group chat to coordinate.`,
      actionUrl: '/chat',
      emailSubject: `Accepted into ${result.groupName}`,
    });
  }

  return result;
}

export async function leaveGroup(groupId: string, userId: string) {
  const member = await prisma.groupMember.findUnique({
    where: { groupId_userId: { groupId, userId } },
    include: { group: { include: { conversation: true } } },
  });

  if (!member) {
    throw new AppError(404, 'You are not a member of this group', 'NOT_MEMBER');
  }
  if (member.role === 'OWNER') {
    throw new AppError(
      400,
      'Group owners cannot leave without closing the group first.',
      'OWNER_CANNOT_LEAVE'
    );
  }

  await prisma.$transaction(async (tx) => {
    await tx.groupMember.delete({
      where: { groupId_userId: { groupId, userId } },
    });

    if (member.group.conversation) {
      await tx.conversationMember.deleteMany({
        where: { conversationId: member.group.conversation.id, userId },
      });
    }

    if (member.group.status === 'FULL') {
      await tx.group.update({
        where: { id: groupId },
        data: { status: 'OPEN' },
      });
    }
  });

  return { left: true };
}
