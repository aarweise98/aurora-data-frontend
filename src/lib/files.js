import { call } from './backend'

// Ein Ort ist { space, parent }: Bereich und Ordner darin, parent ist null für die oberste Ebene.
export const SPACES = { personal: 'Eigene Dateien', shared: 'Geteilt' }

export const listFiles = () => call('files')
export const readFile = id => call(`files/${id}`)
export const createFile = (place, type, name, content) => call('files', 'POST', { place, type, name, content })
export const updateFile = (id, change) => call(`files/${id}`, 'PATCH', change)
export const deleteFile = id => call(`files/${id}`, 'DELETE')

export const mayWrite = (user, space) => space === 'personal' || user.is_admin
export const inPlace = (files, { space, parent }) => files.filter(f => f.space === space && f.parent === parent)

/** Ordner von der obersten Ebene bis einschließlich id. */
export function folderPath(files, id) {
  const path = []
  for (let f = files.find(x => x.id === id); f; f = files.find(x => x.id === f.parent)) path.unshift(f)
  return path
}

/** Freier Name an einem Ort, bei Bedarf mit Zusatz. */
export function freeName(files, place, name) {
  const taken = new Set(inPlace(files, place).map(f => f.name.toLowerCase()))
  if (!taken.has(name.toLowerCase())) return name
  for (let i = 1; ; i++) {
    const next = `${name} (${i === 1 ? 'Kopie' : `Kopie ${i}`})`
    if (!taken.has(next.toLowerCase())) return next
  }
}

export function formatDate(ms) {
  const date = new Date(ms)
  const time = date.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })
  const day = new Date()
  if (date.toDateString() === day.toDateString()) return `Heute, ${time}`
  day.setDate(day.getDate() - 1)
  if (date.toDateString() === day.toDateString()) return `Gestern, ${time}`
  return date.toLocaleDateString('de-DE', { day: 'numeric', month: 'long', year: 'numeric' })
}

export const formatSize = bytes => (bytes < 1024 ? `${bytes} B` : `${(bytes / 1024).toLocaleString('de-DE', { maximumFractionDigits: 1 })} KB`)

/* Ungespeicherter Text je Datei im Browser, damit beim Wechseln nichts verloren geht. */
const DRAFT = 'aurora-sql:'
const LAST = 'aurora-sql-last'
export const drafts = {
  get: id => { try { return localStorage.getItem(DRAFT + (id || 'neu')) } catch { return null } },
  set(id, text) {
    try {
      if (text === null) localStorage.removeItem(DRAFT + (id || 'neu'))
      else localStorage.setItem(DRAFT + (id || 'neu'), text)
    } catch { /* Speicher gesperrt */ }
  },
  last: () => { try { return localStorage.getItem(LAST) } catch { return null } },
  setLast(id) { try { localStorage.setItem(LAST, id || '') } catch { /* Speicher gesperrt */ } },
}
