import { useState, useRef, useEffect, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'

// ── Virtual file system ───────────────────────────────────────────────────────
export const SHARED_FS = [
  {
    id: 1, name: 'archive_2025', type: 'folder', modified: 'Vor 3 Tagen', size: '--', creator: 'Aaron Weise',
    children: [
      { id: 11, name: 'etl_archive_2024',  type: 'folder',      modified: 'Vor 1 Monat',   size: '--',    creator: 'Maria Schmidt', children: [] },
      { id: 12, name: 'legacy_migrations', type: 'notebook-py', modified: 'Vor 2 Monaten', size: '18 KB', creator: 'Aaron Weise' },
    ],
  },
  {
    id: 2, name: 'raw_ingestion_scripts', type: 'folder', modified: 'Gestern, 16:45', size: '--', creator: 'Lukas Bauer',
    children: [
      { id: 21, name: 'ingest_postgres', type: 'notebook-py', modified: 'Gestern',       size: '24 KB', creator: 'Aaron Weise' },
      { id: 22, name: 'ingest_kafka',    type: 'notebook-py', modified: 'Vor 1 Woche',   size: '31 KB', creator: 'Lukas Bauer' },
    ],
  },
  { id: 3, name: '01_production_etl',         type: 'notebook-py',  modified: 'Gerade eben',   size: '42 KB',  creator: 'Aaron Weise' },
  { id: 4, name: '02_customer_churn_ml',       type: 'notebook-py',  modified: '11. Juni 2026', size: '128 KB', creator: 'Maria Schmidt' },
  { id: 5, name: '03_financial_reporting_sql', type: 'notebook-sql', modified: '04. Mai 2026',  size: '18 KB',  creator: 'Aaron Weise' },
]

export const PERSONAL_FS = [
  { id: 51, name: 'meine_analysen', type: 'folder', modified: 'Heute', size: '--', creator: 'Aaron Weise', children: [] },
  { id: 52, name: 'explorative_eda', type: 'notebook-py',  modified: 'Heute, 09:14', size: '33 KB', creator: 'Aaron Weise' },
  { id: 53, name: 'revenue_kpis',    type: 'notebook-sql', modified: 'Gestern',      size: '9 KB',  creator: 'Aaron Weise' },
]

// ── Tree helpers ──────────────────────────────────────────────────────────────
function getAtPath(root, pathIds) {
  let cur = root
  for (const id of pathIds) {
    const f = cur.find(i => i.id === id)
    if (!f?.children) return []
    cur = f.children
  }
  return cur
}

function addAtPath(root, pathIds, item) {
  if (pathIds.length === 0) return [...root, item]
  return root.map(n =>
    n.id === pathIds[0]
      ? { ...n, children: addAtPath(n.children ?? [], pathIds.slice(1), item) }
      : n
  )
}

function removeAtPath(root, pathIds, targetId) {
  if (pathIds.length === 0) return root.filter(n => n.id !== targetId)
  return root.map(n =>
    n.id === pathIds[0]
      ? { ...n, children: removeAtPath(n.children ?? [], pathIds.slice(1), targetId) }
      : n
  )
}

function renameAtPath(root, pathIds, targetId, newName) {
  if (pathIds.length === 0) return root.map(n => n.id === targetId ? { ...n, name: newName } : n)
  return root.map(n =>
    n.id === pathIds[0]
      ? { ...n, children: renameAtPath(n.children ?? [], pathIds.slice(1), targetId, newName) }
      : n
  )
}

function findAtPath(root, pathIds) {
  if (pathIds.length === 0) return null
  const node = root.find(n => n.id === pathIds[0])
  if (!node) return null
  if (pathIds.length === 1) return node
  return findAtPath(node.children ?? [], pathIds.slice(1))
}

// ── Icon components ───────────────────────────────────────────────────────────
function FolderIcon({ size = 18, muted = false }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill={muted ? 'var(--text-muted)' : '#ffca28'}>
      <path d="M10 4H4c-1.1 0-1.99.9-1.99 2L2 18c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V8c0-1.1-.9-2-2-2h-8l-2-2z" />
    </svg>
  )
}

function NotebookPyIcon({ size = 16 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="#0078d4">
      <path d="M19 3H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm-5 14H7v-2h7v2zm3-4H7v-2h10v2zm0-4H7V7h10v2z" />
    </svg>
  )
}

function NotebookSqlIcon({ size = 16 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="#00bcd4">
      <path d="M12 4c4.42 0 8-.9 8-2s-3.58-2-8-2-8 .9-8 2 3.58 2 8 2zm0 2c-4.42 0-8-.9-8-2v2c0 1.1 3.58 2 8 2s8-.9 8-2V4c0 1.1-3.58 2-8 2zm0 4c-4.42 0-8-.9-8-2v2c0 1.1 3.58 2 8 2s8-.9 8-2V8c0 1.1-3.58 2-8 2z" />
    </svg>
  )
}

function ItemIcon({ type, grid = false }) {
  const sz = grid ? 40 : 18
  if (type === 'folder')       return <FolderIcon size={grid ? 44 : sz} />
  if (type === 'notebook-sql') return <NotebookSqlIcon size={grid ? 36 : sz} />
  return <NotebookPyIcon size={grid ? 36 : sz} />
}

function PinIcon({ size = 14 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor">
      <path d="M17 12h-5v5h5v-5zM16 1v2H8V1H6v2H5c-1.11 0-1.99.9-1.99 2L3 19c0 1.1.89 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2h-1V1h-2zm3 18H5V8h14v11z" />
    </svg>
  )
}

function typeLabel(type) {
  if (type === 'folder')       return 'Ordner'
  if (type === 'notebook-sql') return 'SQL-Query'
  return 'Notebook (Python)'
}

const SORT_OPTIONS = [
  { key: 'name',     label: 'Name' },
  { key: 'type',     label: 'Typ' },
  { key: 'creator',  label: 'Erstellt von' },
  { key: 'modified', label: 'Geändert am' },
  { key: 'size',     label: 'Größe' },
]

// ── Main component ────────────────────────────────────────────────────────────
export default function FileBrowser() {
  const navigate = useNavigate()
  const idRef = useRef(200)

  const [sharedFs,   setSharedFs]   = useState(SHARED_FS)
  const [personalFs, setPersonalFs] = useState(PERSONAL_FS)
  const [quickAccess, setQuickAccess] = useState('shared')
  const [navPath,    setNavPath]    = useState([])        // [{ id, name }, ...]
  const [selectedId, setSelectedId] = useState(3)
  const [clipboard,  setClipboard]  = useState(null)     // { item, mode:'copy'|'cut', fsRoot, pathIds }
  const [viewMode,   setViewMode]   = useState('list')
  const [neuOpen,    setNeuOpen]    = useState(false)
  const [sortOpen,   setSortOpen]   = useState(false)
  const [sortBy,     setSortBy]     = useState('name')
  const [sortDir,    setSortDir]    = useState('asc')
  const [creating,   setCreating]   = useState(null)     // { type, name }
  const [renaming,   setRenaming]   = useState(null)     // { id, name }
  const [ctxMenu,    setCtxMenu]    = useState({ show: false, x: 0, y: 0, item: null })
  const [pinnedItems, setPinnedItems] = useState([])     // [{ id, name, type, fsRoot, navPath }]
  const [draggingId,  setDraggingId]  = useState(null)   // id being dragged
  const [dragOverId,  setDragOverId]  = useState(null)   // id of drop target ('__parent__' for ..)
  const [ribbonTab,   setRibbonTab]   = useState('start')

  const renameInputRef = useRef(null)
  const uploadInputRef = useRef(null)

  const [fs, setFs] = quickAccess === 'shared'
    ? [sharedFs, setSharedFs]
    : [personalFs, setPersonalFs]

  const pathIds      = navPath.map(s => s.id)
  const currentItems = getAtPath(fs, pathIds)

  const currentFolderInfo = useMemo(
    () => navPath.length > 0 ? findAtPath(fs, pathIds) : null,
    [fs, pathIds]
  )

  const sortedItems = useMemo(() => {
    const items = [...currentItems]
    items.sort((a, b) => {
      if (a.type === 'folder' && b.type !== 'folder') return -1
      if (a.type !== 'folder' && b.type === 'folder') return 1
      let av = '', bv = ''
      if (sortBy === 'name')     { av = a.name.toLowerCase(); bv = b.name.toLowerCase() }
      else if (sortBy === 'type')     { av = a.type; bv = b.type }
      else if (sortBy === 'creator')  { av = (a.creator || '').toLowerCase(); bv = (b.creator || '').toLowerCase() }
      else if (sortBy === 'modified') { av = a.modified || ''; bv = b.modified || '' }
      else if (sortBy === 'size')     { av = a.size || ''; bv = b.size || '' }
      const cmp = av < bv ? -1 : av > bv ? 1 : 0
      return sortDir === 'asc' ? cmp : -cmp
    })
    return items
  }, [currentItems, sortBy, sortDir])

  // Close menus on outside click
  useEffect(() => {
    function onDoc() {
      setNeuOpen(false)
      setSortOpen(false)
      setCtxMenu(c => ({ ...c, show: false }))
    }
    document.addEventListener('click', onDoc)
    return () => document.removeEventListener('click', onDoc)
  }, [])

  // Auto-focus rename / create input
  useEffect(() => {
    if ((renaming || creating) && renameInputRef.current) renameInputRef.current.focus()
  }, [renaming?.id, creating?.type])

  // ── Navigation ──────────────────────────────────────────────────────────────
  function switchQuickAccess(loc) { setQuickAccess(loc); setNavPath([]); setSelectedId(null) }
  function navigateInto(item) { setNavPath(p => [...p, { id: item.id, name: item.name }]); setSelectedId(null) }
  function navigateToIndex(idx) { setNavPath(p => p.slice(0, idx + 1)); setSelectedId(null) }
  function navigateToRoot() { setNavPath([]); setSelectedId(null) }
  function navigateUp() { if (navPath.length > 0) setNavPath(p => p.slice(0, -1)) }
  function navigateToPinned(pin) { setQuickAccess(pin.fsRoot); setNavPath(pin.navPath); setSelectedId(pin.id) }

  // ── FS operations ────────────────────────────────────────────────────────────
  function addItem(item) { setFs(prev => addAtPath(prev, pathIds, item)) }
  function removeItem(id) { setFs(prev => removeAtPath(prev, pathIds, id)); if (selectedId === id) setSelectedId(null) }
  function applyRename(id, newName) { setFs(prev => renameAtPath(prev, pathIds, id, newName)) }

  // ── Clipboard: copy & cut ────────────────────────────────────────────────────
  function doCopy(id) {
    const item = currentItems.find(i => i.id === id)
    if (item) setClipboard({ item, mode: 'copy', fsRoot: quickAccess, pathIds: [...pathIds] })
  }

  function doCut(id) {
    const item = currentItems.find(i => i.id === id)
    if (item) setClipboard({ item, mode: 'cut', fsRoot: quickAccess, pathIds: [...pathIds] })
  }

  function doPaste() {
    if (!clipboard) return
    if (clipboard.mode === 'cut') {
      const isSameFs = clipboard.fsRoot === quickAccess
      if (isSameFs) {
        setFs(prev => {
          const without = removeAtPath(prev, clipboard.pathIds, clipboard.item.id)
          return addAtPath(without, pathIds, { ...clipboard.item, modified: 'Gerade eben' })
        })
      } else {
        const setSrc = clipboard.fsRoot === 'shared' ? setSharedFs : setPersonalFs
        setSrc(prev => removeAtPath(prev, clipboard.pathIds, clipboard.item.id))
        setFs(prev => addAtPath(prev, pathIds, { ...clipboard.item, modified: 'Gerade eben' }))
      }
      setClipboard(null)
    } else {
      idRef.current++
      const copy = { ...clipboard.item, id: idRef.current, name: clipboard.item.name + ' (Kopie)', modified: 'Gerade eben' }
      if (copy.children) copy.children = []
      addItem(copy)
    }
  }

  // ── Pin to Schnellzugriff ────────────────────────────────────────────────────
  function doPin(id) {
    const item = currentItems.find(i => i.id === id)
    if (!item) return
    const key = `${quickAccess}-${id}`
    if (pinnedItems.find(p => p._key === key)) return
    setPinnedItems(prev => [...prev, { _key: key, id: item.id, name: item.name, type: item.type, fsRoot: quickAccess, navPath: [...navPath] }])
  }

  function doUnpin(key) { setPinnedItems(prev => prev.filter(p => p._key !== key)) }

  // ── Upload ───────────────────────────────────────────────────────────────────
  function handleUploadFiles(e) {
    const files = Array.from(e.target.files || [])
    files.forEach(file => {
      idRef.current++
      const isNotebook = file.name.endsWith('.ipynb') || file.name.endsWith('.py')
      const isSql = file.name.endsWith('.sql')
      addItem({
        id: idRef.current,
        name: file.name.replace(/\.[^.]+$/, ''),
        type: isSql ? 'notebook-sql' : isNotebook ? 'notebook-py' : 'notebook-py',
        modified: 'Gerade eben',
        size: file.size < 1024 ? `${file.size} B` : `${(file.size / 1024).toFixed(0)} KB`,
        creator: 'Aaron Weise',
      })
    })
    e.target.value = ''
  }

  // ── Download ─────────────────────────────────────────────────────────────────
  function doDownload(item) {
    const content = `# ${item.name}\n# Heruntergeladen aus Aurora Data Platform\n`
    const ext = item.type === 'notebook-sql' ? 'sql' : 'py'
    const blob = new Blob([content], { type: 'text/plain' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${item.name}.${ext}`
    a.click()
    URL.revokeObjectURL(url)
  }

  // ── Drag & Drop ──────────────────────────────────────────────────────────────
  function moveItemIntoFolder(draggedId, targetFolderId) {
    const draggedItem = currentItems.find(i => i.id === draggedId)
    if (!draggedItem) return
    setFs(prev => {
      const without = removeAtPath(prev, pathIds, draggedId)
      return addAtPath(without, [...pathIds, targetFolderId], { ...draggedItem, modified: 'Gerade eben' })
    })
  }

  function moveItemToParent(draggedId) {
    if (navPath.length === 0) return
    const draggedItem = currentItems.find(i => i.id === draggedId)
    if (!draggedItem) return
    const parentPathIds = pathIds.slice(0, -1)
    setFs(prev => {
      const without = removeAtPath(prev, pathIds, draggedId)
      return addAtPath(without, parentPathIds, { ...draggedItem, modified: 'Gerade eben' })
    })
  }

  // ── Create ───────────────────────────────────────────────────────────────────
  function startCreate(type) { setNeuOpen(false); setCtxMenu(c => ({ ...c, show: false })); setCreating({ type, name: '' }) }

  function commitCreate() {
    if (!creating) return
    const trimmed = creating.name.trim()
    if (!trimmed) { setCreating(null); return }
    idRef.current++
    addItem({
      id: idRef.current, name: trimmed, type: creating.type,
      modified: 'Gerade eben', size: creating.type === 'folder' ? '--' : '0 KB',
      creator: 'Aaron Weise',
      ...(creating.type === 'folder' ? { children: [] } : {}),
    })
    setSelectedId(idRef.current)
    setCreating(null)
  }

  // ── Rename ───────────────────────────────────────────────────────────────────
  function startRename(item) { setCtxMenu(c => ({ ...c, show: false })); setRenaming({ id: item.id, name: item.name }) }

  function commitRename() {
    if (renaming && renaming.name.trim()) applyRename(renaming.id, renaming.name.trim())
    setRenaming(null)
  }

  // ── Context menu ─────────────────────────────────────────────────────────────
  function openCtxItem(e, item) {
    e.preventDefault(); e.stopPropagation()
    setCtxMenu({ show: true, x: e.clientX, y: e.clientY, item })
    setSelectedId(item.id)
  }

  function openCtxBg(e) {
    e.preventDefault()
    setCtxMenu({ show: true, x: e.clientX, y: e.clientY, item: null })
    setSelectedId(null)
  }

  function ctxDo(fn) { setCtxMenu(c => ({ ...c, show: false })); fn() }

  // ── Item interaction ─────────────────────────────────────────────────────────
  function onItemClick(e, item) { e.stopPropagation(); setSelectedId(item.id) }

  function onItemDblClick(item) {
    if (item.type === 'folder') { navigateInto(item); return }
    navigate('/notebook')
  }

  // ── Sort ─────────────────────────────────────────────────────────────────────
  function doSort(key) {
    if (sortBy === key) setSortDir(d => d === 'asc' ? 'desc' : 'asc')
    else { setSortBy(key); setSortDir('asc') }
    setSortOpen(false)
  }

  const selectedItem = currentItems.find(i => i.id === selectedId)
  const baseLabel    = quickAccess === 'shared' ? 'Shared Pipelines' : 'Eigene Notebooks'
  const isCutting    = id => clipboard?.mode === 'cut' && clipboard.item.id === id && clipboard.fsRoot === quickAccess

  // ── Render ────────────────────────────────────────────────────────────────────
  return (
    <>
      {/* Left navigation pane */}
      <aside className="navigation-pane">
        <div className="pane-section-title">Schnellzugriff</div>
        <div className={`pane-link${quickAccess === 'shared' ? ' active' : ''}`}
          onClick={() => switchQuickAccess('shared')}>
          <svg viewBox="0 0 24 24" fill="currentColor" style={{ width: 16, height: 16 }}>
            <path d="M10 4H4c-1.1 0-1.99.9-1.99 2L2 18c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V8c0-1.1-.9-2-2-2h-8l-2-2z" />
          </svg>
          <span>Shared Pipelines</span>
        </div>
        <div className={`pane-link${quickAccess === 'personal' ? ' active' : ''}`}
          onClick={() => switchQuickAccess('personal')}>
          <svg viewBox="0 0 24 24" fill="currentColor" style={{ width: 16, height: 16 }}>
            <path d="M19 3H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm-5 14H7v-2h7v2zm3-4H7v-2h10v2zm0-4H7V7h10v2z" />
          </svg>
          <span>Eigene Notebooks</span>
        </div>

        {pinnedItems.length > 0 && (
          <>
            <div className="pane-section-title" style={{ marginTop: 16 }}>Angeheftet</div>
            {pinnedItems.map(pin => (
              <div key={pin._key} className="pane-pinned-item" onClick={() => navigateToPinned(pin)}
                title={`${pin.fsRoot === 'shared' ? 'Shared Pipelines' : 'Eigene Notebooks'}${pin.navPath.map(s => ' › ' + s.name).join('')}`}>
                <ItemIcon type={pin.type} />
                <span style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontSize: 12.5 }}>
                  {pin.name}
                </span>
                <button className="pin-remove-btn" onClick={e => { e.stopPropagation(); doUnpin(pin._key) }} title="Lösen">×</button>
              </div>
            ))}
          </>
        )}
      </aside>

      {/* Main explorer */}
      <main className="explorer-canvas"
        onClick={() => { setSelectedId(null); setNeuOpen(false); setSortOpen(false); setCtxMenu(c => ({ ...c, show: false })) }}>

        {/* Ribbon tab bar */}
        <div className="ribbon-tab-bar">
          {[{id:'start',label:'Start'},{id:'ansicht',label:'Ansicht'},{id:'freigabe',label:'Freigabe'}].map(t => (
            <button key={t.id} className={`ribbon-tab${ribbonTab===t.id?' active':''}`}
              onClick={e => { e.stopPropagation(); setRibbonTab(t.id) }}>{t.label}</button>
          ))}
        </div>

        {/* Ribbon bar */}
        <div className="ribbon-bar" onClick={e => e.stopPropagation()}>
          {ribbonTab === 'start' && (<>
            {/* Erstellen */}
            <div className="ribbon-section">
              <div className="ribbon-items">
                <div className="toolbar-btn-wrapper">
                  <button className="ribbon-item ribbon-item--primary"
                    onClick={e => { e.stopPropagation(); setNeuOpen(v => !v) }}>
                    <svg width="26" height="26" viewBox="0 0 24 24" fill="currentColor"><path d="M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z" /></svg>
                    <span>Neu ▾</span>
                  </button>
                  {neuOpen && (
                    <div className="neu-dropdown" onClick={e => e.stopPropagation()}>
                      <div className="neu-dropdown-item" onClick={() => startCreate('folder')}><FolderIcon size={14} />Neuer Ordner</div>
                      <div className="neu-dropdown-item" onClick={() => startCreate('notebook-py')}><NotebookPyIcon size={14} />Notebook (Python)</div>
                      <div className="neu-dropdown-item" onClick={() => startCreate('notebook-sql')}><NotebookSqlIcon size={14} />SQL-Query</div>
                    </div>
                  )}
                </div>
              </div>
              <div className="ribbon-section-label">Erstellen</div>
            </div>
            <div className="ribbon-sep" />
            {/* Zwischenablage */}
            <div className="ribbon-section">
              <div className="ribbon-items">
                <button className="ribbon-item"
                  style={{ opacity: selectedId ? 1 : 0.4, pointerEvents: selectedId ? 'auto' : 'none' }}
                  onClick={() => selectedId && doCut(selectedId)}>
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor"><path d="M9.64 7.64c.23-.5.36-1.05.36-1.64 0-2.21-1.79-4-4-4S2 3.79 2 6s1.79 4 4 4c.59 0 1.14-.13 1.64-.36L10 12l-2.36 2.36C7.14 14.13 6.59 14 6 14c-2.21 0-4 1.79-4 4s1.79 4 4 4 4-1.79 4-4c0-.59-.13-1.14-.36-1.64L12 14l7 7h3v-1L9.64 7.64z" /></svg>
                  <span>Ausschneiden</span>
                </button>
                <button className="ribbon-item"
                  style={{ opacity: selectedId ? 1 : 0.4, pointerEvents: selectedId ? 'auto' : 'none' }}
                  onClick={() => selectedId && doCopy(selectedId)}>
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor"><path d="M16 1H4c-1.1 0-2 .9-2 2v14h2V3h12V1zm3 4H8c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h11c1.1 0 2-.9 2-2V7c0-1.1-.9-2-2-2zm0 16H8V7h11v14z" /></svg>
                  <span>Kopieren</span>
                </button>
                <button className="ribbon-item"
                  style={{ opacity: clipboard ? 1 : 0.4, pointerEvents: clipboard ? 'auto' : 'none' }}
                  title={clipboard ? `${clipboard.mode === 'cut' ? 'Verschieben' : 'Einfügen'}: ${clipboard.item.name}` : 'Einfügen'}
                  onClick={doPaste}>
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor"><path d="M19 2h-4.18C14.4.84 13.3 0 12 0c-1.3 0-2.4.84-2.82 2H5c-1.1 0-2 .9-2 2v16c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zm-7 0c.55 0 1 .45 1 1s-.45 1-1 1-1-.45-1-1 .45-1 1-1zm7 18H5V4h2v3h10V4h2v16z" /></svg>
                  <span>Einfügen{clipboard ? ' ✓' : ''}</span>
                </button>
              </div>
              <div className="ribbon-section-label">Zwischenablage</div>
            </div>
            <div className="ribbon-sep" />
            {/* Verwalten */}
            <div className="ribbon-section">
              <div className="ribbon-items">
                <button className="ribbon-item"
                  style={{ opacity: selectedId ? 1 : 0.4, pointerEvents: selectedId ? 'auto' : 'none' }}
                  onClick={() => { if (selectedItem) startRename(selectedItem) }}>
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor"><path d="M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM20.71 7.04c.39-.39.39-1.02 0-1.41l-2.34-2.34c-.39-.39-1.02-.39-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z" /></svg>
                  <span>Umbenennen</span>
                </button>
                <button className="ribbon-item"
                  style={{ color: 'var(--error-color)', opacity: selectedId ? 1 : 0.4, pointerEvents: selectedId ? 'auto' : 'none' }}
                  onClick={() => selectedId && removeItem(selectedId)}>
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor"><path d="M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7H6v12zM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4z" /></svg>
                  <span>Löschen</span>
                </button>
                <button className="ribbon-item"
                  style={{ opacity: selectedId ? 1 : 0.4, pointerEvents: selectedId ? 'auto' : 'none' }}
                  onClick={() => selectedId && doPin(selectedId)}>
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor"><path d="M16 9V4h1c.55 0 1-.45 1-1s-.45-1-1-1H7c-.55 0-1 .45-1 1s.45 1 1 1h1v5c0 1.66-1.34 3-3 3v2h5.97v7l1 1 1-1v-7H19v-2c-1.66 0-3-1.34-3-3z" /></svg>
                  <span>Anheften</span>
                </button>
              </div>
              <div className="ribbon-section-label">Verwalten</div>
            </div>
            <div className="ribbon-sep" />
            {/* Dateien: Upload & Download */}
            <div className="ribbon-section">
              <div className="ribbon-items">
                <button className="ribbon-item"
                  onClick={() => uploadInputRef.current?.click()}>
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M19 9h-4V3H9v6H5l7 7 7-7zm-8 2V5h2v6h1.17L12 13.17 9.83 11H11zm-6 7v2h14v-2H5z" transform="scale(1,-1) translate(0,-24)" />
                    <path d="M5 18v2h14v-2H5zM12 3L5 10h4v6h6v-6h4z" />
                  </svg>
                  <span>Hochladen</span>
                </button>
                <button className="ribbon-item"
                  style={{ opacity: (selectedItem && selectedItem.type !== 'folder') ? 1 : 0.4, pointerEvents: (selectedItem && selectedItem.type !== 'folder') ? 'auto' : 'none' }}
                  onClick={() => selectedItem && selectedItem.type !== 'folder' && doDownload(selectedItem)}>
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M19 9h-4V3H9v6H5l7 7 7-7zM5 18v2h14v-2H5z" />
                  </svg>
                  <span>Herunterladen</span>
                </button>
              </div>
              <div className="ribbon-section-label">Dateien</div>
            </div>
            <div className="ribbon-sep" />
            {/* Ansicht (quick toggle in Start tab) */}
            <div className="ribbon-section">
              <div className="ribbon-items">
                <button className={`ribbon-item${viewMode === 'list' ? ' ribbon-item--active' : ''}`}
                  onClick={() => setViewMode('list')}>
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor"><path d="M4 14h16v-2H4v2zm0 4h16v-2H4v2zM4 10h16V8H4v2zm0-4v2h16V6H4z" /></svg>
                  <span>Liste</span>
                </button>
                <button className={`ribbon-item${viewMode === 'grid' ? ' ribbon-item--active' : ''}`}
                  onClick={() => setViewMode('grid')}>
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor"><path d="M4 11h5V5H4v6zm0 7h5v-6H4v6zm7 0h5v-6h-5v6zm6 0h5v-6h-5v6zm-6-7h5V5h-5v6zm6-7v6h5V5h-5z" /></svg>
                  <span>Kacheln</span>
                </button>
              </div>
              <div className="ribbon-section-label">Ansicht</div>
            </div>
          </>)}

          {ribbonTab === 'ansicht' && (<>
            {/* Layout */}
            <div className="ribbon-section">
              <div className="ribbon-items">
                <button className={`ribbon-item${viewMode === 'list' ? ' ribbon-item--active' : ''}`} onClick={() => setViewMode('list')}>
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor"><path d="M4 14h16v-2H4v2zm0 4h16v-2H4v2zM4 10h16V8H4v2zm0-4v2h16V6H4z" /></svg>
                  <span>Details</span>
                </button>
                <button className={`ribbon-item${viewMode === 'grid' ? ' ribbon-item--active' : ''}`} onClick={() => setViewMode('grid')}>
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor"><path d="M4 11h5V5H4v6zm0 7h5v-6H4v6zm7 0h5v-6h-5v6zm6 0h5v-6h-5v6zm-6-7h5V5h-5v6zm6-7v6h5V5h-5z" /></svg>
                  <span>Kacheln</span>
                </button>
              </div>
              <div className="ribbon-section-label">Layout</div>
            </div>
            <div className="ribbon-sep" />
            {/* Sortieren */}
            <div className="ribbon-section">
              <div className="ribbon-items">
                {SORT_OPTIONS.map(opt => (
                  <button key={opt.key}
                    className={`ribbon-item${sortBy === opt.key ? ' ribbon-item--active' : ''}`}
                    onClick={() => doSort(opt.key)}>
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" style={{ opacity: 0.8 }}>
                      <path d="M3 18h6v-2H3v2zM3 6v2h18V6H3zm0 7h12v-2H3v2z" />
                    </svg>
                    <span>{opt.label}{sortBy === opt.key ? (sortDir === 'asc' ? ' ↑' : ' ↓') : ''}</span>
                  </button>
                ))}
              </div>
              <div className="ribbon-section-label">Sortieren nach</div>
            </div>
          </>)}

          {ribbonTab === 'freigabe' && (<>
            <div className="ribbon-section">
              <div className="ribbon-items">
                <button className="ribbon-item" style={{ opacity: selectedId ? 1 : 0.4, pointerEvents: selectedId ? 'auto' : 'none' }}>
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor"><path d="M18 16.08c-.76 0-1.44.3-1.96.77L8.91 12.7c.05-.23.09-.46.09-.7s-.04-.47-.09-.7l7.05-4.11c.54.5 1.25.81 2.04.81 1.66 0 3-1.34 3-3s-1.34-3-3-3-3 1.34-3 3c0 .24.04.47.09.7L8.04 9.81C7.5 9.31 6.79 9 6 9c-1.66 0-3 1.34-3 3s1.34 3 3 3c.79 0 1.5-.31 2.04-.81l7.12 4.16c-.05.21-.08.43-.08.65 0 1.61 1.31 2.92 2.92 2.92 1.61 0 2.92-1.31 2.92-2.92s-1.31-2.92-2.92-2.92z" /></svg>
                  <span>Teilen</span>
                </button>
                <button className="ribbon-item" style={{ opacity: selectedId ? 1 : 0.4, pointerEvents: selectedId ? 'auto' : 'none' }}>
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor"><path d="M12 1L3 5v6c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V5l-9-4zm0 4l5 2.18V11c0 3.5-2.33 6.79-5 7.93-2.67-1.14-5-4.43-5-7.93V7.18L12 5z" /></svg>
                  <span>Berechtigungen</span>
                </button>
                <button className="ribbon-item" style={{ opacity: selectedId ? 1 : 0.4, pointerEvents: selectedId ? 'auto' : 'none' }}>
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor"><path d="M16 6l2.29 2.29-4.88 4.88-4-4L2 16.59 3.41 18l6-6 4 4 6.3-6.29L22 12V6z" /></svg>
                  <span>Verlauf</span>
                </button>
              </div>
              <div className="ribbon-section-label">Freigabe</div>
            </div>
          </>)}
        </div>

        {/* Breadcrumb / address bar */}
        <div className="address-bar" style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 0 }}>
          {navPath.length > 0 && (
            <button className="toolbar-btn" style={{ padding: '2px 8px', marginRight: 6, height: 28, minWidth: 0 }}
              onClick={navigateUp} title="Übergeordneter Ordner (..)">
              <svg viewBox="0 0 24 24"><path d="M20 11H7.83l5.59-5.59L12 4l-8 8 8 8 1.41-1.41L7.83 13H20v-2z" /></svg>
            </button>
          )}
          <span className="breadcrumb-seg" onClick={navigateToRoot}>{baseLabel}</span>
          {navPath.map((seg, i) => (
            <span key={seg.id} style={{ display: 'inline-flex', alignItems: 'center' }}>
              <span className="breadcrumb-sep">›</span>
              <span
                className="breadcrumb-seg"
                style={i === navPath.length - 1 ? { color: 'var(--text-main)', fontWeight: 500, cursor: 'default' } : {}}
                onClick={i < navPath.length - 1 ? () => navigateToIndex(i) : undefined}
              >{seg.name}</span>
            </span>
          ))}
        </div>

        {/* File container */}
        <div className={`file-container view-${viewMode}`}
          onClick={e => { e.stopPropagation(); setSelectedId(null) }}
          onContextMenu={openCtxBg}>

          {/* List header */}
          {viewMode === 'list' && (
            <div className="list-header-row">
              <div>Name</div>
              <div>Typ</div>
              <div>Erstellt von</div>
              <div>Geändert am</div>
              <div>Größe</div>
            </div>
          )}

          {/* Inline creation row */}
          {creating && (
            <div className="explorer-item" style={{ background: 'rgba(0,120,212,0.06)' }}
              onClick={e => e.stopPropagation()}>
              <div className="item-icon-title-wrapper">
                <div className={`item-icon ${creating.type === 'folder' ? 'folder-icon' : 'notebook-icon'}`}>
                  <ItemIcon type={creating.type} grid={viewMode === 'grid'} />
                </div>
                <input ref={renameInputRef} className="inline-rename-input"
                  value={creating.name} placeholder="Name eingeben…"
                  onChange={e => setCreating(c => ({ ...c, name: e.target.value }))}
                  onBlur={commitCreate}
                  onKeyDown={e => { if (e.key === 'Enter') commitCreate(); if (e.key === 'Escape') setCreating(null) }}
                />
              </div>
              {viewMode === 'list' && (
                <>
                  <div className="item-meta-row">{typeLabel(creating.type)}</div>
                  <div className="item-meta-row">Aaron Weise</div>
                  <div className="item-meta-row">Gerade eben</div>
                  <div className="item-meta-row">--</div>
                </>
              )}
            </div>
          )}

          {/* Virtual: .. (parent dir) */}
          {navPath.length > 0 && (
            <div className={`explorer-item explorer-item--virtual${dragOverId === '__parent__' ? ' drag-target' : ''}`}
              onDoubleClick={navigateUp}
              onContextMenu={e => { e.preventDefault(); e.stopPropagation() }}
              onClick={e => e.stopPropagation()}
              onDragOver={e => { if (!draggingId) return; e.preventDefault(); e.dataTransfer.dropEffect = 'move'; setDragOverId('__parent__') }}
              onDragLeave={() => setDragOverId(null)}
              onDrop={e => { e.preventDefault(); e.stopPropagation(); const id = draggingId; setDragOverId(null); setDraggingId(null); if (id) moveItemToParent(id) }}>
              <div className="item-icon-title-wrapper">
                <div className="item-icon folder-icon"><FolderIcon size={18} muted /></div>
                <div className="item-name item-dotdot">..</div>
              </div>
              {viewMode === 'list' && (
                <>
                  <div className="item-meta-row" style={{ color: 'var(--text-muted)' }}>Übergeordneter Ordner</div>
                  <div className="item-meta-row">–</div>
                  <div className="item-meta-row">–</div>
                  <div className="item-meta-row">–</div>
                </>
              )}
            </div>
          )}

          {/* Virtual: . (current dir) */}
          {navPath.length > 0 && (
            <div className="explorer-item explorer-item--virtual"
              onContextMenu={e => { e.preventDefault(); e.stopPropagation() }}
              onClick={e => e.stopPropagation()}>
              <div className="item-icon-title-wrapper">
                <div className="item-icon folder-icon"><FolderIcon size={18} muted /></div>
                <div className="item-name item-dot">.</div>
              </div>
              {viewMode === 'list' && (
                <>
                  <div className="item-meta-row" style={{ color: 'var(--text-muted)' }}>Aktueller Ordner</div>
                  <div className="item-meta-row">{currentFolderInfo?.creator || '–'}</div>
                  <div className="item-meta-row">{currentFolderInfo?.modified || '–'}</div>
                  <div className="item-meta-row">–</div>
                </>
              )}
            </div>
          )}

          {currentItems.length === 0 && !creating && (
            <div style={{ padding: '40px 24px', color: 'var(--text-muted)', fontSize: 13, textAlign: 'center' }}>
              Dieser Ordner ist leer.<br />
              <span style={{ fontSize: 12, opacity: 0.7 }}>Klicke „+ Neu" oder rechtsklicke, um eine Datei oder einen Ordner zu erstellen.</span>
            </div>
          )}

          {sortedItems.map(item => {
            const isFolder = item.type === 'folder'
            const isDraggingThis = draggingId === item.id
            const isDropTarget  = dragOverId === item.id
            return (
              <div key={item.id}
                className={[
                  'explorer-item',
                  selectedId === item.id    ? 'selected'     : '',
                  isCutting(item.id)        ? 'item-cutting' : '',
                  isDraggingThis            ? 'item-dragging' : '',
                  isDropTarget              ? 'drag-target'  : '',
                ].filter(Boolean).join(' ')}
                draggable={!renaming}
                onClick={e => onItemClick(e, item)}
                onDoubleClick={() => onItemDblClick(item)}
                onContextMenu={e => openCtxItem(e, item)}
                onDragStart={e => {
                  e.dataTransfer.effectAllowed = 'move'
                  e.dataTransfer.setData('text/plain', String(item.id))
                  setDraggingId(item.id)
                }}
                onDragEnd={() => { setDraggingId(null); setDragOverId(null) }}
                onDragOver={isFolder ? e => {
                  if (!draggingId || draggingId === item.id) return
                  e.preventDefault()
                  e.dataTransfer.dropEffect = 'move'
                  setDragOverId(item.id)
                } : undefined}
                onDragLeave={isFolder ? () => setDragOverId(null) : undefined}
                onDrop={isFolder ? e => {
                  e.preventDefault(); e.stopPropagation()
                  const id = draggingId
                  setDragOverId(null); setDraggingId(null)
                  if (id && id !== item.id) moveItemIntoFolder(id, item.id)
                } : undefined}>
                <div className="item-icon-title-wrapper">
                  <div className={`item-icon ${isFolder ? 'folder-icon' : 'notebook-icon'}`}>
                    <ItemIcon type={item.type} grid={viewMode === 'grid'} />
                  </div>
                  {renaming?.id === item.id ? (
                    <input ref={renameInputRef} className="inline-rename-input"
                      value={renaming.name}
                      onChange={e => setRenaming(r => ({ ...r, name: e.target.value }))}
                      onBlur={commitRename}
                      onKeyDown={e => { if (e.key === 'Enter') commitRename(); if (e.key === 'Escape') setRenaming(null) }}
                      onClick={e => e.stopPropagation()}
                    />
                  ) : (
                    <div className="item-name">{item.name}</div>
                  )}
                </div>
                <div className="item-meta-row">{typeLabel(item.type)}</div>
                <div className="item-meta-row">{item.creator || '–'}</div>
                <div className="item-meta-row">{item.modified}</div>
                <div className="item-meta-row">{item.size}</div>
              </div>
            )
          })}
        </div>
      </main>

      {/* Hidden file upload input */}
      <input
        ref={uploadInputRef}
        type="file"
        multiple
        style={{ display: 'none' }}
        onChange={handleUploadFiles}
        accept=".py,.sql,.ipynb,.txt,.csv,.json"
      />

      {/* Context menu */}
      {ctxMenu.show && (
        <div className="context-menu"
          style={{ left: ctxMenu.x, top: ctxMenu.y }}
          onClick={e => e.stopPropagation()}>

          {ctxMenu.item ? (
            /* ── Item context menu ────────────────────────────────────────── */
            <>
              {ctxMenu.item.type !== 'folder' ? (
                <div className="context-menu-item" onClick={() => ctxDo(() => navigate('/notebook'))}>
                  <svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z" /></svg>
                  Öffnen
                </div>
              ) : (
                <div className="context-menu-item" onClick={() => ctxDo(() => navigateInto(ctxMenu.item))}>
                  <svg viewBox="0 0 24 24"><path d="M10 4H4c-1.1 0-1.99.9-1.99 2L2 18c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V8c0-1.1-.9-2-2-2h-8l-2-2z" /></svg>
                  Ordner öffnen
                </div>
              )}
              <div className="context-menu-separator" />
              <div className="context-menu-item" onClick={() => ctxDo(() => doCut(ctxMenu.item.id))}>
                <svg viewBox="0 0 24 24"><path d="M9.64 7.64c.23-.5.36-1.05.36-1.64 0-2.21-1.79-4-4-4S2 3.79 2 6s1.79 4 4 4c.59 0 1.14-.13 1.64-.36L10 12l-2.36 2.36C7.14 14.13 6.59 14 6 14c-2.21 0-4 1.79-4 4s1.79 4 4 4 4-1.79 4-4c0-.59-.13-1.14-.36-1.64L12 14l7 7h3v-1L9.64 7.64zM6 8c-1.1 0-2-.89-2-2s.9-2 2-2 2 .89 2 2-.9 2-2 2zm0 12c-1.1 0-2-.89-2-2s.9-2 2-2 2 .89 2 2-.9 2-2 2zm6-7.5c-.28 0-.5-.22-.5-.5s.22-.5.5-.5.5.22.5.5-.22.5-.5.5zM19 3l-6 6 2 2 7-7V3z" /></svg>
                Ausschneiden
              </div>
              <div className="context-menu-item" onClick={() => ctxDo(() => doCopy(ctxMenu.item.id))}>
                <svg viewBox="0 0 24 24"><path d="M16 1H4c-1.1 0-2 .9-2 2v14h2V3h12V1zm3 4H8c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h11c1.1 0 2-.9 2-2V7c0-1.1-.9-2-2-2zm0 16H8V7h11v14z" /></svg>
                Kopieren
              </div>
              <div className={`context-menu-item${!clipboard ? ' disabled' : ''}`}
                onClick={() => clipboard && ctxDo(doPaste)}>
                <svg viewBox="0 0 24 24"><path d="M19 2h-4.18C14.4.84 13.3 0 12 0c-1.3 0-2.4.84-2.82 2H5c-1.1 0-2 .9-2 2v16c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zm-7 0c.55 0 1 .45 1 1s-.45 1-1 1-1-.45-1-1 .45-1 1-1zm7 18H5V4h2v3h10V4h2v16z" /></svg>
                Einfügen{clipboard ? ` (${clipboard.item.name})` : ''}
              </div>
              {ctxMenu.item && ctxMenu.item.type !== 'folder' && (
                <div className="context-menu-item" onClick={() => ctxDo(() => doDownload(ctxMenu.item))}>
                  <svg viewBox="0 0 24 24"><path d="M19 9h-4V3H9v6H5l7 7 7-7zM5 18v2h14v-2H5z" /></svg>
                  Herunterladen
                </div>
              )}
              <div className="context-menu-separator" />
              <div className="context-menu-item" onClick={() => ctxDo(() => startRename(ctxMenu.item))}>
                <svg viewBox="0 0 24 24"><path d="M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM20.71 7.04c.39-.39.39-1.02 0-1.41l-2.34-2.34c-.39-.39-1.02-.39-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z" /></svg>
                Umbenennen
              </div>
              <div className="context-menu-item" onClick={() => ctxDo(() => doPin(ctxMenu.item.id))}>
                <PinIcon size={14} />
                An Schnellzugriff anheften
              </div>
              <div className="context-menu-separator" />
              <div className="context-menu-item danger" onClick={() => ctxDo(() => removeItem(ctxMenu.item.id))}>
                <svg viewBox="0 0 24 24"><path d="M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7H6v12zM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4z" /></svg>
                Löschen
              </div>
            </>
          ) : (
            /* ── Background context menu ──────────────────────────────────── */
            <>
              <div className="context-menu-header">Neu erstellen</div>
              <div className="context-menu-item" onClick={() => ctxDo(() => startCreate('folder'))}>
                <FolderIcon size={14} />
                Neuer Ordner
              </div>
              <div className="context-menu-item" onClick={() => ctxDo(() => startCreate('notebook-py'))}>
                <NotebookPyIcon size={14} />
                Notebook (Python)
              </div>
              <div className="context-menu-item" onClick={() => ctxDo(() => startCreate('notebook-sql'))}>
                <NotebookSqlIcon size={14} />
                SQL-Query
              </div>
              {clipboard && (
                <>
                  <div className="context-menu-separator" />
                  <div className="context-menu-item" onClick={() => ctxDo(doPaste)}>
                    <svg viewBox="0 0 24 24"><path d="M19 2h-4.18C14.4.84 13.3 0 12 0c-1.3 0-2.4.84-2.82 2H5c-1.1 0-2 .9-2 2v16c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zm-7 0c.55 0 1 .45 1 1s-.45 1-1 1-1-.45-1-1 .45-1 1-1zm7 18H5V4h2v3h10V4h2v16z" /></svg>
                    {clipboard.mode === 'cut' ? `Hierher verschieben: ${clipboard.item.name}` : `Einfügen: ${clipboard.item.name}`}
                  </div>
                </>
              )}
            </>
          )}
        </div>
      )}
    </>
  )
}
