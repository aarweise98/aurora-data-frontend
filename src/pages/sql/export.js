export function download(name, type, text) {
  const url = URL.createObjectURL(new Blob([text], { type }))
  const a = Object.assign(document.createElement('a'), { href: url, download: name })
  a.click()
  URL.revokeObjectURL(url)
}

const cell = value => (value === null ? '' : /[";\n\r]/.test(value) ? `"${value.replaceAll('"', '""')}"` : value)

// Semikolon und BOM, damit Excel die Datei auf Deutsch direkt richtig öffnet.
export function toCsv({ columns, rows }) {
  return '\ufeff' + [columns.map(c => cell(c.name)), ...rows.map(r => r.map(cell))].map(r => r.join(';')).join('\r\n')
}

export function toJson({ columns, rows }) {
  return JSON.stringify(rows.map(r => Object.fromEntries(columns.map((c, i) => [c.name, r[i]]))), null, 2)
}
