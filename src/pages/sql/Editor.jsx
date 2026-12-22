import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react'
import { closeCompletion } from '@codemirror/autocomplete'
import { toggleLineComment } from '@codemirror/commands'
import { PostgreSQL, sql, SQLDialect } from '@codemirror/lang-sql'
import { HighlightStyle, syntaxHighlighting } from '@codemirror/language'
import { Compartment, Prec } from '@codemirror/state'
import { keymap } from '@codemirror/view'
import { tags as t } from '@lezer/highlight'
import { basicSetup, EditorView } from 'codemirror'

// DuckDB spricht im Kern PostgreSQL, dazu kommen eigene Schlüsselwörter.
const DuckDB = SQLDialect.define({
  ...PostgreSQL.spec,
  keywords: PostgreSQL.spec.keywords + ' summarize describe show pivot unpivot qualify exclude attach detach pragma sample asof positional macro',
})

const colors = HighlightStyle.define([
  { tag: [t.keyword, t.operatorKeyword, t.modifier], color: '#ff7b72' },
  { tag: [t.string, t.special(t.string)], color: '#a5d6ff' },
  { tag: [t.number, t.bool, t.null], color: '#79c0ff' },
  { tag: [t.typeName, t.standard(t.name)], color: '#d2a8ff' },
  { tag: [t.lineComment, t.blockComment], color: '#8b949e' },
])

const look = EditorView.theme({
  '&': { height: '100%', color: '#c9d1d9', backgroundColor: '#0d1117', fontSize: '14px' },
  '&.cm-focused': { outline: 'none' },
  '.cm-scroller': { fontFamily: "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace", lineHeight: '22px', padding: '12px 0' },
  '.cm-content': { caretColor: '#ffffff' },
  '.cm-line': { paddingRight: '64px' },
  '.cm-cursor': { borderLeftColor: '#ffffff', borderLeftWidth: '2px' },
  '.cm-gutters': { backgroundColor: '#0d1117', color: '#6e7681', border: 'none' },
  '.cm-activeLine, .cm-activeLineGutter': { backgroundColor: 'rgba(110, 118, 129, 0.12)' },
  '&.cm-focused > .cm-scroller > .cm-selectionLayer .cm-selectionBackground, .cm-selectionBackground': { backgroundColor: '#264f78' },
  '.cm-selectionMatch': { backgroundColor: 'rgba(143, 227, 192, 0.18)' },
  '&.cm-focused .cm-matchingBracket': { backgroundColor: 'rgba(143, 227, 192, 0.3)' },
  '.cm-tooltip': { backgroundColor: '#161b22', color: '#c9d1d9', border: '1px solid #30363d', borderRadius: '8px', overflow: 'hidden' },
  '.cm-tooltip-autocomplete > ul > li': { padding: '4px 10px' },
  '.cm-tooltip-autocomplete > ul > li[aria-selected]': { backgroundColor: '#1f6feb', color: '#ffffff' },
  '.cm-panels': { backgroundColor: '#161b22', color: '#c9d1d9' },
}, { dark: true })

/* Tabellen und Spalten für die Vervollständigung. Im eigenen Catalog reicht der Schema-Name. */
function language(catalogs) {
  const schema = {}
  const columns = new Map()
  for (const catalog of catalogs) {
    const target = catalog.current ? schema : (schema[catalog.name] = {})
    for (const { name, tables } of catalog.schemas) {
      target[name] = Object.fromEntries(tables.map(table => [table.name, table.columns.map(c => c.name)]))
      tables.forEach(table => table.columns.forEach(c => columns.set(c.name, c.type)))
    }
  }
  const options = [...columns].map(([label, detail]) => ({ label, detail, type: 'property', boost: 1 }))
  return [
    sql({ dialect: DuckDB, schema, defaultSchema: 'main', upperCaseKeywords: true }),
    // Spalten auch ohne vorangestellten Tabellennamen vorschlagen
    DuckDB.language.data.of({
      autocomplete: context => {
        const word = context.matchBefore(/[\w$]+/)
        if (!word || context.state.sliceDoc(word.from - 1, word.from) === '.') return null
        return { from: word.from, options, validFor: /^[\w$]*$/ }
      },
    }),
  ]
}

/** SQL-Eingabe. Der Text lebt im Editor, die Seite greift über die ref darauf zu. */
export default forwardRef(function Editor({ initial, catalogs, onChange, onRun, onSave }, ref) {
  const host = useRef(null)
  const view = useRef(null)
  const lang = useRef(new Compartment())
  const handlers = useRef({})
  handlers.current = { onChange, onRun, onSave }

  useEffect(() => {
    const run = () => { closeCompletion(view.current); handlers.current.onRun(); return true }
    const save = () => { handlers.current.onSave(); return true }
    view.current = new EditorView({
      parent: host.current,
      doc: initial,
      extensions: [
        Prec.highest(keymap.of([{ key: 'Mod-Enter', run }, { key: 'Mod-s', run: save, preventDefault: true }])),
        basicSetup,
        lang.current.of(language([])),
        syntaxHighlighting(colors),
        look,
        EditorView.contentAttributes.of({ 'aria-label': 'SQL-Abfrage' }),
        EditorView.updateListener.of(u => { if (u.docChanged) handlers.current.onChange(u.state.doc.toString()) }),
      ],
    })
    return () => view.current.destroy()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    view.current.dispatch({ effects: lang.current.reconfigure(language(catalogs || [])) })
  }, [catalogs])

  useImperativeHandle(ref, () => ({
    get: () => view.current.state.doc.toString(),
    // Markierter Text hat Vorrang, damit man einzelne Teile ausprobieren kann.
    current() {
      const { state } = view.current
      const { from, to } = state.selection.main
      return state.sliceDoc(from, to).trim() || state.doc.toString()
    },
    set(text) {
      const { state } = view.current
      view.current.dispatch({ changes: { from: 0, to: state.doc.length, insert: text }, selection: { anchor: text.length } })
      view.current.focus()
    },
    toggleComment() {
      toggleLineComment(view.current)
      view.current.focus()
    },
  }), [])

  return <div ref={host} className="sql-code" />
})
