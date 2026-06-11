const sessionCookie = 'siteboard_session'
const sessionDays = 30

function toBase64Url(bytes) {
  const binary = String.fromCharCode(...bytes)
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '')
}

function fromBase64Url(value) {
  const padded = value + '='.repeat((4 - (value.length % 4)) % 4)
  const binary = atob(padded.replace(/-/g, '+').replace(/_/g, '/'))
  return Uint8Array.from(binary, (char) => char.charCodeAt(0))
}

async function importHmacKey(secret) {
  return crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign', 'verify'],
  )
}

function safeEqual(a, b) {
  if (a.length !== b.length) return false
  let mismatch = 0
  for (let index = 0; index < a.length; index += 1) {
    mismatch |= a.charCodeAt(index) ^ b.charCodeAt(index)
  }
  return mismatch === 0
}

export async function verifyPassword(env, password) {
  if (!env.ADMIN_PASSWORD || typeof password !== 'string') return false
  return safeEqual(password, env.ADMIN_PASSWORD)
}

export async function createSessionToken(env) {
  const exp = Date.now() + sessionDays * 24 * 60 * 60 * 1000
  const payload = JSON.stringify({ exp })
  const key = await importHmacKey(env.SESSION_SECRET)
  const signature = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(payload))
  return `${toBase64Url(new TextEncoder().encode(payload))}.${toBase64Url(new Uint8Array(signature))}`
}

export async function verifySessionToken(env, token) {
  if (!token || !env.SESSION_SECRET) return false

  const [payloadPart, signaturePart] = token.split('.')
  if (!payloadPart || !signaturePart) return false

  try {
    const payloadBytes = fromBase64Url(payloadPart)
    const payload = new TextDecoder().decode(payloadBytes)
    const { exp } = JSON.parse(payload)
    if (!exp || Date.now() > exp) return false

    const key = await importHmacKey(env.SESSION_SECRET)
    const signature = fromBase64Url(signaturePart)
    const valid = await crypto.subtle.verify('HMAC', key, signature, payloadBytes)
    return valid
  } catch {
    return false
  }
}

function cookieFlags(request) {
  const secure = new URL(request.url).protocol === 'https:'
  return secure ? 'HttpOnly; Secure; SameSite=Strict' : 'HttpOnly; SameSite=Strict'
}

export function sessionCookieHeader(token, request) {
  const maxAge = sessionDays * 24 * 60 * 60
  return `${sessionCookie}=${token}; ${cookieFlags(request)}; Path=/; Max-Age=${maxAge}`
}

export function clearSessionCookieHeader(request) {
  return `${sessionCookie}=; ${cookieFlags(request)}; Path=/; Max-Age=0`
}

export function readSessionCookie(request) {
  const header = request.headers.get('cookie') || ''
  for (const part of header.split(';')) {
    const [name, ...rest] = part.trim().split('=')
    if (name === sessionCookie) return rest.join('=')
  }
  return null
}

export async function isAdmin(request, env) {
  const token = readSessionCookie(request)
  return verifySessionToken(env, token)
}

export async function requireAdmin(request, env) {
  const admin = await isAdmin(request, env)
  if (!admin) {
    return { ok: false, response: new Response(JSON.stringify({ error: 'Unauthorized' }), {
      status: 401,
      headers: { 'content-type': 'application/json; charset=utf-8' },
    }) }
  }
  return { ok: true }
}
