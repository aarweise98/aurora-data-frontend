import { useState } from 'react'

export default function AuroraCatalog() {
  const [activeTab, setActiveTab] = useState('schemaPanel')

  return (
    <>
      <aside className="catalog-navigation-pane">
        <div className="pane-title">Unity Data Catalog</div>
        <div className="tree-container">
          <div className="tree-node level-1">
            <svg viewBox="0 0 24 24"><path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" /></svg>
            <span>OnPrem_Lakehouse</span>
          </div>
          <div className="tree-node level-2">
            <svg viewBox="0 0 24 24"><path d="M10 4H4c-1.1 0-1.99.9-1.99 2L2 18c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V8c0-1.1-.9-2-2-2h-8l-2-2z" /></svg>
            <span>Silver_Analytics</span>
          </div>
          <div className="tree-node level-3 active-asset">
            <svg viewBox="0 0 24 24"><path d="M19 3H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm-5 14H7v-2h7v2zm3-4H7v-2h10v2zm0-4H7V7h10v2z" /></svg>
            <span>customer_transactions</span>
          </div>
          <div className="tree-node level-3">
            <svg viewBox="0 0 24 24"><path d="M19 3H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm-5 14H7v-2h7v2zm3-4H7v-2h10v2zm0-4H7V7h10v2z" /></svg>
            <span>aggregated_metrics</span>
          </div>
        </div>
      </aside>

      <main className="catalog-canvas">
        <header className="catalog-header">
          <div className="asset-breadcrumbs">
            OnPrem_Lakehouse / Silver_Analytics / <strong>customer_transactions</strong>
          </div>
          <div className="search-wrapper">
            <input type="text" className="catalog-search-box" placeholder="Suche nach Tabellen, Spalten, Tags..." />
          </div>
        </header>

        <section className="asset-summary-banner">
          <div className="asset-title-block">
            <h1>customer_transactions</h1>
            <p>
              Besitzer: <strong>Data-Platform-Team</strong> &bull; Typ: <strong>Delta Lake Table</strong> &bull; Letztes Update: <strong>Gerade eben (via Spark Pipeline)</strong>
            </p>
          </div>
          <span className="tag-badge">DSGVO-Geschützt</span>
        </section>

        <div className="tabs-navigation-row">
          <button
            className={`tab-trigger${activeTab === 'schemaPanel' ? ' active-tab' : ''}`}
            onClick={() => setActiveTab('schemaPanel')}
          >
            Schema-Struktur
          </button>
          <button
            className={`tab-trigger${activeTab === 'samplePanel' ? ' active-tab' : ''}`}
            onClick={() => setActiveTab('samplePanel')}
          >
            Daten-Vorschau (Sample)
          </button>
        </div>

        <div className={`tab-content-panel${activeTab === 'schemaPanel' ? ' active-panel' : ''}`}>
          <table className="catalog-table">
            <thead>
              <tr>
                <th>Spaltenname</th>
                <th>Datentyp</th>
                <th>Beschreibung / Metadaten</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td><strong>transaction_id</strong></td>
                <td><span className="type-pill">string</span></td>
                <td>Eindeutige ID der On-Premise Transaktion (Primary Key)</td>
              </tr>
              <tr>
                <td><strong>region</strong></td>
                <td><span className="type-pill">string</span></td>
                <td>Geografischer Ursprung (z.B. Baden-Württemberg, Bayern)</td>
              </tr>
              <tr>
                <td><strong>amount</strong></td>
                <td><span className="type-pill">double</span></td>
                <td>Brutto-Transaktionswert in EUR</td>
              </tr>
              <tr>
                <td><strong>timestamp</strong></td>
                <td><span className="type-pill">timestamp</span></td>
                <td>Zeitpunkt der Buchung im lokalen PostgreSQL Quellsystem</td>
              </tr>
            </tbody>
          </table>
        </div>

        <div className={`tab-content-panel${activeTab === 'samplePanel' ? ' active-panel' : ''}`}>
          <div className="output-title" style={{ color: 'var(--success-color)' }}>
            Sichere On-Premise Live-Vorschau (Top 3 Zeilen)
          </div>
          <table className="data-table catalog-table">
            <thead>
              <tr>
                <th>transaction_id</th>
                <th>region</th>
                <th>amount</th>
                <th>timestamp</th>
              </tr>
            </thead>
            <tbody>
              <tr><td>#TR-98231</td><td>Bayern</td><td>1,420.50</td><td>2026-06-11 12:45:11</td></tr>
              <tr><td>#TR-98232</td><td>Baden-Württemberg</td><td>2,110.00</td><td>2026-06-11 12:46:00</td></tr>
              <tr><td>#TR-98233</td><td>Nordrhein-Westfalen</td><td>3,450.20</td><td>2026-06-11 12:48:15</td></tr>
            </tbody>
          </table>
        </div>
      </main>
    </>
  )
}
