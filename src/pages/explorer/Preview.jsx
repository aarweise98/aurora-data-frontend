import { useEffect, useState } from 'react'
import Dialog from '../../components/Dialog'
import { downloadFile, formatSize, typeLabel } from '../../lib/files'

const IMAGE = /\.(png|jpe?g|gif|webp|svg)$/i
const TEXT = /\.(csv|tsv|txt|md|json|jsonl|xml|ya?ml|toml|ini|log|py|r|scala|java|js|ts|css|html?|sh|tf|dax|m)$/i
const LIMIT = 100_000

/** Zeigt Bilder und Text an, alles andere lässt sich herunterladen. */
export default function Preview({ file, onClose, onDownload }) {
  const [view, setView] = useState({})
  const [error, setError] = useState('')
  const kind = IMAGE.test(file.name) ? 'image' : TEXT.test(file.name) ? 'text' : null

  useEffect(() => {
    if (!kind) return undefined
    let url
    let closed = false
    downloadFile(file.id).then(async blob => {
      if (closed) return
      if (kind === 'text') {
        const text = await blob.slice(0, LIMIT).text()
        if (!closed) setView({ text, cut: blob.size > LIMIT })
        return
      }
      url = URL.createObjectURL(/\.svg$/i.test(file.name) ? new Blob([blob], { type: 'image/svg+xml' }) : blob)
      setView({ url })
    }).catch(e => { if (!closed) setError(e.message) })
    return () => {
      closed = true
      if (url) URL.revokeObjectURL(url)
    }
  }, [file, kind])

  return (
    <Dialog title={file.name} confirm="Herunterladen" cancel="Schließen" wide={Boolean(kind)} error={error} onConfirm={onDownload} onClose={onClose}>
      <p>{typeLabel(file)}, {formatSize(file.size)}, von {file.creator}{view.cut && ', hier siehst du den Anfang'}</p>
      {view.url && <img className="file-preview" src={view.url} alt={file.name} />}
      {view.text !== undefined && <pre className="file-preview">{view.text}</pre>}
    </Dialog>
  )
}
