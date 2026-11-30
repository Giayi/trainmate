import 'dotenv/config'
import { prisma } from '../src/db'
import { hashPassword } from '../src/lib/password'

const phone = process.env.COACH_PHONE?.trim() || ''
const password = process.env.COACH_PASSWORD || ''
const name = process.env.COACH_NAME?.trim() || ''

if (!/^1[3-9]\d{9}$/.test(phone)) {
  throw new Error('COACH_PHONE must be a valid mainland China mobile number')
}
if (password.length < 10 || password.length > 72) {
  throw new Error('COACH_PASSWORD must contain 10 to 72 characters')
}
if (!name || name.length > 30) {
  throw new Error('COACH_NAME must contain 1 to 30 characters')
}

try {
  const passwordHash = await hashPassword(password)
  const user = await prisma.user.upsert({
    where: { phone },
    update: { name, passwordHash },
    create: { phone, name, passwordHash },
  })

  await prisma.userRole.createMany({
    data: [{ userId: user.id, role: 'COACH' }],
    skipDuplicates: true,
  })
  await prisma.coachProfile.upsert({
    where: { userId: user.id },
    update: {},
    create: { userId: user.id, specialties: [] },
  })

  console.log(`Coach account ready: ${phone}`)
} finally {
  await prisma.$disconnect()
}
