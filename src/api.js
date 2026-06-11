const fetchOptions = { credentials: 'include' }

async function parseJson(response) {
  const data = await response.json().catch(() => ({}))
  if (!response.ok) {
    throw new Error(data.error || `Request failed (${response.status})`)
  }
  return data
}

export async function fetchBoard() {
  const response = await fetch('/api/board', fetchOptions)
  return parseJson(response)
}

export async function saveBoard(sites) {
  const response = await fetch('/api/board', {
    method: 'PUT',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ sites }),
    ...fetchOptions,
  })
  return parseJson(response)
}

export async function checkAdmin() {
  const response = await fetch('/api/auth/me', fetchOptions)
  if (!response.ok) return { admin: false }
  return response.json()
}

export async function login(password) {
  const response = await fetch('/api/auth/login', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ password }),
    ...fetchOptions,
  })
  return parseJson(response)
}

export async function logout() {
  const response = await fetch('/api/auth/logout', {
    method: 'POST',
    ...fetchOptions,
  })
  return parseJson(response)
}
