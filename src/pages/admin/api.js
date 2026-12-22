export async function api(path, method = 'GET', body) {
  const response = await fetch('/admin/api/' + path, {
    method,
    headers: { 'X-Aurora-Request': '1', ...(body ? { 'Content-Type': 'application/json' } : {}) },
    body: body && JSON.stringify(body),
  })
  if (response.status === 401) window.location.href = '/login?next=/admin'
  const data = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(typeof data.detail === 'string' ? data.detail : 'Eingabe ungültig')
  return data
}

export const date = ts => new Date(ts * 1000).toLocaleString('de-DE', { dateStyle: 'medium', timeStyle: 'short' })

export function duration(seconds) {
  const d = Math.floor(seconds / 86400)
  const h = Math.floor((seconds % 86400) / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  return d ? `${d} T ${h} Std` : h ? `${h} Std ${m} Min` : `${m} Min`
}

export function browser(ua) {
  const find = list => list.find(([key]) => ua.includes(key))?.[1]
  const name = find([['Edg/', 'Edge'], ['Firefox/', 'Firefox'], ['Chrome/', 'Chrome'], ['Safari/', 'Safari']])
  const os = find([['iPhone', 'iPhone'], ['iPad', 'iPad'], ['Android', 'Android'], ['Mac OS', 'macOS'], ['Windows', 'Windows'], ['Linux', 'Linux']])
  return [name, os].filter(Boolean).join(' auf ') || 'Unbekannt'
}
