import { createContext, useCallback, useContext, useRef, useState } from 'react'
import { Link } from 'react-router-dom'

const ToastContext = createContext(() => {})

/** toast({ id, state: 'running' | 'ok' | 'failed', text, detail, link }), dieselbe id ersetzt die frühere Meldung. */
export const useToast = () => useContext(ToastContext)

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([])
  const timers = useRef({})

  const close = useCallback(id => setToasts(all => all.filter(t => t.id !== id)), [])
  const toast = useCallback(next => {
    setToasts(all => [...all.filter(t => t.id !== next.id), next].slice(-4))
    clearTimeout(timers.current[next.id])
    // Fehler bleiben stehen, bis man sie schließt.
    if (next.state === 'ok') timers.current[next.id] = setTimeout(() => close(next.id), 7000)
  }, [close])

  return (
    <ToastContext.Provider value={toast}>
      {children}
      <div className="toasts" aria-live="polite">
        {toasts.map(t => (
          <div key={t.id} className={`toast ${t.state}`} role={t.state === 'failed' ? 'alert' : 'status'}>
            <i aria-hidden="true" />
            <div>
              <strong>{t.text}</strong>
              {t.detail && <p>{t.detail}</p>}
              {t.link && <Link to={t.link.to} onClick={() => close(t.id)}>{t.link.label}</Link>}
            </div>
            {t.state !== 'running' && <button aria-label="Meldung schließen" onClick={() => close(t.id)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18.300 7.100 13.400 12l4.900 4.900-1.400 1.400L12 13.400l-4.900 4.900-1.400-1.400L10.600 12 5.700 7.100l1.400-1.400L12 10.600l4.900-4.900z" /></svg></button>}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  )
}
