import { useEffect, useRef } from 'react'

/** Fenster mit Formular. Escape und Klick daneben schließen es, Enter bestätigt. */
export default function Dialog({ title, confirm, cancel = 'Abbrechen', danger, wide, extra, error, onConfirm, onClose, children }) {
  const dialog = useRef(null)

  useEffect(() => { dialog.current.showModal() }, [])

  return (
    <dialog ref={dialog} className={`aurora-dialog${wide ? ' wide' : ''}`} aria-label={title} onClose={onClose}
      onMouseDown={e => { if (e.target === dialog.current) onClose() }}>
      <form onSubmit={e => { e.preventDefault(); onConfirm?.() }}>
        <h2>{title}</h2>
        {children}
        {error && <p className="aurora-dialog-error" role="alert">{error}</p>}
        <footer>
          {extra}
          <button type="button" className="btn-secondary" onClick={onClose}>{cancel}</button>
          {confirm && <button type="submit" className={`btn-primary-sm${danger ? ' danger' : ''}`}>{confirm}</button>}
        </footer>
      </form>
    </dialog>
  )
}
