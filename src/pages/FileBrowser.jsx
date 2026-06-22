import { useState } from 'react'

const ITEMS = [
  { id: 1, name: 'archive_2025', type: 'Ordner', modified: 'Vor 3 Tagen', size: '--', icon: 'folder' },
  { id: 2, name: 'raw_ingestion_scripts', type: 'Ordner', modified: 'Gestern, 16:45', size: '--', icon: 'folder' },
  { id: 3, name: '01_production_etl', type: 'Notebook (Python)', modified: 'Gerade eben', size: '42 KB', icon: 'notebook', selected: true },
  { id: 4, name: '02_customer_churn_ml', type: 'Notebook (Python)', modified: '11. Juni 2026', size: '128 KB', icon: 'notebook' },
  { id: 5, name: '03_financial_reporting_sql', type: 'Notebook (SQL)', modified: '04. Mai 2026', size: '18 KB', icon: 'notebook' },
]

const FolderIcon = () => (
  <svg viewBox="0 0 24 24"><path d="M10 4H4c-1.1 0-1.99.9-1.99 2L2 18c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V8c0-1.1-.9-2-2-2h-8l-2-2z" /></svg>
)
const NotebookIcon = () => (
  <svg viewBox="0 0 24 24"><path d="M19 3H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm-5 14H7v-2h7v2zm3-4H7v-2h10v2zm0-4H7V7h10v2z" /></svg>
)

export default function FileBrowser() {
  const [viewMode, setViewMode] = useState('grid')
  const [selectedId, setSelectedId] = useState(3)

  return (
    <>
      <aside className="navigation-pane">
        <div className="pane-section-title">Schnellzugriff</div>
        <div className="pane-link active">
          <svg viewBox="0 0 24 24" fill="currentColor"><path d="M10 4H4c-1.1 0-1.99.9-1.99 2L2 18c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V8c0-1.1-.9-2-2-2h-8l-2-2z" /></svg>
          <span>Shared Pipelines</span>
        </div>
        <div className="pane-link">
          <svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 17h-2v-2h2v2zm2.07-7.75l-.9.92C13.45 12.9 13 13.5 13 15h-2v-.5c0-1.1.45-2.1 1.17-2.83l1.24-1.26c.37-.36.59-.86.59-1.41 0-1.1-.9-2-2-2s-2 .9-2 2H7c0-2.76 2.24-5 5-5s5 2.24 5 5c0 1.04-.42 1.99-1.07 2.75z" /></svg>
          <span>Eigene Notebooks</span>
        </div>
      </aside>

      <main className="explorer-canvas">
        <div className="explorer-toolbar">
          <button className="toolbar-btn" style={{ color: 'var(--accent-cyan)' }}>
            <svg viewBox="0 0 24 24"><path d="M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z" /></svg> Neu
          </button>
          <div className="toolbar-divider" />
          <button className="toolbar-btn">
            <svg viewBox="0 0 24 24"><path d="M16 1H4c-1.1 0-2 .9-2 2v14h2V3h12V1zm3 4H8c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h11c1.1 0 2-.9 2-2V7c0-1.1-.9-2-2-2zm0 16H8V7h11v14z" /></svg> Kopieren
          </button>
          <button className="toolbar-btn" style={{ color: 'var(--error-color)' }}>
            <svg viewBox="0 0 24 24"><path d="M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7H6v12zM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4z" /></svg> Löschen
          </button>

          <div className="view-switcher">
            <button
              className={`view-btn${viewMode === 'grid' ? ' active' : ''}`}
              onClick={() => setViewMode('grid')}
              title="Kachelansicht"
            >
              <svg viewBox="0 0 24 24"><path d="M4 11h5V5H4v6zm0 7h5v-6H4v6zm7 0h5v-6h-5v6zm6 0h5v-6h-5v6zm-6-7h5V5h-5v6zm6-7v6h5V5h-5z" /></svg> Kacheln
            </button>
            <button
              className={`view-btn${viewMode === 'list' ? ' active' : ''}`}
              onClick={() => setViewMode('list')}
              title="Detail-Listenansicht"
            >
              <svg viewBox="0 0 24 24"><path d="M4 14h16v-2H4v2zm0 4h16v-2H4v2zM4 10h16V8H4v2zm0-4v2h16V6H4z" /></svg> Liste
            </button>
          </div>
        </div>

        <div className="address-bar">
          Workspace / Shared Pipelines / <span>production_pipelines</span>
        </div>

        <div className={`file-container view-${viewMode}`}>
          <div className="list-header-row">
            <div>Name</div>
            <div>Typ</div>
            <div>Geändert am</div>
            <div>Größe</div>
          </div>

          {ITEMS.map(item => (
            <div
              key={item.id}
              className={`explorer-item${selectedId === item.id ? ' selected' : ''}`}
              onClick={() => setSelectedId(item.id)}
            >
              <div className="item-icon-title-wrapper">
                <div className={`item-icon ${item.icon}-icon`}>
                  {item.icon === 'folder' ? <FolderIcon /> : <NotebookIcon />}
                </div>
                <div className="item-name">{item.name}</div>
              </div>
              <div className="item-meta-row">{item.type}</div>
              <div className="item-meta-row">{item.modified}</div>
              <div className="item-meta-row">{item.size}</div>
            </div>
          ))}
        </div>
      </main>
    </>
  )
}
