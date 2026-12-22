const ICONS = {
  'Ausführen': 'M8 5v14l11-7z',
  'Stopp': 'M6 6h12v12H6z',
  'Formatieren': 'M3 21h3.75L17.81 9.94l-3.75-3.75L3 17.25V21zm2-2.92l9.06-9.06 1.92 1.92L6.92 20H5v-1.92zM20.71 5.63l-2.34-2.34a1 1 0 00-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83a1 1 0 000-1.41z',
  'Erklären': 'M9 22h6v-2H9v2zm3-20C8.13 2 5 5.13 5 9c0 2.38 1.19 4.47 3 5.74V17c0 .55.45 1 1 1h6c.55 0 1-.45 1-1v-2.26c1.81-1.27 3-3.36 3-5.74 0-3.87-3.13-7-7-7zm2.85 11.1l-.85.6V16h-4v-2.3l-.85-.6C7.8 12.16 7 10.63 7 9c0-2.76 2.24-5 5-5s5 2.24 5 5c0 1.63-.8 3.16-2.15 4.1z',
  'Kommentieren': 'M20 2H4c-1.1 0-2 .9-2 2v18l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zm-2 12H6v-2h12v2zm0-3H6V9h12v2zm0-3H6V6h12v2z',
  'Verlauf': 'M11.99 2C6.47 2 2 6.48 2 12s4.47 10 9.99 10C17.52 22 22 17.52 22 12S17.52 2 11.99 2zM12 20c-4.42 0-8-3.58-8-8s3.58-8 8-8 8 3.58 8 8-3.58 8-8 8zm.5-13H11v6l5.25 3.15.75-1.23-4.5-2.67V7z',
  'Neue Abfrage': 'M14 2H6c-1.1 0-2 .9-2 2v16c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V8l-6-6zm-1 7V3.5L18.5 9H13z',
  'Speichern': 'M17 3H5a2 2 0 0 0-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V7l-4-4zm-5 16a3 3 0 1 1 0-6 3 3 0 0 1 0 6zm3-10H5V5h10v4z',
  'Speichern unter': 'M15 3H5a2 2 0 0 0-2 2v14c0 1.100.9 2 2 2h6v-2.500l9-9V7l-5-4zm-1 6H5V5h9v4zm7.700 4.300-1-1a1 1 0 0 0-1.400 0l-1 1 2.400 2.400 1-1a1 1 0 0 0 0-1.400zM13 18.600V21h2.400l4.600-4.600-2.400-2.400L13 18.600z',
  'Herunterladen': 'M19 9h-4V3H9v6H5l7 7 7-7zM5 18v2h14v-2H5z',
  'Hochladen': 'M9 16h6v-6h4l-7-7-7 7h4v6zm-4 2h14v2H5v-2z',
  'CSV': 'M19 9h-4V3H9v6H5l7 7 7-7zM5 18v2h14v-2H5z',
  'JSON': 'M14 2H6c-1.1 0-2 .9-2 2v16c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V8l-6-6zm-.5 7V3.5L18.5 9H13.5z',
  'Neu': 'M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z',
  'Ausschneiden': 'M9.64 7.64c.23-.5.36-1.05.36-1.64 0-2.210-1.790-4-4-4S2 3.790 2 6s1.790 4 4 4c.59 0 1.140-.13 1.640-.36L10 12l-2.360 2.360C7.140 14.130 6.590 14 6 14c-2.210 0-4 1.790-4 4s1.790 4 4 4 4-1.790 4-4c0-.59-.13-1.140-.36-1.640L12 14l7 7h3v-1L9.640 7.640zM6 8a2 2 0 1 1 0-4 2 2 0 0 1 0 4zm0 12a2 2 0 1 1 0-4 2 2 0 0 1 0 4zM19 3l-6 6 2 2 7-7V3z',
  'Kopieren': 'M16 1H4c-1.1 0-2 .9-2 2v14h2V3h12V1zm3 4H8c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h11c1.1 0 2-.9 2-2V7c0-1.1-.9-2-2-2zm0 16H8V7h11v14z',
  'Einfügen': 'M19 2h-4.180C14.400.84 13.300 0 12 0s-2.400.84-2.820 2H5c-1.100 0-2 .9-2 2v16c0 1.100.9 2 2 2h14c1.100 0 2-.9 2-2V4c0-1.100-.9-2-2-2zm-7 0a1 1 0 1 1 0 2 1 1 0 0 1 0-2zm7 18H5V4h2v3h10V4h2v16z',
  'Umbenennen': 'M3 17.25V21h3.750L17.810 9.940l-3.750-3.750L3 17.250zM20.710 7.040a1 1 0 0 0 0-1.410l-2.340-2.340a1 1 0 0 0-1.410 0l-1.830 1.830 3.750 3.750 1.830-1.830z',
  'Löschen': 'M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7H6v12zM19 4h-3.500l-1-1h-5l-1 1H5v2h14V4z',
  'Anheften': 'M16 9V4h1a1 1 0 0 0 0-2H7a1 1 0 0 0 0 2h1v5c0 1.660-1.340 3-3 3v2h5.970v7l1 1 1-1v-7H19v-2c-1.660 0-3-1.340-3-3z',
  'Liste': 'M3 5h18v2H3V5zm0 6h18v2H3v-2zm0 6h18v2H3v-2z',
  'Kacheln': 'M4 4h7v7H4V4zm9 0h7v7h-7V4zM4 13h7v7H4v-7zm9 0h7v7h-7v-7z',
  'Öffnen': 'M19 19H5V5h7V3H5a2 2 0 0 0-2 2v14c0 1.100.9 2 2 2h14c1.100 0 2-.9 2-2v-7h-2v7zM14 3v2h3.590l-9.830 9.830 1.410 1.410L19 6.410V10h2V3h-7z',
}
ICONS['Lösen'] = ICONS.Anheften
ICONS['Neuer Ordner'] = 'M20 6h-8l-2-2H4c-1.100 0-2 .9-2 2v12c0 1.100.9 2 2 2h16c1.100 0 2-.9 2-2V8c0-1.100-.9-2-2-2zm-1 8h-3v3h-2v-3h-3v-2h3V9h2v3h3v2z'
ICONS['Als Tabelle laden'] = 'M11 3h2v8.200l3.100-3.100 1.400 1.400L12 15 6.500 9.500l1.400-1.400L11 11.200V3zM4 14h2v5h12v-5h2v7H4v-7z'
ICONS['Sortieren'] = 'M3 18h6v-2H3v2zM3 6v2h18V6H3zm0 7h12v-2H3v2z'

export const Icon = ({ name, size = 28 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d={ICONS[name]} /></svg>
)

export function Action({ name, icon = name, active, menu, className = '', ...props }) {
  return (
    <button className={`ribbon-item${active ? ' ribbon-item--active' : ''} ${className}`} aria-pressed={active} {...props}>
      <Icon name={icon} />
      <span>{name}{menu && ' ▾'}</span>
    </button>
  )
}

export function Section({ label, children }) {
  return (
    <div className="ribbon-section">
      <div className="ribbon-items">{children}</div>
      <div className="ribbon-section-label">{label}</div>
    </div>
  )
}
