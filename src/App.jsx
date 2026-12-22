import { lazy, Suspense, useLayoutEffect } from 'react'
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom'
import { SessionProvider } from './context/SessionContext'
import { ThemeProvider } from './context/ThemeContext'
import { ToastProvider } from './context/ToastContext'
import Sidebar from './components/Sidebar'
import Dashboard from './pages/Dashboard'
import FileBrowser from './pages/FileBrowser'
import AuroraCatalog from './pages/AuroraCatalog'
import DataPipeline from './pages/DataPipeline'
import ComputeDashboard from './pages/ComputeDashboard'
import ClusterConfig from './pages/ClusterConfig'
import ProfileSettings from './pages/ProfileSettings'
import Admin from './pages/admin/Admin'

// Der Code-Editor ist groß und wird erst beim Öffnen geladen.
const SqlEditor = lazy(() => import('./pages/SqlEditor'))
const Ingest = lazy(() => import('./pages/Ingest'))
const Notebook = lazy(() => import('./pages/Notebook'))

// Notebook und Pipeline behalten ihr ursprüngliches Aussehen (siehe assets/css/frame.css).
const CLASSIC = ['/notebook', '/pipeline']

function PageStyle() {
  const { pathname } = useLocation()
  useLayoutEffect(() => {
    document.body.toggleAttribute('data-classic', CLASSIC.includes(pathname))
  }, [pathname])
  return null
}

export default function App() {
  return (
    <BrowserRouter>
      <ThemeProvider>
        <SessionProvider>
          <ToastProvider>
          <PageStyle />
          <Sidebar />
          <Suspense fallback={null}>
          <Routes>
            <Route path="/" element={<Navigate to="/dashboard" replace />} />
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/notebook" element={<Notebook />} />
            <Route path="/ingest" element={<Ingest />} />
            <Route path="/files" element={<FileBrowser />} />
            <Route path="/catalog" element={<AuroraCatalog />} />
            <Route path="/sql" element={<SqlEditor />} />
            <Route path="/pipeline" element={<DataPipeline />} />
            <Route path="/compute" element={<ComputeDashboard />} />
            <Route path="/cluster-config" element={<ClusterConfig />} />
            <Route path="/profile" element={<ProfileSettings />} />
            <Route path="/admin" element={<Admin />} />
          </Routes>
          </Suspense>
          </ToastProvider>
        </SessionProvider>
      </ThemeProvider>
    </BrowserRouter>
  )
}
