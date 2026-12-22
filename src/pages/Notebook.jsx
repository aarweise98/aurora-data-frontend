import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import CodeEditor from '../components/CodeEditor'
import FileIcon from '../components/FileIcon'
import { CLUSTERS } from '../data/clusters'
import { inPlace, listFiles, SPACES } from '../lib/files'
import { parseNotebook, stringifyNotebook } from '../lib/notebook'
import { DocumentState, useDocument } from '../lib/useDocument'
import { ProviderIcon } from './ClusterConfig'
import { loadCatalogs, runQuery } from './sql/api'
import { ResultTable, summary } from './sql/panels'

const STARTER = stringifyNotebook([
  { type: 'markdown', source: '# Neues Notebook\nSQL-Zellen laufen direkt auf deiner Datenbank, ihre Ergebnisse erscheinen unter der Zelle.' },
  { type: 'sql', source: 'SELECT \'Hallo Aurora\' AS gruss, current_date AS heute' },
])

const TEMPLATES = {
  code: '',
  sql: 'SELECT *\nFROM ',
  markdown: '## Abschnitt\n',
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

/* Ordner und Notebooks beider Bereiche. Beim Suchen fallen leere Ordner weg. */
function NotebookTree({ activeId, onOpen }) {
  const [files, setFiles] = useState([])
  const [search, setSearch] = useState('')
  const [closed, setClosed] = useState(new Set())

  useEffect(() => { listFiles().then(setFiles).catch(() => {}) }, [activeId])

  const query = search.trim().toLowerCase()
  const matches = f => f.type === 'notebook' && f.name.toLowerCase().includes(query)
  const hasMatch = folder => files.some(f => f.parent === folder.id && (matches(f) || (f.type === 'folder' && hasMatch(f))))

  function toggle(id) {
    const next = new Set(closed)
    if (!next.delete(id)) next.add(id)
    setClosed(next)
  }

  const rows = (place, depth) => inPlace(files, place)
    .filter(f => matches(f) || (f.type === 'folder' && hasMatch(f)))
    .sort((a, b) => (a.type === b.type ? 0 : a.type === 'folder' ? -1 : 1))
    .flatMap(f => (f.type === 'folder'
      ? [<Row key={f.id} item={f} depth={depth} open={!closed.has(f.id)} onClick={() => toggle(f.id)} />,
        ...(closed.has(f.id) ? [] : rows({ space: f.space, parent: f.id }, depth + 1))]
      : [<Row key={f.id} item={f} depth={depth} active={f.id === activeId} onClick={() => onOpen(f.id)} />]))

  return (
    <aside className="context-panel notebook-files">
      <div className="panel-header">
        <div className="panel-title">Notebooks</div>
        <input type="search" className="search-box" placeholder="Notebook suchen" aria-label="Notebook suchen" value={search} onChange={e => setSearch(e.target.value)} />
      </div>
      <div className="tree-view">
        {Object.entries(SPACES).map(([space, label]) => {
          const found = rows({ space, parent: null }, 0)
          return found.length > 0 && <div key={space} className="tree-group"><small>{label}</small>{found}</div>
        })}
        {!files.some(matches) && <p className="tree-empty">{query ? 'Kein Notebook gefunden.' : 'Gespeicherte Notebooks erscheinen hier.'}</p>}
      </div>
    </aside>
  )
}

const Row = ({ item, depth, open, active, onClick }) => (
  <button className={`tree-item${active ? ' active' : ''}`} style={{ paddingLeft: 10 + depth * 16 }} title={item.name}
    aria-expanded={item.type === 'folder' ? open : undefined} onClick={onClick}>
    <FileIcon type={item.type} />
    <span>{item.name}</span>
  </button>
)

export default function Notebook() {
  const document = useDocument('notebook', STARTER)
  const { doc } = document
  const navigate = useNavigate()
  return (
    <>
      <NotebookTree activeId={doc?.file?.id} onOpen={id => navigate(`/notebook?datei=${id}`)} />
      {doc && <Cells key={doc.key} document={document} />}
    </>
  )
}

function ClusterSwitcher() {
  const navigate = useNavigate()
  const [cluster, setCluster] = useState(CLUSTERS[0])
  const [showClusterDropdown, setShowClusterDropdown] = useState(false)
  const clusterContainerRef = useRef(null)

  useEffect(() => {
    function handleOutside(e) {
      if (!clusterContainerRef.current?.contains(e.target)) setShowClusterDropdown(false)
    }
    window.addEventListener('click', handleOutside)
    return () => window.removeEventListener('click', handleOutside)
  }, [])

  return (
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
  )
}

function Cells({ document }) {
  const { doc, dirty } = document
  const [cells, setCells] = useState(() => {
    const parsed = parseNotebook(doc.text)
    return parsed.length ? parsed : [{ id: 1, type: 'code', source: '' }]
  })
  const [results, setResults] = useState({}) // je Zelle: { state, label, result, error, note }
  const [catalogs, setCatalogs] = useState([])
  const lastId = useRef(Math.max(...cells.map(c => c.id)))
  const runs = useRef(0)

  const refresh = () => loadCatalogs().then(setCatalogs).catch(() => {})
  useEffect(() => { refresh() }, [])

  function update(next) {
    setCells(next)
    document.change(stringifyNotebook(next))
  }

  function add(index, type) {
    lastId.current++
    update(cells.toSpliced(index + 1, 0, { id: lastId.current, type, source: TEMPLATES[type], isNew: true }))
  }

  const setResult = (id, result) => setResults(all => ({ ...all, [id]: result }))

  async function run(id) {
    const { type, source } = cells.find(c => c.id === id)
    if (results[id]?.state === 'running' || !source.trim()) return
    if (type === 'markdown') return setResult(id, results[id] ? undefined : { preview: true })
    if (type === 'code') return setResult(id, { note: 'Python läuft in Aurora noch nicht. Die Zelle wird aber mitgespeichert, SQL-Zellen kannst du schon ausführen.' })
    setResult(id, { state: 'running' })
    runs.current++
    const label = runs.current
    try {
      const result = await runQuery(crypto.randomUUID(), source)
      setResult(id, { state: 'success', label, result })
      if (result.columns.length === 0) refresh()
    } catch (e) {
      setResult(id, { state: 'failed', label, error: e.message })
    }
    return undefined
  }

  return (
    <main className="main-canvas">
      <header className="workspace-header">
        <div className="breadcrumbs">
          <span>{doc.file?.name || 'Neues Notebook'}</span>
          <DocumentState document={document} />
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <button className="toolbar-action-btn" title="Speichern (Strg/Cmd + S)" disabled={doc.file && !dirty} onClick={() => document.save()}>
            <svg viewBox="0 0 24 24"><path d="M17 3H5c-1.11 0-2 .9-2 2v14c0 1.1.89 2 2 2h14c1.1 0 2-.9 2-2V7l-4-4zm-5 16c-1.66 0-3-1.34-3-3s1.34-3 3-3 3 1.34 3 3-1.34 3-3 3zm3-10H5V5h10v4z" /></svg>
            Speichern
          </button>
          <button className="toolbar-action-btn" onClick={() => document.create(stringifyNotebook([]))}>Neues Notebook</button>
          <ClusterSwitcher />
        </div>
      </header>

      <section className="notebook-container">
        {cells.map((cell, index) => {
          const result = results[cell.id] || {}
          const running = result.state === 'running'
          return (
            <div key={cell.id}>
              <div className={`code-cell${result.state ? ` cell-${result.state}` : ''}${cell.isNew ? ' cell-animate-in' : ''}${cell.type === 'code' ? '' : ` cell-${cell.type}`}`}>
                <div className="cell-header">
                  <span>{{ code: 'Python', sql: 'SQL', markdown: 'Markdown' }[cell.type]}{result.label ? ` [${result.label}]` : running ? ' [*]' : ''}</span>
                  <div className="cell-status">
                    {running && <span style={{ color: 'var(--running-color)' }}>Läuft …</span>}
                    {result.result && <span><b style={{ color: 'var(--success-color)' }}>Fertig</b> {summary(result.result)}</span>}
                    {result.error && <b style={{ color: 'var(--error-color)' }}>Fehler</b>}
                    <button title="Zelle löschen" aria-label="Zelle löschen" disabled={cells.length === 1} onClick={() => update(cells.filter(c => c.id !== cell.id))}>
                      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7H6v12zM19 4h-3.500l-1-1h-5l-1 1H5v2h14V4z" /></svg>
                    </button>
                  </div>
                </div>
                <div className="cell-body">
                  <CodeEditor cell type={cell.type} label={`Zelle ${index + 1}`} initial={cell.source} catalogs={cell.type === 'sql' ? catalogs : undefined}
                    onChange={source => update(cells.map(c => (c.id === cell.id ? { ...c, source } : c)))} onRun={() => run(cell.id)} onSave={() => document.save()} />
                  <button className="run-fab" title={cell.type === 'markdown' ? 'Vorschau' : 'Ausführen (Strg/Cmd + Enter)'} onClick={() => run(cell.id)}>
                    <svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z" /></svg>
                  </button>
                </div>
                {result.preview && <div className="cell-output">{simpleMarkdown(cell.source)}</div>}
                {result.note && <div className="cell-output cell-note">{result.note}</div>}
                {result.error && <div className="cell-output"><div className="error-traceback" role="alert">{result.error}</div></div>}
                {result.result?.columns.length > 0 && <div className="cell-output"><ResultTable result={result.result} /></div>}
              </div>

              <div className="insert-cell-splitter">
                <div className="insert-actions-wrapper">
                  <button className="insert-btn" onClick={() => add(index, 'code')}><span>+</span> Python</button>
                  <button className="insert-btn" onClick={() => add(index, 'sql')} style={{ color: 'var(--accent-blue)' }}><span>+</span> SQL</button>
                  <button className="insert-btn" onClick={() => add(index, 'markdown')} style={{ color: 'var(--text-muted)' }}><span>+</span> Markdown</button>
                </div>
              </div>
            </div>
          )
        })}
      </section>
      {document.dialog}
    </main>
  )
}
