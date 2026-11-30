import type { AppInstance } from '../../types/app'
import { Type } from '@sinclair/typebox'
import { prisma } from '../../db'
import { AppError } from '../../lib/errors'
import { requireCoach } from '../auth/plugin'
import { getCoachProfile } from '../coach/service'

export async function notificationRoutes(app: AppInstance): Promise<void> {
  app.post(
    '/coach/notifications',
    {
      preHandler: [requireCoach],
      schema: {
        body: Type.Object({
          studentIds: Type.Array(Type.String(), { minItems: 1, maxItems: 100, uniqueItems: true }),
          title: Type.String({ minLength: 1, maxLength: 80 }),
          content: Type.String({ minLength: 1, maxLength: 2000 }),
        }),
      },
    },
    async (request) => {
      const coach = await getCoachProfile(request.user.id)
      const links = await prisma.coachStudent.findMany({
        where: { coachId: coach.id, studentId: { in: request.body.studentIds }, status: 'ACTIVE' },
        select: { studentId: true },
      })
      if (links.length !== request.body.studentIds.length) {
        throw new AppError(400, 'INVALID_RECIPIENTS', '部分学员不在当前教练的有效学员列表中')
      }

      const notification = await prisma.coachNotification.create({
        data: {
          coachId: coach.id,
          title: request.body.title,
          content: request.body.content,
          recipients: { create: request.body.studentIds.map((userId) => ({ userId })) },
        },
        include: { recipients: { select: { userId: true } } },
      })
      return { notification: { id: notification.id, title: notification.title, createdAt: notification.createdAt } }
    },
  )

  app.get('/coach/notifications', { preHandler: [requireCoach] }, async (request) => {
    const coach = await getCoachProfile(request.user.id)
    const notifications = await prisma.coachNotification.findMany({
      where: { coachId: coach.id },
      orderBy: { createdAt: 'desc' },
      take: 100,
      include: { recipients: { include: { user: { select: { name: true } } } } },
    })
    return {
      notifications: notifications.map((notification) => ({
        id: notification.id,
        title: notification.title,
        content: notification.content,
        createdAt: notification.createdAt,
        recipientCount: notification.recipients.length,
        readCount: notification.recipients.filter((item) => item.readAt).length,
        readRate: notification.recipients.length
          ? Math.round((notification.recipients.filter((item) => item.readAt).length / notification.recipients.length) * 100)
          : 0,
      })),
    }
  })

  app.get('/me/notifications', { preHandler: [app.authenticate] }, async (request) => {
    const receipts = await prisma.notificationRecipient.findMany({
      where: { userId: request.user.id },
      orderBy: { createdAt: 'desc' },
      take: 100,
      include: { notification: { select: { title: true, content: true, createdAt: true } } },
    })
    return {
      notifications: receipts.map((receipt) => ({
        id: receipt.notificationId,
        title: receipt.notification.title,
        content: receipt.notification.content,
        createdAt: receipt.notification.createdAt,
        readAt: receipt.readAt,
      })),
    }
  })

  app.get('/me/notifications/unread-count', { preHandler: [app.authenticate] }, async (request) => {
    const count = await prisma.notificationRecipient.count({ where: { userId: request.user.id, readAt: null } })
    return { count }
  })

  app.post(
    '/me/notifications/:id/read',
    {
      preHandler: [app.authenticate],
      schema: { params: Type.Object({ id: Type.String() }) },
    },
    async (request) => {
      const result = await prisma.notificationRecipient.updateMany({
        where: { notificationId: request.params.id, userId: request.user.id, readAt: null },
        data: { readAt: new Date() },
      })
      if (result.count === 0) throw new AppError(404, 'NOTIFICATION_NOT_FOUND', '通知不存在或已读')
      return { success: true }
    },
  )
}
