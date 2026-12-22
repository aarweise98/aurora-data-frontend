// SQL-Syntaxhervorhebung und Schlüsselwörter für die Vervollständigung
export const SQL_KW_LIST = [
  'SELECT','FROM','WHERE','AND','OR','NOT','IN','IS','NULL','AS','ON',
  'JOIN','LEFT','RIGHT','INNER','OUTER','FULL','CROSS','GROUP','BY','ORDER',
  'HAVING','LIMIT','OFFSET','INSERT','INTO','VALUES','UPDATE','SET','DELETE',
  'CREATE','TABLE','DROP','ALTER','INDEX','VIEW','WITH','UNION','ALL','DISTINCT',
  'EXISTS','BETWEEN','LIKE','CASE','WHEN','THEN','ELSE','END','DESC','ASC','TOP',
  'PRIMARY','FOREIGN','KEY','REFERENCES','CONSTRAINT','DEFAULT','UNIQUE',
  'COUNT','SUM','AVG','MIN','MAX','COALESCE','NULLIF','CAST','ISNULL','CONCAT',
  'REPLACE','UPPER','LOWER','TRIM','LEN','LENGTH','ROUND','FLOOR','CEIL','ABS',
  'NOW','YEAR','MONTH','DAY','OVER','PARTITION','ROW_NUMBER','RANK','DENSE_RANK',
  'LAG','LEAD','FIRST_VALUE','LAST_VALUE','NTILE','PERCENT_RANK','CUME_DIST',
  'CONVERT','SUBSTRING','CHARINDEX','FORMAT','DATEADD','DATEDIFF','GETDATE',
]

const SQL_KW_RE = new RegExp(`\\b(${SQL_KW_LIST.join('|')})\\b`, 'gi')

export function highlightSQL(raw) {
  return raw
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .split('\n')
    .map(line => {
      const ci = line.indexOf('--')
      const code = ci >= 0 ? line.slice(0, ci) : line
      const comment = ci >= 0 ? `<span class="hl-comment">${line.slice(ci)}</span>` : ''
      const hl = code
        .replace(/('(?:[^'\\]|\\.)*')/g, '<span class="hl-string">$1</span>')
        .replace(SQL_KW_RE, m => `<span class="hl-keyword">${m}</span>`)
        .replace(/\b(\d+(?:\.\d+)?)\b/g, '<span class="hl-number">$1</span>')
      return hl + comment
    })
    .join('\n')
}
