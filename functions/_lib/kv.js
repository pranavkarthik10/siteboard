import { starterSites } from './starter-sites.js'

const boardKey = 'board'

export async function getBoard(env) {
  const raw = await env.BOARD.get(boardKey)
  if (raw) return JSON.parse(raw)

  const seeded = {
    sites: starterSites,
    updatedAt: new Date().toISOString(),
  }
  await env.BOARD.put(boardKey, JSON.stringify(seeded))
  return seeded
}

export async function putBoard(env, sites) {
  const board = {
    sites,
    updatedAt: new Date().toISOString(),
  }
  await env.BOARD.put(boardKey, JSON.stringify(board))
  return board
}
