import {
  ArrowLeft,
  ArrowRight,
  Columns2,
  ExternalLink,
  Grid2X2,
  LayoutList,
  Link,
  Lock,
  LocateFixed,
  LogOut,
  Maximize2,
  Minus,
  Pencil,
  Plus,
  Search,
  Trash2,
  Unlock,
  X,
} from 'lucide'
import { checkAdmin, fetchBoard, login, logout, saveBoard } from './api.js'
import './style.css'

const legacyStorageKey = 'siteboard.sites.v2'
const lockKey = 'siteboard.canvasLocked.v1'

let sites = []
let filteredSites = []
let query = ''
let transform = { x: window.innerWidth / 2, y: window.innerHeight / 2, scale: 0.84 }
let viewMode = 'canvas'
let activeIndex = 0
let canvasLocked = JSON.parse(localStorage.getItem(lockKey) || 'true')
let dragState = null
let panState = null
let saveTimer = null
let editingId = null
let selectedAddTags = new Set()
let isAdmin = false
let loadError = false
let isSaving = false

document.querySelector('#app').innerHTML = `
  <main class="shell">
    <section class="chrome" aria-label="Board controls">
      <form id="addForm" class="add-form">
        <span data-icon="link"></span>
        <input id="urlInput" name="url" required inputmode="url" placeholder="Paste a link..." autocomplete="off" />
        <button type="submit" aria-label="Add site">
          <span data-icon="plus"></span>
        </button>
        <div id="tagDropdown" class="tag-dropdown" aria-hidden="true">
          <button id="tagMenuButton" class="tag-menu-button" type="button" aria-expanded="false">
            <span id="tagMenuLabel">Choose tags</span>
            <span data-icon="plus"></span>
          </button>
          <div id="tagMenu" class="tag-menu" hidden>
            <div id="addTagList" class="add-tag-list"></div>
            <label class="custom-tag">
              <input id="customTagInput" placeholder="Custom tag..." autocomplete="off" />
              <button id="customTagAdd" type="button" aria-label="Add custom tag">
                <span data-icon="plus"></span>
              </button>
            </label>
          </div>
        </div>
      </form>

      <label class="search">
        <span data-icon="search"></span>
        <input id="searchInput" type="search" placeholder="Search or filter..." autocomplete="off" />
      </label>

      <div class="zoom">
        <button id="lockCanvas" type="button" aria-label="Lock canvas grid" title="Lock canvas grid">
          <span data-lock-icon></span>
        </button>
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

      <div class="views" aria-label="View mode">
        <button class="active" type="button" data-view="canvas" aria-label="Canvas view" title="Canvas">
          <span data-icon="grid"></span>
        </button>
        <button type="button" data-view="compact" aria-label="Compact list" title="Compact list">
          <span data-icon="list"></span>
        </button>
        <button type="button" data-view="collection" aria-label="Collection view" title="Collection">
          <span data-icon="columns"></span>
        </button>
        <button type="button" data-view="focus" aria-label="Fullscreen view" title="Fullscreen">
          <span data-icon="maximize"></span>
        </button>
      </div>

      <div class="admin-controls" aria-label="Admin controls">
        <button id="importLocal" type="button" class="admin-button" hidden aria-label="Import local board" title="Import from this browser">
          Import
        </button>
        <button id="adminLogin" type="button" class="admin-button" aria-label="Admin login" title="Admin login">
          <span data-icon="lock"></span>
        </button>
        <button id="adminLogout" type="button" class="admin-button" hidden aria-label="Log out" title="Log out">
          <span data-icon="logOut"></span>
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

    <section id="compactView" class="list-view" aria-label="Compact website list" hidden></section>
    <section id="collectionView" class="collection-view" aria-label="Website collection" hidden></section>
    <section id="focusView" class="focus-view" aria-label="Fullscreen website view" hidden></section>

    <div id="deleteZone" class="delete-zone" aria-hidden="true" hidden>
      <div>
        <span data-icon="trash"></span>
        <strong>Drop to delete</strong>
        <small>Release the card anywhere in this zone</small>
      </div>
    </div>

    <section id="loadError" class="load-error" hidden>
      <div>
        <p>Could not load the board.</p>
        <button id="retryLoad" type="button">Retry</button>
      </div>
    </section>

    <section id="loginModal" class="modal" aria-hidden="true" aria-label="Admin login" hidden>
      <form id="loginForm" class="modal-panel login-panel">
        <div class="modal-head">
          <p>Admin login</p>
          <button id="loginClose" type="button" aria-label="Close login">
            <span data-icon="x"></span>
          </button>
        </div>
        <label>
          Password
          <input id="loginPassword" name="password" type="password" required autocomplete="current-password" />
        </label>
        <div class="modal-actions">
          <button class="save-button" type="submit">Log in</button>
        </div>
      </form>
    </section>

    <section id="editModal" class="modal" aria-hidden="true" aria-label="Edit site" hidden>
      <form id="editForm" class="modal-panel">
        <div class="modal-head">
          <p>Edit site</p>
          <button id="editClose" type="button" aria-label="Close editor">
            <span data-icon="x"></span>
          </button>
        </div>

        <label>
          Title
          <input name="title" required />
        </label>
        <label>
          URL
          <input name="url" required inputmode="url" />
        </label>
        <label>
          Tags
          <input name="tags" placeholder="portfolio, writing, clean" />
        </label>
        <label>
          Notes
          <input name="description" placeholder="Optional note" />
        </label>
        <div class="modal-actions">
          <button id="editDelete" class="danger-button" type="button">Delete</button>
          <button class="save-button" type="submit">Save changes</button>
        </div>
      </form>
    </section>

    <p id="status" class="status" role="status" aria-live="polite"></p>
  </main>
`

const icons = {
  arrowLeft: ArrowLeft,
  arrowRight: ArrowRight,
  columns: Columns2,
  external: ExternalLink,
  grid: Grid2X2,
  link: Link,
  list: LayoutList,
  lock: Lock,
  locate: LocateFixed,
  maximize: Maximize2,
  minus: Minus,
  pencil: Pencil,
  plus: Plus,
  search: Search,
  trash: Trash2,
  unlock: Unlock,
  logOut: LogOut,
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
const tagDropdown = document.querySelector('#tagDropdown')
const tagMenuButton = document.querySelector('#tagMenuButton')
const tagMenu = document.querySelector('#tagMenu')
const tagMenuLabel = document.querySelector('#tagMenuLabel')
const addTagList = document.querySelector('#addTagList')
const customTagInput = document.querySelector('#customTagInput')
const deleteZone = document.querySelector('#deleteZone')
const editModal = document.querySelector('#editModal')
const editForm = document.querySelector('#editForm')
const compactView = document.querySelector('#compactView')
const collectionView = document.querySelector('#collectionView')
const focusView = document.querySelector('#focusView')
const loadErrorPanel = document.querySelector('#loadError')
const loginModal = document.querySelector('#loginModal')
const loginForm = document.querySelector('#loginForm')
const importLocalButton = document.querySelector('#importLocal')

init()

async function init() {
  bindEvents()
  await refreshSession()
  await loadBoard()
}

async function refreshSession() {
  try {
    const session = await checkAdmin()
    isAdmin = Boolean(session.admin)
  } catch {
    isAdmin = false
  }
}

async function loadBoard() {
  loadError = false
  try {
    const board = await fetchBoard()
    sites = board.sites || []
    applyFilters()
    render()
  } catch {
    loadError = true
    sites = []
    applyFilters()
    render()
    setStatus('Could not load board')
  }
}

function bindEvents() {
  addForm.addEventListener('submit', addSite)
  urlInput.addEventListener('input', updateTagDropdown)
  urlInput.addEventListener('focus', updateTagDropdown)
  tagMenuButton.addEventListener('click', () => {
    const expanded = tagMenuButton.getAttribute('aria-expanded') === 'true'
    tagMenuButton.setAttribute('aria-expanded', String(!expanded))
    tagMenu.hidden = expanded
  })
  customTagInput.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') {
      event.preventDefault()
      addCustomTag()
    }
  })
  document.querySelector('#customTagAdd').addEventListener('click', addCustomTag)

  searchInput.addEventListener('input', (event) => {
    query = event.target.value.trim().toLowerCase()
    applyFilters()
    render()
  })
  searchInput.addEventListener('blur', () => {
    if (!urlInput.matches(':focus')) document.querySelector('.shell').classList.remove('show-chrome')
  })

  document.querySelector('#zoomIn').addEventListener('click', () => zoomBy(1.14))
  document.querySelector('#zoomOut').addEventListener('click', () => zoomBy(0.86))
  document.querySelector('#resetView').addEventListener('click', resetView)
  document.querySelector('#lockCanvas').addEventListener('click', toggleCanvasLock)
  document.querySelectorAll('[data-view]').forEach((button) => {
    button.addEventListener('click', () => setViewMode(button.dataset.view))
  })
  document.querySelector('#clearSearch').addEventListener('click', () => {
    query = ''
    searchInput.value = ''
    applyFilters()
    render()
  })
  document.querySelector('#editClose').addEventListener('click', closeEditModal)
  document.querySelector('#editDelete').addEventListener('click', deleteEditingSite)
  editModal.addEventListener('click', (event) => {
    if (event.target === editModal) closeEditModal()
  })
  editForm.addEventListener('submit', saveEdit)
  document.querySelector('#retryLoad').addEventListener('click', loadBoard)
  document.querySelector('#adminLogin').addEventListener('click', openLoginModal)
  document.querySelector('#adminLogout').addEventListener('click', adminLogout)
  document.querySelector('#loginClose').addEventListener('click', closeLoginModal)
  loginForm.addEventListener('submit', submitLogin)
  importLocalButton.addEventListener('click', importFromLocalStorage)
  loginModal.addEventListener('click', (event) => {
    if (event.target === loginModal) closeLoginModal()
  })

  canvas.addEventListener('pointerdown', startPan)
  canvas.addEventListener('wheel', onWheel, { passive: false })
  window.addEventListener('pointermove', onPointerMove)
  window.addEventListener('pointerup', endPointer)
  window.addEventListener('keydown', (event) => {
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
      event.preventDefault()
      setViewMode(viewMode === 'focus' ? 'canvas' : viewMode)
      document.querySelector('.shell').classList.add('show-chrome')
      searchInput.focus()
      searchInput.select()
    }
    if (event.key === 'Escape') {
      closeEditModal()
      closeLoginModal()
    }
    if (viewMode === 'focus' && event.key === 'ArrowRight') {
      setActiveIndex(activeIndex + 1)
    }
    if (viewMode === 'focus' && event.key === 'ArrowLeft') {
      setActiveIndex(activeIndex - 1)
    }
  })
}

function render() {
  const shell = document.querySelector('.shell')
  shell.dataset.view = viewMode
  shell.classList.toggle('is-locked', canvasLocked)
  shell.classList.toggle('is-admin', isAdmin)
  shell.classList.toggle('is-readonly', !isAdmin)
  loadErrorPanel.hidden = !loadError
  document.querySelector('#adminLogin').hidden = isAdmin
  document.querySelector('#adminLogout').hidden = !isAdmin
  importLocalButton.hidden = !isAdmin || !hasLegacyLocalBoard()
  document.querySelector('[data-lock-icon]').innerHTML = iconSvg(canvasLocked ? 'lock' : 'unlock')
  document.querySelector('#lockCanvas').setAttribute(
    'aria-label',
    canvasLocked ? 'Unlock freeform canvas' : 'Lock canvas grid',
  )
  document.querySelector('#lockCanvas').title = canvasLocked ? 'Unlock freeform canvas' : 'Lock canvas grid'
  document.querySelectorAll('[data-view]').forEach((button) => {
    button.classList.toggle('active', button.dataset.view === viewMode)
  })
  renderAddTags()
  canvas.hidden = viewMode !== 'canvas'
  compactView.hidden = viewMode !== 'compact'
  collectionView.hidden = viewMode !== 'collection'
  focusView.hidden = viewMode !== 'focus'

  world.innerHTML = filteredSites.map(cardTemplate).join('')
  world.querySelectorAll('.site-card').forEach((card) => {
    card.addEventListener('pointerdown', startCardDrag)
    const editButton = card.querySelector('.edit')
    if (editButton) {
      editButton.addEventListener('click', (event) => {
        event.preventDefault()
        event.stopPropagation()
        openEditModal(card.dataset.id)
      })
    }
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
  compactView.innerHTML = viewMode === 'compact' ? filteredSites.map(compactTemplate).join('') : ''
  collectionView.innerHTML =
    viewMode === 'collection' ? filteredSites.map(collectionTemplate).join('') : ''
  focusView.innerHTML = viewMode === 'focus' ? focusTemplate() : ''

  document.querySelectorAll('[data-edit]').forEach((button) => {
    button.addEventListener('click', () => openEditModal(button.dataset.edit))
  })
  document.querySelectorAll('[data-focus]').forEach((button) => {
    button.addEventListener('click', () => {
      activeIndex = filteredSites.findIndex((item) => item.id === button.dataset.focus)
      setViewMode('focus')
    })
  })
  document.querySelectorAll('[data-step]').forEach((button) => {
    button.addEventListener('click', () => setActiveIndex(activeIndex + Number(button.dataset.step)))
  })

  emptyState.hidden = filteredSites.length > 0
  applyTransform()
}

function cardTemplate(item) {
  const image = imageCandidates(item.url)[item.imageIndex || 0]
  const position = canvasLocked ? lockedPositionFor(item) : item
  return `
    <article class="site-card" data-id="${item.id}" style="--x:${position.x}px;--y:${position.y}px">
      <div class="card-shot" aria-label="Open ${escapeHtml(item.title)}">
        <img src="${image}" alt="Snapshot of ${escapeHtml(item.title)}" loading="lazy" />
        <span class="fallback">${escapeHtml(domainFor(item.url))}</span>
        <span class="label">
          <strong>${escapeHtml(item.title)}</strong>
          <small>${escapeHtml(item.tags.join(' / ') || domainFor(item.url))}</small>
        </span>
      </div>
      <span class="card-buttons">
        ${
          isAdmin
            ? `<button class="edit" type="button" aria-label="Edit ${escapeHtml(item.title)}">${iconSvg(
                'pencil',
              )}</button>`
            : ''
        }
        <a class="open" href="${item.url}" target="_blank" rel="noreferrer" aria-label="Open ${escapeHtml(
          item.title,
        )}">${iconSvg('external')}</a>
      </span>
    </article>
  `
}

function compactTemplate(item) {
  return `
    <article class="list-row">
      <img src="${imageCandidates(item.url)[item.imageIndex || 0]}" alt="" loading="lazy" />
      <div>
        <strong>${escapeHtml(item.title)}</strong>
        <span>${escapeHtml(domainFor(item.url))}</span>
      </div>
      <small>${escapeHtml(item.tags.join(' / '))}</small>
      <button type="button" data-focus="${item.id}" aria-label="View ${escapeHtml(item.title)} fullscreen">
        ${iconSvg('maximize')}
      </button>
      ${
        isAdmin
          ? `<button type="button" data-edit="${item.id}" aria-label="Edit ${escapeHtml(item.title)}">
        ${iconSvg('pencil')}
      </button>`
          : ''
      }
      <a href="${item.url}" target="_blank" rel="noreferrer" aria-label="Open ${escapeHtml(item.title)}">
        ${iconSvg('external')}
      </a>
    </article>
  `
}

function collectionTemplate(item) {
  return `
    <article class="collection-card">
      <button class="collection-shot" type="button" data-focus="${item.id}">
        <img src="${imageCandidates(item.url)[item.imageIndex || 0]}" alt="Snapshot of ${escapeHtml(
          item.title,
        )}" loading="lazy" />
      </button>
      <div>
        <strong>${escapeHtml(item.title)}</strong>
        <span>${escapeHtml(item.description || domainFor(item.url))}</span>
      </div>
    </article>
  `
}

function focusTemplate() {
  if (!filteredSites.length) return ''
  activeIndex = clamp(activeIndex, 0, filteredSites.length - 1)
  const item = filteredSites[activeIndex]
  const image = imageCandidates(item.url)[item.imageIndex || 0]
  return `
    <div class="focus-frame">
      <img class="focus-snapshot" src="${image}" alt="Snapshot of ${escapeHtml(item.title)}" />
      <iframe src="${item.url}" title="${escapeHtml(item.title)}"></iframe>
    </div>
    <div class="focus-bar">
      <button type="button" data-step="-1" aria-label="Previous site">${iconSvg('arrowLeft')}</button>
      <div>
        <strong>${escapeHtml(item.title)}</strong>
        <span>${activeIndex + 1} / ${filteredSites.length}</span>
      </div>
      <a href="${item.url}" target="_blank" rel="noreferrer" aria-label="Open site">${iconSvg(
        'external',
      )}</a>
      <button type="button" data-step="1" aria-label="Next site">${iconSvg('arrowRight')}</button>
    </div>
  `
}

function applyFilters() {
  const terms = query.split(/\s+/).filter(Boolean)
  filteredSites = sites.filter((item) => {
    const haystack = [item.title, item.url, item.description, ...item.tags].join(' ').toLowerCase()
    return terms.every((term) => haystack.includes(term.replace(/^#/, '')))
  })
  activeIndex = clamp(activeIndex, 0, Math.max(filteredSites.length - 1, 0))
}

function setViewMode(mode) {
  viewMode = mode
  render()
}

function setActiveIndex(index) {
  if (!filteredSites.length) return
  activeIndex = (index + filteredSites.length) % filteredSites.length
  render()
}

function toggleCanvasLock() {
  canvasLocked = !canvasLocked
  localStorage.setItem(lockKey, JSON.stringify(canvasLocked))
  render()
  setStatus(canvasLocked ? 'Grid locked' : 'Freeform')
}

async function addSite(event) {
  event.preventDefault()
  if (!isAdmin) return
  const url = normalizeUrl(urlInput.value.trim())
  if (!url) return

  setStatus('Adding...')
  addForm.classList.add('is-loading')

  const metadata = await fetchMetadata(url)
  const tags = selectedAddTags.size ? [...selectedAddTags] : metadata.tags
  const created = {
    id: crypto.randomUUID(),
    title: metadata.title || domainFor(url),
    url,
    description: metadata.description || '',
    tags,
    imageIndex: 0,
    x: Math.round((-transform.x + window.innerWidth / 2) / transform.scale - 170),
    y: Math.round((-transform.y + window.innerHeight / 2) / transform.scale - 110),
  }

  sites.push(created)
  saveSites()
  urlInput.value = ''
  selectedAddTags.clear()
  tagDropdown.setAttribute('aria-hidden', 'true')
  tagMenuButton.setAttribute('aria-expanded', 'false')
  tagMenu.hidden = true
  applyFilters()
  render()
  addForm.classList.remove('is-loading')
  setStatus('Added')
}

function updateTagDropdown() {
  const hasUrl = Boolean(urlInput.value.trim())
  tagDropdown.setAttribute('aria-hidden', String(!hasUrl))
  if (!hasUrl) {
    tagMenuButton.setAttribute('aria-expanded', 'false')
    tagMenu.hidden = true
  }
  if (hasUrl) renderAddTags()
}

function renderAddTags() {
  const tags = allTags()
  tagMenuLabel.textContent = selectedAddTags.size
    ? [...selectedAddTags].join(', ')
    : 'Choose tags'
  addTagList.innerHTML = tags
    .map(
      (tag) =>
        `<button class="${selectedAddTags.has(tag) ? 'active' : ''}" type="button" data-add-tag="${escapeHtml(
          tag,
        )}">${escapeHtml(tag)}</button>`,
    )
    .join('')

  addTagList.querySelectorAll('[data-add-tag]').forEach((button) => {
    button.addEventListener('click', () => {
      const tag = button.dataset.addTag
      if (selectedAddTags.has(tag)) selectedAddTags.delete(tag)
      else selectedAddTags.add(tag)
      renderAddTags()
    })
  })
}

function addCustomTag() {
  const tag = customTagInput.value.trim().toLowerCase()
  if (!tag) return
  selectedAddTags.add(tag)
  customTagInput.value = ''
  renderAddTags()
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
  if (!isAdmin) return
  if (event.target.closest('button, a')) return
  if (canvasLocked) return
  const card = event.currentTarget
  const item = sites.find((siteItem) => siteItem.id === card.dataset.id)
  if (!item) return

  event.preventDefault()
  card.setPointerCapture(event.pointerId)
  document.querySelector('.shell').classList.add('is-dragging-card')
  deleteZone.hidden = false
  deleteZone.setAttribute('aria-hidden', 'false')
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
    dragState.lastX = event.clientX
    dragState.lastY = event.clientY
    dragState.item.x = Math.round(dragState.startX + dx)
    dragState.item.y = Math.round(dragState.startY + dy)
    dragState.card.style.setProperty('--x', `${dragState.item.x}px`)
    dragState.card.style.setProperty('--y', `${dragState.item.y}px`)
    deleteZone.classList.toggle('is-hot', isCardOverDeleteZone(dragState.card))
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
    document.querySelector('.shell').classList.remove('is-dragging-card')
    const shouldDelete = dragState.moved && isCardOverDeleteZone(dragState.card)
    deleteZone.hidden = true
    deleteZone.setAttribute('aria-hidden', 'true')
    deleteZone.classList.remove('is-hot')
    if (shouldDelete) {
      deleteSite(dragState.item.id)
    } else if (!dragState.moved) {
      window.open(dragState.item.url, '_blank', 'noopener,noreferrer')
    }
  }
  dragState = null
  panState = null
  canvas.classList.remove('is-panning')
}

function openEditModal(id) {
  if (!isAdmin) return
  const item = sites.find((siteItem) => siteItem.id === id)
  if (!item) return
  editingId = id
  editForm.elements.title.value = item.title
  editForm.elements.url.value = item.url
  editForm.elements.tags.value = item.tags.join(', ')
  editForm.elements.description.value = item.description || ''
  editModal.hidden = false
  editModal.setAttribute('aria-hidden', 'false')
  editForm.elements.title.focus()
}

function closeEditModal() {
  editingId = null
  if (editModal.contains(document.activeElement)) {
    document.activeElement.blur()
  }
  editModal.setAttribute('aria-hidden', 'true')
  editModal.hidden = true
}

function saveEdit(event) {
  event.preventDefault()
  const item = sites.find((siteItem) => siteItem.id === editingId)
  if (!item) return
  const nextUrl = normalizeUrl(editForm.elements.url.value.trim())
  item.title = editForm.elements.title.value.trim() || domainFor(nextUrl)
  item.url = nextUrl
  item.tags = editForm.elements.tags.value
    .split(',')
    .map((tag) => tag.trim().toLowerCase())
    .filter(Boolean)
  item.description = editForm.elements.description.value.trim()
  item.imageIndex = 0
  saveSites()
  applyFilters()
  render()
  closeEditModal()
  setStatus('Saved')
}

function deleteEditingSite() {
  const item = sites.find((siteItem) => siteItem.id === editingId)
  if (!item) return
  const confirmed = window.confirm(`Delete ${item.title}?`)
  if (!confirmed) return
  deleteSite(item.id)
  closeEditModal()
}

function deleteSite(id) {
  const item = sites.find((siteItem) => siteItem.id === id)
  sites = sites.filter((siteItem) => siteItem.id !== id)
  saveSites()
  applyFilters()
  render()
  setStatus(item ? `Deleted ${item.title}` : 'Deleted')
}

function isCardOverDeleteZone(card) {
  if (!card || deleteZone.hidden) return false
  const rect = deleteZone.getBoundingClientRect()
  const cardRect = card.getBoundingClientRect()
  const overlapX = cardRect.left < rect.right && cardRect.right > rect.left
  const overlapY = cardRect.top < rect.bottom && cardRect.bottom > rect.top
  return overlapX && overlapY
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

function lockedPositionFor(item) {
  const index = filteredSites.findIndex((siteItem) => siteItem.id === item.id)
  const columns = 4
  return {
    x: (index % columns) * 390 - 740,
    y: Math.floor(index / columns) * 290 - 250,
  }
}

function zoomBy(amount) {
  transform.scale = clamp(transform.scale * amount, 0.28, 1.7)
  applyTransform()
}

function resetView() {
  transform = { x: window.innerWidth / 2, y: window.innerHeight / 2, scale: 0.84 }
  applyTransform()
}

function queueSave() {
  if (!isAdmin) return
  clearTimeout(saveTimer)
  saveTimer = setTimeout(saveSites, 160)
}

async function saveSites() {
  if (!isAdmin || isSaving) return
  isSaving = true
  try {
    await saveBoard(sites)
  } catch {
    setStatus("Couldn't save — retry?")
  } finally {
    isSaving = false
  }
}

function hasLegacyLocalBoard() {
  try {
    const saved = JSON.parse(localStorage.getItem(legacyStorageKey) || 'null')
    return Array.isArray(saved) && saved.length > 0
  } catch {
    return false
  }
}

async function importFromLocalStorage() {
  if (!isAdmin) return
  const saved = JSON.parse(localStorage.getItem(legacyStorageKey) || 'null')
  if (!Array.isArray(saved) || !saved.length) return
  const confirmed = window.confirm(`Import ${saved.length} sites from this browser?`)
  if (!confirmed) return
  sites = saved
  await saveSites()
  applyFilters()
  render()
  closeLoginModal()
  setStatus('Imported local board')
}

function openLoginModal() {
  loginModal.hidden = false
  loginModal.setAttribute('aria-hidden', 'false')
  loginForm.elements.password.focus()
}

function closeLoginModal() {
  if (loginModal.contains(document.activeElement)) {
    document.activeElement.blur()
  }
  loginModal.setAttribute('aria-hidden', 'true')
  loginModal.hidden = true
  loginForm.reset()
}

async function submitLogin(event) {
  event.preventDefault()
  const password = loginForm.elements.password.value
  try {
    await login(password)
    isAdmin = true
    closeLoginModal()
    render()
    setStatus('Logged in')
  } catch {
    setStatus('Invalid password')
  }
}

async function adminLogout() {
  try {
    await logout()
  } catch {
    // Session may already be expired.
  }
  isAdmin = false
  render()
  setStatus('Logged out')
}

function allTags() {
  return [...new Set(sites.flatMap((item) => item.tags || []))].sort((a, b) => a.localeCompare(b))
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
