import { useState, useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { CLUSTERS } from '../data/clusters'
import { ProviderIcon } from './ClusterConfig'

const FILE_TREE = [
  { id: 1, name: 'archive_2025', type: 'folder' },
  { id: 2, name: 'raw_ingestion_scripts', type: 'folder' },
  { id: 3, name: '01_production_etl', type: 'notebook', lang: 'py' },
  { id: 4, name: '02_customer_churn_ml', type: 'notebook', lang: 'py' },
  { id: 5, name: '03_financial_reporting_sql', type: 'notebook', lang: 'sql' },
]

function FolderIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" style={{ color: '#ffca28', flexShrink: 0 }}>
      <path d="M10 4H4c-1.1 0-1.99.9-1.99 2L2 18c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V8c0-1.1-.9-2-2-2h-8l-2-2z" />
    </svg>
  )
}
function NbIcon({ lang }) {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"
      style={{ color: lang === 'sql' ? 'var(--accent-blue)' : 'var(--accent-cyan)', flexShrink: 0 }}>
      <path d="M19 3H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm-5 14H7v-2h7v2zm3-4H7v-2h10v2zm0-4H7V7h10v2z" />
    </svg>
  )
}

function simpleMarkdown(text) {
  return (text || '').split('\n').map((line, i) => {
    if (line.startsWith('## '))
      return <h3 key={i} style={{ fontSize: 14, fontWeight: 700, marginBottom: 4, color: 'var(--text-main)' }}>{line.slice(3)}</h3>
    if (line.startsWith('# '))
      return <h2 key={i} style={{ fontSize: 16, fontWeight: 700, marginBottom: 6, color: 'var(--text-main)' }}>{line.slice(2)}</h2>
    if (line.trim() === '')
      return <div key={i} style={{ height: 6 }} />
    return <p key={i} style={{ fontSize: 13, lineHeight: 1.6, color: 'var(--text-muted)', margin: 0 }}>{line}</p>
  })
}

function getSuccessOutput(type, code) {
  if (type === 'markdown') {
    return (
      <div className="cell-output" style={{ padding: '12px 20px 16px' }}>
        {simpleMarkdown(code)}
      </div>
    )
  }
  if (type === 'sql') {
    return (
      <div className="cell-output">
        <div className="output-title">Query Result &bull; <span style={{ fontWeight: 400, color: 'var(--text-muted)' }}>3 rows</span></div>
        <table className="data-table">
          <thead><tr><th>id</th><th>name</th><th>value</th></tr></thead>
          <tbody>
            <tr><td>1</td><td>Alpha</td><td>42.00</td></tr>
            <tr><td>2</td><td>Beta</td><td>17.50</td></tr>
            <tr><td>3</td><td>Gamma</td><td>98.10</td></tr>
          </tbody>
        </table>
      </div>
    )
  }
  return (
    <div className="cell-output">
      <div className="output-title">DataFrame Vorschau</div>
      <table className="data-table">
        <thead><tr><th>Region</th><th>Sales (EUR)</th></tr></thead>
        <tbody><tr><td>Bayern</td><td>1,980,210.50</td></tr></tbody>
      </table>
    </div>
  )
}

const INITIAL_CELLS = [
  {
    id: 1,
    cellClass: 'cell-success',
    type: 'code',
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
    type: 'code',
    label: 'In [*]',
    statusNode: <div style={{ color: 'var(--running-color)' }}><span>Running...</span></div>,
    code: `df_analytics = df_raw.cube(<span class="code-string">"region"</span>).count()<br>df_analytics.write.mode(<span class="code-string">"overwrite"</span>).saveAsTable(<span class="code-string">"aggregated_metrics"</span>)`,
    output: null,
    noRunIcon: true,
  },
  {
    id: 3,
    cellClass: 'cell-failed',
    type: 'code',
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
  const [activeFile, setActiveFile] = useState(3)
  const [collapsedFolders, setCollapsedFolders] = useState(new Set([1, 2]))
  const [saved, setSaved] = useState(false)

  useEffect(() => {
    function handleOutside(e) {
      if (clusterContainerRef.current && !clusterContainerRef.current.contains(e.target)) {
        setShowClusterDropdown(false)
      }
    }
    document.addEventListener('click', handleOutside)
    return () => document.removeEventListener('click', handleOutside)
  }, [])

  function saveNotebook() {
    setSaved(true)
    setTimeout(() => setSaved(false), 2000)
  }

  function addNewCell(afterIndex, type = 'code') {
    cellCounterRef.current++
    const newId = cellCounterRef.current
    const defaultCode =
      type === 'markdown' ? '## Abschnitt\n\nHier Beschreibung eingeben...'
      : type === 'sql' ? 'SELECT *\nFROM table_name\nLIMIT 10'
      : '# Neue Zelle'
    setCells(prev => {
      const next = [...prev]
      next.splice(afterIndex + 1, 0, {
        id: newId,
        cellClass: '',
        type,
        label: `In [${newId}]`,
        statusNode: <div style={{ color: 'var(--text-muted)' }}>Bereit</div>,
        code: defaultCode,
        output: null,
        isNew: true,
      })
      return next
    })
  }

  function runCell(cellId) {
    setCells(prev => prev.map(c =>
      c.id !== cellId ? c : {
        ...c,
        cellClass: 'cell-running',
        label: 'In [*]',
        noRunIcon: true,
        isNew: false,
        statusNode: <div style={{ color: 'var(--running-color)' }}><span>Running...</span></div>,
      }
    ))
    const delay = 900 + Math.floor(Math.random() * 1100)
    setTimeout(() => {
      setCells(prev => prev.map(c => {
        if (c.id !== cellId) return c
        return {
          ...c,
          cellClass: 'cell-success',
          label: `In [${cellCounterRef.current}]`,
          noRunIcon: false,
          statusNode: (
            <div style={{ color: 'var(--success-color)', fontWeight: 600 }}>
              <span>✓ Success</span> &bull; <span style={{ fontWeight: 'normal', color: 'var(--text-muted)' }}>gerade eben</span>
            </div>
          ),
          output: getSuccessOutput(c.type, c.code),
        }
      }))
    }, delay)
  }

  function toggleFolder(id) {
    setCollapsedFolders(prev => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const activeFileItem = FILE_TREE.find(f => f.id === activeFile)

  return (
    <>
      <aside className="context-panel">
        <div className="panel-header">
          <div className="panel-title">Dateien</div>
          <input type="text" className="search-box" placeholder="Suche in Dateien..." />
        </div>
        <div className="tree-view">
          {FILE_TREE.map(item => {
            if (item.type === 'folder') {
              const collapsed = collapsedFolders.has(item.id)
              return (
                <div key={item.id}
                  className="tree-item"
                  style={{ display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer', userSelect: 'none' }}
                  onClick={() => toggleFolder(item.id)}
                >
                  <svg width="10" height="10" viewBox="0 0 24 24" fill="currentColor"
                    style={{ color: 'var(--text-muted)', flexShrink: 0, transform: collapsed ? 'rotate(-90deg)' : 'rotate(0deg)', transition: 'transform 0.15s ease' }}>
                    <path d="M7 10l5 5 5-5z" />
                  </svg>
                  <FolderIcon />
                  <span style={{ fontSize: 12 }}>{item.name}</span>
                </div>
              )
            }
            return (
              <div key={item.id}
                className={`tree-item${activeFile === item.id ? ' active' : ''}`}
                style={{ display: 'flex', alignItems: 'center', gap: 6, paddingLeft: 18, cursor: 'pointer' }}
                onClick={() => setActiveFile(item.id)}
              >
                <NbIcon lang={item.lang} />
                <span style={{ fontSize: 12, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{item.name}</span>
              </div>
            )
          })}
        </div>
      </aside>

      <main className="main-canvas">
        <header className="workspace-header">
          <div className="breadcrumbs">
            Shared Pipelines / <span>{activeFileItem?.name ?? '01_production_etl'}</span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <button
              onClick={saveNotebook}
              style={{
                display: 'flex', alignItems: 'center', gap: 6,
                padding: '6px 14px', borderRadius: 'var(--radius-sm)',
                border: '1px solid var(--border-color)',
                background: saved ? 'var(--success-color)' : 'var(--bg-card)',
                color: saved ? '#fff' : 'var(--text-main)',
                cursor: 'pointer', fontSize: 12, fontWeight: 600,
                transition: 'background 0.3s ease, color 0.3s ease',
                flexShrink: 0,
              }}
            >
              {saved ? (
                <>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z" />
                  </svg>
                  Gespeichert
                </>
              ) : (
                <>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M17 3H5c-1.11 0-2 .9-2 2v14c0 1.1.89 2 2 2h14c1.1 0 2-.9 2-2V7l-4-4zm-5 16c-1.66 0-3-1.34-3-3s1.34-3 3-3 3 1.34 3 3-1.34 3-3 3zm3-10H5V5h10v4z" />
                  </svg>
                  Speichern
                </>
              )}
            </button>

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
          </div>
        </header>

        <section className="notebook-container">
          {cells.map((cell, index) => (
            <div key={cell.id}>
              <div className={[
                'code-cell',
                cell.cellClass,
                cell.isNew ? 'cell-animate-in' : '',
                cell.type === 'markdown' ? 'cell-markdown' : '',
                cell.type === 'sql' ? 'cell-sql' : '',
              ].filter(Boolean).join(' ')}>
                <div className="cell-header">
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    {cell.type !== 'code' && (
                      <span style={{
                        fontSize: 10, fontWeight: 700, letterSpacing: '0.05em',
                        padding: '1px 6px', borderRadius: 4,
                        background: cell.type === 'markdown' ? 'rgba(156,163,175,0.2)' : 'rgba(0,120,212,0.12)',
                        color: cell.type === 'markdown' ? 'var(--text-muted)' : 'var(--accent-blue)',
                        textTransform: 'uppercase', flexShrink: 0,
                      }}>
                        {cell.type === 'markdown' ? 'MD' : 'SQL'}
                      </span>
                    )}
                    <span style={cell.labelStyle}>{cell.label}</span>
                  </div>
                  {cell.statusNode}
                </div>
                <div className="cell-body">
                  {cell.type === 'markdown' ? (
                    <div
                      className="code-editor"
                      contentEditable
                      suppressContentEditableWarning
                      spellCheck={false}
                    >{cell.code}</div>
                  ) : (
                    <div
                      className="code-editor"
                      contentEditable
                      suppressContentEditableWarning
                      spellCheck={false}
                      dangerouslySetInnerHTML={{ __html: cell.code }}
                    />
                  )}
                  <button
                    className="run-fab"
                    onClick={() => { if (!cell.noRunIcon) runCell(cell.id) }}
                  >
                    {!cell.noRunIcon && (
                      <svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z" /></svg>
                    )}
                  </button>
                </div>
                {cell.output}
              </div>

              <div className="insert-cell-splitter">
                <div className="insert-actions-wrapper">
                  <button className="insert-btn" onClick={() => addNewCell(index, 'code')}>
                    <span>+</span> Code
                  </button>
                  <button className="insert-btn" onClick={() => addNewCell(index, 'sql')}
                    style={{ color: 'var(--accent-blue)' }}>
                    <span>+</span> SQL
                  </button>
                  <button className="insert-btn" onClick={() => addNewCell(index, 'markdown')}
                    style={{ color: 'var(--text-muted)' }}>
                    <span>+</span> Markdown
                  </button>
                </div>
              </div>
            </div>
          ))}
        </section>
      </main>
    </>
  )
}
