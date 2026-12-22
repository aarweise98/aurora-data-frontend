// Zugriff auf das Java-Backend (Container "api"), erreichbar über den Web-Container.
export async function send(path, method = 'GET', body, headers = {}) {
  const response = await fetch('/api/' + path, { method, headers: { 'X-Aurora-Request': '1', ...headers }, body })
  if (response.status === 401) window.location.href = '/login?next=' + encodeURIComponent(window.location.pathname)
  if (!response.ok) {
    const { detail } = await response.json().catch(() => ({}))
    throw new Error(typeof detail === 'string' ? detail : 'Das Backend hat unerwartet geantwortet.')
  }
  return response
}

export async function call(path, method, body) {
  const json = body && JSON.stringify(body)
  return (await send(path, method, json, json ? { 'Content-Type': 'application/json' } : {})).json()
}
