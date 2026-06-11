import { clearSessionCookieHeader, requireAdmin } from '../../_lib/auth.js'
import { json } from '../../_lib/response.js'

export async function onRequestPost({ request, env }) {
  const auth = await requireAdmin(request, env)
  if (!auth.ok) return auth.response

  return json(
    { admin: false },
    200,
    { 'set-cookie': clearSessionCookieHeader(request) },
  )
}
