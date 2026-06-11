import { requireAdmin } from '../_lib/auth.js'
import { getBoard, putBoard } from '../_lib/kv.js'
import { error, json } from '../_lib/response.js'

function isValidSite(site) {
  return (
    site &&
    typeof site.id === 'string' &&
    typeof site.title === 'string' &&
    typeof site.url === 'string' &&
    Array.isArray(site.tags) &&
    typeof site.x === 'number' &&
    typeof site.y === 'number'
  )
}

export async function onRequestGet({ env }) {
  const board = await getBoard(env)
  return json(board)
}

export async function onRequestPut({ request, env }) {
  const auth = await requireAdmin(request, env)
  if (!auth.ok) return auth.response

  let body
  try {
    body = await request.json()
  } catch {
    return error('Invalid JSON body')
  }

  if (!Array.isArray(body.sites) || !body.sites.every(isValidSite)) {
    return error('Body must include a valid sites array')
  }

  const board = await putBoard(env, body.sites)
  return json(board)
}
