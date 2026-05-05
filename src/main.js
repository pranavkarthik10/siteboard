import { createClient } from '@supabase/supabase-js'
import {
  ExternalLink,
  Filter,
  LocateFixed,
  Minus,
  Move,
  Plus,
  Search,
  X,
} from 'lucide'
import './style.css'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY
const supabase =
  supabaseUrl && supabaseKey ? createClient(supabaseUrl, supabaseKey) : null

const storageKey = 'siteboard.localSites.v1'
const positionKey = 'siteboard.localPositions.v1'

const starterSites = [
  {
    id: 'maggie-appleton',
    title: 'Maggie Appleton',
    url: 'https://maggieappleton.com',
    description: 'Visual essays, anthropology, programming, and illustrated notes.',
    tags: ['essay', 'visual', 'personal'],
    image:
      'https://image.thum.io/get/width/900/crop/700/noanimate/https://maggieappleton.com',
    x: -500,
    y: -220,
  },
  {
    id: 'brutalist-websites',
    title: 'Brutalist Websites',
    url: 'https://brutalistwebsites.com',
    description: 'A long-running index of raw, awkward, deeply specific web design.',
    tags: ['archive', 'weird', 'directory'],
    image:
      'https://image.thum.io/get/width/900/crop/700/noanimate/https://brutalistwebsites.com',
    x: -120,
    y: 90,
  },
  {
    id: 'josh-collinsworth',
    title: 'Josh Collinsworth',
    url: 'https://joshcollinsworth.com',
    description: 'A tidy personal site with writing, projects, and thoughtful craft.',
    tags: ['portfolio', 'writing', 'clean'],
    image:
      'https://image.thum.io/get/width/900/crop/700/noanimate/https://joshcollinsworth.com',
    x: 330,
    y: -170,
  },
  {
    id: 'everest-pipkin',
    title: 'Everest Pipkin',
    url: 'https://everest-pipkin.com',
    description: 'Art, games, tools, and a sprawling handmade web presence.',
    tags: ['artist', 'games', 'personal'],
    image:
      'https://image.thum.io/get/width/900/crop/700/noanimate/https://everest-pipkin.com',
    x: 720,
    y: 180,
  },
  {
    id: 'cari-institute',
    title: 'CARI Institute',
    url: 'https://cari.institute',
    description: 'A visual culture archive with a strong taxonomy and mood.',
    tags: ['archive', 'culture', 'reference'],
    image:
      'https://image.thum.io/get/width/900/crop/700/noanimate/https://cari.institute',
    x: -760,
    y: 260,
  },
]

let sites = []
let filteredSites = []
let selectedTags = new Set()
let query = ''
let transform = { x: window.innerWidth / 2, y: window.innerHeight / 2, scale: 0.86 }
let dragState = null
let panState = null
let saveTimer = null

document.querySelector('#app').innerHTML = `
  <main class="shell">
    <section class="topbar" aria-label="Board controls">
      <div class="brand">
        <span class="brand-mark"></span>
        <div>
          <p>Siteboard</p>
          <span id="syncStatus">Local demo mode</span>
        </div>
      </div>

      <label class="search">
        <span data-icon="search"></span>
        <input id="searchInput" type="search" placeholder="Search titles, tags, notes..." autocomplete="off" />
      </label>

      <div class="toolbar">
        <button id="zoomOut" class="icon-button" type="button" aria-label="Zoom out" title="Zoom out">
          <span data-icon="minus"></span>
        </button>
        <button id="resetView" class="icon-button" type="button" aria-label="Recenter" title="Recenter">
          <span data-icon="locate"></span>
        </button>
        <button id="zoomIn" class="icon-button" type="button" aria-label="Zoom in" title="Zoom in">
          <span data-icon="plus"></span>
        </button>
        <button id="addOpen" class="add-button" type="button">
          <span data-icon="plus"></span>
          Add site
        </button>
      </div>
    </section>

    <aside class="filters" aria-label="Tags">
      <div class="filters-title">
        <span data-icon="filter"></span>
        <span>Tags</span>
      </div>
      <div id="tagList" class="tag-list"></div>
    </aside>

    <section id="canvas" class="canvas" aria-label="Infinite website canvas">
      <div class="grid-layer"></div>
      <div id="world" class="world"></div>
      <div id="emptyState" class="empty-state" hidden>
        <p>No sites match that filter.</p>
        <button id="clearFilters" type="button">Clear filters</button>
      </div>
    </section>

    <div class="hint">
      <span data-icon="move"></span>
      Drag the board, scroll to zoom, drag cards to arrange.
    </div>

    <section id="drawer" class="drawer" aria-label="Add a site" aria-hidden="true">
      <div class="drawer-panel">
        <div class="drawer-head">
          <div>
            <p>Add a site</p>
            <span>Saved locally now, synced when Supabase is configured.</span>
          </div>
          <button id="addClose" class="icon-button" type="button" aria-label="Close add form">
            <span data-icon="x"></span>
          </button>
        </div>

        <form id="siteForm" class="site-form">
          <label>
            Title
            <input name="title" required placeholder="Lena's digital garden" />
          </label>
          <label>
            URL
            <input name="url" required inputmode="url" placeholder="example.com or https://example.com" />
          </label>
          <label>
            Snapshot image
            <input name="image" type="url" placeholder="Leave blank to auto-generate a thumbnail URL" />
          </label>
          <label>
            Tags
            <input name="tags" placeholder="portfolio, playful, type" />
          </label>
          <label>
            Notes
            <textarea name="description" rows="4" placeholder="What makes this worth saving?"></textarea>
          </label>
          <button class="submit-button" type="submit">Place on canvas</button>
        </form>
      </div>
    </section>
  </main>
`

const icons = {
  search: Search,
  plus: Plus,
  minus: Minus,
  locate: LocateFixed,
  filter: Filter,
  move: Move,
  x: X,
  external: ExternalLink,
}

document.querySelectorAll('[data-icon]').forEach((slot) => {
  if (icons[slot.dataset.icon]) slot.innerHTML = iconSvg(slot.dataset.icon)
})

const canvas = document.querySelector('#canvas')
const world = document.querySelector('#world')
const syncStatus = document.querySelector('#syncStatus')
const searchInput = document.querySelector('#searchInput')
const tagList = document.querySelector('#tagList')
const emptyState = document.querySelector('#emptyState')
const drawer = document.querySelector('#drawer')
const siteForm = document.querySelector('#siteForm')

init()

async function init() {
  sites = await loadSites()
  applyFilters()
  bindEvents()
  render()
}

async function loadSites() {
  if (!supabase) {
    syncStatus.textContent = 'Local demo mode'
    return mergeLocalPositions(loadLocalSites())
  }

  const { data, error } = await supabase
    .from('sites')
    .select('*')
    .order('created_at', { ascending: true })

  if (error) {
    syncStatus.textContent = 'Supabase unavailable'
    return mergeLocalPositions(loadLocalSites())
  }

  syncStatus.textContent = 'Synced with Supabase'
  return data.map(fromSupabase)
}

function loadLocalSites() {
  const saved = JSON.parse(localStorage.getItem(storageKey) || '[]')
  return [...starterSites, ...saved]
}

function mergeLocalPositions(items) {
  const positions = JSON.parse(localStorage.getItem(positionKey) || '{}')
  return items.map((site) => ({ ...site, ...(positions[site.id] || {}) }))
}

function bindEvents() {
  searchInput.addEventListener('input', (event) => {
    query = event.target.value.trim().toLowerCase()
    applyFilters()
    render()
  })

  document.querySelector('#addOpen').addEventListener('click', openDrawer)
  document.querySelector('#addClose').addEventListener('click', closeDrawer)
  drawer.addEventListener('click', (event) => {
    if (event.target === drawer) closeDrawer()
  })

  document.querySelector('#zoomIn').addEventListener('click', () => zoomBy(1.14))
  document.querySelector('#zoomOut').addEventListener('click', () => zoomBy(0.86))
  document.querySelector('#resetView').addEventListener('click', resetView)
  document.querySelector('#clearFilters').addEventListener('click', () => {
    selectedTags.clear()
    query = ''
    searchInput.value = ''
    applyFilters()
    render()
  })

  canvas.addEventListener('pointerdown', startPan)
  window.addEventListener('pointermove', onPointerMove)
  window.addEventListener('pointerup', endPointer)
  canvas.addEventListener('wheel', onWheel, { passive: false })
  siteForm.addEventListener('submit', addSite)
  window.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') closeDrawer()
  })
}

function render() {
  world.innerHTML = filteredSites.map(cardTemplate).join('')
  world.querySelectorAll('.site-card').forEach((card) => {
    card.addEventListener('pointerdown', startCardDrag)
    card.querySelector('img').addEventListener('error', () => {
      card.classList.add('image-missing')
    })
  })
  renderTags()
  emptyState.hidden = filteredSites.length > 0
  applyTransform()
}

function cardTemplate(site) {
  const tags = site.tags.map((tag) => `<span>${escapeHtml(tag)}</span>`).join('')
  return `
    <article class="site-card" data-id="${site.id}" style="--x:${site.x}px;--y:${site.y}px">
      <a class="shot" href="${site.url}" target="_blank" rel="noreferrer" aria-label="Open ${escapeHtml(
        site.title,
      )}">
        <img src="${site.image}" alt="Snapshot of ${escapeHtml(site.title)}" loading="lazy" />
        <div class="fallback-shot">${escapeHtml(domainFor(site.url))}</div>
      </a>
      <div class="card-body">
        <div class="card-title">
          <h2>${escapeHtml(site.title)}</h2>
          <a href="${site.url}" target="_blank" rel="noreferrer" aria-label="Open ${escapeHtml(
            site.title,
          )}">
            ${iconSvg('external')}
          </a>
        </div>
        <p>${escapeHtml(site.description || 'Saved for later inspection.')}</p>
        <div class="card-tags">${tags}</div>
      </div>
    </article>
  `
}

function renderTags() {
  const allTags = [...new Set(sites.flatMap((site) => site.tags))].sort()
  tagList.innerHTML = allTags
    .map(
      (tag) =>
        `<button class="${selectedTags.has(tag) ? 'active' : ''}" type="button" data-tag="${tag}">${tag}</button>`,
    )
    .join('')

  tagList.querySelectorAll('button').forEach((button) => {
    button.addEventListener('click', () => {
      const tag = button.dataset.tag
      if (selectedTags.has(tag)) selectedTags.delete(tag)
      else selectedTags.add(tag)
      applyFilters()
      render()
    })
  })
}

function applyFilters() {
  filteredSites = sites.filter((site) => {
    const haystack = [site.title, site.url, site.description, ...site.tags].join(' ').toLowerCase()
    const matchesQuery = !query || haystack.includes(query)
    const matchesTags = !selectedTags.size || [...selectedTags].every((tag) => site.tags.includes(tag))
    return matchesQuery && matchesTags
  })
}

function startPan(event) {
  if (event.target.closest('.site-card, button, input, textarea, a')) return
  canvas.setPointerCapture(event.pointerId)
  panState = { x: event.clientX, y: event.clientY, startX: transform.x, startY: transform.y }
  canvas.classList.add('is-panning')
}

function startCardDrag(event) {
  if (event.target.closest('a')) return
  const card = event.currentTarget
  const site = sites.find((item) => item.id === card.dataset.id)
  if (!site) return

  card.setPointerCapture(event.pointerId)
  dragState = {
    site,
    card,
    x: event.clientX,
    y: event.clientY,
    startX: site.x,
    startY: site.y,
  }
  card.classList.add('is-dragging')
}

function onPointerMove(event) {
  if (dragState) {
    const dx = (event.clientX - dragState.x) / transform.scale
    const dy = (event.clientY - dragState.y) / transform.scale
    dragState.site.x = Math.round(dragState.startX + dx)
    dragState.site.y = Math.round(dragState.startY + dy)
    dragState.card.style.setProperty('--x', `${dragState.site.x}px`)
    dragState.card.style.setProperty('--y', `${dragState.site.y}px`)
    queuePositionSave(dragState.site)
    return
  }

  if (panState) {
    transform.x = panState.startX + event.clientX - panState.x
    transform.y = panState.startY + event.clientY - panState.y
    applyTransform()
  }
}

function endPointer() {
  if (dragState) dragState.card.classList.remove('is-dragging')
  dragState = null
  panState = null
  canvas.classList.remove('is-panning')
}

function onWheel(event) {
  event.preventDefault()
  const previous = transform.scale
  const next = clamp(previous * (event.deltaY > 0 ? 0.92 : 1.08), 0.35, 1.8)
  const rect = canvas.getBoundingClientRect()
  const mx = event.clientX - rect.left
  const my = event.clientY - rect.top
  const worldX = (mx - transform.x) / previous
  const worldY = (my - transform.y) / previous
  transform.scale = next
  transform.x = mx - worldX * next
  transform.y = my - worldY * next
  applyTransform()
}

function applyTransform() {
  world.style.transform = `translate3d(${transform.x}px, ${transform.y}px, 0) scale(${transform.scale})`
}

function zoomBy(amount) {
  transform.scale = clamp(transform.scale * amount, 0.35, 1.8)
  applyTransform()
}

function resetView() {
  transform = { x: window.innerWidth / 2, y: window.innerHeight / 2, scale: 0.86 }
  applyTransform()
}

async function addSite(event) {
  event.preventDefault()
  const form = new FormData(siteForm)
  const title = form.get('title').trim()
  const url = normalizeUrl(form.get('url').trim())
  const image = form.get('image').trim() || screenshotUrl(url)
  const created = {
    id: crypto.randomUUID(),
    title,
    url,
    image,
    description: form.get('description').trim(),
    tags: form
      .get('tags')
      .split(',')
      .map((tag) => tag.trim().toLowerCase())
      .filter(Boolean),
    x: Math.round((-transform.x + window.innerWidth / 2) / transform.scale - 150),
    y: Math.round((-transform.y + window.innerHeight / 2) / transform.scale - 190),
  }

  if (supabase) {
    const { data, error } = await supabase.from('sites').insert(toSupabase(created)).select().single()
    if (!error && data) {
      sites.push(fromSupabase(data))
    } else {
      sites.push(created)
      saveLocalSite(created)
      syncStatus.textContent = 'Saved locally after sync error'
    }
  } else {
    sites.push(created)
    saveLocalSite(created)
  }

  siteForm.reset()
  closeDrawer()
  applyFilters()
  render()
}

function queuePositionSave(site) {
  clearTimeout(saveTimer)
  saveTimer = setTimeout(() => savePosition(site), 220)
}

async function savePosition(site) {
  if (supabase) {
    await supabase.from('sites').update({ x: site.x, y: site.y }).eq('id', site.id)
    return
  }

  const positions = JSON.parse(localStorage.getItem(positionKey) || '{}')
  positions[site.id] = { x: site.x, y: site.y }
  localStorage.setItem(positionKey, JSON.stringify(positions))
}

function saveLocalSite(site) {
  const saved = JSON.parse(localStorage.getItem(storageKey) || '[]')
  saved.push(site)
  localStorage.setItem(storageKey, JSON.stringify(saved))
}

function openDrawer() {
  drawer.setAttribute('aria-hidden', 'false')
  drawer.querySelector('input').focus()
}

function closeDrawer() {
  drawer.setAttribute('aria-hidden', 'true')
}

function toSupabase(site) {
  return {
    id: site.id,
    title: site.title,
    url: site.url,
    image: site.image,
    description: site.description,
    tags: site.tags,
    x: site.x,
    y: site.y,
  }
}

function fromSupabase(row) {
  return {
    id: row.id,
    title: row.title,
    url: row.url,
    image: row.image || screenshotUrl(row.url),
    description: row.description || '',
    tags: row.tags || [],
    x: row.x || 0,
    y: row.y || 0,
  }
}

function normalizeUrl(value) {
  return /^https?:\/\//i.test(value) ? value : `https://${value}`
}

function screenshotUrl(url) {
  return `https://image.thum.io/get/width/900/crop/700/noanimate/${url}`
}

function domainFor(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, '')
  } catch {
    return url
  }
}

function escapeHtml(value) {
  return String(value).replace(
    /[&<>"']/g,
    (char) =>
      ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#039;',
      })[char],
  )
}

function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max)
}

function iconSvg(name) {
  const nodes = icons[name] || []
  return `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round">${nodes
    .map(([tag, attrs]) => {
      const attrString = Object.entries(attrs)
        .map(([key, value]) => `${key}="${escapeHtml(value)}"`)
        .join(' ')
      return `<${tag} ${attrString}></${tag}>`
    })
    .join('')}</svg>`
}
