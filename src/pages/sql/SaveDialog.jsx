import { useEffect, useState } from 'react'
import Dialog from '../../components/Dialog'
import { createFile, freeName, inPlace, listFiles, mayWrite, SPACES } from '../../lib/files'

/* Alle Orte zum Speichern als eingerückte Liste. */
function places(files, user) {
  const walk = (space, parent, depth) => inPlace(files, { space, parent }).filter(f => f.type === 'folder')
    .flatMap(f => [{ space, parent: f.id, label: '\u2003'.repeat(depth) + f.name }, ...walk(space, f.id, depth + 1)])
  return Object.keys(SPACES).filter(space => mayWrite(user, space))
    .flatMap(space => [{ space, parent: null, label: SPACES[space] }, ...walk(space, null, 1)])
}

export default function SaveDialog({ user, file, content, onSaved, onClose }) {
  const [name, setName] = useState(file?.name || '')
  const [files, setFiles] = useState([])
  const [target, setTarget] = useState(0)
  const [error, setError] = useState('')
  const options = places(files, user)

  useEffect(() => {
    listFiles().then(all => {
      setFiles(all)
      if (!file) return
      const i = places(all, user).findIndex(p => p.space === file.space && p.parent === file.parent)
      if (i >= 0) {
        setTarget(i)
        setName(freeName(all, file, file.name))
      }
    }).catch(e => setError(e.message))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  function save() {
    const { space, parent } = options[target]
    createFile({ space, parent }, 'sql', name, content).then(onSaved).catch(e => setError(e.message))
  }

  return (
    <Dialog title="Abfrage speichern" confirm="Speichern" error={error} onConfirm={save} onClose={onClose}>
      <label>Name<input value={name} maxLength={120} autoFocus onChange={e => setName(e.target.value)} /></label>
      <label>Ort
        <select value={target} onChange={e => setTarget(Number(e.target.value))}>
          {options.map((p, i) => <option key={p.space + p.parent} value={i}>{p.label}</option>)}
        </select>
      </label>
    </Dialog>
  )
}
