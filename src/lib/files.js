import { call, send } from './backend'
import { parseNotebook, stringifyNotebook } from './notebook'

// Ein Ort ist { space, parent }: Bereich und Ordner darin, parent ist null für die oberste Ebene.
export const SPACES = { personal: 'Eigene Dateien', shared: 'Geteilt' }

/* Arten, die sich in Aurora bearbeiten lassen. Alles andere liegt als "file" unverändert ab. */
export const DOCUMENTS = {
  sql: { label: 'SQL-Abfrage', route: '/sql', extension: '.sql', empty: '' },
  notebook: { label: 'Notebook', route: '/notebook', extension: '.ipynb', empty: stringifyNotebook([]) },
  pipeline: { label: 'Pipeline', route: '/pipeline', extension: '.pipeline', empty: JSON.stringify({ nodes: [], connections: [] }) },
}

export function typeLabel({ type, name }) {
  if (type === 'folder') return 'Ordner'
  if (type !== 'file') return DOCUMENTS[type].label
  const extension = name.match(/\.(\w{1,8})$/)?.[1]
  return extension ? `${extension.toUpperCase()}-Datei` : 'Datei'
}

export const listFiles = () => call('files')
export const readFile = id => call(`files/${id}`)
export const createFile = (place, type, name, content) => call('files', 'POST', { place, type, name, content })
export const updateFile = (id, change) => call(`files/${id}`, 'PATCH', change)
export const deleteFile = id => call(`files/${id}`, 'DELETE')

export const downloadFile = async id => (await send(`files/${id}/content`)).blob()

/** Legt eine Datei unverändert ab. */
export async function storeFile(place, name, blob) {
  const item = await createFile(place, 'file', name)
  try {
    return await (await send(`files/${item.id}/content`, 'PUT', blob)).json()
  } catch (e) {
    await deleteFile(item.id).catch(() => {})
    throw e
  }
}

/** Übernimmt eine Datei vom Rechner: Abfragen, Notebooks und Pipelines werden bearbeitbar, der Rest bleibt, wie er ist. */
export async function importFile(files, place, file) {
  if (file.size > 50 * 1024 * 1024) throw new Error(`„${file.name}“ ist größer als 50 MB.`)
  const type = Object.keys(DOCUMENTS).find(t => file.name.toLowerCase().endsWith(DOCUMENTS[t].extension))
  if (!type) return storeFile(place, freeName(files, place, file.name), file)
  let content = await file.text()
  try {
    if (type === 'notebook') content = stringifyNotebook(parseNotebook(content))
    if (type === 'pipeline') {
      const { nodes, connections } = JSON.parse(content)
      if (!Array.isArray(nodes) || !Array.isArray(connections)) throw new Error()
      content = JSON.stringify({ nodes, connections })
    }
  } catch {
    throw new Error(`„${file.name}“ ist keine gültige ${type === 'notebook' ? 'Notebook' : 'Pipeline'}-Datei.`)
  }
  return createFile(place, type, freeName(files, place, file.name.slice(0, -DOCUMENTS[type].extension.length)), content)
}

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
  const [, stem, extension] = name.match(/^(.+?)(\.\w{1,8})?$/) || [null, name, '']
  for (let i = 1; ; i++) {
    const next = `${stem} (${i === 1 ? 'Kopie' : `Kopie ${i}`})${extension || ''}`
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

export function formatSize(bytes) {
  const units = ['B', 'KB', 'MB']
  let i = 0
  for (; bytes >= 1024 && i < 2; i++) bytes /= 1024
  return `${bytes.toLocaleString('de-DE', { maximumFractionDigits: 1 })} ${units[i]}`
}
