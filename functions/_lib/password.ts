import { hmacSha256Bytes, randomHex, sameText, toHex } from './crypto'

const ITERATIONS = 10_000
const PREFIX = 'pbkdf2-sha256'

async function derive(pepper: string, password: string, salt: string, iterations: number): Promise<string> {
  // Workers 免费档每次调用只有 10ms CPU，纯 PBKDF2 迭代数压不到足够高，
  // 先用服务端 pepper 做一遍 HMAC，让库被拖走也无法直接离线跑字典。
  const stretched = await hmacSha256Bytes(pepper, password)
  const key = await crypto.subtle.importKey('raw', stretched, 'PBKDF2', false, ['deriveBits'])
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: new TextEncoder().encode(salt), iterations, hash: 'SHA-256' }, key, 256)
  return toHex(bits)
}

export async function hashPassword(pepper: string, password: string): Promise<string> {
  const salt = randomHex(16)
  return `${PREFIX}$${ITERATIONS}$${salt}$${await derive(pepper, password, salt, ITERATIONS)}`
}

export async function verifyPassword(pepper: string, stored: string, password: string): Promise<boolean> {
  const [scheme, iterations, salt, hash] = stored.split('$')
  if (scheme !== PREFIX) return false
  const count = Number(iterations)
  if (!Number.isInteger(count) || count < 1 || !salt || !hash) return false
  return sameText(hash, await derive(pepper, password, salt, count))
}
