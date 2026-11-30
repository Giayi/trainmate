import type { CoachProfile } from '@prisma/client'
import { prisma } from '../../db'
import { AppError } from '../../lib/errors'

export async function getCoachProfile(userId: string): Promise<CoachProfile> {
  const coach = await prisma.coachProfile.findUnique({ where: { userId } })
  if (!coach) throw new AppError(409, 'COACH_PROFILE_REQUIRED', '当前账号尚未配置教练档案')
  return coach
}

export async function ensureActiveStudent(coachId: string, studentId: string): Promise<void> {
  const link = await prisma.coachStudent.findUnique({
    where: { coachId_studentId: { coachId, studentId } },
  })
  if (!link || link.status !== 'ACTIVE') {
    throw new AppError(403, 'STUDENT_NOT_LINKED', '该学员不在当前教练的有效学员列表中')
  }
}
