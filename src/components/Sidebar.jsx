import { useState, useEffect, useRef } from 'react'
import { NavLink, useNavigate } from 'react-router-dom'
import { initials, login, logout, useSession } from '../context/SessionContext'
import { useTheme } from '../context/ThemeContext'

const LogoSvg = () => (
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240">
    <defs>
      <linearGradient id="sidebarAuroraGradient" x1="0%" y1="100%" x2="100%" y2="0%">
        <stop offset="0%" stopColor="#00f0ff" />
        <stop offset="100%" stopColor="#0078d4" />
      </linearGradient>
      <linearGradient id="sidebarSparkleGradient" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#00f0ff" />
        <stop offset="100%" stopColor="#7000ff" />
      </linearGradient>
    </defs>
    <path d="M 40,160 A 70,70 0 1,1 170,120" fill="none" className="logo-wave-base" strokeWidth="3" strokeDasharray="6 4" opacity="0.3" />
    <path d="M 20,175 C 60,220 140,190 170,140 C 190,100 150,50 100,40 C 70,35 40,60 45,95 C 50,130 90,140 110,125 C 130,110 140,85 120,70" fill="none" className="logo-wave-base" strokeWidth="10" strokeLinecap="round" />
    <path d="M 30,180 C 70,215 145,200 175,150 C 195,100 150,45 95,50 C 55,55 35,95 60,130 C 80,155 120,150 140,115 C 155,90 125,65 100,75" fill="none" className="logo-wave-accent" strokeWidth="7" strokeLinecap="round" />
    <circle cx="170" cy="140" r="5" className="logo-node-primary" />
    <circle cx="140" cy="115" r="4" className="logo-node-primary" />
    <path d="M 100,5 L 104,13 L 112,14 L 106,21 L 107,29 L 100,24 L 93,29 L 94,21 L 88,14 L 96,13 Z" className="logo-star" />
    <circle cx="65" cy="50" r="2.5" className="logo-node-secondary" opacity="0.8" />
    <circle cx="150" cy="45" r="3" className="logo-node-secondary" opacity="0.6" />
  </svg>
)

const NAV_ITEMS = [
  {
    path: '/notebook',
    title: 'Workspace & Notebooks',
    label: 'Workspace',
    icon: <path d="M19 3H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm-5 14H7v-2h7v2zm3-4H7v-2h10v2zm0-4H7V7h10v2z" />,
  },
  {
    path: '/files',
    title: 'Workspace Explorer',
    label: 'Explorer',
    icon: <path d="M10 4H4c-1.1 0-1.99.9-1.99 2L2 18c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V8c0-1.1-.9-2-2-2h-8l-2-2z" />,
  },
  {
    path: '/catalog',
    title: 'Unity Unified Data Catalog',
    label: 'Catalog',
    icon: <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 17h-2v-2h2v2zm2.07-7.75l-.9.92C13.45 12.9 13 13.5 13 15h-2v-.5c0-1.1.45-2.1 1.17-2.83l1.24-1.26c.37-.36.59-.86.59-1.41 0-1.1-.9-2-2-2s-2 .9-2 2H7c0-2.76 2.24-5 5-5s5 2.24 5 5c0 1.04-.42 1.99-1.07 2.75z" />,
  },
  {
    path: '/sql',
    title: 'SQL Ad-hoc Editor',
    label: 'SQL Editor',
    icon: (
      <>
        <path d="M12 4c4.42 0 8-0.9 8-2s-3.58-2-8-2-8 0.9-8 2 3.58 2 8 2z" />
        <path d="M20 6.5c0 1.1-3.58 2-8 2s-8-0.9-8-2V4c1.45 0.9 4.55 1.3 8 1.3s6.55-0.4 8-1.3v2.5z" opacity="0.85" />
        <path d="M20 11c0 1.1-3.58 2-8 2s-8-0.9-8-2V8.5c1.45 0.9 4.55 1.3 8 1.3s6.55-0.4 8-1.3v2.5z" opacity="0.65" />
        <path d="M20 15.5c0 1.1-3.58 2-8 2s-8-0.9-8-2v-2.5c1.45 0.9 4.55 1.3 8 1.3s6.55-0.4 8-1.3v2.5z" opacity="0.45" />
      </>
    ),
  },
  {
    path: '/pipeline',
    title: 'Data Pipeline',
    label: 'Pipelines',
    icon: (
      <>
        <path d="M4 12c3 0 3-4 6-4s3 8 6 8 3-4 4-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" opacity="0.4" />
        <rect x="2" y="10" width="4" height="4" rx="1.2" />
        <rect x="10" y="10" width="4" height="4" rx="1.2" opacity="0.85" />
        <rect x="18" y="10" width="4" height="4" rx="1.2" opacity="0.5" />
        <circle cx="7" cy="10.5" r="1" opacity="0.7" />
        <circle cx="15" cy="13.5" r="1" opacity="0.7" />
      </>
    ),
  },
  {
    path: '/compute',
    title: 'Compute Dashboard',
    label: 'Compute',
    icon: (
      <>
        <path d="M12 2a7 7 0 0 0-7 7h2a5 5 0 0 1 10 0h2a7 7 0 0 0-7-7z" />
        <path d="M12 9l3.5-3.5 1 1L13 9z" opacity="0.9" />
        <rect x="4" y="11" width="16" height="3" rx="1" opacity="0.75" />
        <circle cx="7" cy="12.5" r="0.75" />
        <circle cx="9" cy="12.5" r="0.75" opacity="0.5" />
        <rect x="4" y="16" width="16" height="3" rx="1" opacity="0.45" />
        <circle cx="7" cy="17.5" r="0.75" />
        <circle cx="9" cy="17.5" r="0.75" opacity="0.5" />
      </>
    ),
  },
]

// Menu items with icons for the user dropdown
const USER_MENU = [
  {
    group: 'konto',
    items: [
      {
        label: 'Profil-Einstellungen',
        route: '/profile',
        icon: <path d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z" />,
      },
      {
        label: 'Benachrichtigungen',
        route: '/profile',
        icon: <path d="M12 22c1.1 0 2-.9 2-2h-4c0 1.1.9 2 2 2zm6-6v-5c0-3.07-1.64-5.64-4.5-6.32V4c0-.83-.67-1.5-1.5-1.5s-1.5.67-1.5 1.5v.68C7.63 5.36 6 7.92 6 11v5l-2 2v1h16v-1l-2-2z" />,
      },
    ],
  },
  {
    group: 'plattform',
    label: 'Plattform',
    items: [
      {
        label: 'Platform-Einstellungen',
        route: '/platform',
        icon: <path d="M19.14 12.94c.04-.3.06-.61.06-.94 0-.32-.02-.64-.07-.94l2.03-1.58c.18-.14.23-.41.12-.61l-1.92-3.32c-.12-.22-.37-.29-.59-.22l-2.39.96c-.5-.38-1.03-.7-1.62-.94l-.36-2.54c-.04-.24-.24-.41-.48-.41h-3.84c-.24 0-.43.17-.47.41l-.36 2.54c-.59.24-1.13.57-1.62.94l-2.39-.96c-.22-.08-.47 0-.59.22L2.74 8.87c-.12.21-.08.47.12.61l2.03 1.58c-.05.3-.09.63-.09.94s.02.64.07.94l-2.03 1.58c-.18.14-.23.41-.12.61l1.92 3.32c.12.22.37.29.59.22l2.39-.96c.5.38 1.03.7 1.62.94l.36 2.54c.05.24.24.41.48.41h3.84c.24 0 .44-.17.47-.41l.36-2.54c.59-.24 1.13-.56 1.62-.94l2.39.96c.22.08.47 0 .59-.22l1.92-3.32c.12-.22.07-.47-.12-.61l-2.01-1.58zM12 15.6c-1.98 0-3.6-1.62-3.6-3.6s1.62-3.6 3.6-3.6 3.6 1.62 3.6 3.6-1.62 3.6-3.6 3.6z" />,
      },
      {
        label: 'Cluster-Konfiguration',
        route: '/cluster-config',
        icon: <><path d="M12 2a7 7 0 0 0-7 7h2a5 5 0 0 1 10 0h2a7 7 0 0 0-7-7z" /><rect x="4" y="11" width="16" height="3" rx="1" opacity="0.75" /></>,
      },
      {
        label: 'Plattform-Lizenz',
        route: '/platform',
        icon: <path d="M20 4H4c-1.11 0-2 .89-2 2v12c0 1.11.89 2 2 2h16c1.11 0 2-.89 2-2V6c0-1.11-.89-2-2-2zm0 14H4v-6h16v6zm0-10H4V6h16v2z" />,
      },
    ],
  },
  {
    group: 'session',
    items: [
      {
        label: 'Abmelden',
        session: true,
        icon: <path d="M17 7l-1.41 1.41L18.17 11H8v2h10.17l-2.58 2.58L17 17l5-5zM4 5h8V3H4c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h8v-2H4V5z" />,
        danger: true,
      },
    ],
  },
]

const ADMIN_GROUP = {
  group: 'admin',
  items: [
    {
      label: 'Administration',
      action: () => { window.location.href = '/admin' },
      icon: <path d="M12 1L3 5v6c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V5l-9-4zm-1.2 15.2l-3.5-3.5 1.4-1.4 2.1 2.1 4.9-4.9 1.4 1.4-6.3 6.3z" />,
    },
  ],
}

export default function Sidebar() {
  const user = useSession()
  const role = !user.authenticated ? 'Nicht angemeldet' : user.is_admin ? 'Administrator' : 'Nutzer'
  const menu = user.is_admin ? [ADMIN_GROUP, ...USER_MENU] : USER_MENU
  const { toggleTheme, theme } = useTheme()
  const navigate = useNavigate()
  const [expanded, setExpanded] = useState(false)
  const [showUserMenu, setShowUserMenu] = useState(false)
  const userContainerRef = useRef(null)

  useEffect(() => {
    function handleOutsideClick(e) {
      if (userContainerRef.current && !userContainerRef.current.contains(e.target)) {
        setShowUserMenu(false)
      }
    }
    document.addEventListener('click', handleOutsideClick)
    return () => document.removeEventListener('click', handleOutsideClick)
  }, [])

  return (
    <nav className={`sidebar${expanded ? ' sidebar-expanded' : ''}`}>
      <div className="logo" title="Aurora Data Platform">
        <LogoSvg />
        {expanded && <span className="logo-wordmark">Aurora</span>}
      </div>

      {/* Collapse / Expand toggle */}
      <button
        className="sidebar-toggle-btn"
        onClick={() => setExpanded(e => !e)}
        title={expanded ? 'Einklappen' : 'Ausklappen'}
      >
        {expanded ? (
          <svg viewBox="0 0 24 24">
            <path d="M15.41 7.41L14 6l-6 6 6 6 1.41-1.41L10.83 12z" />
          </svg>
        ) : (
          <svg viewBox="0 0 24 24">
            <path d="M3 18h18v-2H3v2zm0-5h18v-2H3v2zm0-7v2h18V6H3z" />
          </svg>
        )}
        {expanded && <span className="nav-label">Einklappen</span>}
      </button>

      <div className="nav-items">
        {NAV_ITEMS.map(item => (
          <NavLink key={item.path} to={item.path} className="sidebar-nav-link">
            {({ isActive }) => (
              <div
                className={`nav-item${isActive ? ' active' : ''}`}
                title={expanded ? undefined : item.title}
              >
                <svg viewBox="0 0 24 24">{item.icon}</svg>
                {expanded && <span className="nav-label">{item.label}</span>}
              </div>
            )}
          </NavLink>
        ))}
      </div>

      <div className="theme-toggle" onClick={toggleTheme} title="Design-Modus wechseln">
        <svg style={{ width: 20, height: 20 }} viewBox="0 0 24 24" fill="currentColor">
          <path d="M12,18C11.11,18 10.26,17.8 9.5,17.45C11.56,16.5 13,14.42 13,12C13,9.58 11.56,7.5 9.5,6.55C10.26,6.2 11.11,6 12,6A6,6 0 0,1 18,12A6,6 0 0,1 12,18M20,8.69V4H15.31L12,0.69L8.69,4H4V8.69L0.69,12L4,15.31V20H8.69L12,23.31L15.31,20H20V15.31L23.31,12L20,8.69Z" />
        </svg>
        {expanded && <span className="nav-label">{theme === 'light' ? 'Dark Mode' : 'Light Mode'}</span>}
      </div>

      {/* User profile */}
      <div className="sidebar-user-container" ref={userContainerRef}>
        <div
          className="sidebar-footer"
          onClick={e => { e.stopPropagation(); setShowUserMenu(v => !v) }}
          title={expanded ? undefined : user.name}
        >
          <div className="sidebar-avatar">{initials(user.name)}</div>
          {expanded && (
            <div style={{ minWidth: 0, flex: 1 }}>
              <div className="sidebar-username">{user.name}</div>
              <div className="sidebar-usermeta">{role}</div>
            </div>
          )}
        </div>

        <div className={`fluent-dropdown user-dropdown${showUserMenu ? ' show' : ''}`}>
          {/* Header */}
          <div style={{ padding: '10px 14px 8px', display: 'flex', alignItems: 'center', gap: 10 }}>
            <div className="sidebar-avatar">{initials(user.name)}</div>
            <div>
              <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-main)' }}>{user.name}</div>
              <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{user.email || role}</div>
            </div>
          </div>

          {menu.map(group => (
            <div key={group.group}>
              <div className="dropdown-divider" />
              {group.label && (
                <div style={{ padding: '4px 12px 2px', fontSize: 10, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--text-muted)' }}>
                  {group.label}
                </div>
              )}
              {group.items.map(item => (
                <div
                  key={item.label}
                  className="dropdown-item"
                  style={item.danger ? { color: 'var(--error-color)', display: 'flex', alignItems: 'center', gap: 9 } : { display: 'flex', alignItems: 'center', gap: 9 }}
                  onClick={() => {
                    setShowUserMenu(false)
                    if (item.route) navigate(item.route)
                    else if (item.action) item.action()
                    else if (item.session) user.authenticated ? logout() : login()
                  }}
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" style={{ flexShrink: 0, opacity: 0.75 }}>
                    {item.icon}
                  </svg>
                  {item.session && !user.authenticated ? 'Anmelden' : item.label}
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>
    </nav>
  )
}
