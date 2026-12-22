import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import SaveDialog from '../components/SaveDialog'
import { useSession } from '../context/SessionContext'
import { drafts } from './drafts'
import { mayWrite, readFile, SPACES, updateFile } from './files'

/**
 * Geöffnete Datei einer Seite: lädt sie aus der Adresse (?datei=…), merkt sich ungespeicherten Text und speichert.
 * doc ist { key, text, file }. file fehlt, solange nichts gespeichert ist, und mit key beginnt der Editor neu.
 */
export function useDocument(type, starter) {
  const user = useSession()
  const [params, setParams] = useSearchParams()
  const id = params.get('datei')
  const [doc, setDoc] = useState(null)
  const [dirty, setDirty] = useState(false)
  const [error, setError] = useState('')
  const [dialog, setDialog] = useState(null)
  const text = useRef('')
  const counter = useRef(0)

  function show(file, content) {
    counter.current++
    text.current = content
    setDirty(Boolean(file) && content !== file.content)
    setDoc({ key: counter.current, text: content, file })
  }

  // Ohne Angabe in der Adresse geht es mit der zuletzt geöffneten Datei weiter.
  useEffect(() => {
    if (doc && (doc.file?.id || null) === id) return undefined
    if (!id && !doc && drafts.last(type)) {
      setParams({ datei: drafts.last(type) }, { replace: true })
      return undefined
    }
    drafts.setLast(type, id)
    setError('')
    if (!id) {
      show(null, drafts.get(type, null) ?? starter)
      return undefined
    }
    let stale = false
    readFile(id).then(file => {
      if (stale) return
      if (file.type !== type) throw new Error('Diese Datei gehört in einen anderen Editor.')
      show(file, drafts.get(type, id) ?? file.content)
    }).catch(e => {
      if (stale) return
      drafts.setLast(type, null)
      show(null, drafts.get(type, null) ?? starter)
      setParams({}, { replace: true })
      setError(e.message)
    })
    return () => { stale = true }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id])

  function change(content) {
    text.current = content
    const unsaved = !doc.file || content !== doc.file.content
    drafts.set(type, doc.file?.id, unsaved ? content : null)
    setDirty(unsaved)
  }

  function saved(file) {
    if (!doc.file) drafts.set(type, null, null)
    drafts.setLast(type, file.id)
    // Schreibt jemand während des Speicherns weiter, bleibt der neue Text ungespeichert.
    const unsaved = text.current !== file.content
    drafts.set(type, file.id, unsaved ? text.current : null)
    setDirty(unsaved)
    setDialog(null)
    setError('')
    setDoc({ ...doc, file })
    setParams({ datei: file.id }, { replace: true })
  }

  const saveAs = name => setDialog({ name })

  function save(name) {
    if (!doc.file || !mayWrite(user, doc.file.space)) saveAs(name)
    else updateFile(doc.file.id, { content: text.current }).then(saved).catch(e => setError(e.message))
  }

  const rename = name => updateFile(doc.file.id, { name })
    .then(file => setDoc(d => ({ ...d, file: { ...d.file, name: file.name } })))
    .catch(e => setError(e.message))

  /** Leeres oder vorgegebenes neues Dokument. Eine geöffnete Datei bleibt unberührt. */
  function create(content) {
    drafts.set(type, null, content)
    if (id) setParams({})
    else show(null, content)
  }

  return {
    doc, dirty, error, setError, change, save, saveAs, rename, create,
    dialog: dialog && (
      <SaveDialog type={type} file={doc.file} name={dialog.name} content={text.current} onSaved={saved} onClose={() => setDialog(null)} />
    ),
  }
}

/** Ablageort und Zustand der geöffneten Datei für die Kopfzeile. */
export function DocumentState({ document: { doc, dirty, error } }) {
  if (error) return <span className="doc-state failed" role="alert">{error}</span>
  if (!doc) return null
  const { file } = doc
  return (
    <span className="doc-state">
      {file && <Link to={`/files?${file.parent ? `ordner=${file.parent}` : `ort=${file.space}`}`}>{SPACES[file.space]}</Link>}
      {(dirty || !file) && <span>Nicht gespeichert</span>}
    </span>
  )
}
