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
  const [ribbonTab, setRibbonTab] = useState('abfrage')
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

      {/* Ribbon tab bar */}
      <div className="ribbon-tab-bar">
        {[{id:'abfrage',label:'Abfrage'},{id:'ergebnisse',label:'Ergebnisse'},{id:'verbindung',label:'Verbindung'}].map(t => (
          <button key={t.id} className={`ribbon-tab${ribbonTab===t.id?' active':''}`}
            onClick={() => setRibbonTab(t.id)}>{t.label}</button>
        ))}
      </div>

      {/* Ribbon bar */}
      <div className="ribbon-bar">
        {ribbonTab === 'abfrage' && (<>
          <div className="ribbon-section">
            <div className="ribbon-items">
              <button className="ribbon-item" style={{ color: '#22c55e' }}>
                <svg width="28" height="28" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z" /></svg>
                <span>Ausführen</span>
              </button>
              <button className="ribbon-item">
                <svg width="28" height="28" viewBox="0 0 24 24" fill="currentColor"><path d="M6 6h12v12H6z" /></svg>
                <span>Stopp</span>
              </button>
            </div>
            <div className="ribbon-section-label">Ausführen</div>
          </div>
          <div className="ribbon-sep" />
          <div className="ribbon-section">
            <div className="ribbon-items">
              <button className="ribbon-item">
                <svg width="28" height="28" viewBox="0 0 24 24" fill="currentColor"><path d="M3 21h3.75L17.81 9.94l-3.75-3.75L3 17.25V21zm2-2.92l9.06-9.06 1.92 1.92L6.92 20H5v-1.92zM20.71 5.63l-2.34-2.34a1 1 0 00-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83a1 1 0 000-1.41z" /></svg>
                <span>Formatieren</span>
              </button>
              <button className="ribbon-item">
                <svg width="28" height="28" viewBox="0 0 24 24" fill="currentColor"><path d="M9 22h6v-2H9v2zm3-20C8.13 2 5 5.13 5 9c0 2.38 1.19 4.47 3 5.74V17c0 .55.45 1 1 1h6c.55 0 1-.45 1-1v-2.26c1.81-1.27 3-3.36 3-5.74 0-3.87-3.13-7-7-7zm2.85 11.1l-.85.6V16h-4v-2.3l-.85-.6C7.8 12.16 7 10.63 7 9c0-2.76 2.24-5 5-5s5 2.24 5 5c0 1.63-.8 3.16-2.15 4.1z" /></svg>
                <span>Erklären</span>
              </button>
              <button className="ribbon-item">
                <svg width="28" height="28" viewBox="0 0 24 24" fill="currentColor"><path d="M20 2H4c-1.1 0-2 .9-2 2v18l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zm-2 12H6v-2h12v2zm0-3H6V9h12v2zm0-3H6V6h12v2z" /></svg>
                <span>Kommentieren</span>
              </button>
            </div>
            <div className="ribbon-section-label">Bearbeiten</div>
          </div>
          <div className="ribbon-sep" />
          <div className="ribbon-section">
            <div className="ribbon-items">
              <button className="ribbon-item">
                <svg width="28" height="28" viewBox="0 0 24 24" fill="currentColor"><path d="M11.99 2C6.47 2 2 6.48 2 12s4.47 10 9.99 10C17.52 22 22 17.52 22 12S17.52 2 11.99 2zM12 20c-4.42 0-8-3.58-8-8s3.58-8 8-8 8 3.58 8 8-3.58 8-8 8zm.5-13H11v6l5.25 3.15.75-1.23-4.5-2.67V7z" /></svg>
                <span>Verlauf</span>
              </button>
              <button className="ribbon-item">
                <svg width="28" height="28" viewBox="0 0 24 24" fill="currentColor"><path d="M14 2H6c-1.1 0-2 .9-2 2v16c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V8l-6-6zm-1 7V3.5L18.5 9H13z" /></svg>
                <span>Neue Abfrage</span>
              </button>
            </div>
            <div className="ribbon-section-label">Abfragen</div>
          </div>
        </>)}

        {ribbonTab === 'ergebnisse' && (<>
          <div className="ribbon-section">
            <div className="ribbon-items">
              <button className="ribbon-item">
                <svg width="28" height="28" viewBox="0 0 24 24" fill="currentColor"><path d="M19 9h-4V3H9v6H5l7 7 7-7zM5 18v2h14v-2H5z" /></svg>
                <span>CSV</span>
              </button>
              <button className="ribbon-item">
                <svg width="28" height="28" viewBox="0 0 24 24" fill="currentColor"><path d="M19 3H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm-7 3c1.93 0 3.5 1.57 3.5 3.5S13.93 13 12 13s-3.5-1.57-3.5-3.5S10.07 6 12 6zm7 13H5v-.23c0-.62.28-1.2.76-1.58C7.47 15.82 9.64 15 12 15s4.53.82 6.24 2.19c.48.38.76.97.76 1.58V19z" /></svg>
                <span>Excel</span>
              </button>
              <button className="ribbon-item">
                <svg width="28" height="28" viewBox="0 0 24 24" fill="currentColor"><path d="M14 2H6c-1.1 0-2 .9-2 2v16c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V8l-6-6zm-.5 7V3.5L18.5 9H13.5z" /></svg>
                <span>JSON</span>
              </button>
            </div>
            <div className="ribbon-section-label">Exportieren</div>
          </div>
          <div className="ribbon-sep" />
          <div className="ribbon-section">
            <div className="ribbon-items">
              <button className="ribbon-item">
                <svg width="28" height="28" viewBox="0 0 24 24" fill="currentColor"><path d="M9 17H7v-7h2v7zm4 0h-2V7h2v10zm4 0h-2v-4h2v4zm2.5 2.1h-15V5h15v14.1zm0-16.1h-15c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h15c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2z" /></svg>
                <span>Diagramm</span>
              </button>
              <button className="ribbon-item">
                <svg width="28" height="28" viewBox="0 0 24 24" fill="currentColor"><path d="M15.5 14h-.79l-.28-.27C15.41 12.59 16 11.11 16 9.5 16 5.91 13.09 3 9.5 3S3 5.91 3 9.5 5.91 16 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5z" /></svg>
                <span>Filtern</span>
              </button>
            </div>
            <div className="ribbon-section-label">Darstellung</div>
          </div>
        </>)}

        {ribbonTab === 'verbindung' && (<>
          <div className="ribbon-section">
            <div className="ribbon-items">
              <button className="ribbon-item">
                <svg width="28" height="28" viewBox="0 0 24 24" fill="currentColor"><path d="M19.07 4.93l-1.41 1.41C19.1 7.79 20 9.79 20 12s-.9 4.21-2.34 5.66l1.41 1.41C20.97 17.26 22 14.76 22 12s-1.03-5.26-2.93-7.07zM15.54 8.46l-1.45 1.45C14.68 10.48 15 11.21 15 12s-.32 1.52-.91 2.09l1.45 1.45C16.45 14.6 17 13.35 17 12s-.55-2.6-1.46-3.54zM4.93 4.93C3.03 6.74 2 9.24 2 12s1.03 5.26 2.93 7.07l1.41-1.41C4.9 16.21 4 14.21 4 12s.9-4.21 2.34-5.66L4.93 4.93zm4.07 6.61C8.55 10.48 8 9.23 8 8c0-2.21 1.79-4 4-4s4 1.79 4 4c0 1.23-.55 2.48-1.46 3.54l1.45 1.45C17.45 11.6 18 9.82 18 8c0-3.31-2.69-6-6-6S6 4.69 6 8c0 1.82.55 3.6 1.54 4.99l1.46-1.45z" /></svg>
                <span>Verbinden</span>
              </button>
              <button className="ribbon-item" style={{ color: 'var(--success-color)' }}>
                <svg width="28" height="28" viewBox="0 0 24 24" fill="currentColor"><path d="M12 4c4.42 0 8-.9 8-2s-3.58-2-8-2-8 .9-8 2 3.58 2 8 2zm0 2c-4.42 0-8-.9-8-2v3c0 1.1 3.58 2 8 2s8-.9 8-2V4c0 1.1-3.58 2-8 2zm0 5c-4.42 0-8-.9-8-2v3c0 1.1 3.58 2 8 2s8-.9 8-2V9c0 1.1-3.58 2-8 2zm0 5c-4.42 0-8-.9-8-2v3c0 1.1 3.58 2 8 2s8-.9 8-2v-3c0 1.1-3.58 2-8 2z" /></svg>
                <span>{activeWarehouse.name}</span>
              </button>
            </div>
            <div className="ribbon-section-label">Warehouse</div>
          </div>
          <div className="ribbon-sep" />
          <div className="ribbon-section">
            <div className="ribbon-items">
              <button className="ribbon-item">
                <svg width="28" height="28" viewBox="0 0 24 24" fill="currentColor"><path d="M11.99 2C6.47 2 2 6.48 2 12s4.47 10 9.99 10C17.52 22 22 17.52 22 12S17.52 2 11.99 2zm1 17.93v-2.02c3.95-.49 7-3.85 7-7.91s-3.05-7.42-7-7.91V2.07c4.95.49 9 4.75 9 9.93s-4.05 9.44-9 9.93z" /></svg>
                <span>Latenz</span>
              </button>
              <button className="ribbon-item">
                <svg width="28" height="28" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 14.5v-9l6 4.5-6 4.5z" /></svg>
                <span>Cache</span>
              </button>
            </div>
            <div className="ribbon-section-label">Diagnose</div>
          </div>
        </>)}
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
