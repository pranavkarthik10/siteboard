import { isAdmin } from '../../_lib/auth.js'
import { json } from '../../_lib/response.js'

export async function onRequestGet({ request, env }) {
  const admin = await isAdmin(request, env)
  return json({ admin })
}
