function site(id, url, x, y, tags = []) {
  const hostname = new URL(url).hostname.replace(/^www\./, '')
  const title = hostname
    .split('.')[0]
    .split('-')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ')

  return {
    id,
    title,
    url,
    description: '',
    tags,
    imageIndex: 0,
    x,
    y,
  }
}

export const starterSites = [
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
  site('everest-pipkin', 'https://everest-pipkin.com', 760, 160, ['artist', 'games', 'personal']),
  site('cari-institute', 'https://cari.institute', -820, 310, ['archive', 'culture', 'reference']),
]
