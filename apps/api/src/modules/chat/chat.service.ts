import { prisma } from '../../config/prisma';
import { sanitizeText } from '../../utils/crypto';
import { AppError } from '../../utils/errors';
import { createNotification } from '../notifications/notifications.service';

export async function assertConversationMember(conversationId: string, userId: string) {
  const member = await prisma.conversationMember.findUnique({
    where: {
      conversationId_userId: { conversationId, userId },
    },
    include: {
      conversation: {
        include: {
          match: true,
          group: true,
        },
      },
    },
  });

  if (!member) {
    throw new AppError(403, 'You do not have access to this conversation', 'FORBIDDEN_CHAT');
  }

  if (member.conversation.type === 'DIRECT_MATCH' && member.conversation.match) {
    if (member.conversation.match.status !== 'ACTIVE') {
      throw new AppError(403, 'This match is no longer active', 'MATCH_INACTIVE');
    }
    const otherUserId =
      member.conversation.match.userAId === userId
        ? member.conversation.match.userBId
        : member.conversation.match.userAId;
    const block = await prisma.block.findFirst({
      where: {
        OR: [
          { blockerId: userId, blockedId: otherUserId },
          { blockerId: otherUserId, blockedId: userId },
        ],
      },
    });
    if (block) {
      throw new AppError(403, 'Conversation unavailable due to block', 'USER_BLOCKED');
    }
  }

  return member;
}

export async function listUserConversations(userId: string) {
  const memberships = await prisma.conversationMember.findMany({
    where: { userId },
    include: {
      conversation: {
        include: {
          match: true,
          group: {
            select: {
              id: true,
              name: true,
              description: true,
              targetDate: true,
              startTime: true,
              preferredMusic: true,
              desiredSize: true,
              status: true,
              city: { select: { name: true } },
              area: { select: { name: true } },
              venue: { select: { name: true } },
            },
          },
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
          messages: {
            where: { deletedAt: null },
            orderBy: { createdAt: 'desc' },
            take: 1,
          },
        },
      },
    },
    orderBy: { conversation: { updatedAt: 'desc' } },
  });

  const result = [];
  for (const m of memberships) {
    const conv = m.conversation;
    if (conv.type === 'DIRECT_MATCH' && conv.match && conv.match.status !== 'ACTIVE') {
      continue;
    }

    const unreadCount = await prisma.message.count({
      where: {
        conversationId: conv.id,
        deletedAt: null,
        senderId: { not: userId },
        ...(m.lastReadAt ? { createdAt: { gt: m.lastReadAt } } : {}),
      },
    });

    const otherMembers = conv.members.filter((cm) => cm.userId !== userId);
    const title =
      conv.type === 'GROUP'
        ? conv.group?.name ?? 'Group Chat'
        : otherMembers[0]?.user.profile?.nickname ?? 'Match';
    const avatarId =
      conv.type === 'GROUP'
        ? null
        : otherMembers[0]?.user.profile?.avatarId ?? 'violet-aria';

    result.push({
      id: conv.id,
      type: conv.type,
      title,
      avatarId,
      unreadCount,
      lastMessage: conv.messages[0] ?? null,
      participants: conv.members.map((cm) => ({
        userId: cm.userId,
        nickname: cm.user.profile?.nickname ?? 'Member',
        avatarId: cm.user.profile?.avatarId ?? 'violet-aria',
        isIdentityVerified: cm.user.profile?.isIdentityVerified ?? false,
      })),
      group: conv.group,
      updatedAt: conv.updatedAt,
    });
  }

  return result;
}

export async function getConversationMessages(
  conversationId: string,
  userId: string,
  cursor?: string,
  limit = 40
) {
  await assertConversationMember(conversationId, userId);

  const messages = await prisma.message.findMany({
    where: {
      conversationId,
      deletedAt: null,
    },
    take: limit,
    ...(cursor
      ? {
          skip: 1,
          cursor: { id: cursor },
        }
      : {}),
    orderBy: { createdAt: 'desc' },
    include: {
      sender: {
        select: {
          id: true,
          profile: { select: { nickname: true, avatarId: true } },
        },
      },
    },
  });

  // Mark as read
  await prisma.conversationMember.update({
    where: { conversationId_userId: { conversationId, userId } },
    data: { lastReadAt: new Date() },
  });

  return messages.reverse();
}

export async function sendMessage(conversationId: string, senderId: string, rawContent: string) {
  const member = await assertConversationMember(conversationId, senderId);
  const content = sanitizeText(rawContent);
  if (!content) {
    throw new AppError(400, 'Message cannot be empty', 'EMPTY_MESSAGE');
  }

  const [message] = await prisma.$transaction([
    prisma.message.create({
      data: {
        conversationId,
        senderId,
        content,
        readByIds: [senderId],
      },
      include: {
        sender: {
          select: {
            id: true,
            profile: { select: { nickname: true, avatarUrl: true } },
          },
        },
      },
    }),
    prisma.conversation.update({
      where: { id: conversationId },
      data: { updatedAt: new Date() },
    }),
    prisma.conversationMember.update({
      where: { id: member.id },
      data: { lastReadAt: new Date() },
    }),
  ]);

  // Notify other members
  const otherMembers = await prisma.conversationMember.findMany({
    where: { conversationId, userId: { not: senderId } },
    select: { userId: true },
  });

  const senderName = message.sender.profile?.nickname ?? 'Someone';
  for (const other of otherMembers) {
    await createNotification({
      userId: other.userId,
      type: 'NEW_MESSAGE',
      title: `New message from ${senderName}`,
      body: content.slice(0, 90),
      actionUrl: `/chat/${conversationId}`,
    });
  }

  return message;
}
