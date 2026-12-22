import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useSession } from '../context/SessionContext'
import { CLUSTERS } from '../data/clusters'
import { INITIAL_CONNECTIONS, INITIAL_NODES } from './DataPipeline'
import { PERSONAL_FS, SHARED_FS } from './FileBrowser'

function greeting() {
  const hour = new Date().getHours()
  return hour < 5 ? 'Gute Nacht' : hour < 11 ? 'Guten Morgen' : hour < 18 ? 'Guten Tag' : 'Guten Abend'
}

const flatten = items => items.flatMap(i => (i.children ? flatten(i.children) : [i]))
const NOTEBOOKS = flatten([...SHARED_FS, ...PERSONAL_FS]).filter(f => f.type.startsWith('notebook'))

const AGE = ['Gerade', 'Heute', 'Gestern', 'Vor 1 Woche']
const age = file => {
  const i = AGE.findIndex(a => file.modified.startsWith(a))
  return i < 0 ? AGE.length : i
}
const RECENT = [...NOTEBOOKS].sort((a, b) => age(a) - age(b)).slice(0, 5)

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
          <div className="dash-kpi"><b>{NOTEBOOKS.length}</b><span>Notebooks</span></div>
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
              {RECENT.map(f => (
                <li key={f.id}>
                  <Link className="dash-row" to="/notebook">
                    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 3H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm-5 14H7v-2h7v2zm3-4H7v-2h10v2zm0-4H7V7h10v2z" /></svg>
                    <span className="main">
                      <strong>{f.name}</strong>
                      <small>{f.type === 'notebook-sql' ? 'SQL' : 'Python'}, {f.creator}</small>
                    </span>
                    <span className="side">{f.modified}</span>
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

        <p className="dash-note">Pipeline, Dateien und Cluster zeigen Demo-Daten, bis das Backend angebunden ist.</p>
      </div>
    </main>
  )
}
