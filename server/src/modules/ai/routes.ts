import type { AppInstance } from '../../types/app'
import { Type } from '@sinclair/typebox'
import { prisma } from '../../db'
import { env } from '../../env'
import { AppError } from '../../lib/errors'
import { serializeProfile } from '../profile/domain'
import { buildLocalReply, buildSystemPrompt, type AIContext } from './local'

function endpoint(baseUrl: string): string {
  return baseUrl.endsWith('/chat/completions') ? baseUrl : `${baseUrl.replace(/\/$/, '')}/chat/completions`
}

async function ensureConversation(userId: string, conversationId: string | undefined, content: string) {
  if (conversationId) {
    const conversation = await prisma.aIConversation.findFirst({ where: { id: conversationId, userId } })
    if (!conversation) throw new AppError(404, 'CONVERSATION_NOT_FOUND', '会话不存在')
    return conversation
  }
  return prisma.aIConversation.create({
    data: { userId, title: content.slice(0, 30) },
  })
}

async function buildContext(userId: string): Promise<AIContext> {
  const [user, profile, plan, checkins] = await Promise.all([
    prisma.user.findUnique({ where: { id: userId }, select: { name: true } }),
    prisma.profile.findUnique({ where: { userId } }),
    prisma.trainingPlan.findFirst({ where: { userId }, orderBy: { version: 'desc' } }),
    prisma.checkin.findMany({ where: { userId }, orderBy: { date: 'desc' }, take: 14 }),
  ])
  const days = plan?.days as unknown as { title?: string }[] | null
  return {
    profile: user && profile ? { ...serializeProfile(profile), name: user.name } : null,
    planTitle: plan?.title ?? '',
    planDays: days?.map((item) => item.title).filter((title): title is string => Boolean(title)) ?? [],
    checkins,
  }
}

async function requestLLM(messages: { role: string; content: string }[]): Promise<string> {
  if (!env.llmBaseUrl || !env.llmApiKey) throw new Error('LLM is not configured')
  const response = await fetch(endpoint(env.llmBaseUrl), {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${env.llmApiKey}`,
    },
    body: JSON.stringify({
      model: env.llmModel,
      temperature: 0.6,
      max_tokens: 700,
      messages,
    }),
    signal: AbortSignal.timeout(45_000),
  })
  if (!response.ok) throw new Error(`LLM request failed: ${response.status}`)
  const payload = await response.json() as { choices?: { message?: { content?: unknown } }[] }
  const content = payload.choices?.[0]?.message?.content
  if (typeof content !== 'string' || !content.trim()) throw new Error('LLM returned an empty response')
  return content.trim()
}

export async function aiRoutes(app: AppInstance): Promise<void> {
  app.post(
    '/ai/chat',
    {
      preHandler: [app.authenticate],
      config: { rateLimit: { max: 20, timeWindow: '1 minute' } },
      schema: {
        body: Type.Object({
          conversationId: Type.Optional(Type.String()),
          content: Type.String({ minLength: 1, maxLength: 2000 }),
        }),
      },
    },
    async (request) => {
      const conversation = await ensureConversation(request.user.id, request.body.conversationId, request.body.content)
      await prisma.aIMessage.create({
        data: { conversationId: conversation.id, role: 'user', content: request.body.content, source: 'USER' },
      })

      const history = await prisma.aIMessage.findMany({
        where: { conversationId: conversation.id },
        orderBy: { createdAt: 'desc' },
        take: 12,
      })
      const context = await buildContext(request.user.id)
      let answer: string
      let source: 'LLM' | 'LOCAL'

      if (env.llmBaseUrl && env.llmApiKey) {
        try {
          answer = await requestLLM([
            { role: 'system', content: buildSystemPrompt(context) },
            ...history.reverse().map((message) => ({ role: message.role, content: message.content })),
          ])
          source = 'LLM'
        } catch (error) {
          request.log.warn({ err: error }, 'LLM request failed; using local fallback')
          answer = buildLocalReply(request.body.content, context)
          source = 'LOCAL'
        }
      } else {
        answer = buildLocalReply(request.body.content, context)
        source = 'LOCAL'
      }

      const message = await prisma.aIMessage.create({
        data: { conversationId: conversation.id, role: 'assistant', content: answer, source },
      })
      await prisma.aIConversation.update({ where: { id: conversation.id }, data: { updatedAt: new Date() } })
      return { conversationId: conversation.id, source, message }
    },
  )

  app.get('/ai/conversations', { preHandler: [app.authenticate] }, async (request) => {
    const conversations = await prisma.aIConversation.findMany({
      where: { userId: request.user.id },
      orderBy: { updatedAt: 'desc' },
      take: 50,
      include: { messages: { orderBy: { createdAt: 'desc' }, take: 1, select: { content: true, createdAt: true } } },
    })
    return { conversations }
  })

  app.get(
    '/ai/conversations/:id/messages',
    {
      preHandler: [app.authenticate],
      schema: { params: Type.Object({ id: Type.String() }) },
    },
    async (request) => {
      const conversation = await prisma.aIConversation.findFirst({ where: { id: request.params.id, userId: request.user.id } })
      if (!conversation) throw new AppError(404, 'CONVERSATION_NOT_FOUND', '会话不存在')
      const messages = await prisma.aIMessage.findMany({
        where: { conversationId: conversation.id },
        orderBy: { createdAt: 'asc' },
        take: 200,
      })
      return { messages }
    },
  )

  app.delete(
    '/ai/conversations/:id',
    {
      preHandler: [app.authenticate],
      schema: { params: Type.Object({ id: Type.String() }) },
    },
    async (request) => {
      const result = await prisma.aIConversation.deleteMany({ where: { id: request.params.id, userId: request.user.id } })
      if (result.count === 0) throw new AppError(404, 'CONVERSATION_NOT_FOUND', '会话不存在')
      return { success: true }
    },
  )
}
