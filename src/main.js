import { ExternalLink, Link, LocateFixed, Minus, Plus, Search, X } from 'lucide'
import './style.css'

const storageKey = 'siteboard.sites.v2'

const starterSites = [
  site('maggie-appleton', 'https://maggieappleton.com', -520, -250, [
    'essay',
    'visual',
    'personal',
  ]),
  site('brutalist-websites', 'https://brutalistwebsites.com', -120, 110, [
    'archive',
    'weird',
    'directory',
  ]),
  site('josh-collinsworth', 'https://joshcollinsworth.com', 360, -190, [
    'portfolio',
    'writing',
    'clean',
  ]),
  site('everest-pipkin', 'https://everest-pipkin.com', 760, 160, [
    'artist',
    'games',
    'personal',
  ]),
  site('cari-institute', 'https://cari.institute', -820, 310, [
    'archive',
    'culture',
    'reference',
  ]),
]

let sites = []
let filteredSites = []
let query = ''
let transform = { x: window.innerWidth / 2, y: window.innerHeight / 2, scale: 0.84 }
let dragState = null
let panState = null
let saveTimer = null

document.querySelector('#app').innerHTML = `
  <main class="shell">
    <section class="chrome" aria-label="Board controls">
      <form id="addForm" class="add-form">
        <span data-icon="link"></span>
        <input id="urlInput" name="url" required inputmode="url" placeholder="Paste a link..." autocomplete="off" />
        <button type="submit" aria-label="Add site">
          <span data-icon="plus"></span>
        </button>
      </form>

      <label class="search">
        <span data-icon="search"></span>
        <input id="searchInput" type="search" placeholder="Search or filter..." autocomplete="off" />
      </label>

      <div class="zoom">
        <button id="zoomOut" type="button" aria-label="Zoom out" title="Zoom out">
          <span data-icon="minus"></span>
        </button>
        <button id="resetView" type="button" aria-label="Recenter" title="Recenter">
          <span data-icon="locate"></span>
        </button>
        <button id="zoomIn" type="button" aria-label="Zoom in" title="Zoom in">
          <span data-icon="plus"></span>
        </button>
      </div>
    </section>

    <section id="canvas" class="canvas" aria-label="Infinite website canvas">
      <div id="world" class="world"></div>
      <div id="emptyState" class="empty-state" hidden>
        <p>No matches</p>
        <button id="clearSearch" type="button">Clear</button>
      </div>
    </section>

    <p id="status" class="status" role="status" aria-live="polite"></p>
  </main>
`

const icons = {
  external: ExternalLink,
  link: Link,
  locate: LocateFixed,
  minus: Minus,
  plus: Plus,
  search: Search,
  x: X,
}

document.querySelectorAll('[data-icon]').forEach((slot) => {
  if (icons[slot.dataset.icon]) slot.innerHTML = iconSvg(slot.dataset.icon)
})

const canvas = document.querySelector('#canvas')
const world = document.querySelector('#world')
const addForm = document.querySelector('#addForm')
const urlInput = document.querySelector('#urlInput')
const searchInput = document.querySelector('#searchInput')
const status = document.querySelector('#status')
const emptyState = document.querySelector('#emptyState')

init()

function init() {
  sites = loadSites()
  applyFilters()
  bindEvents()
  render()
}

function bindEvents() {
  addForm.addEventListener('submit', addSite)

  searchInput.addEventListener('input', (event) => {
    query = event.target.value.trim().toLowerCase()
    applyFilters()
    render()
  })

  document.querySelector('#zoomIn').addEventListener('click', () => zoomBy(1.14))
  document.querySelector('#zoomOut').addEventListener('click', () => zoomBy(0.86))
  document.querySelector('#resetView').addEventListener('click', resetView)
  document.querySelector('#clearSearch').addEventListener('click', () => {
    query = ''
    searchInput.value = ''
    applyFilters()
    render()
  })

  canvas.addEventListener('pointerdown', startPan)
  canvas.addEventListener('wheel', onWheel, { passive: false })
  window.addEventListener('pointermove', onPointerMove)
  window.addEventListener('pointerup', endPointer)
}

function render() {
  world.innerHTML = filteredSites.map(cardTemplate).join('')
  world.querySelectorAll('.site-card').forEach((card) => {
    card.addEventListener('pointerdown', startCardDrag)
    card.querySelector('img').addEventListener('error', () => {
      const site = sites.find((item) => item.id === card.dataset.id)
      if (!site) return
      site.imageIndex += 1
      if (site.imageIndex < imageCandidates(site.url).length) {
        card.querySelector('img').src = imageCandidates(site.url)[site.imageIndex]
        saveSites()
      } else {
        card.classList.add('image-missing')
      }
    })
  })
  emptyState.hidden = filteredSites.length > 0
  applyTransform()
}

function cardTemplate(item) {
  const image = imageCandidates(item.url)[item.imageIndex || 0]
  return `
    <article class="site-card" data-id="${item.id}" style="--x:${item.x}px;--y:${item.y}px">
      <a href="${item.url}" target="_blank" rel="noreferrer" aria-label="Open ${escapeHtml(
        item.title,
      )}">
        <img src="${image}" alt="Snapshot of ${escapeHtml(item.title)}" loading="lazy" />
        <span class="fallback">${escapeHtml(domainFor(item.url))}</span>
        <span class="label">
          <strong>${escapeHtml(item.title)}</strong>
          <small>${escapeHtml(item.tags.join(' / ') || domainFor(item.url))}</small>
        </span>
        <span class="open">${iconSvg('external')}</span>
      </a>
    </article>
  `
}

function applyFilters() {
  const terms = query.split(/\s+/).filter(Boolean)
  filteredSites = sites.filter((item) => {
    const haystack = [item.title, item.url, item.description, ...item.tags].join(' ').toLowerCase()
    return terms.every((term) => haystack.includes(term.replace(/^#/, '')))
  })
}

async function addSite(event) {
  event.preventDefault()
  const url = normalizeUrl(urlInput.value.trim())
  if (!url) return

  setStatus('Adding...')
  addForm.classList.add('is-loading')

  const metadata = await fetchMetadata(url)
  const created = {
    id: crypto.randomUUID(),
    title: metadata.title || domainFor(url),
    url,
    description: metadata.description || '',
    tags: metadata.tags,
    imageIndex: 0,
    x: Math.round((-transform.x + window.innerWidth / 2) / transform.scale - 170),
    y: Math.round((-transform.y + window.innerHeight / 2) / transform.scale - 110),
  }

  sites.push(created)
  saveSites()
  urlInput.value = ''
  applyFilters()
  render()
  addForm.classList.remove('is-loading')
  setStatus('Added')
}

async function fetchMetadata(url) {
  try {
    const endpoint = `https://api.microlink.io/?url=${encodeURIComponent(
      url,
    )}&screenshot=true&meta=false`
    const response = await fetch(endpoint)
    if (!response.ok) throw new Error('metadata unavailable')
    const payload = await response.json()
    const data = payload.data || {}
    return {
      title: data.title,
      description: data.description,
      tags: inferTags(url, data.title, data.description),
    }
  } catch {
    return {
      title: domainFor(url),
      description: '',
      tags: inferTags(url),
    }
  }
}

function startPan(event) {
  if (event.target.closest('.site-card, button, input, a')) return
  canvas.setPointerCapture(event.pointerId)
  panState = { x: event.clientX, y: event.clientY, startX: transform.x, startY: transform.y }
  canvas.classList.add('is-panning')
}

function startCardDrag(event) {
  const card = event.currentTarget
  const item = sites.find((siteItem) => siteItem.id === card.dataset.id)
  if (!item) return

  event.preventDefault()
  card.setPointerCapture(event.pointerId)
  dragState = {
    item,
    card,
    x: event.clientX,
    y: event.clientY,
    moved: false,
    startX: item.x,
    startY: item.y,
  }
  card.classList.add('is-dragging')
}

function onPointerMove(event) {
  if (dragState) {
    const dx = (event.clientX - dragState.x) / transform.scale
    const dy = (event.clientY - dragState.y) / transform.scale
    if (Math.abs(event.clientX - dragState.x) > 4 || Math.abs(event.clientY - dragState.y) > 4) {
      dragState.moved = true
    }
    dragState.item.x = Math.round(dragState.startX + dx)
    dragState.item.y = Math.round(dragState.startY + dy)
    dragState.card.style.setProperty('--x', `${dragState.item.x}px`)
    dragState.card.style.setProperty('--y', `${dragState.item.y}px`)
    queueSave()
    return
  }

  if (panState) {
    transform.x = panState.startX + event.clientX - panState.x
    transform.y = panState.startY + event.clientY - panState.y
    applyTransform()
  }
}

function endPointer() {
  if (dragState) {
    dragState.card.classList.remove('is-dragging')
    if (!dragState.moved) {
      window.open(dragState.item.url, '_blank', 'noopener,noreferrer')
    }
  }
  dragState = null
  panState = null
  canvas.classList.remove('is-panning')
}

function onWheel(event) {
  event.preventDefault()
  const previous = transform.scale
  const next = clamp(previous * (event.deltaY > 0 ? 0.92 : 1.08), 0.28, 1.7)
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
  transform.scale = clamp(transform.scale * amount, 0.28, 1.7)
  applyTransform()
}

function resetView() {
  transform = { x: window.innerWidth / 2, y: window.innerHeight / 2, scale: 0.84 }
  applyTransform()
}

function loadSites() {
  const saved = JSON.parse(localStorage.getItem(storageKey) || 'null')
  return saved || starterSites
}

function queueSave() {
  clearTimeout(saveTimer)
  saveTimer = setTimeout(saveSites, 160)
}

function saveSites() {
  localStorage.setItem(storageKey, JSON.stringify(sites))
}

function site(id, url, x, y, tags = []) {
  return {
    id,
    title: titleFromDomain(url),
    url,
    description: '',
    tags,
    imageIndex: 0,
    x,
    y,
  }
}

function imageCandidates(url) {
  const encoded = encodeURIComponent(url)
  return [
    `https://api.microlink.io/?url=${encoded}&screenshot=true&embed=screenshot.url`,
    `https://image.thum.io/get/width/1000/crop/700/noanimate/${url}`,
    `https://mini.s-shot.ru/1366x900/JPEG/1366/Z100/?${url}`,
  ]
}

function inferTags(url, title = '', description = '') {
  const text = `${url} ${title} ${description}`.toLowerCase()
  const tags = []
  if (text.includes('portfolio') || text.includes('studio')) tags.push('portfolio')
  if (text.includes('blog') || text.includes('writing') || text.includes('essay')) tags.push('writing')
  if (text.includes('art') || text.includes('design')) tags.push('design')
  if (text.includes('archive') || text.includes('library')) tags.push('archive')
  if (!tags.length) tags.push('personal')
  return [...new Set(tags)]
}

function titleFromDomain(url) {
  return domainFor(url)
    .split('.')[0]
    .split('-')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ')
}

function normalizeUrl(value) {
  if (!value) return ''
  return /^https?:\/\//i.test(value) ? value : `https://${value}`
}

function domainFor(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, '')
  } catch {
    return url
  }
}

function setStatus(message) {
  status.textContent = message
  window.clearTimeout(setStatus.timer)
  setStatus.timer = window.setTimeout(() => {
    status.textContent = ''
  }, 1800)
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
