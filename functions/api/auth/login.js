import {
  createSessionToken,
  sessionCookieHeader,
  verifyPassword,
} from '../../_lib/auth.js'
import { error, json } from '../../_lib/response.js'

const loginAttemptsKey = (ip) => `login_attempts:${ip}`
const maxAttempts = 8
const lockoutSeconds = 900

async function isRateLimited(env, ip) {
  const raw = await env.BOARD.get(loginAttemptsKey(ip))
  if (!raw) return false
  const { count, expiresAt } = JSON.parse(raw)
  if (Date.now() > expiresAt) {
    await env.BOARD.delete(loginAttemptsKey(ip))
    return false
  }
  return count >= maxAttempts
}

async function recordFailedAttempt(env, ip) {
  const key = loginAttemptsKey(ip)
  const raw = await env.BOARD.get(key)
  const now = Date.now()
  let count = 1
  if (raw) {
    const parsed = JSON.parse(raw)
    if (parsed.expiresAt > now) count = parsed.count + 1
  }
  await env.BOARD.put(
    key,
    JSON.stringify({ count, expiresAt: now + lockoutSeconds * 1000 }),
    { expirationTtl: lockoutSeconds },
  )
}

async function clearFailedAttempts(env, ip) {
  await env.BOARD.delete(loginAttemptsKey(ip))
}

export async function onRequestPost({ request, env }) {
  const ip = request.headers.get('cf-connecting-ip') || 'unknown'

  if (await isRateLimited(env, ip)) {
    return error('Too many login attempts. Try again later.', 429)
  }

  let body
  try {
    body = await request.json()
  } catch {
    return error('Invalid JSON body')
  }

  const password = body?.password
  if (typeof password !== 'string' || !password) {
    return error('Password is required')
  }

  const valid = await verifyPassword(env, password)
  if (!valid) {
    await recordFailedAttempt(env, ip)
    return error('Invalid password', 401)
  }

  await clearFailedAttempts(env, ip)
  const token = await createSessionToken(env)
  return json(
    { admin: true },
    200,
    { 'set-cookie': sessionCookieHeader(token, request) },
  )
}
