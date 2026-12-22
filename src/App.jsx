import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { SessionProvider } from './context/SessionContext'
import { ThemeProvider } from './context/ThemeContext'
import Sidebar from './components/Sidebar'
import Notebook from './pages/Notebook'
import FileBrowser from './pages/FileBrowser'
import AuroraCatalog from './pages/AuroraCatalog'
import SqlEditor from './pages/SqlEditor'
import DataPipeline from './pages/DataPipeline'
import ComputeDashboard from './pages/ComputeDashboard'
import ClusterConfig from './pages/ClusterConfig'
import ProfileSettings from './pages/ProfileSettings'
import PlatformSettings from './pages/PlatformSettings'

export default function App() {
  return (
    <BrowserRouter>
      <ThemeProvider>
        <SessionProvider>
          <Sidebar />
          <Routes>
            <Route path="/" element={<Navigate to="/notebook" replace />} />
            <Route path="/notebook" element={<Notebook />} />
            <Route path="/files" element={<FileBrowser />} />
            <Route path="/catalog" element={<AuroraCatalog />} />
            <Route path="/sql" element={<SqlEditor />} />
            <Route path="/pipeline" element={<DataPipeline />} />
            <Route path="/compute" element={<ComputeDashboard />} />
            <Route path="/cluster-config" element={<ClusterConfig />} />
            <Route path="/profile" element={<ProfileSettings />} />
            <Route path="/platform" element={<PlatformSettings />} />
          </Routes>
        </SessionProvider>
      </ThemeProvider>
    </BrowserRouter>
  )
}
