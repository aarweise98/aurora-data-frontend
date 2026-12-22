import { useCallback, useEffect, useRef, useState } from 'react'
import '../../assets/css/sql.css'
import CodeEditor from '../components/CodeEditor'
import { Action, Section } from '../components/Ribbon'
import { useSession } from '../context/SessionContext'
import { DocumentState, useDocument } from '../lib/useDocument'
import { cancelQuery, loadCatalogs, loadHistory, loadInfo, runQuery } from './sql/api'
import { download, toCsv, toJson } from './sql/export'
import { DatabasePanel, History, Result } from './sql/panels'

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

export default function SqlEditor() {
  const user = useSession()
  const [info, setInfo] = useState(null)
  const [catalogs, setCatalogs] = useState(null)
  const [state, setState] = useState({})
  const [history, setHistory] = useState(null)
  const [ribbonTab, setRibbonTab] = useState('abfrage')
  const document = useDocument('sql', FIRST_QUERY)
  const { doc, dirty, save, saveAs, setError } = document
  const editor = useRef(null)
  const queryId = useRef(null)

  const refresh = useCallback(() => loadCatalogs().then(setCatalogs).catch(() => {}), [])

  useEffect(() => {
    loadInfo().then(setInfo).catch(e => setInfo({ error: e.message }))
    refresh()
  }, [refresh])

  const fail = (title, error) => setState({ title, error })

  // Ein anderes Dokument bringt kein altes Ergebnis mit.
  useEffect(() => {
    setState({})
    setHistory(null)
  }, [doc?.key])

  async function run(sql, title = 'Ergebnis') {
    if (state.running) return
    const id = crypto.randomUUID()
    queryId.current = id
    setHistory(null)
    setError('')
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

  const hasTable = state.result?.columns.length > 0

  return (
    <>
      <DatabasePanel catalogs={catalogs} isAdmin={user.is_admin} onRefresh={refresh} onExample={() => document.create(EXAMPLE_TABLE)}
        onPreview={name => run(`SELECT * FROM ${name} LIMIT 100`, `Vorschau von ${name}`)} />
      <main className="explorer-canvas">
        <header className="workspace-header sql-workspace">
          <div className="page-head">
            <h1 className="editor-title">SQL-Editor</h1>
            <strong>{doc?.file ? doc.file.name : 'Neue Abfrage'}</strong>
            <DocumentState document={document} />
          </div>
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
              <Action name="Speichern" title="Speichern (Strg/Cmd + S)" disabled={!doc || (doc.file && !dirty)} onClick={() => save()} />
              <Action name="Speichern unter" disabled={!doc} onClick={() => saveAs()} />
              <Action name="Verlauf" onClick={() => loadHistory().then(setHistory).catch(e => fail('Fehler', e.message))} />
              <Action name="Neue Abfrage" onClick={() => document.create('')} />
              <Action name="Herunterladen" onClick={() => download(`${doc.file?.name || 'abfrage'}.sql`, 'text/plain', editor.current.get())} />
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
            {doc && <CodeEditor key={doc.key} ref={editor} label="SQL-Abfrage" initial={doc.text} catalogs={catalogs} onChange={document.change} onRun={runCurrent} onSave={() => save()} />}
            <button className="run-fab" title="Ausführen (Strg/Cmd + Enter)" disabled={state.running} onClick={runCurrent}>
              <svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z" /></svg>
            </button>
          </div>
          {history
            ? <History entries={history} onPick={document.create} onClose={() => setHistory(null)} />
            : <Result state={state} />}
        </section>
        {document.dialog}
      </main>
    </>
  )
}
