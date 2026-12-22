// Bereiche des Prototyps, noch ohne Backend.
const GROUPS = [
  { name: 'Data Engineering',    color: '#0078d4', bg: 'rgba(0,120,212,0.12)',   members: 3, desc: 'Entwicklung & Betrieb der Datenpipelines', perms: ['Pipelines', 'Compute', 'Explorer'] },
  { name: 'Analytics',           color: '#107c41', bg: 'rgba(16,124,65,0.12)',   members: 2, desc: 'Geschäftsanalysen und Berichte',            perms: ['Notebooks', 'SQL Editor', 'Catalog'] },
  { name: 'Administratoren',     color: '#a4262c', bg: 'rgba(164,38,44,0.12)',   members: 1, desc: 'Vollzugriff auf alle Plattformfunktionen',   perms: ['Alle Bereiche'] },
  { name: 'Viewer',              color: '#8764b8', bg: 'rgba(135,100,184,0.12)', members: 1, desc: 'Lesezugriff auf freigegebene Ressourcen',    perms: ['Explorer (Lesen)', 'Catalog (Lesen)'] },
]

export function Connections() {
  return (
    <>
      <div className="settings-page-title">Cloud-Verbindungen</div>
      <div className="settings-page-subtitle">Externe Datenspeicher und Cloud-Provider verbinden.</div>

      {/* AWS */}
      <div className="connection-card">
        <div className="connection-logo" style={{ background: '#f90', color: '#111' }}>
          <svg width="28" height="28" viewBox="0 0 24 24" fill="#111">
            <path d="M6.76 10.51C6.52 10.43 6.26 10.4 6 10.4c-1.5 0-2.5.95-2.5 2.35 0 1.05.6 1.75 1.5 2l.76.22v.73H3.5V17h4v-1.3c0-.95-.55-1.55-1.74-1.85l-.76-.2V12.9c0-.45.3-.7.75-.7.25 0 .5.05.76.15l.25.1V10.51zm3.74 3.44H9L8 10h-1l1.5 7H10l.5-2.5h1l.5 2.5h1.5l1.5-7H13l-1 3.95h-1.5zm6.5-3.44c-.24-.08-.5-.11-.76-.11-1.5 0-2.5.95-2.5 2.35 0 1.05.6 1.75 1.5 2l.76.22v.73H13.5V17h4v-1.3c0-.95-.55-1.55-1.74-1.85l-.76-.2V12.9c0-.45.3-.7.75-.7.25 0 .5.05.76.15l.25.1V10.51z"/>
          </svg>
        </div>
        <div className="connection-info">
          <div className="connection-name">Amazon Web Services (AWS)</div>
          <div className="connection-detail">us-east-1 · IAM Role: aurora-data-role · S3, RDS, Redshift</div>
        </div>
        <div className="connection-actions">
          <span className="badge badge-green"><span className="badge-dot"/>Verbunden</span>
          <button className="btn-secondary" style={{ fontSize: 12 }}>Bearbeiten</button>
          <button className="btn-secondary" style={{ fontSize: 12 }}>Testen</button>
        </div>
      </div>

      {/* Azure */}
      <div className="connection-card">
        <div className="connection-logo" style={{ background: '#0078d4', color: '#fff' }}>
          <svg width="28" height="28" viewBox="0 0 24 24" fill="white">
            <path d="M13.05 4.24L6.56 18.05l2.36.01 1.42-3.01H16l1.04 3H20L13.05 4.24zM13 7.9l2.26 5.34H11L13 7.9z"/>
          </svg>
        </div>
        <div className="connection-info">
          <div className="connection-name">Microsoft Azure</div>
          <div className="connection-detail">Europe West · Nicht verbunden</div>
        </div>
        <div className="connection-actions">
          <span className="badge badge-red">Nicht verbunden</span>
          <button className="btn-primary-sm" style={{ fontSize: 12 }}>Verbinden</button>
        </div>
      </div>

      {/* GCP */}
      <div className="connection-card">
        <div className="connection-logo" style={{ background: 'linear-gradient(135deg,#4285f4,#34a853,#fbbc05,#ea4335)', color: '#fff' }}>
          <svg width="24" height="24" viewBox="0 0 24 24" fill="white">
            <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-1 16v-2h2v2h-2zm1-4c-.55 0-1-.45-1-1V8c0-.55.45-1 1-1s1 .45 1 1v5c0 .55-.45 1-1 1z"/>
          </svg>
        </div>
        <div className="connection-info">
          <div className="connection-name">Google Cloud Platform (GCP)</div>
          <div className="connection-detail">europe-west3 · Service Account: aurora@aurora-prod.iam · BigQuery, GCS</div>
        </div>
        <div className="connection-actions">
          <span className="badge badge-green"><span className="badge-dot"/>Verbunden</span>
          <button className="btn-secondary" style={{ fontSize: 12 }}>Bearbeiten</button>
          <button className="btn-secondary" style={{ fontSize: 12 }}>Testen</button>
        </div>
      </div>

      {/* Kubernetes */}
      <div className="connection-card">
        <div className="connection-logo" style={{ background: 'rgba(50,108,229,0.12)', color: '#326ce5' }}>
          <svg width="26" height="26" viewBox="0 0 24 24" fill="#326ce5">
            <path d="M10.204 14.35l.007.01-.999 2.413a5.171 5.171 0 0 1-2.075-2.597l2.578-.437.004.005zm.268.38c.26.037.526.056.796.056.257 0 .507-.018.75-.052l1.22 2.376A8.85 8.85 0 0 1 12 17.2a8.85 8.85 0 0 1-1.23-.072l1.205-2.396zM6.22 12.01l-2.552.43A8.786 8.786 0 0 1 3.6 12c0-.147.005-.294.013-.44l2.53.43.077.02zm11.546-.42l2.564-.434c.013.148.02.296.02.444 0 .147-.005.293-.014.438l-2.552-.43-.018-.018zm-1.016-3.08c.44.526.8 1.123 1.057 1.77l-2.593.437a5.097 5.097 0 0 0-.966-1.64l2.502-.567zm-9.5.013l2.51.566a5.059 5.059 0 0 0-.965 1.637l-2.589-.436a8.82 8.82 0 0 1 1.044-1.767zm2.93-2.88c.648-.174 1.327-.267 2.026-.267.686 0 1.354.09 1.991.258l-.672 2.625a5.1 5.1 0 0 0-2.63.003l-.715-2.62zm3.66 7.99c-.26.47-.584.896-.958 1.262l-1.187-2.36a5.03 5.03 0 0 0 .832-1.047l2.573.439a8.86 8.86 0 0 1-1.26 1.706zm-5.293.05l-.003.005-1.195 2.361a8.87 8.87 0 0 1-.96-1.266l2.57-.44c.16.12.325.237.497.34z"/>
          </svg>
        </div>
        <div className="connection-info">
          <div className="connection-name">Kubernetes Cluster (On-Prem)</div>
          <div className="connection-detail">aurora-prod-k8s · Namespace: aurora-platform · 6 Worker Nodes</div>
        </div>
        <div className="connection-actions">
          <span className="badge badge-green"><span className="badge-dot"/>Verbunden</span>
          <button className="btn-secondary" style={{ fontSize: 12 }}>Bearbeiten</button>
        </div>
      </div>

      <button className="btn-secondary" style={{ marginTop: 8, display: 'flex', alignItems: 'center', gap: 6 }}>
        <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z" /></svg>
        Neue Verbindung hinzufügen
      </button>
    </>
  )
}

export function Groups() {
  return (
    <>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 6 }}>
        <div>
          <div className="settings-page-title">Gruppen & Teams</div>
          <div className="settings-page-subtitle">Organisiere Benutzer in Teams mit gemeinsamen Zugriffsrechten.</div>
        </div>
        <button className="btn-primary-sm" style={{ marginTop: 4 }}>+ Gruppe erstellen</button>
      </div>

      {GROUPS.map(g => (
        <div key={g.name} className="group-card">
          <div className="group-icon" style={{ background: g.bg }}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill={g.color}>
              <path d="M16 11c1.66 0 2.99-1.34 2.99-3S17.66 5 16 5c-1.66 0-3 1.34-3 3s1.34 3 3 3zm-8 0c1.66 0 2.99-1.34 2.99-3S9.66 5 8 5C6.34 5 5 6.34 5 8s1.34 3 3 3zm0 2c-2.33 0-7 1.17-7 3.5V19h14v-2.5c0-2.33-4.67-3.5-7-3.5zm8 0c-.29 0-.62.02-.97.05 1.16.84 1.97 1.97 1.97 3.45V19h6v-2.5c0-2.33-4.67-3.5-7-3.5z" />
            </svg>
          </div>
          <div className="group-card-info">
            <div className="group-card-name">{g.name}</div>
            <div className="group-card-meta">{g.desc}</div>
            <div style={{ display: 'flex', gap: 6, marginTop: 6, flexWrap: 'wrap' }}>
              {g.perms.map(p => (
                <span key={p} className="badge badge-blue" style={{ fontSize: 10.5 }}>{p}</span>
              ))}
            </div>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 8, flexShrink: 0 }}>
            <div style={{ fontSize: 20, fontWeight: 800, color: g.color }}>{g.members}</div>
            <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>Mitglieder</div>
            <button className="btn-secondary" style={{ fontSize: 11.5, padding: '4px 10px' }}>Bearbeiten</button>
          </div>
        </div>
      ))}
    </>
  )
}

export function License() {
  return (
    <>
      <div className="settings-page-title">Lizenz</div>
      <div className="settings-page-subtitle">Lizenzinformationen und Nutzungsgrenzen.</div>

      <div className="settings-card">
        <div className="settings-card-header">
          <div>
            <div className="settings-card-title">Aurora Data Platform — Enterprise</div>
            <div className="settings-card-subtitle">On-Premise Deployment · Gültig bis 31.12.2026</div>
          </div>
          <span className="badge badge-green"><span className="badge-dot"/>Aktiv</span>
        </div>
        <div className="settings-card-body">
          <div className="license-grid">
            <div className="license-stat">
              <div className="license-stat-value">6</div>
              <div className="license-stat-label">Benutzer</div>
            </div>
            <div className="license-stat">
              <div className="license-stat-value">12</div>
              <div className="license-stat-label">Max. Benutzer</div>
            </div>
            <div className="license-stat">
              <div className="license-stat-value">192</div>
              <div className="license-stat-label">Tage verbleibend</div>
            </div>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {[
              { label: 'Lizenzschlüssel',   value: 'AURA-ENT-2024-XXXX-YYYY-ZZZZ' },
              { label: 'Organisation',       value: 'ELCA Group AG' },
              { label: 'Lizenztyp',          value: 'Enterprise On-Premise' },
              { label: 'Support-Level',      value: 'Premium (24/7)' },
              { label: 'Ausgestellt am',     value: '01.01.2025' },
              { label: 'Ablaufdatum',        value: '31.12.2026' },
            ].map(row => (
              <div key={row.label} style={{ display: 'flex', gap: 16, fontSize: 13 }}>
                <div style={{ width: 160, flexShrink: 0, color: 'var(--text-muted)', fontWeight: 600 }}>{row.label}</div>
                <div style={{ color: 'var(--text-main)', fontFamily: row.label === 'Lizenzschlüssel' ? 'Consolas,monospace' : 'inherit' }}>{row.value}</div>
              </div>
            ))}
          </div>
        </div>
        <div className="settings-action-bar">
          <button className="btn-secondary">Lizenz exportieren</button>
          <button className="btn-primary-sm">Lizenz verlängern</button>
        </div>
      </div>
    </>
  )
}
