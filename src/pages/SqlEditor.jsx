import { useState, useEffect, useRef } from 'react'

const WAREHOUSES = [
  { name: 'BI-Warehouse-Small', desc: 'Auto-scaling' },
  { name: 'Prod-Heavy-SQL-Cluster', desc: 'High Performance' },
  { name: 'Dev-Sandbox-Warehouse', desc: 'Cost efficient' },
]

export default function SqlEditor() {
  const [activeWarehouse, setActiveWarehouse] = useState(WAREHOUSES[0])
  const [showWarehouseDropdown, setShowWarehouseDropdown] = useState(false)
  const [suggestStyle, setSuggestStyle] = useState({ display: 'none', left: 0, top: 0 })
  const warehouseRef = useRef(null)

  useEffect(() => {
    function handleOutside(e) {
      if (warehouseRef.current && !warehouseRef.current.contains(e.target)) {
        setShowWarehouseDropdown(false)
      }
      setSuggestStyle(prev => ({ ...prev, display: 'none' }))
    }
    document.addEventListener('click', handleOutside)
    return () => document.removeEventListener('click', handleOutside)
  }, [])

  function handleSqlTyping(e) {
    const text = e.currentTarget.innerText.toUpperCase()
    if (text.trim().endsWith('SEL') || text.trim().endsWith('FRO')) {
      const selection = window.getSelection()
      if (selection.rangeCount > 0) {
        const range = selection.getRangeAt(0)
        const rect = range.getBoundingClientRect()
        setSuggestStyle({ display: 'block', left: rect.left, top: rect.top + 20 })
      }
    } else if (e.key === 'Escape' || e.key === 'Enter') {
      setSuggestStyle(prev => ({ ...prev, display: 'none' }))
    }
  }

  return (
    <main className="explorer-canvas">
      <header className="workspace-header sql-workspace">
        <div className="editor-title">SQL Query Editor - New_Query_1</div>

        <div className="warehouse-switcher-container" ref={warehouseRef}>
          <div
            className="warehouse-widget"
            onClick={(e) => { e.stopPropagation(); setShowWarehouseDropdown(v => !v) }}
          >
            <div className="warehouse-status-dot" />
            <span>{activeWarehouse.name}</span>
            <svg className="chevron-icon" viewBox="0 0 24 24">
              <path d="M7.41 8.59L12 13.17l4.59-4.58L18 10l-6 6-6-6 1.41-1.41z" />
            </svg>
          </div>

          <div className={`fluent-dropdown${showWarehouseDropdown ? ' show' : ''}`} style={{ right: 0, top: 'calc(100% + 8px)', width: '320px', padding: '8px' }}>
            <div className="dropdown-header-text">SQL Warehouse Server auswählen</div>
            {WAREHOUSES.map(w => (
              <div
                key={w.name}
                className={`dropdown-item${activeWarehouse.name === w.name ? ' active-item' : ''}`}
                onClick={() => { setActiveWarehouse(w); setShowWarehouseDropdown(false) }}
              >
                {w.name} ({w.desc})
              </div>
            ))}
          </div>
        </div>
      </header>

      <div
        className="suggestion-box"
        style={{ position: 'fixed', ...suggestStyle }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="suggest-item selected" onClick={() => setSuggestStyle(p => ({ ...p, display: 'none' }))}>
          <span>
            <strong style={{ color: '#c678dd' }}>SELECT</strong> * <strong style={{ color: '#c678dd' }}>FROM</strong>
          </span>
          <span className="suggest-type">Keyword</span>
        </div>
        <div className="suggest-item" onClick={() => setSuggestStyle(p => ({ ...p, display: 'none' }))}>
          <span><strong style={{ color: '#61afef' }}>customer_transactions</strong></span>
          <span className="suggest-type">Tabelle (OnPrem)</span>
        </div>
      </div>

      <section className="sql-editor-container">
        <div className="editor-card">
          <div
            className="sql-code-area"
            contentEditable
            suppressContentEditableWarning
            spellCheck={false}
            onKeyUp={handleSqlTyping}
            dangerouslySetInnerHTML={{
              __html: `<span class="code-keyword">SELECT</span> * <span class="code-keyword">FROM</span> <span class="code-table-name">customer_transactions</span> <span class="code-keyword">WHERE</span> amount > <span class="code-string">1000</span>;`,
            }}
          />
          <button className="run-fab" title="Query ausführen (Ctrl+Enter)">
            <svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z" /></svg>
          </button>
        </div>

        <div className="results-panel">
          <div className="output-title">Query-Ergebnis (Ausführungszeit: 14ms)</div>
          <table className="data-table">
            <thead>
              <tr>
                <th>transaction_id</th>
                <th>region</th>
                <th>amount (EUR)</th>
                <th>status</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>#TR-98231</td><td>Bayern</td><td>1,420.50</td>
                <td><span style={{ color: 'var(--success-color)' }}>✓ Settled</span></td>
              </tr>
              <tr>
                <td>#TR-98232</td><td>Baden-Württemberg</td><td>2,110.00</td>
                <td><span style={{ color: 'var(--success-color)' }}>✓ Settled</span></td>
              </tr>
              <tr>
                <td>#TR-98233</td><td>Nordrhein-Westfalen</td><td>3,450.20</td>
                <td><span style={{ color: 'var(--success-color)' }}>✓ Settled</span></td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </main>
  )
}
