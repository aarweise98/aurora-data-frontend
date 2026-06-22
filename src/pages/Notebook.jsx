import { useState, useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { CLUSTERS } from '../data/clusters'
import { ProviderIcon } from './ClusterConfig'

const INITIAL_CELLS = [
  {
    id: 1,
    cellClass: 'cell-success',
    label: 'In [1]',
    statusNode: (
      <div style={{ color: 'var(--success-color)', fontWeight: 600 }}>
        <span>✓ Success</span> &bull; <span style={{ fontWeight: 'normal', color: 'var(--text-muted)' }}>vor 2 Min.</span>
      </div>
    ),
    code: `<span class="code-keyword">import</span> pyspark.sql.functions <span class="code-keyword">as</span> F<br>df_raw = spark.read.format(<span class="code-string">"jdbc"</span>).load()<br><span class="code-function">display</span>(df_raw)`,
    output: (
      <div className="cell-output">
        <div className="output-title">DataFrame Vorschau</div>
        <table className="data-table">
          <thead><tr><th>Region</th><th>Sales (EUR)</th></tr></thead>
          <tbody><tr><td>Bayern</td><td>1,980,210.50</td></tr></tbody>
        </table>
      </div>
    ),
  },
  {
    id: 2,
    cellClass: 'cell-running',
    label: 'In [*]',
    statusNode: <div style={{ color: 'var(--running-color)' }}><span>Running...</span></div>,
    code: `df_analytics = df_raw.cube(<span class="code-string">"region"</span>).count()<br>df_analytics.write.mode(<span class="code-string">"overwrite"</span>).saveAsTable(<span class="code-string">"aggregated_metrics"</span>)`,
    output: null,
    noRunIcon: true,
  },
  {
    id: 3,
    cellClass: 'cell-failed',
    label: 'In [2]',
    labelStyle: { color: 'var(--error-color)' },
    statusNode: <div style={{ color: 'var(--error-color)', fontWeight: 600 }}><span>✕ Failed</span></div>,
    code: `df_invalid = df_raw.select(<span class="code-string">"nicht_existierende_spalte"</span>)<br>df_invalid.show()`,
    output: (
      <div className="cell-output">
        <div className="output-title" style={{ color: 'var(--error-color)' }}>AnalysisException Error Traceback</div>
        <div className="error-traceback">AnalysisException: Cannot resolve column name "nicht_existierende_spalte"</div>
      </div>
    ),
  },
]

export default function Notebook() {
  const navigate = useNavigate()
  const [cells, setCells] = useState(INITIAL_CELLS)
  const cellCounterRef = useRef(INITIAL_CELLS.length)
  const [cluster, setCluster] = useState(CLUSTERS[0])
  const [showClusterDropdown, setShowClusterDropdown] = useState(false)
  const clusterContainerRef = useRef(null)

  useEffect(() => {
    function handleOutside(e) {
      if (clusterContainerRef.current && !clusterContainerRef.current.contains(e.target)) {
        setShowClusterDropdown(false)
      }
    }
    document.addEventListener('click', handleOutside)
    return () => document.removeEventListener('click', handleOutside)
  }, [])

  function addNewCell(afterIndex) {
    cellCounterRef.current++
    const newId = cellCounterRef.current
    setCells(prev => {
      const next = [...prev]
      next.splice(afterIndex + 1, 0, {
        id: newId,
        cellClass: '',
        label: `In [${newId}]`,
        statusNode: <div style={{ color: 'var(--text-muted)' }}>Bereit</div>,
        code: '# Neue Zelle generiert... Schreibe Python oder SQL Code',
        output: null,
        isNew: true,
      })
      return next
    })
  }

  return (
    <>
      <aside className="context-panel">
        <div className="panel-header">
          <div className="panel-title">OnPrem Workspace</div>
          <input type="text" className="search-box" placeholder="Suche in Notebooks..." />
        </div>
        <div className="tree-view">
          <div className="tree-item" style={{ opacity: 0.6 }}><span>production_pipelines /</span></div>
          <div className="tree-item active" style={{ marginLeft: '12px' }}><span>01_production_etl</span></div>
        </div>
      </aside>

      <main className="main-canvas">
        <header className="workspace-header">
          <div className="breadcrumbs">production_pipelines / <span>01_production_etl</span></div>

          <div className="cluster-switcher-container" ref={clusterContainerRef}>
            <div
              className="cluster-widget"
              onClick={(e) => { e.stopPropagation(); setShowClusterDropdown(v => !v) }}
            >
              <div className={`cluster-status-dot${cluster.status === 'offline' ? ' offline' : ''}`} />
              <div className="cluster-info">
                <div>{cluster.name}</div>
                <div>{cluster.meta}</div>
              </div>
              <ProviderIcon provider={cluster.provider} size={18} />
              <svg className="chevron-icon" viewBox="0 0 24 24">
                <path d="M7.41 8.59L12 13.17l4.59-4.58L18 10l-6 6-6-6 1.41-1.41z" />
              </svg>
            </div>

            <div className={`fluent-dropdown cluster-dropdown${showClusterDropdown ? ' show' : ''}`}>
              <div className="dropdown-header-text">Compute-Cluster wählen</div>
              {CLUSTERS.map(c => (
                <div
                  key={c.name}
                  className={`dropdown-item${cluster.name === c.name ? ' active-item' : ''}`}
                  onClick={() => { setCluster(c); setShowClusterDropdown(false) }}
                  style={{ display: 'flex', alignItems: 'center', gap: 8 }}
                >
                  <ProviderIcon provider={c.provider} size={18} />
                  <div style={{ flex: 1 }}>
                    <div>{c.name}</div>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{c.meta}</div>
                  </div>
                </div>
              ))}
              <div className="dropdown-divider" />
              <div
                className="dropdown-item"
                style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--accent-blue)' }}
                onClick={() => { setShowClusterDropdown(false); navigate('/cluster-config', { state: { clusterName: cluster.name } }) }}
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M19.14 12.94c.04-.3.06-.61.06-.94 0-.32-.02-.64-.07-.94l2.03-1.58c.18-.14.23-.41.12-.61l-1.92-3.32c-.12-.22-.37-.29-.59-.22l-2.39.96c-.5-.38-1.03-.7-1.62-.94l-.36-2.54c-.04-.24-.24-.41-.48-.41h-3.84c-.24 0-.43.17-.47.41l-.36 2.54c-.59.24-1.13.57-1.62.94l-2.39-.96c-.22-.08-.47 0-.59.22L2.74 8.87c-.12.21-.08.47.12.61l2.03 1.58c-.05.3-.09.63-.09.94s.02.64.07.94l-2.03 1.58c-.18.14-.23.41-.12.61l1.92 3.32c.12.22.37.29.59.22l2.39-.96c.5.38 1.03.7 1.62.94l.36 2.54c.05.24.24.41.48.41h3.84c.24 0 .44-.17.47-.41l.36-2.54c.59-.24 1.13-.56 1.62-.94l2.39.96c.22.08.47 0 .59-.22l1.92-3.32c.12-.22.07-.47-.12-.61l-2.01-1.58zM12 15.6c-1.98 0-3.6-1.62-3.6-3.6s1.62-3.6 3.6-3.6 3.6 1.62 3.6 3.6-1.62 3.6-3.6 3.6z" />
                </svg>
                Cluster konfigurieren
              </div>
            </div>
          </div>
        </header>

        <section className="notebook-container">
          {cells.map((cell, index) => (
            <div key={cell.id}>
              <div className={`code-cell ${cell.cellClass}${cell.isNew ? ' cell-animate-in' : ''}`}>
                <div className="cell-header">
                  <span style={cell.labelStyle}>{cell.label}</span>
                  {cell.statusNode}
                </div>
                <div className="cell-body">
                  <div
                    className="code-editor"
                    contentEditable
                    suppressContentEditableWarning
                    spellCheck={false}
                    dangerouslySetInnerHTML={{ __html: cell.code }}
                  />
                  <button className="run-fab">
                    {!cell.noRunIcon && (
                      <svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z" /></svg>
                    )}
                  </button>
                </div>
                {cell.output}
              </div>

              <div className="insert-cell-splitter">
                <div className="insert-actions-wrapper">
                  <button className="insert-btn" onClick={() => addNewCell(index)}>
                    <span>+</span> Code
                  </button>
                  <button className="insert-btn"><span>+</span> Markdown</button>
                </div>
              </div>
            </div>
          ))}
        </section>
      </main>
    </>
  )
}
