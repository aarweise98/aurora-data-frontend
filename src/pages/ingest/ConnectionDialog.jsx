import { useState } from 'react'
import Dialog from '../../components/Dialog'
import ServiceIcon from '../../components/ServiceIcon'
import { saveConnection, testConnection } from './api'
import { DATABASES } from './types'

/** Verbindung anlegen (connection ist {}) oder ändern. */
export default function ConnectionDialog({ connection, onSaved, onClose }) {
  const [type, setType] = useState(connection.type)
  const [name, setName] = useState(connection.name || '')
  const [values, setValues] = useState(connection.settings || {})
  const [secret, setSecret] = useState('')
  const [test, setTest] = useState({})
  const [error, setError] = useState('')

  if (!type) {
    return (
      <Dialog title="Neue Verbindung" onClose={onClose}>
        <div className="database-types">
          {Object.entries(DATABASES).map(([key, d]) => (
            <button key={key} type="button" onClick={() => { setType(key); setName(d.label) }}><ServiceIcon name={d.logo} size={30} />{d.label}</button>
          ))}
        </div>
      </Dialog>
    )
  }

  const { label, logo, fields } = DATABASES[type]
  const settings = Object.fromEntries(fields.filter(f => !f.secret).map(f => [f.key, values[f.key] || f.options?.[0][0] || '']))
  const body = { id: connection.id, name, type, settings, secret: secret || null }

  function change(field, value) {
    setTest({})
    if (field.secret) setSecret(value)
    else setValues({ ...values, [field.key]: value })
  }

  function check() {
    setTest({ running: true })
    testConnection(body).then(r => setTest({ ok: r.server })).catch(e => setTest({ failed: e.message }))
  }

  return (
    <Dialog title={connection.id ? 'Verbindung ändern' : `Verbindung zu ${label}`} confirm="Speichern" error={error} onClose={onClose}
      onConfirm={() => saveConnection(body).then(onSaved).catch(e => setError(e.message))}
      extra={<button type="button" className="btn-secondary" disabled={test.running} onClick={check}>{test.running ? 'Prüft …' : 'Verbindung testen'}</button>}>
      <div className="connection-fields">
        <label className="wide"><span><ServiceIcon name={logo} size={18} /> Name</span><input value={name} maxLength={120} required onChange={e => setName(e.target.value)} /></label>
        {fields.map(f => (
          <label key={f.key} className={f.hint ? 'wide' : f.options || f.secret || f.key === 'user' || f.short || f.key === 'database' || f.key === 'warehouse' || f.key === 'role' ? '' : 'wide'}>
            {f.label}{f.optional && ' (optional)'}
            {f.options
              ? <select value={settings[f.key]} onChange={e => change(f, e.target.value)}>{f.options.map(([value, text]) => <option key={value} value={value}>{text}</option>)}</select>
              : <input type={f.secret ? 'password' : 'text'} autoComplete={f.secret ? 'new-password' : 'off'} spellCheck={false} placeholder={f.secret && connection.id ? 'Unverändert' : f.placeholder}
                  required={!f.optional && !(f.secret && connection.id)} value={f.secret ? secret : values[f.key] || ''} onChange={e => change(f, e.target.value)} />}
            {f.hint && <small>{f.hint}</small>}
          </label>
        ))}
      </div>
      {test.ok && <p className="test-result ok" role="status">Verbunden mit {test.ok}</p>}
      {test.failed && <p className="test-result failed" role="alert">{test.failed}</p>}
    </Dialog>
  )
}
