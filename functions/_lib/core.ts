export interface Env {
  DATABASE_URL: string
  JWT_ACCESS_SECRET: string
  PASSWORD_PEPPER: string
  /** 没有短信通道时置为 "1"，验证码会随响应返回用于演示 */
  AUTH_DEV_CODE?: string
}

export interface RouteContext {
  request: Request
  env: Env
}

export class AppError extends Error {
  constructor(
    public readonly statusCode: number,
    public readonly code: string,
    message: string,
  ) {
    super(message)
    this.name = 'AppError'
  }
}

export function json(data: unknown, status = 200, headers?: Record<string, string>): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', ...headers },
  })
}

export function route(handler: (ctx: RouteContext) => Promise<Response>) {
  return async (ctx: RouteContext): Promise<Response> => {
    try {
      return await handler(ctx)
    } catch (error) {
      if (error instanceof AppError) {
        return json({ error: { code: error.code, message: error.message } }, error.statusCode)
      }
      console.error('unhandled error', error)
      return json({ error: { code: 'INTERNAL_ERROR', message: '服务暂时不可用，请稍后重试' } }, 500)
    }
  }
}

export async function readJson(request: Request): Promise<Record<string, unknown>> {
  let body: unknown
  try {
    body = await request.json()
  } catch {
    throw new AppError(400, 'VALIDATION_ERROR', '请求参数校验失败')
  }
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new AppError(400, 'VALIDATION_ERROR', '请求参数校验失败')
  }
  return body as Record<string, unknown>
}

export function field(
  body: Record<string, unknown>,
  key: string,
  opts: { pattern?: RegExp; min?: number; max?: number } = {},
): string {
  const value = body[key]
  if (typeof value !== 'string') throw new AppError(400, 'VALIDATION_ERROR', '请求参数校验失败')
  if (opts.min && value.length < opts.min) throw new AppError(400, 'VALIDATION_ERROR', '请求参数校验失败')
  if (opts.max && value.length > opts.max) throw new AppError(400, 'VALIDATION_ERROR', '请求参数校验失败')
  if (opts.pattern && !opts.pattern.test(value)) throw new AppError(400, 'VALIDATION_ERROR', '请求参数校验失败')
  return value
}

export const PHONE_PATTERN = /^1[3-9]\d{9}$/
export const CODE_PATTERN = /^\d{6}$/
