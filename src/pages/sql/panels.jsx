import { useState } from 'react'

const quote = name => (/^[a-z_][a-z0-9_]*$/.test(name) ? name : `"${name.replaceAll('"', '""')}"`)

const number = value => Number(value).toLocaleString('de-DE')
const plural = (n, one, many) => `${number(n)} ${Number(n) === 1 ? one : many}`

const PATHS = {
  catalog: 'M12 3C7.6 3 4 4.3 4 6v12c0 1.7 3.6 3 8 3s8-1.3 8-3V6c0-1.7-3.6-3-8-3zm0 2c3.7 0 5.6.9 6 1-.4.2-2.3 1-6 1s-5.600-.8-6-1c.4-.1 2.300-1 6-1zM6 8.300C7.500 8.800 9.600 9 12 9s4.500-.2 6-.7V11c-.4.200-2.300 1-6 1s-5.600-.8-6-1V8.300zm0 5C7.500 13.800 9.600 14 12 14s4.500-.2 6-.7V18c-.4.200-2.300 1-6 1s-5.600-.8-6-1v-4.700z',
  schema: 'M4 5h6l2 2h8v12H4V5zm2 4v8h12V9H6z',
  table: 'M3 4h18v16H3V4zm2 5v3h6V9H5zm8 0v3h6V9h-6zm-8 5v4h6v-4H5zm8 0v4h6v-4h-6z',
  refresh: 'M17.700 6.300A8 8 0 1 0 19.700 14h-2.100a6 6 0 1 1-1.400-6.200L13 11h7V4l-2.300 2.300z',
  close: 'M4 4h16v16H4V4zm2 2v12h3V6H6zm5 0v12h7V6h-7zm5 3-3 3 3 3V9z',
  open: 'M4 4h16v16H4V4zm2 2v12h3V6H6zm5 0v12h7V6h-7zm2 3 3 3-3 3V9z',
}
const Icon = ({ name }) => <svg viewBox="0 0 24 24" aria-hidden="true"><path d={PATHS[name]} /></svg>

function Node({ icon, name, info, open = false, children }) {
  const [expanded, setExpanded] = useState(open)
  return (
    <li>
      <button className="db-node" aria-expanded={expanded} title={name} onClick={() => setExpanded(!expanded)}>
        <svg className="chevron" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6V6z" /></svg>
        <Icon name={icon} />
        <span>{name}</span>
        {info !== undefined && <small>{info}</small>}
      </button>
      {expanded && children}
    </li>
  )
}

const PANEL = 'aurora-sql-panel'

/** Baum aus Catalog, Schema, Tabelle und Spalten, einklappbar bis auf einen schmalen Streifen. */
export function DatabasePanel({ catalogs, isAdmin, onPreview, onExample, onRefresh }) {
  const [open, setOpen] = useState(() => {
    try { return localStorage.getItem(PANEL) !== 'closed' } catch { return true }
  })
  function toggle() {
    try { localStorage.setItem(PANEL, open ? 'closed' : 'open') } catch { /* Speicher gesperrt */ }
    setOpen(!open)
  }

  if (!open) {
    return (
      <aside className="db-panel closed">
        <button className="db-icon" title="Datenbank einblenden" aria-label="Datenbank einblenden" onClick={toggle}><Icon name="open" /></button>
      </aside>
    )
  }

  const empty = catalogs?.every(c => c.schemas.every(s => s.tables.length === 0))
  return (
    <aside className="db-panel">
      <header>
        <h2>Datenbank</h2>
        <button className="db-icon" title="Aktualisieren" aria-label="Aktualisieren" onClick={onRefresh}><Icon name="refresh" /></button>
        <button className="db-icon" title="Datenbank ausblenden" aria-label="Datenbank ausblenden" onClick={toggle}><Icon name="close" /></button>
      </header>
      <ul className="db-tree">
        {catalogs?.map(catalog => (
          <Node key={catalog.name} icon="catalog" name={catalog.name} info="Catalog" open>
            <ul>
              {catalog.schemas.map(schema => (
                <Node key={schema.name} icon="schema" name={schema.name} info="Schema" open>
                  <ul>
                    {schema.tables.length === 0 && <li className="db-none">Keine Tabellen</li>}
                    {schema.tables.map(table => {
                      const path = [...(catalog.current ? [] : [catalog.name]), ...(catalog.current && schema.name === 'main' ? [] : [schema.name]), table.name]
                      const name = path.map(quote).join('.')
                      return (
                        <Node key={table.name} icon="table" name={table.name} info={table.view ? 'View' : number(table.rows)}>
                          <div className="db-columns">
                            <button className="btn-secondary" onClick={() => onPreview(name)}>Vorschau</button>
                            <dl>{table.columns.map(c => <div key={c.name}><dt>{c.name}</dt><dd>{c.type}</dd></div>)}</dl>
                          </div>
                        </Node>
                      )
                    })}
                  </ul>
                </Node>
              ))}
            </ul>
          </Node>
        ))}
      </ul>
      {empty && isAdmin && <button className="btn-secondary db-example" onClick={onExample}>Beispieltabelle vorbereiten</button>}
    </aside>
  )
}

export function History({ entries, onPick, onClose }) {
  return (
    <section className="results-panel">
      <div className="sql-result-head"><h2>Verlauf</h2><button className="btn-secondary" onClick={onClose}>Schließen</button></div>
      {entries.length === 0 && <p className="sql-status">Du hast noch keine Abfrage ausgeführt.</p>}
      <ul className="sql-history">
        {entries.map((e, i) => (
          <li key={i}>
            <button onClick={() => onPick(e.sql)}>
              <code>{e.sql}</code>
              <small className={e.error ? 'failed' : ''}>
                {new Date(e.at).toLocaleString('de-DE', { dateStyle: 'short', timeStyle: 'short' })}, {e.error ? 'fehlgeschlagen' : `${plural(e.rows, 'Zeile', 'Zeilen')} in ${number(e.ms)} ms`}
              </small>
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}

const isNumeric = type => /^(U?(TINY|SMALL|BIG|HUGE)?INT(EGER)?|DECIMAL|DOUBLE|FLOAT|REAL)/.test(type)

export function summary({ columns, rows, changedRows, truncated, ms }) {
  if (columns.length === 0) return changedRows ? `${plural(changedRows, 'Zeile', 'Zeilen')} geändert in ${number(ms)} ms` : `Ausgeführt in ${number(ms)} ms`
  if (truncated) return `Die ersten ${number(rows.length)} Zeilen in ${number(ms)} ms, es gibt noch mehr`
  return `${plural(rows.length, 'Zeile', 'Zeilen')} in ${number(ms)} ms`
}

export function Result({ state }) {
  const { running, title, error, result } = state
  if (running) return <section className="results-panel"><p className="sql-status" role="status">Abfrage läuft …</p></section>
  if (error) return <section className="results-panel"><h2>{title}</h2><pre className="error-traceback" role="alert">{error}</pre></section>
  if (!result) return <section className="results-panel"><p className="sql-status">Führe eine Abfrage aus, dann erscheint hier das Ergebnis. Strg oder Cmd und Enter geht auch.</p></section>

  const { columns } = result
  return (
    <section className="results-panel">
      <div className="sql-result-head"><h2>{title}</h2><span className="sql-status" role="status">{summary(result)}</span></div>
      {columns.length > 0 && <ResultTable result={result} />}
    </section>
  )
}

export function ResultTable({ result: { columns, rows }, types }) {
  return (
        <div className="sql-table-scroll">
          <table className="data-table">
            <thead><tr>{columns.map((c, i) => <th key={i} title={c.type} className={isNumeric(c.type) ? 'num' : ''}>{c.name}{types && <small>{c.type}</small>}</th>)}</tr></thead>
            <tbody>
              {rows.map((row, r) => (
                <tr key={r}>{row.map((v, i) => <td key={i} className={isNumeric(columns[i].type) ? 'num' : columns[i].name === 'explain_value' ? 'plan' : ''}>{v === null ? <em>NULL</em> : v}</td>)}</tr>
              ))}
            </tbody>
          </table>
        </div>
  )
}
