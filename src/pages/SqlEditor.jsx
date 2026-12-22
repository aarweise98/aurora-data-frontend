import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import '../../assets/css/sql.css'
import { Action, Section } from '../components/Ribbon'
import { useSession } from '../context/SessionContext'
import { drafts, mayWrite, readFile, SPACES, updateFile } from '../lib/files'
import { cancelQuery, loadCatalogs, loadHistory, loadInfo, runQuery } from './sql/api'
import { download, toCsv, toJson } from './sql/export'
import Editor from './sql/Editor'
import { DatabasePanel, History, Result } from './sql/panels'
import SaveDialog from './sql/SaveDialog'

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
  const [params, setParams] = useSearchParams()
  const id = params.get('datei')
  const [doc, setDoc] = useState(null) // { key, text, file }: file fehlt, solange die Abfrage nicht gespeichert ist
  const [dirty, setDirty] = useState(false)
  const [saving, setSaving] = useState(false)
  const editor = useRef(null)
  const queryId = useRef(null)

  const refresh = useCallback(() => loadCatalogs().then(setCatalogs).catch(() => {}), [])

  useEffect(() => {
    loadInfo().then(setInfo).catch(e => setInfo({ error: e.message }))
    refresh()
  }, [refresh])

  const fail = (title, error) => setState({ title, error })

  // Öffnet die Datei aus der Adresse. Ohne Angabe geht es mit der zuletzt geöffneten weiter.
  useEffect(() => {
    if (doc && (doc.file?.id || null) === id) return undefined
    if (!id && !doc && drafts.last()) {
      setParams({ datei: drafts.last() }, { replace: true })
      return undefined
    }
    drafts.setLast(id)
    setState({})
    setHistory(null)
    if (!id) {
      setDirty(false)
      setDoc({ key: 'neu', text: drafts.get(null) ?? FIRST_QUERY, file: null })
      return undefined
    }
    let stale = false
    readFile(id).then(file => {
      if (stale) return
      const draft = drafts.get(id)
      setDirty(draft !== null && draft !== file.content)
      setDoc({ key: id, text: draft ?? file.content, file })
    }).catch(e => {
      if (stale) return
      drafts.setLast(null)
      setDoc({ key: 'neu', text: drafts.get(null) ?? FIRST_QUERY, file: null })
      setParams({}, { replace: true })
      fail('Fehler', e.message)
    })
    return () => { stale = true }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id])

  function changed(text) {
    const unsaved = !doc.file || text !== doc.file.content
    drafts.set(doc.file?.id, unsaved ? text : null)
    setDirty(unsaved)
  }

  function saved(file) {
    if (!doc.file) drafts.set(null, null)
    drafts.set(file.id, null)
    drafts.setLast(file.id)
    setSaving(false)
    // Schreibt jemand während des Speicherns weiter, bleibt der neue Text ungespeichert.
    const text = editor.current.get()
    if (text !== file.content) drafts.set(file.id, text)
    setDirty(text !== file.content)
    setDoc({ ...doc, file })
    setParams({ datei: file.id }, { replace: true })
  }

  function save() {
    if (!doc.file || !mayWrite(user, doc.file.space)) setSaving(true)
    else updateFile(doc.file.id, { content: editor.current.get() }).then(saved).catch(e => fail('Nicht gespeichert', e.message))
  }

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

  // Eine geöffnete Datei bleibt unberührt, neue Abfragen entstehen immer im ungespeicherten Bereich.
  function newQuery(sql = '') {
    if (doc.file) {
      drafts.set(null, sql)
      setParams({})
    } else {
      editor.current.set(sql)
      setHistory(null)
      setState({})
    }
  }

  const hasTable = state.result?.columns.length > 0

  return (
    <>
      <DatabasePanel catalogs={catalogs} isAdmin={user.is_admin} onRefresh={refresh} onExample={() => newQuery(EXAMPLE_TABLE)}
        onPreview={name => run(`SELECT * FROM ${name} LIMIT 100`, `Vorschau von ${name}`)} />
      <main className="explorer-canvas">
        <header className="workspace-header sql-workspace">
          <div className="sql-title">
            <h1 className="editor-title">{doc?.file ? doc.file.name : 'Neue Abfrage'}</h1>
            {doc?.file && <Link to={`/files?${doc.file.parent ? `ordner=${doc.file.parent}` : `ort=${doc.file.space}`}`}>{SPACES[doc.file.space]}</Link>}
            {doc && (dirty || !doc.file) && <span>Nicht gespeichert</span>}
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
              <Action name="Speichern" title="Speichern (Strg/Cmd + S)" disabled={!doc || (doc.file && !dirty)} onClick={save} />
              <Action name="Speichern unter" disabled={!doc} onClick={() => setSaving(true)} />
              <Action name="Verlauf" onClick={() => loadHistory().then(setHistory).catch(e => fail('Fehler', e.message))} />
              <Action name="Neue Abfrage" onClick={() => newQuery()} />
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
            {doc && <Editor key={doc.key} ref={editor} initial={doc.text} catalogs={catalogs} onChange={changed} onRun={runCurrent} onSave={save} />}
            <button className="run-fab" title="Ausführen (Strg/Cmd + Enter)" disabled={state.running} onClick={runCurrent}>
              <svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z" /></svg>
            </button>
          </div>
          {history
            ? <History entries={history} onPick={newQuery} onClose={() => setHistory(null)} />
            : <Result state={state} />}
        </section>
        {saving && <SaveDialog user={user} file={doc.file} content={editor.current.get()} onSaved={saved} onClose={() => setSaving(false)} />}
      </main>
    </>
  )
}
