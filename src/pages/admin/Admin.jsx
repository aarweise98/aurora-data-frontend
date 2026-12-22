import { useCallback, useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import '../../../assets/css/admin.css'
import { useSession } from '../../context/SessionContext'
import { loadInfo } from '../sql/api'
import { api, browser, date, duration } from './api'
import { Connections, Groups, License } from './DemoSections'
import Settings from './Settings'

/* Lädt Daten für einen Bereich; reload() holt sie neu, act() führt eine Aktion aus und lädt danach. */
function useData(path, notify) {
  const [data, setData] = useState(null)
  const reload = useCallback(
    () => api(path).then(setData).catch(e => notify(e.message, true)),
    [path, notify],
  )
  useEffect(() => { reload() }, [reload])
  const act = async (run, message, question) => {
    if (question && !window.confirm(question)) return
    try { await run(); notify(message); await reload() } catch (e) { notify(e.message, true) }
  }
  return [data, act]
}

function Head({ title, text }) {
  return (
    <>
      <h1 className="settings-page-title">{title}</h1>
      <p className="settings-page-subtitle">{text}</p>
    </>
  )
}

function Table({ headers, empty, children }) {
  if (!children.length) return <p className="settings-page-subtitle">{empty}</p>
  return (
    <div className="settings-card admin-table">
      <table className="user-table">
        <thead><tr>{headers.map((h, i) => <th key={i}>{h}</th>)}</tr></thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  )
}

function Overview({ notify }) {
  const [d] = useData('overview', notify)
  const [engine, setEngine] = useState('Wird geprüft')
  useEffect(() => {
    loadInfo().then(i => setEngine(`${i.engine} ${i.version.replace(/^v/, '')}`)).catch(e => setEngine(e.message))
  }, [])
  if (!d) return null
  const s = d.system
  const stats = [
    [d.users, `Nutzer, davon ${d.admins} Admin`],
    [d.sessions, 'aktive Sitzungen'],
    [d.logins_24h, 'Anmeldungen in 24 Stunden'],
    [d.failed_24h, 'fehlgeschlagen in 24 Stunden'],
  ]
  const facts = [
    ['PocketID', s.issuer_ok
      ? <span className="badge badge-green">Erreichbar, {s.issuer_ms} ms</span>
      : <span className="badge badge-red">Nicht erreichbar</span>],
    ['Adresse', s.issuer],
    ['Java-Backend', engine],
    ['Admin-Gruppe', s.admin_group],
    ['Frontend', d.public_access ? 'Öffentlich' : 'Nur mit Anmeldung'],
    ['Gesperrte Nutzer', d.blocked],
    ['Laufzeit', duration(s.uptime)],
    ['Datenbank', `${Math.max(1, Math.round(s.db_bytes / 1024))} KB`],
    ['Version', s.version.slice(0, 12)],
  ]
  return (
    <>
      <Head title="Übersicht" text="Zugriff und Zustand der Plattform auf einen Blick." />
      <div className="dash-kpis">
        {stats.map(([value, label]) => <div key={label} className="dash-kpi"><b>{value}</b><span>{label}</span></div>)}
      </div>
      <div className="settings-card">
        <div className="settings-card-header"><div className="settings-card-title">System</div></div>
        <dl className="settings-card-body admin-facts">
          {facts.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
        </dl>
      </div>
    </>
  )
}

function Users({ notify }) {
  const [users, act] = useData('users', notify)
  if (!users) return null
  const toggle = u => act(
    () => api(`users/${encodeURIComponent(u.sub)}/block`, 'POST', { blocked: !u.blocked }),
    u.blocked ? `${u.name} ist entsperrt.` : `${u.name} ist gesperrt und abgemeldet.`,
    u.blocked ? null : `${u.name} sperren und überall abmelden?`,
  )
  return (
    <>
      <Head title="Nutzer" text="Wer sich schon angemeldet hat. Konten und Admin-Rechte vergibst du in PocketID über die Gruppen." />
      <Table headers={['Nutzer', 'Rolle', 'Status', 'Sitzungen', 'Letzte Anmeldung', '']} empty="Noch keine Nutzer.">
        {users.map(u => (
          <tr key={u.sub}>
            <td><strong>{u.name}</strong><small>{u.email}</small></td>
            <td><span className={`badge ${u.is_admin ? 'badge-blue' : 'badge-gray'}`}>{u.is_admin ? 'Admin' : 'Nutzer'}</span></td>
            <td><span className={`badge ${u.blocked ? 'badge-red' : 'badge-green'}`}>{u.blocked ? 'Gesperrt' : 'Aktiv'}</span></td>
            <td>{u.sessions}</td>
            <td>{date(u.last_login)}</td>
            <td className="end">{u.is_self ? 'Du' : <button className="btn-secondary" onClick={() => toggle(u)}>{u.blocked ? 'Entsperren' : 'Sperren'}</button>}</td>
          </tr>
        ))}
      </Table>
    </>
  )
}

function Sessions({ notify }) {
  const [sessions, act] = useData('sessions', notify)
  if (!sessions) return null
  return (
    <>
      <Head title="Sitzungen" text="Alle Geräte, die gerade angemeldet sind." />
      <Table headers={['Nutzer', 'Gerät', 'Zuletzt aktiv', 'Läuft ab', '']} empty="Keine aktiven Sitzungen.">
        {sessions.map(s => (
          <tr key={s.id}>
            <td><strong>{s.name}</strong></td>
            <td>{browser(s.user_agent)}<small>{s.ip}</small></td>
            <td>{date(s.last_seen)}</td>
            <td>{date(s.expires)}</td>
            <td className="end">
              {s.is_current ? 'Diese Sitzung' : (
                <button className="btn-secondary" onClick={() => act(() => api(`sessions/${s.id}`, 'DELETE'), `Sitzung von ${s.name} ist beendet.`)}>Beenden</button>
              )}
            </td>
          </tr>
        ))}
      </Table>
    </>
  )
}

const EVENTS = {
  login: ['Angemeldet', 'badge-green'],
  logout: ['Abgemeldet', 'badge-gray'],
  login_failed: ['Anmeldung fehlgeschlagen', 'badge-red'],
  user_blocked: ['Nutzer gesperrt', 'badge-red'],
  user_unblocked: ['Nutzer entsperrt', 'badge-green'],
  session_ended: ['Sitzung beendet', 'badge-gray'],
  setting_changed: ['Einstellung geändert', 'badge-blue'],
}

function Audit({ notify }) {
  const [entries] = useData('audit', notify)
  if (!entries) return null
  return (
    <>
      <Head title="Protokoll" text="Die letzten 200 Anmeldungen und Änderungen." />
      <Table headers={['Zeit', 'Ereignis', 'Wer', 'Details', 'IP']} empty="Noch keine Einträge.">
        {entries.map(a => {
          const [label, badge] = EVENTS[a.action] || [a.action, 'badge-gray']
          return (
            <tr key={a.id}>
              <td>{date(a.ts)}</td>
              <td><span className={`badge ${badge}`}>{label}</span></td>
              <td>{a.actor}</td>
              <td>{a.detail}</td>
              <td>{a.ip}</td>
            </tr>
          )
        })}
      </Table>
    </>
  )
}

const SECTIONS = [
  { title: 'Verwaltung', items: [
    ['uebersicht', 'Übersicht', Overview],
    ['nutzer', 'Nutzer', Users],
    ['sitzungen', 'Sitzungen', Sessions],
    ['protokoll', 'Protokoll', Audit],
    ['einstellungen', 'Einstellungen', Settings],
  ] },
  { title: 'Demo, noch ohne Funktion', items: [
    ['verbindungen', 'Cloud-Verbindungen', Connections],
    ['gruppen', 'Gruppen & Teams', Groups],
    ['lizenz', 'Lizenz', License],
  ] },
]
const ALL = SECTIONS.flatMap(s => s.items)

export default function Admin() {
  const user = useSession()
  const { hash } = useLocation()
  const [notice, setNotice] = useState(null)
  const notify = useCallback((text, error = false) => setNotice({ text, error }), [])
  const [id, , Section] = ALL.find(([key]) => key === hash.slice(1)) || ALL[0]

  useEffect(() => { setNotice(null) }, [id])

  // Der Server liefert Nicht-Admins eine eigene Seite, hier nur für Wechsel innerhalb der App.
  if (!user.is_admin) return <main className="settings-canvas"><Head title="Nur für Admins" text="Dein Konto hat keine Admin-Rechte." /></main>

  return (
    <div className="settings-layout admin-layout">
      <aside className="settings-sidebar">
        {SECTIONS.map(group => (
          <nav key={group.title} aria-label={group.title}>
            <div className="settings-sidebar-title">{group.title}</div>
            {group.items.map(([key, label]) => (
              <Link key={key} to={`#${key}`} aria-current={key === id ? 'page' : undefined}
                className={`settings-nav-item${key === id ? ' active' : ''}`}>{label}</Link>
            ))}
          </nav>
        ))}
      </aside>
      <main className="settings-canvas">
        {notice && <p className={`admin-notice${notice.error ? ' error' : ''}`} role="status">{notice.text}</p>}
        <Section key={id} notify={notify} />
      </main>
    </div>
  )
}
