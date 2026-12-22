import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import '../../assets/css/explorer.css'
import Dialog from '../components/Dialog'
import FileIcon from '../components/FileIcon'
import { Action, Icon, Section } from '../components/Ribbon'
import { useSession } from '../context/SessionContext'
import { useToast } from '../context/ToastContext'
import { drafts } from '../lib/drafts'
import {
  createFile, deleteFile, DOCUMENTS, downloadFile, folderPath, formatDate, formatSize, freeName, importFile, inPlace,
  listFiles, mayWrite, readFile, SPACES, storeFile, typeLabel, updateFile,
} from '../lib/files'
import Preview from './explorer/Preview'
import { LOADABLE } from './ingest/types'
import { runQuery } from './sql/api'
import { summary } from './sql/panels'
import { download } from './sql/export'

// Auf Touchgeräten gibt es keinen Doppelklick, dort öffnet ein Tipp auf den Namen.
const touch = window.matchMedia('(pointer: coarse)').matches
const COLUMNS = [['name', 'Name'], ['type', 'Typ'], ['creator', 'Erstellt von'], ['modified', 'Geändert'], ['size', 'Größe']]

function stored(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback } catch { return fallback }
}
function useStored(key, fallback) {
  const [value, setValue] = useState(() => stored(key, fallback))
  return [value, next => {
    try { localStorage.setItem(key, JSON.stringify(next)) } catch { /* Speicher gesperrt */ }
    setValue(next)
  }]
}

function sorted(items, { by, down }) {
  const text = (a, b) => String(a).localeCompare(String(b), 'de', { numeric: true })
  return [...items].sort((a, b) => {
    if (a.type !== b.type) return a.type === 'folder' ? -1 : 1
    const order = by === 'type' ? text(typeLabel(a), typeLabel(b)) : typeof a[by] === 'number' ? a[by] - b[by] : text(a[by], b[by])
    return (down ? -order : order) || text(a.name, b.name)
  })
}

/** Eingabefeld für den Namen, Enter oder Verlassen bestätigt, Escape bricht ab. */
function NameField({ value, onDone }) {
  const done = useRef(false)
  function finish(name) {
    if (done.current) return
    done.current = true
    onDone(name?.trim() || null)
  }
  return (
    <input className="inline-rename-input" defaultValue={value} maxLength={120} placeholder="Name" aria-label="Name" autoFocus
      onFocus={e => e.target.select()} onClick={e => e.stopPropagation()} onDoubleClick={e => e.stopPropagation()}
      onBlur={e => finish(e.target.value)}
      onKeyDown={e => {
        e.stopPropagation()
        if (e.key === 'Enter') finish(e.target.value)
        if (e.key === 'Escape') finish(null)
      }} />
  )
}

export default function FileBrowser() {
  const user = useSession()
  const navigate = useNavigate()
  const toast = useToast()
  const [params, setParams] = useSearchParams()
  const [files, setFiles] = useState(null)
  const [error, setError] = useState('')
  const [selectedId, setSelectedId] = useState(null)
  const [clipboard, setClipboard] = useState(null) // { id, cut }
  const [editing, setEditing] = useState(null) // { id } beim Umbenennen, { type } beim Anlegen
  const [menu, setMenu] = useState(null) // { x, y, item }
  const [newOpen, setNewOpen] = useState(false)
  const [deleting, setDeleting] = useState(null)
  const [drag, setDrag] = useState({})
  const [view, setView] = useStored('aurora-files-view', 'list')
  const [sort, setSort] = useStored('aurora-files-sort', { by: 'name', down: false })
  const [pins, setPins] = useStored('aurora-files-pins', [])
  const [ribbonTab, setRibbonTab] = useState('start')
  const [preview, setPreview] = useState(null)
  const upload = useRef(null)

  const load = useCallback(() => listFiles().then(setFiles).catch(e => { setFiles(f => f || []); setError(e.message) }), [])
  useEffect(() => { load() }, [load])

  useEffect(() => {
    const close = () => { setNewOpen(false); setMenu(null) }
    const key = e => { if (e.key === 'Escape') close() }
    document.addEventListener('click', close)
    document.addEventListener('keydown', key)
    return () => { document.removeEventListener('click', close); document.removeEventListener('keydown', key) }
  }, [])

  const all = files || []
  const folder = all.find(f => f.id === params.get('ordner') && f.type === 'folder')
  const place = { space: folder?.space || (params.get('ort') === 'shared' ? 'shared' : 'personal'), parent: folder?.id || null }
  const path = folder ? folderPath(all, folder.id) : []
  const items = sorted(inPlace(all, place), sort)
  const selected = items.find(i => i.id === selectedId)
  const writable = mayWrite(user, place.space)
  const copied = clipboard && all.find(f => f.id === clipboard.id)

  function go(to) {
    setSelectedId(null)
    setParams(to.parent ? { ordner: to.parent } : { ort: to.space })
  }
  function open(item) {
    if (item.type === 'folder') go({ parent: item.id })
    else if (item.type === 'file') setPreview(item)
    else navigate(`${DOCUMENTS[item.type].route}?datei=${item.id}`)
  }

  // Führt eine Änderung aus und lädt danach neu, auch wenn sie nur zum Teil geklappt hat.
  async function change(action) {
    setError('')
    try {
      return await action()
    } catch (e) {
      setError(e.message)
      return null
    } finally {
      await load()
    }
  }

  async function finishName(name) {
    const { id, type } = editing
    setEditing(null)
    if (!name) return
    if (id) {
      if (name !== all.find(f => f.id === id)?.name) await change(() => updateFile(id, { name }))
      return
    }
    const created = await change(() => createFile(place, type, name, DOCUMENTS[type]?.empty))
    if (!created) return
    if (type === 'folder') setSelectedId(created.id)
    else open(created)
  }

  const move = (id, to) => change(() => updateFile(id, { place: to }))

  async function copyInto(item, to, name) {
    if (item.type === 'file') return storeFile(to, name, await downloadFile(item.id))
    const source = item.type === 'folder' ? null : await readFile(item.id)
    const copy = await createFile(to, item.type, name, source?.content)
    for (const child of all.filter(f => f.parent === item.id)) {
      await copyInto(child, { space: to.space, parent: copy.id }, child.name)
    }
    return copy
  }

  async function paste() {
    if (clipboard.cut) {
      setClipboard(null)
      await move(clipboard.id, place)
    } else {
      await change(() => copyInto(copied, place, freeName(all, place, copied.name)))
    }
  }

  async function remove() {
    const item = deleting
    setDeleting(null)
    if (await change(() => deleteFile(item.id))) {
      drafts.set(item.type, item.id, null)
      setPins(pins.filter(p => p !== item.id))
    }
  }

  async function uploadFiles(chosen) {
    await change(async () => {
      let known = all
      for (const file of chosen) {
        known = [...known, await importFile(known, place, file)]
      }
    })
  }

  const save = item => change(async () => (item.type === 'file'
    ? download(item.name, 'application/octet-stream', await downloadFile(item.id))
    : download(item.name + DOCUMENTS[item.type].extension, 'text/plain', (await readFile(item.id)).content)))

  async function run(item) {
    const link = { to: `/sql?datei=${item.id}`, label: 'Im Editor öffnen' }
    toast({ id: item.id, state: 'running', text: `„${item.name}“ läuft …` })
    try {
      const { content } = await readFile(item.id)
      const result = await runQuery(crypto.randomUUID(), content)
      toast({ id: item.id, state: 'ok', text: `„${item.name}“ hat funktioniert`, detail: summary(result), link })
    } catch (e) {
      toast({ id: item.id, state: 'failed', text: `„${item.name}“ ist fehlgeschlagen`, detail: e.message, link })
    }
  }

  const togglePin = item => setPins(pins.includes(item.id) ? pins.filter(p => p !== item.id) : [...pins, item.id])
  const sortBy = by => setSort({ by, down: sort.by === by && !sort.down })
  const create = type => { setNewOpen(false); setMenu(null); setEditing({ type }) }

  function openMenu(e, item) {
    e.preventDefault()
    e.stopPropagation()
    setSelectedId(item?.id || null)
    setNewOpen(false)
    setMenu({ x: Math.min(e.clientX, window.innerWidth - 250), y: Math.min(e.clientY, window.innerHeight - (item ? 360 : 230)), item })
  }

  // Ziehen auf einen Ordner oder in den Pfad verschiebt
  const dropTarget = (key, to) => (writable ? {
    onDragOver: e => { if (drag.id && drag.id !== key) { e.preventDefault(); if (drag.over !== key) setDrag({ ...drag, over: key }) } },
    onDragLeave: () => setDrag(d => ({ ...d, over: null })),
    onDrop: e => { e.preventDefault(); setDrag({}); if (drag.id) move(drag.id, to) },
    'data-over': drag.over === key || undefined,
  } : {})

  function rowKeys(e, item) {
    if (e.key === 'Enter') open(item)
    else if (e.key === 'F2' && writable) { e.preventDefault(); setEditing({ id: item.id }) }
    else if ((e.key === 'Delete' || (e.key === 'Backspace' && e.metaKey)) && writable) setDeleting(item)
  }

  const creatable = ['folder', 'sql', 'notebook', 'pipeline'].map(type => (
    <button key={type} className="neu-dropdown-item" onClick={() => create(type)}><FileIcon type={type} />{typeLabel({ type })}</button>
  ))
  const pinned = pins.map(id => all.find(f => f.id === id)).filter(Boolean)
  const inside = deleting?.type === 'folder' && all.some(f => f.parent === deleting.id)
  const actions = item => [
    ['Öffnen', () => open(item)],
    item.type === 'sql' && ['Ausführen', () => run(item)],
    user.is_admin && item.type === 'file' && LOADABLE.test(item.name) && ['Als Tabelle laden', () => navigate(`/ingest?datei=${item.id}`)],
    null,
    writable && ['Ausschneiden', () => setClipboard({ id: item.id, cut: true })],
    ['Kopieren', () => setClipboard({ id: item.id })],
    item.type !== 'folder' && ['Herunterladen', () => save(item)],
    null,
    writable && ['Umbenennen', () => setEditing({ id: item.id })],
    [pins.includes(item.id) ? 'Lösen' : 'Anheften', () => togglePin(item)],
    writable && ['Löschen', () => setDeleting(item)],
  ].filter(a => a !== false)

  return (
    <>
      <aside className="navigation-pane file-places">
        {Object.entries(SPACES).map(([space, label]) => (
          <button key={space} className={`pane-link${place.space === space ? ' active' : ''}`} onClick={() => go({ space })}>
            <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <path d={space === 'personal'
                ? 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zm0 2c-2.700 0-8 1.300-8 4v2h16v-2c0-2.700-5.300-4-8-4z'
                : 'M16 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zm-8 0a3 3 0 1 0 0-6 3 3 0 0 0 0 6zm0 2c-2.300 0-7 1.200-7 3.500V19h14v-2.500C15 14.200 10.300 13 8 13zm8 0h-1c1.200.8 2 2 2 3.500V19h6v-2.500c0-2.300-4.700-3.500-7-3.500z'} />
            </svg>
            <span>{label}</span>
          </button>
        ))}
        {pinned.length > 0 && <h2>Angeheftet</h2>}
        {pinned.map(item => (
          <button key={item.id} className="pane-link" title={item.name} onClick={() => open(item)}><FileIcon type={item.type} /><span>{item.name}</span></button>
        ))}
      </aside>

      <main className="explorer-canvas file-explorer">
        <header className="workspace-header sql-workspace"><h1 className="editor-title">Explorer</h1></header>
        <div className="ribbon-tab-bar">
          {[['start', 'Start'], ['ansicht', 'Ansicht']].map(([id, label]) => (
            <button key={id} className={`ribbon-tab${ribbonTab === id ? ' active' : ''}`} onClick={() => setRibbonTab(id)}>{label}</button>
          ))}
        </div>
        <div className="ribbon-bar">
          {ribbonTab === 'start' && (<>
          <Section label="Erstellen">
            <div className="toolbar-btn-wrapper">
              <Action name="Neu" menu className="ribbon-item--primary" disabled={!writable} aria-expanded={newOpen} onClick={e => { e.stopPropagation(); setMenu(null); setNewOpen(!newOpen) }} />
              {newOpen && (
                <div className="neu-dropdown">
                  {creatable}
                </div>
              )}
            </div>
            <Action name="Neuer Ordner" disabled={!writable} onClick={() => create('folder')} />
          </Section>
          <div className="ribbon-sep" />
          <Section label="Zwischenablage">
            <Action name="Ausschneiden" disabled={!selected || !writable} onClick={() => setClipboard({ id: selected.id, cut: true })} />
            <Action name="Kopieren" disabled={!selected} onClick={() => setClipboard({ id: selected.id })} />
            <Action name="Einfügen" disabled={!copied || !writable} title={copied ? `${copied.name} einfügen` : undefined} onClick={paste} />
          </Section>
          <div className="ribbon-sep" />
          <Section label="Verwalten">
            <Action name="Umbenennen" disabled={!selected || !writable} onClick={() => setEditing({ id: selected.id })} />
            <Action name="Löschen" style={{ color: 'var(--error-color)' }} disabled={!selected || !writable} onClick={() => setDeleting(selected)} />
            <Action name={selected && pins.includes(selected.id) ? 'Lösen' : 'Anheften'} disabled={!selected} onClick={() => togglePin(selected)} />
          </Section>
          <div className="ribbon-sep" />
          <Section label="Dateien">
            <Action name="Hochladen" title="Dateien vom Rechner hochladen" disabled={!writable} onClick={() => upload.current.click()} />
            <Action name="Herunterladen" disabled={!selected || selected.type === 'folder'} onClick={() => save(selected)} />
          </Section>
          </>)}
          {ribbonTab === 'ansicht' && (<>
            <Section label="Layout">
              <Action name="Liste" active={view === 'list'} onClick={() => setView('list')} />
              <Action name="Kacheln" active={view === 'grid'} onClick={() => setView('grid')} />
            </Section>
            <div className="ribbon-sep" />
            <Section label="Sortieren nach">
              {COLUMNS.map(([by, label]) => (
                <Action key={by} name={sort.by === by ? `${label} ${sort.down ? '↓' : '↑'}` : label} icon="Sortieren" active={sort.by === by} onClick={() => sortBy(by)} />
              ))}
            </Section>
          </>)}
        </div>

        <nav className="address-bar" aria-label="Pfad">
          <button aria-current={folder ? undefined : 'page'} onClick={() => go({ space: place.space })} {...dropTarget('root', { space: place.space, parent: null })}>{SPACES[place.space]}</button>
          {path.map(f => (
            <span key={f.id}>
              <i aria-hidden="true">/</i>
              <button aria-current={f === folder ? 'page' : undefined} onClick={() => go({ parent: f.id })} {...dropTarget(`path-${f.id}`, { space: f.space, parent: f.id })}>{f.name}</button>
            </span>
          ))}
          {!writable && <small>Nur Administratoren können hier etwas ändern.</small>}
        </nav>

        {error && <p className="file-error" role="alert">{error}<button className="btn-secondary" onClick={() => setError('')}>Schließen</button></p>}

        <div className={`file-container view-${view}`} data-over={drag.files || undefined}
          onDragOver={e => { if (writable && e.dataTransfer.types.includes('Files')) { e.preventDefault(); if (!drag.files) setDrag({ files: true }) } }}
          onDragLeave={e => { if (drag.files && !e.currentTarget.contains(e.relatedTarget)) setDrag({}) }}
          onDrop={e => { if (drag.files) { e.preventDefault(); setDrag({}); uploadFiles([...e.dataTransfer.files]) } }}
          onClick={() => setSelectedId(null)} onContextMenu={e => (writable ? openMenu(e, null) : e.preventDefault())}>
          {view === 'list' && (items.length > 0 || editing?.type) && (
            <div className="list-header-row">
              {COLUMNS.map(([by, label]) => (
                <button key={by} onClick={e => { e.stopPropagation(); sortBy(by) }}>
                  {label}
                  {sort.by === by && <svg viewBox="0 0 24 24" aria-label={sort.down ? 'absteigend' : 'aufsteigend'}><path d={sort.down ? 'M6 9l6 6 6-6z' : 'M6 15l6-6 6 6z'} /></svg>}
                </button>
              ))}
            </div>
          )}

          {editing?.type && (
            <div className="explorer-item" onClick={e => e.stopPropagation()}>
              <div className="item-icon-title-wrapper"><FileIcon type={editing.type} /><NameField value="" onDone={finishName} /></div>
            </div>
          )}

          {files && items.length === 0 && !editing?.type && (
            <div className="file-empty">
              <h2>{folder ? 'Dieser Ordner ist leer' : place.space === 'shared' ? 'Noch nichts geteilt' : 'Noch keine Dateien'}</h2>
              {writable && <p>Lege Ordner, Abfragen, Notebooks und Pipelines an oder ziehe Dateien von deinem Rechner hierher.</p>}
              {writable && (
                <div className="file-empty-actions" onClick={e => e.stopPropagation()}>
                  <button className="btn-secondary" onClick={() => create('folder')}>Neuer Ordner</button>
                  <button className="btn-primary-sm" onClick={() => upload.current.click()}>Dateien hochladen</button>
                </div>
              )}
            </div>
          )}

          {items.map(item => (
            <div key={item.id} role="button" tabIndex={0}
              className={`explorer-item${selectedId === item.id ? ' selected' : ''}${clipboard?.cut && clipboard.id === item.id ? ' item-cutting' : ''}${drag.id === item.id ? ' item-dragging' : ''}`}
              draggable={writable && !editing}
              onDragStart={e => { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', item.name); setDrag({ id: item.id }) }}
              onDragEnd={() => setDrag({})}
              onClick={e => { e.stopPropagation(); setNewOpen(false); setMenu(null); setSelectedId(item.id) }}
              onDoubleClick={() => open(item)}
              onFocus={() => setSelectedId(item.id)}
              onKeyDown={e => rowKeys(e, item)}
              onContextMenu={e => openMenu(e, item)}
              {...(item.type === 'folder' ? dropTarget(item.id, { space: item.space, parent: item.id }) : {})}>
              <div className="item-icon-title-wrapper">
                <FileIcon type={item.type} />
                {editing?.id === item.id ? <NameField value={item.name} onDone={finishName} /> : <div className="item-name" onClick={() => touch && open(item)}>{item.name}</div>}
              </div>
              <div className="item-meta-row">{typeLabel(item)}</div>
              <div className="item-meta-row">{item.creator}</div>
              <div className="item-meta-row">{formatDate(item.modified)}</div>
              <div className="item-meta-row">{item.type !== 'folder' && formatSize(item.size)}</div>
            </div>
          ))}
        </div>
        <input ref={upload} type="file" multiple hidden onChange={e => { const chosen = [...e.target.files]; e.target.value = ''; uploadFiles(chosen) }} />
      </main>

      {menu && (
        <div className="context-menu file-menu" style={{ left: menu.x, top: menu.y }}>
          {menu.item ? actions(menu.item).map((action, i) => (action
            ? <button key={action[0]} className={`context-menu-item${action[0] === 'Löschen' ? ' danger' : ''}`} onClick={action[1]}><Icon name={action[0]} size={16} />{action[0]}</button>
            : <div key={i} className="context-menu-separator" />
          )) : (
            <>
              <div className="context-menu-header">Neu</div>
              {creatable}
              {copied && <button className="context-menu-item" onClick={paste}><Icon name="Einfügen" size={16} />Einfügen</button>}
            </>
          )}
        </div>
      )}

      {preview && <Preview file={preview} onClose={() => setPreview(null)} onDownload={() => save(preview)} />}

      {deleting && (
        <Dialog title={`„${deleting.name}“ löschen?`} confirm="Löschen" danger onConfirm={remove} onClose={() => setDeleting(null)}>
          <p>{inside ? 'Der Ordner wird mit seinem ganzen Inhalt gelöscht.' : deleting.type === 'folder' ? 'Der Ordner ist leer.' : `${typeLabel(deleting)}, ${formatSize(deleting.size)}.`} Das lässt sich nicht rückgängig machen.</p>
        </Dialog>
      )}
    </>
  )
}
