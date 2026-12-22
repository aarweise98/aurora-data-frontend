// Zugriff auf das Java-Backend (Container "api"), erreichbar über den Web-Container.
export async function call(path, method = 'GET', body) {
  const response = await fetch('/api/' + path, {
    method,
    headers: { 'X-Aurora-Request': '1', ...(body ? { 'Content-Type': 'application/json' } : {}) },
    body: body && JSON.stringify(body),
  })
  if (response.status === 401) window.location.href = '/login?next=' + encodeURIComponent(window.location.pathname)
  const data = await response.json().catch(() => ({}))
  if (!response.ok) {
    const error = new Error(typeof data.detail === 'string' ? data.detail : 'Das Backend hat unerwartet geantwortet.')
    error.status = response.status
    throw error
  }
  return data
}
