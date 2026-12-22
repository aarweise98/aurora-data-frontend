import { createContext, useContext, useEffect, useState } from 'react'

const GUEST = { authenticated: false, name: 'Gast', email: '', is_admin: false }
const SessionContext = createContext(GUEST)

export function initials(name) {
  const parts = name.trim().split(/\s+/)
  return ((parts[0]?.[0] || '?') + (parts.length > 1 ? parts.at(-1)[0] : '')).toUpperCase()
}

export async function logout() {
  const r = await fetch('/auth/logout', { method: 'POST', headers: { 'X-Aurora-Request': '1' } })
  window.location.href = (await r.json()).next
}

export function login() {
  window.location.href = '/login?next=' + encodeURIComponent(window.location.pathname)
}

// Lädt erst die PocketID-Sitzung, dann die Seiten: so sehen sie sofort den echten Nutzer.
export function SessionProvider({ children }) {
  const [user, setUser] = useState(null)

  useEffect(() => {
    fetch('/auth/me')
      .then(r => r.json())
      .then(u => setUser(u.authenticated ? u : GUEST))
      .catch(() => setUser(GUEST))
  }, [])

  if (!user) return null
  return <SessionContext.Provider value={user}>{children}</SessionContext.Provider>
}

export const useSession = () => useContext(SessionContext)
