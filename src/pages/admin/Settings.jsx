import { useEffect, useState } from 'react'
import { api } from './api'

function Row({ id, label, text, children }) {
  return (
    <div className="admin-setting">
      <div><label htmlFor={id}>{label}</label><p>{text}</p></div>
      {children}
    </div>
  )
}

function General({ notify }) {
  const [s, setS] = useState(null)
  useEffect(() => { api('settings').then(setS).catch(e => notify(e.message, true)) }, [notify])
  if (!s) return null

  const text = key => ({ id: key, value: s[key], required: true, className: 'settings-input', onChange: e => setS({ ...s, [key]: e.target.value }) })
  const check = key => ({ id: key, type: 'checkbox', checked: s[key], onChange: e => setS({ ...s, [key]: e.target.checked }) })
  async function save(event) {
    event.preventDefault()
    try {
      setS(await api('settings', 'PUT', { ...s, session_hours: Number(s.session_hours), audit_days: Number(s.audit_days) }))
      notify('Einstellungen gespeichert.')
    } catch (e) { notify(e.message, true) }
  }

  return (
    <form className="settings-card" onSubmit={save}>
      <div className="settings-card-header"><div className="settings-card-title">Zugriff</div></div>
      <div className="settings-card-body">
        <Row id="provider_name" label="Name der Anmeldung" text="Steht auf der Login-Seite, zum Beispiel im Button „Mit … anmelden“."><input type="text" maxLength={40} {...text('provider_name')} /></Row>
        <Row id="provider_logout" label="Beim Abmelden auch PocketID beenden" text="Sonst meldet der nächste Klick auf der Login-Seite ohne Nachfrage wieder an. Braucht die Logout-Callback-URL in PocketID."><input {...check('provider_logout')} /></Row>
        <Row id="public_access" label="Frontend öffentlich zeigen" text="Jeder kann die Seiten ohne Anmeldung ansehen. Die Administration bleibt geschützt."><input {...check('public_access')} /></Row>
        <Row id="session_hours" label="Sitzungsdauer in Stunden" text="Gilt für neue Anmeldungen. Auch geänderte Admin-Rechte greifen erst bei der nächsten Anmeldung."><input type="number" min={1} max={720} {...text('session_hours')} /></Row>
        <Row id="audit_days" label="Protokoll aufbewahren in Tagen" text="Ältere Einträge werden automatisch gelöscht."><input type="number" min={1} max={3650} {...text('audit_days')} /></Row>
      </div>
      <div className="settings-action-bar"><button className="btn-primary-sm" type="submit">Speichern</button></div>
    </form>
  )
}

function Provider({ notify }) {
  const [p, setP] = useState(null)
  const [busy, setBusy] = useState(false)
  useEffect(() => { api('provider').then(d => setP({ ...d, client_secret: '' })).catch(e => notify(e.message, true)) }, [notify])
  if (!p) return null

  const field = (key, label, props = {}) => (
    <div className="settings-field">
      <label className="settings-field-label" htmlFor={key}>{label}</label>
      <input id={key} className="settings-input" type="text" value={p[key]} required spellCheck={false} autoComplete="off"
        onChange={e => setP({ ...p, [key]: e.target.value })} {...props} />
    </div>
  )
  const copy = { readOnly: true, required: false, onFocus: e => e.target.select() }
  async function save(event) {
    event.preventDefault()
    setBusy(true)
    try {
      const { issuer, client_id, client_secret, admin_group } = p
      const { changed } = await api('provider', 'PUT', { issuer, client_id, client_secret, admin_group })
      setP({ ...p, client_secret: '', secret_set: p.secret_set || Boolean(client_secret) })
      notify(changed
        ? 'Gespeichert. Bleib angemeldet und teste den Login zuerst in einem privaten Fenster.'
        : 'Verbindung geprüft, es hat sich nichts geändert.')
    } catch (e) { notify(e.message, true) }
    setBusy(false)
  }

  return (
    <form className="settings-card" onSubmit={save}>
      <div className="settings-card-header">
        <div>
          <div className="settings-card-title">Verbindung zu PocketID</div>
          <div className="settings-card-subtitle">Beim Speichern prüft Aurora die Werte direkt bei PocketID. Nach einer Änderung müssen sich alle anderen neu anmelden.</div>
        </div>
      </div>
      <div className="settings-card-body settings-field-group">
        {field('issuer', 'PocketID-Adresse', { type: 'url' })}
        <div className="settings-row">
          {field('client_id', 'Client-ID')}
          {field('admin_group', 'Admin-Gruppe')}
        </div>
        {field('client_secret', 'Client-Secret', { type: 'password', required: false, autoComplete: 'new-password', placeholder: p.secret_set ? 'Gesetzt, leer lassen zum Behalten' : 'Aus PocketID kopieren' })}
        <div className="settings-row">
          {field('callback', 'Callback-URL für PocketID', copy)}
          {field('logout_callback', 'Logout-Callback-URL für PocketID', copy)}
        </div>
      </div>
      <div className="settings-action-bar"><button className="btn-primary-sm" type="submit" disabled={busy}>Prüfen und speichern</button></div>
    </form>
  )
}

export default function Settings({ notify }) {
  return (
    <>
      <h1 className="settings-page-title">Einstellungen</h1>
      <p className="settings-page-subtitle">Zugriff auf die Plattform und Anmeldung.</p>
      <General notify={notify} />
      <Provider notify={notify} />
    </>
  )
}
