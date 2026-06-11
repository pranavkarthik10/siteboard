#!/usr/bin/env node

import { readFile } from 'node:fs/promises'

const [filePath, baseUrl = 'http://localhost:8788', password] = process.argv.slice(2)

if (!filePath || !password) {
  console.error('Usage: node scripts/import-board.mjs <sites.json> [baseUrl] <password>')
  console.error('')
  console.error('Export from browser console:')
  console.error("  copy(localStorage.getItem('siteboard.sites.v2'))")
  process.exit(1)
}

const raw = await readFile(filePath, 'utf8')
let sites

try {
  sites = JSON.parse(raw)
} catch {
  console.error('Could not parse JSON file')
  process.exit(1)
}

if (!Array.isArray(sites)) {
  console.error('Expected a JSON array of sites')
  process.exit(1)
}

const loginResponse = await fetch(`${baseUrl}/api/auth/login`, {
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ password }),
})

if (!loginResponse.ok) {
  console.error('Login failed:', await loginResponse.text())
  process.exit(1)
}

const cookie = loginResponse.headers.get('set-cookie')?.split(';')[0]
if (!cookie) {
  console.error('Login succeeded but no session cookie was returned')
  process.exit(1)
}

const saveResponse = await fetch(`${baseUrl}/api/board`, {
  method: 'PUT',
  headers: {
    'content-type': 'application/json',
    cookie,
  },
  body: JSON.stringify({ sites }),
})

if (!saveResponse.ok) {
  console.error('Import failed:', await saveResponse.text())
  process.exit(1)
}

const board = await saveResponse.json()
console.log(`Imported ${board.sites.length} sites to ${baseUrl}`)
