// Zugriff auf das Java-Backend (Container "api"), erreichbar über den Web-Container.
async function call(path, method = 'GET', body) {
  const response = await fetch('/api/sql/' + path, {
    method,
    headers: { 'X-Aurora-Request': '1', ...(body ? { 'Content-Type': 'application/json' } : {}) },
    body: body && JSON.stringify(body),
  })
  if (response.status === 401) window.location.href = '/login?next=/sql'
  const data = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(typeof data.detail === 'string' ? data.detail : 'Das Backend hat unerwartet geantwortet.')
  return data
}

export const runQuery = (id, sql) => call('query', 'POST', { id, sql })
export const cancelQuery = id => call(`query/${id}`, 'DELETE')
export const loadCatalogs = () => call('catalogs')
export const loadHistory = () => call('history')
export const loadInfo = () => call('info')
