import { useState } from 'react'

const quote = name => (/^[a-z_][a-z0-9_]*$/.test(name) ? name : `"${name.replaceAll('"', '""')}"`)
export const fullName = t => (t.schema === 'main' ? '' : quote(t.schema) + '.') + quote(t.name)

const number = value => Number(value).toLocaleString('de-DE')
const plural = (n, one, many) => `${number(n)} ${Number(n) === 1 ? one : many}`

const TableIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 4h18v16H3V4zm2 5v3h6V9H5zm8 0v3h6V9h-6zm-8 5v4h6v-4H5zm8 0v4h6v-4h-6z" /></svg>
)

export function TablePanel({ tables, isAdmin, onPreview, onExample }) {
  const [open, setOpen] = useState(null)
  return (
    <aside className="catalog-navigation-pane sql-tables">
      <h2>Tabellen</h2>
      {tables?.length === 0 && (
        <div className="sql-empty">
          <p>Die Datenbank ist noch leer.</p>
          {isAdmin && <button className="btn-secondary" onClick={onExample}>Beispieltabelle vorbereiten</button>}
        </div>
      )}
      <ul>
        {tables?.map(t => {
          const name = fullName(t)
          return (
            <li key={name}>
              <button className="sql-table" aria-expanded={open === name} onClick={() => setOpen(open === name ? null : name)}>
                <TableIcon />
                <span>{name}</span>
                <small>{t.view ? 'View' : number(t.rows)}</small>
              </button>
              {open === name && (
                <div className="sql-columns">
                  <button className="btn-secondary" onClick={() => onPreview(name)}>Vorschau</button>
                  <dl>{t.columns.map(c => <div key={c.name}><dt>{c.name}</dt><dd>{c.type}</dd></div>)}</dl>
                </div>
              )}
            </li>
          )
        })}
      </ul>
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

export function Result({ state }) {
  const { running, title, error, result } = state
  if (running) return <section className="results-panel"><p className="sql-status" role="status">Abfrage läuft …</p></section>
  if (error) return <section className="results-panel"><h2>{title}</h2><pre className="error-traceback" role="alert">{error}</pre></section>
  if (!result) return <section className="results-panel"><p className="sql-status">Führe eine Abfrage aus, dann erscheint hier das Ergebnis. Strg oder Cmd und Enter geht auch.</p></section>

  const { columns, rows, changedRows, truncated, ms } = result
  const status = columns.length === 0
    ? changedRows ? `${plural(changedRows, 'Zeile', 'Zeilen')} geändert in ${number(ms)} ms` : `Ausgeführt in ${number(ms)} ms`
    : truncated ? `Die ersten ${number(rows.length)} Zeilen in ${number(ms)} ms, es gibt noch mehr` : `${plural(rows.length, 'Zeile', 'Zeilen')} in ${number(ms)} ms`
  return (
    <section className="results-panel">
      <div className="sql-result-head"><h2>{title}</h2><span className="sql-status" role="status">{status}</span></div>
      {columns.length > 0 && (
        <div className="sql-table-scroll">
          <table className="data-table">
            <thead><tr>{columns.map((c, i) => <th key={i} title={c.type} className={isNumeric(c.type) ? 'num' : ''}>{c.name}</th>)}</tr></thead>
            <tbody>
              {rows.map((row, r) => (
                <tr key={r}>{row.map((v, i) => <td key={i} className={isNumeric(columns[i].type) ? 'num' : columns[i].name === 'explain_value' ? 'plan' : ''}>{v === null ? <em>NULL</em> : v}</td>)}</tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}
