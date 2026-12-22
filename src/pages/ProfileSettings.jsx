import { useState } from 'react'
import { initials, useSession } from '../context/SessionContext'

const SECTIONS = [
  { id: 'profil',           label: 'Profil',              icon: <path d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z" /> },
  { id: 'sicherheit',       label: 'Sicherheit',          icon: <path d="M12 1L3 5v6c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V5l-9-4zm0 4l5 2.18V11c0 3.5-2.33 6.79-5 7.93-2.67-1.14-5-4.43-5-7.93V7.18L12 5z" /> },
  { id: 'benachrichtigungen', label: 'Benachrichtigungen', icon: <path d="M12 22c1.1 0 2-.9 2-2h-4c0 1.1.9 2 2 2zm6-6v-5c0-3.07-1.64-5.64-4.5-6.32V4c0-.83-.67-1.5-1.5-1.5s-1.5.67-1.5 1.5v.68C7.63 5.36 6 7.92 6 11v5l-2 2v1h16v-1l-2-2z" /> },
  { id: 'erscheinungsbild',  label: 'Erscheinungsbild',   icon: <path d="M12 3c-4.97 0-9 4.03-9 9s4.03 9 9 9c.83 0 1.5-.67 1.5-1.5 0-.39-.15-.74-.39-1.01-.23-.26-.38-.61-.38-.99 0-.83.67-1.5 1.5-1.5H16c2.76 0 5-2.24 5-5 0-4.42-4.03-8-9-8zm-5.5 9c-.83 0-1.5-.67-1.5-1.5S5.67 9 6.5 9 8 9.67 8 10.5 7.33 12 6.5 12zm3-4C8.67 8 8 7.33 8 6.5S8.67 5 9.5 5s1.5.67 1.5 1.5S10.33 8 9.5 8zm5 0c-.83 0-1.5-.67-1.5-1.5S13.67 5 14.5 5s1.5.67 1.5 1.5S15.33 8 14.5 8zm3 4c-.83 0-1.5-.67-1.5-1.5S16.67 9 17.5 9s1.5.67 1.5 1.5-.67 1.5-1.5 1.5z" /> },
]

const TOKENS = [
  { name: 'aurora-cli-local',   mask: 'aw_••••••••••••FH2k', created: '12. Jan 2026', lastUsed: 'Gerade eben' },
  { name: 'notebook-api-prod',  mask: 'aw_••••••••••••X9rZ', created: '03. Mär 2026', lastUsed: 'Vor 2 Std.' },
  { name: 'pipeline-trigger',   mask: 'aw_••••••••••••mQp1', created: '07. Apr 2026', lastUsed: 'Vor 3 Tagen' },
]

function Toggle({ value, onChange }) {
  return (
    <label className="toggle-switch" onClick={() => onChange(!value)}>
      <div className={`toggle-track${value ? ' on' : ''}`}>
        <div className="toggle-thumb" />
      </div>
    </label>
  )
}

export default function ProfileSettings() {
  const user = useSession()
  const [section, setSection]   = useState('profil')
  const [name, setName]         = useState(user.name)
  const email                   = user.email
  const role                    = user.is_admin ? 'Administrator' : 'Nutzer'
  const [bio, setBio]           = useState('')
  const [timezone, setTimezone] = useState('Europe/Zurich')
  const [saved, setSaved]       = useState(false)

  const [notifEmail,    setNotifEmail]    = useState(true)
  const [notifPipeline, setNotifPipeline] = useState(true)
  const [notifCluster,  setNotifCluster]  = useState(false)
  const [notifSecurity, setNotifSecurity] = useState(true)
  const [notifDigest,   setNotifDigest]   = useState(false)

  function doSave() {
    setSaved(true)
    setTimeout(() => setSaved(false), 2000)
  }

  return (
    <div className="settings-layout">
      {/* Left nav */}
      <aside className="settings-sidebar">
        <div className="settings-sidebar-title">Mein Konto</div>
        {SECTIONS.map(s => (
          <div key={s.id}
            className={`settings-nav-item${section === s.id ? ' active' : ''}`}
            onClick={() => setSection(s.id)}>
            <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor">{s.icon}</svg>
            {s.label}
          </div>
        ))}
      </aside>

      {/* Main content */}
      <main className="settings-canvas">
        {section === 'profil' && (
          <>
            <div className="settings-page-title">Profil</div>
            <div className="settings-page-subtitle">Verwalte deine persönlichen Informationen und Präferenzen.</div>

            <div className="settings-card">
              <div className="settings-card-header">
                <div>
                  <div className="settings-card-title">Profilinformationen</div>
                  <div className="settings-card-subtitle">Dein öffentliches Profil in der Aurora-Plattform</div>
                </div>
              </div>
              <div className="settings-card-body">
                <div className="profile-avatar-area">
                  <div className="profile-avatar-large">{initials(user.name)}</div>
                  <div className="profile-avatar-actions">
                    <button className="btn-secondary">Bild hochladen</button>
                    <button className="btn-secondary" style={{ color: 'var(--text-muted)' }}>Entfernen</button>
                  </div>
                  <div style={{ marginLeft: 12 }}>
                    <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-main)' }}>{name}</div>
                    <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 3 }}>{role} · {email}</div>
                    <span className="badge badge-green" style={{ marginTop: 8 }}>
                      <span className="badge-dot" />Aktiv
                    </span>
                  </div>
                </div>
                <div className="settings-field-group">
                  <div className="settings-row">
                    <div className="settings-field">
                      <div className="settings-field-label">Vollständiger Name</div>
                      <input className="settings-input" value={name} onChange={e => setName(e.target.value)} />
                    </div>
                    <div className="settings-field">
                      <div className="settings-field-label">E-Mail</div>
                      <input className="settings-input" value={email} disabled />
                    </div>
                  </div>
                  <div className="settings-row">
                    <div className="settings-field">
                      <div className="settings-field-label">Rolle</div>
                      <input className="settings-input" value={role} disabled />
                    </div>
                    <div className="settings-field">
                      <div className="settings-field-label">Zeitzone</div>
                      <select className="settings-input settings-select" value={timezone} onChange={e => setTimezone(e.target.value)}>
                        <option>Europe/Zurich</option>
                        <option>Europe/Berlin</option>
                        <option>UTC</option>
                        <option>America/New_York</option>
                        <option>Asia/Singapore</option>
                      </select>
                    </div>
                  </div>
                  <div className="settings-field">
                    <div className="settings-field-label">Kurzbeschreibung</div>
                    <textarea className="settings-input" rows={3}
                      value={bio} onChange={e => setBio(e.target.value)}
                      style={{ resize: 'vertical', minHeight: 72 }} />
                  </div>
                </div>
              </div>
              <div className="settings-action-bar">
                <button className="btn-secondary">Abbrechen</button>
                <button className="btn-primary-sm" onClick={doSave}
                  style={saved ? { background: '#107c41' } : {}}>
                  {saved ? '✓ Gespeichert' : 'Änderungen speichern'}
                </button>
              </div>
            </div>
          </>
        )}

        {section === 'sicherheit' && (
          <>
            <div className="settings-page-title">Sicherheit</div>
            <div className="settings-page-subtitle">Passwort, Zwei-Faktor-Authentifizierung und API-Tokens.</div>

            <div className="settings-card">
              <div className="settings-card-header">
                <div className="settings-card-title">Passwort ändern</div>
              </div>
              <div className="settings-card-body">
                <div className="settings-field-group">
                  <div className="settings-field">
                    <div className="settings-field-label">Aktuelles Passwort</div>
                    <input className="settings-input" type="password" placeholder="••••••••••" />
                  </div>
                  <div className="settings-row">
                    <div className="settings-field">
                      <div className="settings-field-label">Neues Passwort</div>
                      <input className="settings-input" type="password" placeholder="••••••••••" />
                    </div>
                    <div className="settings-field">
                      <div className="settings-field-label">Passwort bestätigen</div>
                      <input className="settings-input" type="password" placeholder="••••••••••" />
                    </div>
                  </div>
                </div>
              </div>
              <div className="settings-action-bar">
                <button className="btn-primary-sm">Passwort aktualisieren</button>
              </div>
            </div>

            <div className="settings-card">
              <div className="settings-card-header">
                <div>
                  <div className="settings-card-title">Zwei-Faktor-Authentifizierung</div>
                  <div className="settings-card-subtitle">Schütze dein Konto mit einem zweiten Faktor</div>
                </div>
                <span className="badge badge-orange">Nicht aktiviert</span>
              </div>
              <div className="settings-card-body">
                <p style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 16, lineHeight: 1.6 }}>
                  Mit 2FA benötigst du neben deinem Passwort auch einen TOTP-Code (z.B. Google Authenticator).
                  Als Administrator wird dies empfohlen.
                </p>
                <button className="btn-primary-sm">2FA einrichten</button>
              </div>
            </div>

            <div className="settings-card">
              <div className="settings-card-header">
                <div>
                  <div className="settings-card-title">API-Tokens</div>
                  <div className="settings-card-subtitle">Zugriff auf Aurora-APIs über persönliche Token</div>
                </div>
                <button className="btn-primary-sm">+ Token erstellen</button>
              </div>
              <div className="settings-card-body" style={{ padding: '0 20px' }}>
                {TOKENS.map(t => (
                  <div key={t.name} className="token-row">
                    <div className="token-name">{t.name}</div>
                    <div className="token-mask">{t.mask}</div>
                    <div className="token-date">Erstellt {t.created}</div>
                    <div className="token-date">Zuletzt: {t.lastUsed}</div>
                    <button className="btn-secondary" style={{ padding: '4px 10px', fontSize: 11.5 }}>Widerrufen</button>
                  </div>
                ))}
              </div>
            </div>
          </>
        )}

        {section === 'benachrichtigungen' && (
          <>
            <div className="settings-page-title">Benachrichtigungen</div>
            <div className="settings-page-subtitle">Steuere, wann und wie du benachrichtigt wirst.</div>

            <div className="settings-card">
              <div className="settings-card-header">
                <div className="settings-card-title">E-Mail-Benachrichtigungen</div>
              </div>
              <div className="settings-card-body" style={{ padding: '0 20px' }}>
                {[
                  { label: 'Pipeline-Fehler', desc: 'Wenn eine Pipeline fehlschlägt oder abgebrochen wird', val: notifPipeline, set: setNotifPipeline },
                  { label: 'E-Mail-Zusammenfassung', desc: 'Tägliche Zusammenfassung der Plattformaktivitäten', val: notifDigest, set: setNotifDigest },
                  { label: 'Cluster-Alarme', desc: 'CPU, RAM und Speicherauslastung über Schwellenwert', val: notifCluster, set: setNotifCluster },
                  { label: 'Sicherheitsereignisse', desc: 'Neue Anmeldungen, Passwortänderungen, API-Zugriffe', val: notifSecurity, set: setNotifSecurity },
                  { label: 'Benachrichtigungs-E-Mails', desc: 'Systemhinweise und Wartungsfenster', val: notifEmail, set: setNotifEmail },
                ].map(item => (
                  <div key={item.label} className="settings-toggle-row">
                    <div className="settings-toggle-info">
                      <div className="settings-toggle-title">{item.label}</div>
                      <div className="settings-toggle-desc">{item.desc}</div>
                    </div>
                    <Toggle value={item.val} onChange={item.set} />
                  </div>
                ))}
              </div>
            </div>
          </>
        )}

        {section === 'erscheinungsbild' && (
          <>
            <div className="settings-page-title">Erscheinungsbild</div>
            <div className="settings-page-subtitle">Passe das visuelle Erlebnis der Aurora-Plattform an.</div>

            <div className="settings-card">
              <div className="settings-card-header"><div className="settings-card-title">Farbschema</div></div>
              <div className="settings-card-body">
                <div style={{ display: 'flex', gap: 12 }}>
                  {[
                    { id: 'dark', label: 'Dunkel', color: '#14161d' },
                    { id: 'light', label: 'Hell',  color: '#f3f4f6' },
                    { id: 'auto', label: 'System', color: 'linear-gradient(135deg,#14161d 50%,#f3f4f6 50%)' },
                  ].map(t => (
                    <div key={t.id} style={{ textAlign: 'center', cursor: 'pointer' }}>
                      <div style={{
                        width: 80, height: 50, borderRadius: 8, background: t.color,
                        border: t.id === 'dark' ? '2px solid var(--accent-blue)' : '2px solid var(--border-color)',
                        marginBottom: 8,
                      }} />
                      <div style={{ fontSize: 12, color: 'var(--text-main)', fontWeight: t.id === 'dark' ? 700 : 400 }}>{t.label}</div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="settings-card">
              <div className="settings-card-header"><div className="settings-card-title">Sprache & Region</div></div>
              <div className="settings-card-body">
                <div className="settings-row">
                  <div className="settings-field">
                    <div className="settings-field-label">Sprache</div>
                    <select className="settings-input settings-select">
                      <option>Deutsch (Deutschland)</option>
                      <option>English (United States)</option>
                      <option>Français (France)</option>
                    </select>
                  </div>
                  <div className="settings-field">
                    <div className="settings-field-label">Datumsformat</div>
                    <select className="settings-input settings-select">
                      <option>DD.MM.YYYY</option>
                      <option>MM/DD/YYYY</option>
                      <option>YYYY-MM-DD</option>
                    </select>
                  </div>
                </div>
              </div>
              <div className="settings-action-bar">
                <button className="btn-primary-sm">Speichern</button>
              </div>
            </div>
          </>
        )}
      </main>
    </div>
  )
}
