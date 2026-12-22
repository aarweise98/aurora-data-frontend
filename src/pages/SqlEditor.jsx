import { useCallback, useEffect, useRef, useState } from 'react'
import '../../assets/css/sql.css'
import { useSession } from '../context/SessionContext'
import { cancelQuery, loadCatalogs, loadHistory, loadInfo, runQuery } from './sql/api'
import { download, toCsv, toJson } from './sql/export'
import Editor from './sql/Editor'
import { DatabasePanel, History, Result } from './sql/panels'

const DRAFT = 'aurora-sql'

const FIRST_QUERY = `-- Läuft ohne eigene Tabellen: 10.000 zufällige Bestellungen, nach Monat summiert
SELECT strftime(tag, '%Y-%m') AS monat,
       count(*) AS bestellungen,
       round(sum(betrag), 2) AS umsatz
FROM (
    SELECT DATE '2026-01-01' + CAST(random() * 364 AS INTEGER) AS tag,
           random() * 500 AS betrag
    FROM range(10000)
)
GROUP BY monat
ORDER BY monat;`

const EXAMPLE_TABLE = `-- Legt eine Tabelle mit 10.000 Zufallswerten an
CREATE TABLE bestellungen AS
SELECT i AS id,
       DATE '2026-01-01' + CAST(random() * 364 AS INTEGER) AS tag,
       ['Basel', 'Freiburg', 'Mulhouse'][1 + CAST(floor(random() * 3) AS INTEGER)] AS stadt,
       CAST(random() * 500 AS DECIMAL(10, 2)) AS betrag
FROM range(1, 10001) t(i);`

function storedDraft() {
  try { return localStorage.getItem(DRAFT) || FIRST_QUERY } catch { return FIRST_QUERY }
}

const ICONS = {
  'Ausführen': 'M8 5v14l11-7z',
  'Stopp': 'M6 6h12v12H6z',
  'Formatieren': 'M3 21h3.75L17.81 9.94l-3.75-3.75L3 17.25V21zm2-2.92l9.06-9.06 1.92 1.92L6.92 20H5v-1.92zM20.71 5.63l-2.34-2.34a1 1 0 00-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83a1 1 0 000-1.41z',
  'Erklären': 'M9 22h6v-2H9v2zm3-20C8.13 2 5 5.13 5 9c0 2.38 1.19 4.47 3 5.74V17c0 .55.45 1 1 1h6c.55 0 1-.45 1-1v-2.26c1.81-1.27 3-3.36 3-5.74 0-3.87-3.13-7-7-7zm2.85 11.1l-.85.6V16h-4v-2.3l-.85-.6C7.8 12.16 7 10.63 7 9c0-2.76 2.24-5 5-5s5 2.24 5 5c0 1.63-.8 3.16-2.15 4.1z',
  'Kommentieren': 'M20 2H4c-1.1 0-2 .9-2 2v18l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zm-2 12H6v-2h12v2zm0-3H6V9h12v2zm0-3H6V6h12v2z',
  'Verlauf': 'M11.99 2C6.47 2 2 6.48 2 12s4.47 10 9.99 10C17.52 22 22 17.52 22 12S17.52 2 11.99 2zM12 20c-4.42 0-8-3.58-8-8s3.58-8 8-8 8 3.58 8 8-3.58 8-8 8zm.5-13H11v6l5.25 3.15.75-1.23-4.5-2.67V7z',
  'Neue Abfrage': 'M14 2H6c-1.1 0-2 .9-2 2v16c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V8l-6-6zm-1 7V3.5L18.5 9H13z',
  'Herunterladen': 'M19 9h-4V3H9v6H5l7 7 7-7zM5 18v2h14v-2H5z',
  'CSV': 'M19 9h-4V3H9v6H5l7 7 7-7zM5 18v2h14v-2H5z',
  'JSON': 'M14 2H6c-1.1 0-2 .9-2 2v16c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V8l-6-6zm-.5 7V3.5L18.5 9H13.5z',
}

function Action({ name, ...props }) {
  return (
    <button className="ribbon-item" {...props}>
      <svg width="28" height="28" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d={ICONS[name]} /></svg>
      <span>{name}</span>
    </button>
  )
}

function Section({ label, children }) {
  return (
    <div className="ribbon-section">
      <div className="ribbon-items">{children}</div>
      <div className="ribbon-section-label">{label}</div>
    </div>
  )
}

export default function SqlEditor() {
  const user = useSession()
  const [info, setInfo] = useState(null)
  const [catalogs, setCatalogs] = useState(null)
  const [state, setState] = useState({})
  const [history, setHistory] = useState(null)
  const [ribbonTab, setRibbonTab] = useState('abfrage')
  const [draft] = useState(storedDraft)
  const editor = useRef(null)
  const queryId = useRef(null)

  const refresh = useCallback(() => loadCatalogs().then(setCatalogs).catch(() => {}), [])

  useEffect(() => {
    loadInfo().then(setInfo).catch(e => setInfo({ error: e.message }))
    refresh()
  }, [refresh])

  function remember(sql) {
    try { localStorage.setItem(DRAFT, sql) } catch { /* Speicher gesperrt */ }
  }

  const fail = (title, error) => setState({ title, error })

  async function run(sql, title = 'Ergebnis') {
    if (state.running) return
    const id = crypto.randomUUID()
    queryId.current = id
    setHistory(null)
    setState({ running: true })
    try {
      const result = await runQuery(id, sql)
      setState({ title, result })
      if (result.columns.length === 0) refresh()
    } catch (e) {
      fail('Fehler', e.message)
      refresh() // Bei mehreren Anweisungen können die ersten schon gewirkt haben.
    }
  }

  const runCurrent = () => run(editor.current.current())

  function stop() {
    if (state.running) cancelQuery(queryId.current).catch(() => {})
  }

  async function format() {
    try {
      const { format: pretty } = await import('sql-formatter')
      editor.current.set(pretty(editor.current.get(), { language: 'duckdb', keywordCase: 'upper', tabWidth: 4 }))
    } catch {
      fail('Fehler', 'Die Abfrage lässt sich nicht formatieren. Prüfe zuerst die Syntax.')
    }
  }

  function newQuery(sql = '') {
    editor.current.set(sql)
    setHistory(null)
    setState({})
  }

  const hasTable = state.result?.columns.length > 0

  return (
    <>
      <DatabasePanel catalogs={catalogs} isAdmin={user.is_admin} onRefresh={refresh} onExample={() => newQuery(EXAMPLE_TABLE)}
        onPreview={name => run(`SELECT * FROM ${name} LIMIT 100`, `Vorschau von ${name}`)} />
      <main className="explorer-canvas">
        <header className="workspace-header sql-workspace">
          <h1 className="editor-title">SQL-Editor</h1>
          <div className="sql-engine">
            {info && (info.error
              ? <span className="off">{info.error}</span>
              : <span>{info.engine} {info.version.replace(/^v/, '')}</span>)}
            <small>{user.is_admin ? 'Lesen und Schreiben' : 'Nur Lesen'}</small>
          </div>
        </header>

        <div className="ribbon-tab-bar">
          {[['abfrage', 'Abfrage'], ['ergebnis', 'Ergebnis']].map(([id, label]) => (
            <button key={id} className={`ribbon-tab${ribbonTab === id ? ' active' : ''}`} onClick={() => setRibbonTab(id)}>{label}</button>
          ))}
        </div>

        <div className="ribbon-bar">
          {ribbonTab === 'abfrage' && (<>
            <Section label="Ausführen">
              <Action name="Ausführen" style={{ color: '#1f9d6c' }} disabled={state.running} onClick={runCurrent} />
              <Action name="Stopp" disabled={!state.running} onClick={stop} />
            </Section>
            <div className="ribbon-sep" />
            <Section label="Bearbeiten">
              <Action name="Formatieren" onClick={format} />
              <Action name="Erklären" disabled={state.running} onClick={() => run('EXPLAIN ' + editor.current.current(), 'Ausführungsplan')} />
              <Action name="Kommentieren" onClick={() => editor.current.toggleComment()} />
            </Section>
            <div className="ribbon-sep" />
            <Section label="Abfragen">
              <Action name="Verlauf" onClick={() => loadHistory().then(setHistory).catch(e => fail('Fehler', e.message))} />
              <Action name="Neue Abfrage" onClick={() => newQuery()} />
              <Action name="Herunterladen" onClick={() => download('abfrage.sql', 'text/plain', editor.current.get())} />
            </Section>
          </>)}
          {ribbonTab === 'ergebnis' && (
            <Section label="Exportieren">
              <Action name="CSV" disabled={!hasTable} onClick={() => download('ergebnis.csv', 'text/csv', toCsv(state.result))} />
              <Action name="JSON" disabled={!hasTable} onClick={() => download('ergebnis.json', 'application/json', toJson(state.result))} />
            </Section>
          )}
        </div>

        <section className="sql-editor-container">
          <div className={`editor-card${state.running ? ' cell-running' : ''}`}>
            <Editor ref={editor} initial={draft} catalogs={catalogs} onChange={remember} onRun={runCurrent} />
            <button className="run-fab" title="Ausführen (Strg/Cmd + Enter)" disabled={state.running} onClick={runCurrent}>
              <svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z" /></svg>
            </button>
          </div>
          {history
            ? <History entries={history} onPick={newQuery} onClose={() => setHistory(null)} />
            : <Result state={state} />}
        </section>
      </main>
    </>
  )
}
