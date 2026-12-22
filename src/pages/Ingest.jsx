import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import '../../assets/css/ingest.css'
import CodeEditor from '../components/CodeEditor'
import Dialog from '../components/Dialog'
import FileIcon from '../components/FileIcon'
import ServiceIcon from '../components/ServiceIcon'
import { useSession } from '../context/SessionContext'
import { useToast } from '../context/ToastContext'
import { folderPath, formatDate, importFile, listFiles, SPACES } from '../lib/files'
import {
  cancelLoad, deleteConnection, listLoads, loadConnections, loadSheets, loadSourceTables, previewSource, startLoad,
} from './ingest/api'
import ConnectionDialog from './ingest/ConnectionDialog'
import { DATABASES, isText, LOADABLE, tableName } from './ingest/types'
import { loadCatalogs } from './sql/api'
import { ResultTable } from './sql/panels'

const number = value => Number(value).toLocaleString('de-DE')
const FILES = { id: 'files' }

export default function Ingest() {
  const user = useSession()
  if (!user.is_admin) {
    return (
      <main className="ingest"><div className="ingest-inner">
        <h1>Ingestion</h1>
        <p className="ingest-hint">Daten laden dürfen nur Administratoren. Abfragen kannst du geladene Tabellen im <Link to="/sql">SQL-Editor</Link>.</p>
      </div></main>
    )
  }
  return <IngestPage />
}

function IngestPage() {
  const [params, setParams] = useSearchParams()
  const toast = useToast()
  const [connections, setConnections] = useState([])
  const [loads, setLoads] = useState(null)
  const [editing, setEditing] = useState(null)
  const [deleting, setDeleting] = useState(null)
  const [error, setError] = useState('')
  const states = useRef({})

  const chosen = params.get('quelle')
  const source = chosen === 'files' || params.get('datei') ? FILES : connections.find(c => c.id === chosen)
  const choose = id => setParams({ quelle: id })

  const refreshConnections = useCallback(() => loadConnections().then(setConnections).catch(e => setError(e.message)), [])
  const refreshLoads = useCallback(() => listLoads().then(all => {
    for (const l of all) {
      if (states.current[l.id] === 'running' && l.state !== 'running') {
        const table = `${l.target.schema}.${l.target.table}`
        toast(l.state === 'done'
          ? { id: l.id, state: 'ok', text: `${table} ist geladen`, detail: `${number(l.rows)} Zeilen aus ${l.label}`, link: { to: '/sql', label: 'Zum SQL-Editor' } }
          : { id: l.id, state: 'failed', text: `${table} wurde nicht geladen`, detail: l.error })
      }
      states.current[l.id] = l.state
    }
    setLoads(all)
  }).catch(e => setError(e.message)), [toast])

  useEffect(() => { refreshConnections(); refreshLoads() }, [refreshConnections, refreshLoads])

  const loaded = loads?.find(l => l.state === 'done')?.id
  const active = loads?.some(l => l.state === 'running')
  useEffect(() => {
    if (!active) return undefined
    const timer = setInterval(refreshLoads, 1500)
    return () => clearInterval(timer)
  }, [active, refreshLoads])

  async function start(from, target) {
    const load = await startLoad(from, target)
    states.current[load.id] = 'running'
    toast({ id: load.id, state: 'running', text: `${load.target.schema}.${load.target.table} wird geladen …`, detail: load.label })
    await refreshLoads()
  }

  // Eine wiederholte Ladung legt nichts neu an, sie ersetzt oder hängt an.
  const again = l => start(l.source, { ...l.target, mode: l.target.mode === 'append' ? 'append' : 'replace' }).catch(e => setError(e.message))

  return (
    <main className="ingest">
      <div className="ingest-inner">
        <header className="ingest-head">
          <h1>Ingestion</h1>
          <p>Hole Daten aus Dateien und Datenbanken als Tabelle nach Aurora.</p>
        </header>
        {error && <p className="file-error" role="alert">{error}<button className="btn-secondary" onClick={() => setError('')}>Schließen</button></p>}

        <section aria-label="Quellen" className="sources">
          <button className={`source${source === FILES ? ' active' : ''}`} aria-pressed={source === FILES} onClick={() => choose('files')}>
            <FileIcon type="file" /><strong>Datei</strong><small>CSV, Excel, Parquet, JSON</small>
          </button>
          {connections.map(c => (
            <button key={c.id} className={`source${source === c ? ' active' : ''}`} aria-pressed={source === c} onClick={() => choose(c.id)}>
              <ServiceIcon name={DATABASES[c.type].logo} size={26} /><strong>{c.name}</strong><small>{DATABASES[c.type].label}</small>
            </button>
          ))}
          <button className="source add" onClick={() => setEditing({})}><b aria-hidden="true">+</b><strong>Neue Verbindung</strong><small>Datenbank anbinden</small></button>
        </section>

        {source === FILES && <FileSource key="files" fileId={params.get('datei')} onStart={start} loaded={loaded} />}
        {source && source !== FILES && (
          <DatabaseSource key={source.id} connection={source} onStart={start} loaded={loaded} onEdit={() => setEditing(source)} onDelete={() => setDeleting(source)} />
        )}

        <section className="ingest-card">
          <h2>Ladevorgänge</h2>
          {loads?.length === 0 && <p className="ingest-hint">Hier siehst du, was geladen wurde. Wähle oben eine Quelle, um zu beginnen.</p>}
          {loads?.length > 0 && (
            <div className="load-scroll"><table className="loads">
              <thead><tr><th>Tabelle</th><th>Quelle</th><th>Zeilen</th><th>Gestartet</th><th>Dauer</th><th><span className="sr-only">Aktion</span></th></tr></thead>
              <tbody>
                {loads.map(l => (
                  <tr key={l.id}>
                    <td><i className={`load-state ${l.state}`} /><strong>{l.target.schema}.{l.target.table}</strong>
                      <small>{l.state === 'running' ? 'Läuft' : l.state === 'done' ? { create: 'Neu angelegt', replace: 'Ersetzt', append: 'Angehängt' }[l.target.mode] : 'Fehlgeschlagen'}</small>
                      {l.error && <small className="failed">{l.error}</small>}</td>
                    <td>{l.label}<small>{l.creator}</small></td>
                    <td className="num">{number(l.rows)}</td>
                    <td>{formatDate(l.started)}</td>
                    <td>{l.finished ? `${((l.finished - l.started) / 1000).toLocaleString('de-DE', { maximumFractionDigits: 1 })} s` : ''}</td>
                    <td>{l.state === 'running'
                      ? <button className="btn-secondary" onClick={() => cancelLoad(l.id).then(refreshLoads)}>Abbrechen</button>
                      : <button className="btn-secondary" title={l.target.mode === 'append' ? 'Hängt die Daten noch einmal an' : 'Ersetzt die Tabelle durch den aktuellen Stand'} onClick={() => again(l)}>Erneut laden</button>}</td>
                  </tr>
                ))}
              </tbody>
            </table></div>
          )}
        </section>
      </div>

      {editing && <ConnectionDialog connection={editing} onClose={() => setEditing(null)} onSaved={async c => { setEditing(null); await refreshConnections(); choose(c.id) }} />}
      {deleting && (
        <Dialog title={`Verbindung „${deleting.name}“ löschen?`} confirm="Löschen" danger onClose={() => setDeleting(null)}
          onConfirm={() => deleteConnection(deleting.id).then(() => { setDeleting(null); setParams({}); refreshConnections() }).catch(e => setError(e.message))}>
          <p>Geladene Tabellen bleiben erhalten. Erneut laden geht über diese Verbindung dann nicht mehr.</p>
        </Dialog>
      )}
    </main>
  )
}

function FileSource({ fileId, onStart, loaded }) {
  const [files, setFiles] = useState([])
  const [id, setId] = useState(fileId || '')
  const [sheets, setSheets] = useState([])
  const [options, setOptions] = useState({})
  const [error, setError] = useState('')
  const [over, setOver] = useState(false)
  const input = useRef(null)

  useEffect(() => { listFiles().then(all => setFiles(all)).catch(e => setError(e.message)) }, [])

  const usable = files.filter(f => f.type === 'file' && LOADABLE.test(f.name))
  const file = usable.find(f => f.id === id)

  useEffect(() => {
    setSheets([])
    setOptions({})
    if (!file || !/\.xlsx$/i.test(file.name)) return
    loadSheets(file.id).then(setSheets).catch(e => setError(e.message))
  }, [file?.id, file?.name]) // eslint-disable-line react-hooks/exhaustive-deps

  async function upload(chosen) {
    if (!chosen) return
    setError('')
    if (!LOADABLE.test(chosen.name)) return setError('Laden lassen sich CSV, Excel (.xlsx), Parquet und JSON.')
    try {
      const place = { space: 'personal', parent: null }
      const item = await importFile(files, place, chosen)
      setFiles([...files, item])
      setId(item.id)
    } catch (e) {
      setError(e.message)
    }
    return undefined
  }

  const set = (key, value) => setOptions({ ...options, [key]: value || undefined })
  const path = f => [SPACES[f.space], ...folderPath(files, f.parent).map(p => p.name), f.name].join(' / ')

  return (
    <section className="ingest-card" data-over={over || undefined}
      onDragOver={e => { if (e.dataTransfer.types.includes('Files')) { e.preventDefault(); setOver(true) } }}
      onDragLeave={e => { if (!e.currentTarget.contains(e.relatedTarget)) setOver(false) }}
      onDrop={e => { e.preventDefault(); setOver(false); upload(e.dataTransfer.files[0]) }}>
      <h2>Datei wählen</h2>
      <div className="form-row">
        <label className="grow">Aus dem Explorer
          <select value={file ? id : ''} onChange={e => setId(e.target.value)}>
            <option value="" disabled>{usable.length ? 'Datei auswählen' : 'Noch keine passende Datei'}</option>
            {usable.map(f => <option key={f.id} value={f.id}>{path(f)}</option>)}
          </select>
        </label>
        <button className="btn-secondary" onClick={() => input.current.click()}>Vom Rechner hochladen</button>
        <input ref={input} type="file" hidden accept=".csv,.tsv,.txt,.xlsx,.parquet,.json,.jsonl,.ndjson" onChange={e => { upload(e.target.files[0]); e.target.value = '' }} />
      </div>
      {error && <p className="test-result failed" role="alert">{error}</p>}
      {file && (sheets.length > 1 || isText(file.name)) && (
        <div className="form-row">
          {sheets.length > 1 && <label>Tabellenblatt<select value={options.sheet || sheets[0]} onChange={e => set('sheet', e.target.value)}>{sheets.map(s => <option key={s}>{s}</option>)}</select></label>}
          {isText(file.name) && (<>
            <label>Trennzeichen<select value={options.delimiter || ''} onChange={e => set('delimiter', e.target.value)}><option value="">Automatisch</option><option value=";">Semikolon</option><option value=",">Komma</option><option value={'\t'}>Tabulator</option><option value="|">Senkrechter Strich</option></select></label>
            <label>Dezimalzeichen<select value={options.decimal || ''} onChange={e => set('decimal', e.target.value)}><option value="">Punkt (1.5)</option><option value=",">Komma (1,5)</option></select></label>
            <label>Zeichensatz<select value={options.encoding || ''} onChange={e => set('encoding', e.target.value)}><option value="">UTF-8</option><option value="latin-1">Windows / Latin-1</option><option value="utf-16">UTF-16</option></select></label>
          </>)}
        </div>
      )}
      {file && <Target source={{ fileId: file.id, ...options }} suggestion={tableName(options.sheet && options.sheet !== sheets[0] ? `${file.name.replace(/\.xlsx$/i, '')} ${options.sheet}` : file.name)} onStart={onStart} loaded={loaded} />}
    </section>
  )
}

function DatabaseSource({ connection, onStart, loaded, onEdit, onDelete }) {
  const [tables, setTables] = useState(null)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [table, setTable] = useState(null)
  const [own, setOwn] = useState(false)
  const [sql, setSql] = useState('')
  const [run, setRun] = useState('') // Abfrage, für die es eine Vorschau gibt

  const refresh = useCallback(() => {
    setError('')
    setTables(null)
    loadSourceTables(connection.id).then(setTables).catch(e => { setTables([]); setError(e.message) })
  }, [connection])
  useEffect(() => { refresh() }, [refresh])

  const query = search.trim().toLowerCase()
  const found = (tables || []).filter(t => `${t.schema}.${t.name}`.toLowerCase().includes(query))
  const same = t => table && t.schema === table.schema && t.name === table.name

  return (
    <section className="ingest-card">
      <div className="card-head">
        <h2>{connection.name}</h2>
        <div>
          <button className="btn-secondary" onClick={onEdit}>Ändern</button>
          <button className="btn-secondary danger" onClick={onDelete}>Löschen</button>
        </div>
      </div>
      {error && <p className="test-result failed" role="alert">{error} <button className="btn-secondary" onClick={refresh}>Noch einmal versuchen</button></p>}
      <div className="switch" role="group" aria-label="Was laden">
        <button aria-pressed={!own} onClick={() => setOwn(false)}>Tabelle</button>
        <button aria-pressed={own} onClick={() => setOwn(true)}>Eigene Abfrage</button>
      </div>
      {!own && (<>
        {!tables && <p className="ingest-hint" role="status">Tabellen werden gelesen …</p>}
        {tables?.length > 0 && (<>
          <input type="search" className="table-search" placeholder={`${number(tables.length)} Tabellen durchsuchen`} aria-label="Tabellen durchsuchen" value={search} onChange={e => setSearch(e.target.value)} />
          <ul className="table-list">
            {found.slice(0, 300).map(t => (
              <li key={`${t.schema}.${t.name}`}><button aria-pressed={same(t) || false} onClick={() => setTable(t)}><span>{t.schema}.</span>{t.name}{t.view && <small>View</small>}</button></li>
            ))}
            {found.length === 0 && <li className="ingest-hint">Keine Tabelle passt dazu.</li>}
          </ul>
        </>)}
        {tables?.length === 0 && !error && <p className="ingest-hint">Dieser Benutzer sieht keine Tabellen.</p>}
        {table && <Target key={`${table.schema}.${table.name}`} source={{ connectionId: connection.id, schema: table.schema, table: table.name }} suggestion={tableName(table.name)} onStart={onStart} loaded={loaded} />}
      </>)}
      {own && (<>
        <div className="query-field">
          <CodeEditor label="Abfrage an die Quelle" initial={sql} onChange={setSql} onRun={() => setRun(sql)} onSave={() => {}} />
        </div>
        <button className="btn-secondary" disabled={!sql.trim()} onClick={() => setRun(sql)}>Vorschau anzeigen</button>
        {run && <Target key={run} source={{ connectionId: connection.id, sql: run }} suggestion="" onStart={onStart} loaded={loaded} />}
      </>)}
    </section>
  )
}

/* Vorschau der Quelle und Ziel in Aurora. */
function Target({ source, suggestion, onStart, loaded }) {
  const [preview, setPreview] = useState({})
  const [schemas, setSchemas] = useState([])
  const [schema, setSchema] = useState('main')
  const [name, setName] = useState(null)
  const [mode, setMode] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const key = JSON.stringify(source)

  useEffect(() => {
    let stale = false
    setPreview({ running: true })
    previewSource(JSON.parse(key)).then(result => { if (!stale) setPreview({ result }) }).catch(e => { if (!stale) setPreview({ error: e.message }) })
    return () => { stale = true }
  }, [key])

  // Nach jedem fertigen Ladevorgang kann es neue Tabellen geben.
  useEffect(() => {
    loadCatalogs().then(all => setSchemas(all.find(c => c.current)?.schemas || [])).catch(() => {})
  }, [loaded])

  const table = name ?? suggestion
  const exists = schemas.find(s => s.name.toLowerCase() === schema.trim().toLowerCase())?.tables.some(t => t.name.toLowerCase() === table.trim().toLowerCase())
  const chosen = exists ? (mode === 'append' ? 'append' : 'replace') : 'create'

  async function submit(e) {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      await onStart(source, { schema, table, mode: chosen })
    } catch (x) {
      setError(x.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="target">
      <h3>Vorschau</h3>
      {preview.running && <p className="ingest-hint" role="status">Die ersten Zeilen werden gelesen …</p>}
      {preview.error && <p className="test-result failed" role="alert">{preview.error}</p>}
      {preview.result && (preview.result.rows.length > 0
        ? <div className="preview"><ResultTable result={preview.result} types /></div>
        : <p className="ingest-hint">Die Quelle hat keine Zeilen.</p>)}
      {preview.result && (
        <form className="form-row" onSubmit={submit}>
          <label>Schema in Aurora<input list="aurora-schemas" value={schema} required onChange={e => setSchema(e.target.value)} />
            <datalist id="aurora-schemas">{schemas.map(s => <option key={s.name} value={s.name} />)}</datalist></label>
          <label className="grow">Tabelle<input value={table} required maxLength={120} placeholder="Name der neuen Tabelle" onChange={e => setName(e.target.value)} /></label>
          {exists && <label>Tabelle gibt es schon<select value={chosen} onChange={e => setMode(e.target.value)}><option value="replace">Ersetzen</option><option value="append">Daten anhängen</option></select></label>}
          <button className="btn-primary-sm" disabled={busy}>{{ create: 'Laden', replace: 'Laden und ersetzen', append: 'Laden und anhängen' }[chosen]}</button>
        </form>
      )}
      {error && <p className="test-result failed" role="alert">{error}</p>}
    </div>
  )
}
