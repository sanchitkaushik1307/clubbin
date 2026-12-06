import { NotificationType } from '@prisma/client';
import { sendTransactionalEmail } from '../../config/integrations';
import { prisma } from '../../config/prisma';
import { getIO } from '../../realtime/socketState';

export async function createNotification(params: {
  userId: string;
  type: NotificationType;
  title: string;
  body: string;
  actionUrl?: string;
  emailSubject?: string;
}) {
  const notification = await prisma.notification.create({
    data: {
      userId: params.userId,
      type: params.type,
      title: params.title,
      body: params.body,
      actionUrl: params.actionUrl,
    },
  });

  // Push real-time notification if user is connected
  const io = getIO();
  if (io) {
    io.to(`user:${params.userId}`).emit('notification:new', notification);
  }

  // Optional email dispatch respecting user preferences
  if (params.emailSubject) {
    const user = await prisma.user.findUnique({
      where: { id: params.userId },
      select: {
        email: true,
        emailVerified: true,
        preferences: {
          select: {
            emailNotifications: true,
            notifyOnMatch: true,
            notifyOnLike: true,
            notifyOnMessage: true,
            notifyOnGroup: true,
            notifyOnPlan: true,
          },
        },
      },
    });

    const prefs = user?.preferences;
    const allowEmail = Boolean(user?.email && user.emailVerified && prefs?.emailNotifications);
    if (allowEmail) {
      const typeAllowed =
        (params.type === 'MATCH_CREATED' && prefs?.notifyOnMatch) ||
        (params.type === 'INCOMING_LIKE' && prefs?.notifyOnLike) ||
        (params.type === 'NEW_MESSAGE' && prefs?.notifyOnMessage) ||
        ((params.type === 'GROUP_JOIN_REQUEST' || params.type === 'GROUP_REQUEST_ACCEPTED') &&
          prefs?.notifyOnGroup) ||
        ((params.type === 'PLAN_REMINDER' || params.type === 'PLAN_UPDATED') &&
          prefs?.notifyOnPlan);

      if (typeAllowed) {
        await sendTransactionalEmail({
          to: user!.email,
          subject: params.emailSubject,
          text: `${params.title}\n\n${params.body}`,
          html: `<div style="font-family:Inter,sans-serif;background:#090A0C;color:#F5F5F3;padding:24px;border-radius:8px"><h2 style="margin:0 0 8px;color:#D7FF64">clubbin.</h2><h3 style="margin:0 0 8px">${params.title}</h3><p style="color:#92969F">${params.body}</p></div>`,
        });
      }
    }
  }

  return notification;
}
