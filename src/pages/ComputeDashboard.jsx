export default function ComputeDashboard() {
  return (
    <main className="main-canvas monitor-canvas">
      <header className="workspace-header">
        <div className="page-title">
          Compute-Infrastruktur
          <span>Echtzeit-Überwachung der On-Premise Hardware</span>
        </div>
        <div style={{ fontSize: '13px', color: 'var(--text-muted)' }}>
          Status-Aktualisierung: <strong>Live (1s)</strong>
        </div>
      </header>

      <section className="metrics-summary-grid">
        <div className="metric-card">
          <div className="metric-label">Cluster Status</div>
          <div className="metric-value" style={{ color: '#22c55e' }}>Online</div>
          <div className="metric-subtext">Alle 8 OnPrem-Knoten fehlerfrei</div>
        </div>
        <div className="metric-card alert-card">
          <div className="metric-label">Gesamt CPU-Auslastung</div>
          <div className="metric-value">74.2 %</div>
          <div className="metric-subtext">Peak bei ETL-Pipeline #01</div>
          <div className="fluent-progress-bar">
            <div className="fluent-progress-fill" style={{ width: '74.2%', background: 'var(--warning-color)' }} />
          </div>
        </div>
        <div className="metric-card">
          <div className="metric-label">RAM Allokation</div>
          <div className="metric-value">
            54.8 GB <span style={{ fontSize: '16px', fontWeight: 400, color: 'var(--text-muted)' }}>/ 128 GB</span>
          </div>
          <div className="metric-subtext">73.2 GB Kapazität verbleibend</div>
          <div className="fluent-progress-bar">
            <div className="fluent-progress-fill" style={{ width: '42.8%' }} />
          </div>
        </div>
        <div className="metric-card">
          <div className="metric-label">Lokaler NVMe-Storage</div>
          <div className="metric-value">
            1.2 TB <span style={{ fontSize: '16px', fontWeight: 400, color: 'var(--text-muted)' }}>/ 4.0 TB</span>
          </div>
          <div className="metric-subtext">Data Lakehouse Caching Schicht</div>
          <div className="fluent-progress-bar">
            <div className="fluent-progress-fill" style={{ width: '30%' }} />
          </div>
        </div>
      </section>

      <section className="compute-details-split">
        <div className="panel-section">
          <div className="section-heading">Ressourcen-Auslastung (Letzte 60 Minuten)</div>
          <div className="live-graph-box">
            <svg width="100%" height="100%" viewBox="0 0 500 200" preserveAspectRatio="none">
              <line x1="0" y1="50" x2="500" y2="50" stroke="var(--border-color)" strokeWidth="1" />
              <line x1="0" y1="100" x2="500" y2="100" stroke="var(--border-color)" strokeWidth="1" />
              <line x1="0" y1="150" x2="500" y2="150" stroke="var(--border-color)" strokeWidth="1" />
              <path d="M 0,150 Q 50,80 100,120 T 200,60 T 300,90 T 400,40 T 500,70" fill="none" stroke="url(#sidebarAuroraGradient)" strokeWidth="3" />
              <path d="M 0,120 C 100,110 200,130 300,100 C 400,80 450,95 500,90" fill="none" stroke="#7000ff" strokeWidth="2" opacity="0.6" />
            </svg>
          </div>
          <div style={{ display: 'flex', gap: '20px', marginTop: '16px', fontSize: '12px', color: 'var(--text-muted)' }}>
            <div><span style={{ color: 'var(--accent-cyan)' }}>●</span> CPU Kernels</div>
            <div><span style={{ color: '#7000ff' }}>●</span> Hauptspeicher (RAM)</div>
          </div>
        </div>

        <div className="panel-section">
          <div className="section-heading">Bare-Metal Server Knoten-Status</div>
          <table className="node-list-table">
            <thead>
              <tr>
                <th>Knoten-ID</th>
                <th>Typ / Rolle</th>
                <th>CPU</th>
                <th>Status</th>
                <th>Aktion</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td><strong>node-master-01</strong></td>
                <td>Spark Master (Rack A)</td>
                <td>12%</td>
                <td><span className="badge badge-active"><span className="mini-dot" />Aktiv</span></td>
                <td><button className="action-icon-btn" title="Knoten konfigurieren">&#9881;</button></td>
              </tr>
              <tr>
                <td><strong>node-worker-01</strong></td>
                <td>Worker (BareMetal 01)</td>
                <td>92%</td>
                <td><span className="badge badge-warning"><span className="mini-dot" />Volllast</span></td>
                <td><button className="action-icon-btn" title="Knoten konfigurieren">&#9881;</button></td>
              </tr>
              <tr>
                <td><strong>node-worker-02</strong></td>
                <td>Worker (BareMetal 02)</td>
                <td>45%</td>
                <td><span className="badge badge-active"><span className="mini-dot" />Aktiv</span></td>
                <td><button className="action-icon-btn" title="Knoten konfigurieren">&#9881;</button></td>
              </tr>
              <tr>
                <td><strong>node-worker-03</strong></td>
                <td>Worker (BareMetal 03)</td>
                <td>0%</td>
                <td>
                  <span className="badge" style={{ background: 'rgba(255,255,255,0.05)', color: 'var(--text-muted)' }}>
                    <span className="mini-dot" />Standby
                  </span>
                </td>
                <td><button className="action-icon-btn" title="Knoten konfigurieren">&#9881;</button></td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </main>
  )
}
