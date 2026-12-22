// Notebooks liegen im Jupyter-Format, damit sie sich auch in Databricks, Fabric oder VS Code öffnen lassen.
const SQL = { vscode: { languageId: 'sql' } }

/** @returns {{ id: number, type: 'code' | 'sql' | 'markdown', source: string }[]} */
export function parseNotebook(text) {
  const { cells } = JSON.parse(text)
  if (!Array.isArray(cells)) throw new Error('Das ist kein Notebook.')
  return cells.map((cell, i) => {
    const source = Array.isArray(cell.source) ? cell.source.join('') : String(cell.source ?? '')
    const language = cell.metadata?.vscode?.languageId || cell.metadata?.microsoft?.language
    // Databricks markiert SQL-Zellen mit %sql in der ersten Zeile, Fabric mit %%sql.
    const magic = source.match(/^%%?(?:spark)?sql[ \t]*\r?\n/)
    const type = cell.cell_type !== 'code' ? 'markdown' : /sql$/.test(language || '') || magic ? 'sql' : 'code'
    return { id: i + 1, type, source: type === 'sql' && magic ? source.slice(magic[0].length) : source }
  })
}

/** Ergebnisse werden nicht gespeichert, sie entstehen beim Ausführen neu. */
export function stringifyNotebook(cells) {
  return JSON.stringify({
    cells: cells.map(({ type, source }) => (type === 'markdown'
      ? { cell_type: 'markdown', metadata: {}, source }
      : { cell_type: 'code', execution_count: null, metadata: type === 'sql' ? SQL : {}, outputs: [], source })),
    metadata: { language_info: { name: 'python' } },
    nbformat: 4,
    nbformat_minor: 4,
  })
}
