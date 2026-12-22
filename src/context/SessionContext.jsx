import { createContext, useContext, useEffect, useRef, useState } from 'react'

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
  const [outdated, setOutdated] = useState(false)
  const version = useRef(null)

  useEffect(() => {
    fetch('/auth/me')
      .then(r => r.json())
      .then(u => { version.current = u.version; setUser(u.authenticated ? u : GUEST) })
      .catch(() => setUser(GUEST))
  }, [])

  // Ein offener Tab behält sonst den alten Stand, auch wenn längst eine neue Version läuft.
  useEffect(() => {
    const check = () => fetch('/auth/me').then(r => r.json())
      .then(u => { if (version.current && u.version !== version.current) setOutdated(true) })
      .catch(() => {})
    window.addEventListener('focus', check)
    const timer = setInterval(check, 5 * 60 * 1000)
    return () => { window.removeEventListener('focus', check); clearInterval(timer) }
  }, [])

  if (!user) return null
  return (
    <SessionContext.Provider value={user}>
      {children}
      {outdated && (
        <div className="update-notice" role="status">
          Es gibt eine neue Version von Aurora.
          <button onClick={() => window.location.reload()}>Neu laden</button>
        </div>
      )}
    </SessionContext.Provider>
  )
}

export const useSession = () => useContext(SessionContext)
