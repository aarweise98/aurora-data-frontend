/* Ungespeicherter Text je Datei im Browser, damit beim Wechseln nichts verloren geht. */
const slot = (type, id) => `aurora-sql:${id || (type === 'sql' ? 'neu' : `neu-${type}`)}`
const last = type => `aurora-${type}-last`

const read = key => { try { return localStorage.getItem(key) } catch { return null } }
function write(key, value) {
  try {
    if (value === null) localStorage.removeItem(key)
    else localStorage.setItem(key, value)
  } catch { /* Speicher gesperrt oder voll */ }
}

export const drafts = {
  get: (type, id) => read(slot(type, id)),
  set: (type, id, text) => write(slot(type, id), text),
  last: type => read(last(type)),
  setLast: (type, id) => write(last(type), id || null),
}
