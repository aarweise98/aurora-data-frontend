import { useState } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { CLUSTERS } from '../data/clusters'

const PROVIDER_LABELS = { local: 'On-Premise', aws: 'Amazon Web Services', azure: 'Microsoft Azure', gcp: 'Google Cloud Platform' }

export default function ClusterConfig() {
  const navigate = useNavigate()
  const location = useLocation()
  const initialClusterName = location.state?.clusterName ?? CLUSTERS[0].name
  const [selectedName, setSelectedName] = useState(initialClusterName)
  const cluster = CLUSTERS.find(c => c.name === selectedName) ?? CLUSTERS[0]

  const [form, setForm] = useState({
    workerNodes: cluster.workerNodes,
    driverMemory: cluster.driverMemory,
    workerMemory: cluster.workerMemory,
    cores: cluster.cores,
    autoScale: cluster.autoScale,
    sparkVersion: cluster.sparkVersion,
    deltaVersion: cluster.deltaVersion,
    logLevel: 'INFO',
  })

  function update(key, value) {
    setForm(prev => ({ ...prev, [key]: value }))
  }

  return (
    <>
      <aside className="context-panel">
        <div className="panel-header">
          <div className="panel-title">Cluster</div>
        </div>
        <div className="tree-view">
          {CLUSTERS.map(c => (
            <div
              key={c.name}
              className={`tree-item${selectedName === c.name ? ' active' : ''}`}
              onClick={() => {
                setSelectedName(c.name)
                setForm({
                  workerNodes: c.workerNodes,
                  driverMemory: c.driverMemory,
                  workerMemory: c.workerMemory,
                  cores: c.cores,
                  autoScale: c.autoScale,
                  sparkVersion: c.sparkVersion,
                  deltaVersion: c.deltaVersion,
                  logLevel: 'INFO',
                })
              }}
            >
              <ProviderIcon provider={c.provider} size={16} />
              <span style={{ marginLeft: 8 }}>{c.name}</span>
            </div>
          ))}
        </div>
      </aside>

      <main className="main-canvas">
        <header className="workspace-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <button
              onClick={() => navigate(-1)}
              style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, padding: '6px 10px', borderRadius: 'var(--radius-sm)' }}
              onMouseEnter={e => e.currentTarget.style.background = 'var(--bg-card-hover)'}
              onMouseLeave={e => e.currentTarget.style.background = 'none'}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                <path d="M20 11H7.83l5.59-5.59L12 4l-8 8 8 8 1.41-1.41L7.83 13H20v-2z" />
              </svg>
              Zurück
            </button>
            <div className="breadcrumbs">Cluster / <span>{cluster.name}</span></div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>{PROVIDER_LABELS[cluster.provider]}</span>
            <ProviderIcon provider={cluster.provider} size={22} />
          </div>
        </header>

        <section className="notebook-container" style={{ padding: '24px 28px', gap: 20 }}>

          <div className="code-cell" style={{ padding: '20px 24px' }}>
            <div className="cell-header" style={{ marginBottom: 16 }}>
              <span style={{ fontSize: 15, fontWeight: 600 }}>Allgemeine Einstellungen</span>
              <div className={`cluster-status-dot${cluster.status !== 'online' ? ' offline' : ''}`} style={{ marginLeft: 8 }} />
              <span style={{ fontSize: 12, color: cluster.status === 'online' ? 'var(--success-color)' : 'var(--error-color)' }}>
                {cluster.status === 'online' ? 'Online' : 'Offline'}
              </span>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px 32px' }}>
              <ConfigField label="Cluster-Name" value={cluster.name} readOnly />
              <ConfigField label="Provider" value={PROVIDER_LABELS[cluster.provider]} readOnly />
              <ConfigField label="Spark Version" value={form.sparkVersion}
                onChange={v => update('sparkVersion', v)} />
              <ConfigField label="Delta Lake Version" value={form.deltaVersion}
                onChange={v => update('deltaVersion', v)} />
            </div>
          </div>

          <div className="code-cell" style={{ padding: '20px 24px' }}>
            <div className="cell-header" style={{ marginBottom: 16 }}>
              <span style={{ fontSize: 15, fontWeight: 600 }}>Compute-Ressourcen</span>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px 32px' }}>
              <ConfigField label="Worker-Knoten" type="number" value={form.workerNodes}
                onChange={v => update('workerNodes', v)} />
              <ConfigField label="CPU-Kerne pro Knoten" type="number" value={form.cores}
                onChange={v => update('cores', v)} />
              <ConfigField label="Driver-Speicher (GB)" type="number" value={form.driverMemory}
                onChange={v => update('driverMemory', v)} />
              <ConfigField label="Worker-Speicher (GB)" type="number" value={form.workerMemory}
                onChange={v => update('workerMemory', v)} />
            </div>
            <div style={{ marginTop: 16, display: 'flex', alignItems: 'center', gap: 10 }}>
              <label style={{ fontSize: 13, color: 'var(--text-muted)', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 8 }}>
                <input
                  type="checkbox"
                  checked={form.autoScale}
                  onChange={e => update('autoScale', e.target.checked)}
                  style={{ width: 16, height: 16, accentColor: 'var(--accent-blue)', cursor: 'pointer' }}
                />
                Auto-Scaling aktivieren
              </label>
            </div>
          </div>

          <div className="code-cell" style={{ padding: '20px 24px' }}>
            <div className="cell-header" style={{ marginBottom: 16 }}>
              <span style={{ fontSize: 15, fontWeight: 600 }}>Logging & Monitoring</span>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px 32px' }}>
              <ConfigSelect label="Log-Level" value={form.logLevel}
                options={['DEBUG', 'INFO', 'WARN', 'ERROR']}
                onChange={v => update('logLevel', v)} />
              <ConfigField label="Metriken-Endpunkt" value={`metrics.aurora.local/${cluster.name.toLowerCase()}`} readOnly />
            </div>
          </div>

          <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
            <button
              style={{ padding: '8px 20px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-color)', background: 'transparent', color: 'var(--text-main)', cursor: 'pointer', fontSize: 13 }}
              onClick={() => navigate(-1)}
            >
              Abbrechen
            </button>
            <button
              style={{ padding: '8px 20px', borderRadius: 'var(--radius-sm)', border: 'none', background: 'var(--accent-blue)', color: '#fff', cursor: 'pointer', fontSize: 13, fontWeight: 600 }}
              onClick={() => navigate(-1)}
            >
              Änderungen speichern
            </button>
          </div>

        </section>
      </main>
    </>
  )
}

function ConfigField({ label, value, onChange, readOnly, type = 'text' }) {
  return (
    <div>
      <div style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 6, textTransform: 'uppercase', letterSpacing: '0.05em' }}>{label}</div>
      <input
        type={type}
        value={value}
        readOnly={readOnly}
        onChange={e => onChange?.(e.target.value)}
        style={{
          width: '100%', padding: '7px 10px', borderRadius: 'var(--radius-sm)',
          border: '1px solid var(--border-color)',
          background: readOnly ? 'var(--bg-card-hover)' : 'var(--bg-input, var(--bg-card))',
          color: readOnly ? 'var(--text-muted)' : 'var(--text-main)',
          fontSize: 13, outline: 'none', boxSizing: 'border-box',
        }}
      />
    </div>
  )
}

function ConfigSelect({ label, value, options, onChange }) {
  return (
    <div>
      <div style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 6, textTransform: 'uppercase', letterSpacing: '0.05em' }}>{label}</div>
      <select
        value={value}
        onChange={e => onChange(e.target.value)}
        style={{
          width: '100%', padding: '7px 10px', borderRadius: 'var(--radius-sm)',
          border: '1px solid var(--border-color)',
          background: 'var(--bg-input, var(--bg-card))', color: 'var(--text-main)',
          fontSize: 13, outline: 'none', cursor: 'pointer',
        }}
      >
        {options.map(o => <option key={o} value={o}>{o}</option>)}
      </select>
    </div>
  )
}

export function ProviderIcon({ provider, size = 22 }) {
  const s = size
  if (provider === 'local') {
    return (
      <span style={{
        display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
        width: s, height: s, borderRadius: 4,
        background: 'var(--bg-card-hover)', border: '1px solid var(--border-color)',
        fontSize: Math.round(s * 0.5), fontWeight: 700, color: 'var(--text-muted)',
        flexShrink: 0,
      }}>L</span>
    )
  }
  if (provider === 'aws') {
    return (
      <svg width={s} height={s} viewBox="0 0 24 24" style={{ flexShrink: 0 }}>
        <text x="12" y="11" textAnchor="middle" fontSize="7.5" fontWeight="800" fill="#FF9900" fontFamily="Arial,sans-serif">aws</text>
        <path d="M6.5 14.5 Q12 17 17.5 14.5" fill="none" stroke="#FF9900" strokeWidth="1.8" strokeLinecap="round" />
        <path d="M16.5 12.5 L18.5 14.5 L16.5 16" fill="none" stroke="#FF9900" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    )
  }
  if (provider === 'azure') {
    return (
      <svg width={s} height={s} viewBox="0 0 24 24" style={{ flexShrink: 0 }}>
        <path d="M10.5 3.5 L5 20.5 H10 L14.5 10.5 Z" fill="#0078D4" />
        <path d="M14.5 10.5 L19 20.5 H10 Z" fill="#50B0E8" opacity="0.85" />
        <path d="M10.5 3.5 L14.5 10.5 L19 20.5 H14 L10.5 3.5 Z" fill="#0078D4" opacity="0.5" />
      </svg>
    )
  }
  if (provider === 'gcp') {
    return (
      <svg width={s} height={s} viewBox="0 0 24 24" style={{ flexShrink: 0 }}>
        <path d="M12 6 L16 4 L20 8 L18 12 L12 12 Z" fill="#EA4335" />
        <path d="M12 6 L8 4 L4 8 L6 12 L12 12 Z" fill="#4285F4" />
        <path d="M6 12 L4 16 L8 20 L12 18 L12 12 Z" fill="#34A853" />
        <path d="M18 12 L20 16 L16 20 L12 18 L12 12 Z" fill="#FBBC04" />
      </svg>
    )
  }
  return null
}
