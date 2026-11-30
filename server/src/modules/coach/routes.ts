import type { AppInstance } from '../../types/app'
import { Type } from '@sinclair/typebox'
import { Prisma, type AppointmentStatus, type AppointmentType, type CoachStudentStatus } from '@prisma/client'
import { prisma } from '../../db'
import { AppError } from '../../lib/errors'
import { dateKey } from '../../lib/fitness'
import { serializeProfile } from '../profile/domain'
import { requireCoach } from '../auth/plugin'
import { ensureActiveStudent, getCoachProfile } from './service'

const appointmentTypeLabels: Record<AppointmentType, string> = {
  VIDEO_SESSION: '视频私教',
  VIDEO_REVIEW: '动作点评',
  CHAT_CONSULT: '图文咨询',
  ASSESSMENT: '体测评估',
}

const appointmentStatusLabels: Record<AppointmentStatus, string> = {
  UPCOMING: 'upcoming',
  COMPLETED: 'completed',
  CANCELLED: 'cancelled',
}

function appointmentTypeFromLabel(label: string): AppointmentType {
  const entry = Object.entries(appointmentTypeLabels).find(([, value]) => value === label)
  if (!entry) throw new AppError(400, 'INVALID_APPOINTMENT_TYPE', '不支持的课程类型')
  return entry[0] as AppointmentType
}

function appointmentStatusFromLabel(label: string): AppointmentStatus {
  const entry = Object.entries(appointmentStatusLabels).find(([, value]) => value === label)
  if (!entry) throw new AppError(400, 'INVALID_APPOINTMENT_STATUS', '不支持的课程状态')
  return entry[0] as AppointmentStatus
}

function serializeAppointment(appointment: {
  id: string
  coachId: string
  studentId: string
  startAt: Date
  endAt: Date
  type: AppointmentType
  status: AppointmentStatus
  note: string
  createdAt: Date
  student?: { id: string; name: string }
}) {
  return {
    ...appointment,
    type: appointmentTypeLabels[appointment.type],
    status: appointmentStatusLabels[appointment.status],
  }
}

function parseDateTime(value: string): Date {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) throw new AppError(400, 'INVALID_DATETIME', '时间格式无效')
  return date
}

export async function coachRoutes(app: AppInstance): Promise<void> {
  app.get('/coach/students', { preHandler: [requireCoach] }, async (request) => {
    const coach = await getCoachProfile(request.user.id)
    const links = await prisma.coachStudent.findMany({
      where: { coachId: coach.id },
      orderBy: { createdAt: 'desc' },
      include: {
        student: {
          include: {
            profile: true,
            checkins: { orderBy: { date: 'desc' }, take: 7 },
            plans: { orderBy: { version: 'desc' }, take: 1 },
          },
        },
      },
    })

    return {
      students: links.map((link) => ({
        id: link.student.id,
        linkId: link.id,
        name: link.student.name,
        status: link.status,
        note: link.note,
        joinedAt: link.createdAt,
        profile: link.student.profile ? serializeProfile(link.student.profile) : null,
        recentCheckins: link.student.checkins.map((item) => ({ ...item, date: dateKey(item.date) })),
        latestPlan: link.student.plans[0]
          ? { id: link.student.plans[0].id, title: link.student.plans[0].title, version: link.student.plans[0].version }
          : null,
      })),
    }
  })

  app.post(
    '/coach/students',
    {
      preHandler: [requireCoach],
      schema: { body: Type.Object({ phone: Type.String({ pattern: '^1[3-9]\\d{9}$' }), note: Type.Optional(Type.String({ maxLength: 500 })) }) },
    },
    async (request) => {
      const coach = await getCoachProfile(request.user.id)
      const student = await prisma.user.findUnique({ where: { phone: request.body.phone }, include: { roles: true } })
      if (!student || !student.roles.some((item) => item.role === 'STUDENT')) {
        throw new AppError(404, 'STUDENT_NOT_FOUND', '未找到该手机号对应的学员账号')
      }
      if (student.id === request.user.id) throw new AppError(400, 'INVALID_STUDENT', '不能把自己添加为学员')

      const link = await prisma.coachStudent.upsert({
        where: { coachId_studentId: { coachId: coach.id, studentId: student.id } },
        update: { status: 'ACTIVE', note: request.body.note },
        create: { coachId: coach.id, studentId: student.id, note: request.body.note },
      })
      return { student: { id: student.id, name: student.name, linkId: link.id, status: link.status } }
    },
  )

  app.patch(
    '/coach/students/:id/status',
    {
      preHandler: [requireCoach],
      schema: {
        params: Type.Object({ id: Type.String() }),
        body: Type.Object({ status: Type.Union([Type.Literal('ACTIVE'), Type.Literal('PAUSED')]) }),
      },
    },
    async (request) => {
      const coach = await getCoachProfile(request.user.id)
      const existing = await prisma.coachStudent.findFirst({ where: { id: request.params.id, coachId: coach.id } })
      if (!existing) throw new AppError(404, 'STUDENT_LINK_NOT_FOUND', '学员关系不存在')
      const link = await prisma.coachStudent.update({
        where: { id: existing.id },
        data: { status: request.body.status as CoachStudentStatus },
      })
      return { student: { id: link.studentId, linkId: link.id, status: link.status } }
    },
  )

  app.get(
    '/coach/appointments',
    {
      preHandler: [requireCoach],
      schema: {
        querystring: Type.Object({
          from: Type.Optional(Type.String()),
          to: Type.Optional(Type.String()),
        }),
      },
    },
    async (request) => {
      const coach = await getCoachProfile(request.user.id)
      const from = request.query.from ? parseDateTime(request.query.from) : undefined
      const to = request.query.to ? parseDateTime(request.query.to) : undefined
      if (from && to && from > to) throw new AppError(400, 'INVALID_RANGE', '开始时间不能晚于结束时间')

      const appointments = await prisma.coachAppointment.findMany({
        where: {
          coachId: coach.id,
          ...(from || to ? { startAt: { ...(from ? { gte: from } : {}), ...(to ? { lt: to } : {}) } } : {}),
        },
        orderBy: { startAt: 'asc' },
        take: 200,
        include: { student: { select: { id: true, name: true } } },
      })
      return { appointments: appointments.map(serializeAppointment) }
    },
  )

  app.post(
    '/coach/appointments',
    {
      preHandler: [requireCoach],
      schema: {
        body: Type.Object({
          studentId: Type.String(),
          startAt: Type.String(),
          endAt: Type.String(),
          type: Type.Union([Type.Literal('视频私教'), Type.Literal('动作点评'), Type.Literal('图文咨询'), Type.Literal('体测评估')]),
          note: Type.Optional(Type.String({ maxLength: 1000 })),
        }),
      },
    },
    async (request) => {
      const coach = await getCoachProfile(request.user.id)
      const startAt = parseDateTime(request.body.startAt)
      const endAt = parseDateTime(request.body.endAt)
      if (endAt <= startAt) throw new AppError(400, 'INVALID_DURATION', '结束时间必须晚于开始时间')
      if (endAt.getTime() - startAt.getTime() > 4 * 60 * 60 * 1000) {
        throw new AppError(400, 'INVALID_DURATION', '单次课程不能超过 4 小时')
      }
      await ensureActiveStudent(coach.id, request.body.studentId)

      const appointment = await prisma.$transaction(async (tx) => {
        const conflicts = await tx.coachAppointment.findMany({
          where: {
            coachId: coach.id,
            status: { not: 'CANCELLED' },
            startAt: { lt: endAt },
            endAt: { gt: startAt },
          },
          select: { id: true },
        })
        if (conflicts.length > 0) throw new AppError(409, 'TIME_CONFLICT', '该时段已有课程，请选择其他时间')

        return tx.coachAppointment.create({
          data: {
            coachId: coach.id,
            studentId: request.body.studentId,
            startAt,
            endAt,
            type: appointmentTypeFromLabel(request.body.type),
            note: request.body.note ?? '',
          },
          include: { student: { select: { id: true, name: true } } },
        })
      }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable })

      return { appointment: serializeAppointment(appointment) }
    },
  )

  app.patch(
    '/coach/appointments/:id/status',
    {
      preHandler: [requireCoach],
      schema: {
        params: Type.Object({ id: Type.String() }),
        body: Type.Object({ status: Type.Union([Type.Literal('completed'), Type.Literal('cancelled')]) }),
      },
    },
    async (request) => {
      const coach = await getCoachProfile(request.user.id)
      const existing = await prisma.coachAppointment.findFirst({ where: { id: request.params.id, coachId: coach.id } })
      if (!existing) throw new AppError(404, 'APPOINTMENT_NOT_FOUND', '课程不存在')
      const appointment = await prisma.coachAppointment.update({
        where: { id: existing.id },
        data: { status: appointmentStatusFromLabel(request.body.status) },
        include: { student: { select: { id: true, name: true } } },
      })
      return { appointment: serializeAppointment(appointment) }
    },
  )
}
