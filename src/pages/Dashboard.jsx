import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import FileIcon from '../components/FileIcon'
import { useSession } from '../context/SessionContext'
import { CLUSTERS } from '../data/clusters'
import { DOCUMENTS, formatDate, listFiles, SPACES, typeLabel } from '../lib/files'
import { INITIAL_CONNECTIONS, INITIAL_NODES } from './DataPipeline'

function greeting() {
  const hour = new Date().getHours()
  return hour < 5 ? 'Gute Nacht' : hour < 11 ? 'Guten Morgen' : hour < 18 ? 'Guten Tag' : 'Guten Abend'
}

const online = CLUSTERS.filter(c => c.status === 'online')
const nodes = online.reduce((sum, c) => sum + c.workerNodes, 0)
const memory = online.reduce((sum, c) => sum + c.workerNodes * c.workerMemory, 0)

/* Datenfluss der Pipeline als Bänder: gleiche Knoten und Verbindungen wie im Pipeline-Editor. */
const BAR = 6
const xs = INITIAL_NODES.map(n => n.x)
const left = Math.min(...xs)
const scale = 830 / (Math.max(...xs) - left)
const middle = INITIAL_NODES.reduce((sum, n) => sum + n.y, 0) / INITIAL_NODES.length
// Beschriftung über der oberen, unter der unteren Reihe, damit sie nie auf einem Band liegt.
const place = n => ({ x: (n.x - left) * scale + 2, y: n.y * 0.62, below: n.y > middle + 20 })

function DataFlow() {
  const byId = Object.fromEntries(INITIAL_NODES.map(n => [n.id, { ...n, ...place(n) }]))
  const height = 26
  return (
    <svg viewBox="0 0 1000 186" role="img" aria-label="Datenfluss von den Quellen bis zum Bericht">
      <defs>
        <linearGradient id="dashFlow" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="840" y2="0">
          <stop offset="0" stopColor="#8fe3c0" />
          <stop offset="0.5" stopColor="#2aa5dc" />
          <stop offset="1" stopColor="#7a4dff" />
        </linearGradient>
      </defs>
      {INITIAL_CONNECTIONS.map(c => {
        const a = byId[c.fromId]
        const b = byId[c.toId]
        const x1 = a.x + BAR
        const mid = (x1 + b.x) / 2
        const y1 = a.y + height / 2
        const y2 = b.y + height / 2
        return (
          <path key={c.id} d={`M ${x1} ${y1} C ${mid} ${y1}, ${mid} ${y2}, ${b.x} ${y2}`}
            fill="none" stroke="url(#dashFlow)" strokeWidth={height} opacity="0.34" />
        )
      })}
      {Object.values(byId).map(n => (
        <g key={n.id}>
          <rect x={n.x} y={n.y} width={BAR} height={height} rx="2" fill="url(#dashFlow)" />
          <text x={n.x} y={n.below ? n.y + height + 20 : n.y - 10}>
            {n.label}<tspan className="sub" dx="8">{n.sublabel}</tspan>
          </text>
        </g>
      ))}
    </svg>
  )
}

function AccessCard() {
  const [data, setData] = useState(null)

  useEffect(() => {
    fetch('/admin/api/overview').then(r => (r.ok ? r.json() : null)).then(setData).catch(() => {})
  }, [])

  if (!data) return null
  const rows = [
    ['Nutzer', data.users],
    ['Aktive Sitzungen', data.sessions],
    ['Fehlgeschlagene Anmeldungen seit gestern', data.failed_24h],
  ]
  return (
    <section className="dash-card">
      <div className="dash-card-head">
        <h2>Zugriff</h2>
        <Link to="/admin">Administration</Link>
      </div>
      <ul className="dash-list">
        {rows.map(([label, value]) => (
          <li key={label} className="dash-row"><span className="main">{label}</span><strong>{value}</strong></li>
        ))}
      </ul>
    </section>
  )
}

export default function Dashboard() {
  const user = useSession()
  const [recent, setRecent] = useState(null)

  useEffect(() => {
    if (!user.authenticated) return
    listFiles().then(all => setRecent(all.filter(f => f.type in DOCUMENTS).sort((a, b) => b.modified - a.modified))).catch(() => {})
  }, [user.authenticated])

  const firstName = user.authenticated ? user.name.trim().split(/\s+/)[0] : null

  return (
    <main className="dash">
      <div className="dash-inner">
        <header className="dash-head">
          <h1>{greeting()}{firstName && `, ${firstName}`}</h1>
          <div className="dash-actions">
            <Link className="dash-btn" to="/sql">SQL-Editor</Link>
            <Link className="dash-btn primary" to="/notebook">Notebook öffnen</Link>
          </div>
        </header>

        <section className="dash-card dash-flow">
          <div className="dash-card-head">
            <h2>Datenfluss in production_etl_pipeline</h2>
            <Link to="/pipeline">Pipeline öffnen</Link>
          </div>
          <div className="dash-flow-scroll"><DataFlow /></div>
        </section>

        <div className="dash-kpis">
          <div className="dash-kpi"><b>{recent ? recent.length : '–'}</b><span>Gespeicherte Dokumente</span></div>
          <div className="dash-kpi"><b>{online.length}</b><span>Cluster online</span></div>
          <div className="dash-kpi"><b>{nodes}</b><span>Worker-Nodes</span></div>
          <div className="dash-kpi"><b>{memory} GB</b><span>Arbeitsspeicher</span></div>
        </div>

        <div className="dash-cols">
          <section className="dash-card">
            <div className="dash-card-head">
              <h2>Zuletzt bearbeitet</h2>
              <Link to="/files">Alle Dateien</Link>
            </div>
            <ul className="dash-list">
              {recent?.length === 0 && <li className="dash-row"><span className="main"><small>Gespeicherte Abfragen, Notebooks und Pipelines findest du hier wieder.</small></span></li>}
              {recent?.slice(0, 5).map(f => (
                <li key={f.id}>
                  <Link className="dash-row" to={`${DOCUMENTS[f.type].route}?datei=${f.id}`}>
                    <FileIcon type={f.type} />
                    <span className="main">
                      <strong>{f.name}</strong>
                      <small>{typeLabel(f)}, {SPACES[f.space]}</small>
                    </span>
                    <span className="side">{formatDate(f.modified)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>

          <div className="dash-stack">
            <section className="dash-card">
              <div className="dash-card-head">
                <h2>Compute</h2>
                <Link to="/compute">Auslastung ansehen</Link>
              </div>
              <ul className="dash-list">
                {CLUSTERS.map(c => (
                  <li key={c.name} className="dash-row">
                    <span className="main"><strong>{c.name}</strong><small>{c.workerNodes} Nodes, {c.workerNodes * c.workerMemory} GB</small></span>
                    <span className={`side dash-state${c.status === 'online' ? '' : ' off'}`}>{c.status === 'online' ? 'Online' : 'Offline'}</span>
                  </li>
                ))}
              </ul>
            </section>
            {user.is_admin && <AccessCard />}
          </div>
        </div>

        <p className="dash-note">Pipeline und Cluster zeigen Demo-Daten, bis das Backend angebunden ist.</p>
      </div>
    </main>
  )
}
