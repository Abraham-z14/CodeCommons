import { useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import AnalysisEditor from '../features/workspace/AnalysisEditor'

import {
  ArrowLeft,
  Plus,
  Save,
  Trash2,
  FileCode,
  Upload,
} from 'lucide-react'

import { api } from '../api/client'
import { fetchCollectionPage } from '../api/pagination'
import Pagination from '../components/Pagination'
import useNavigationGuard from '../hooks/useNavigationGuard'


const emptyDraft = {
  id: null,
  title: '',
  code: '',
}

export default function ProjectPage({
  onLogout,
  registerNavigationGuard,
}) {
  const { projectId } = useParams()

  return (
    <ProjectWorkspace
      key={projectId}
      projectId={projectId}
      registerNavigationGuard={registerNavigationGuard}
      onLogout={onLogout}
    />
  )
}

function ProjectWorkspace({
  projectId,
  onLogout,
  registerNavigationGuard,
}) {
  const basePath = `/projects/${projectId}`

  const [project, setProject] = useState(null)
  const [snippets, setSnippets] = useState([])
  const [pagination, setPagination] = useState(null)
  const [saved, setSaved] = useState(null)
  const [draft, setDraft] = useState(emptyDraft)
  const [editorRevision, setEditorRevision] = useState(0)
  const fileInputRef = useRef(null)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')


  const dirty =
    draft.title !== (saved?.title ?? '') ||
    draft.code !== (saved?.code ?? '')

  useEffect(() => {
    const controller = new AbortController()
    const options = { signal: controller.signal }

    Promise.all([
      api(basePath, options),
      fetchCollectionPage(
        `${basePath}/snippets`, 1, 10, options
      ),
    ])
      .then(([projectData, snippetData]) => {
        if (controller.signal.aborted) return

        setProject(projectData.project)
        setSnippets(snippetData.snippets)
        setPagination(snippetData.pagination)

        if (snippetData.snippets.length > 0) {
          setDraft(snippetData.snippets[0])
          setSaved(snippetData.snippets[0])
        }
      })
      .catch(err => {
        if (controller.signal.aborted) return

        if (err.status === 401) {
          onLogout()
        } else {
          setError(err.message)
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false)
        }
      })

    return () => controller.abort()
  }, [basePath, onLogout])

  useNavigationGuard(
    registerNavigationGuard,
    dirty,
    busy
  )

  function confirmDiscard() {
    return !dirty || window.confirm(
      'Discard your unsaved changes?'
    )
  }

  function selectSnippet(snippet) {
    if (busy || !confirmDiscard()) return

    setDraft(snippet)
    setSaved(snippet)
    setError('')
  }

  function newSnippet() {
    if (busy || !confirmDiscard()) return

    setDraft(emptyDraft)
    setSaved(null)
    setError('')
  }

  async function importPythonFile(event) {
    const file = event.target.files?.[0]

    event.target.value = ''

    if (!file || busy) return

    setError('')

    if (!file.name.toLowerCase().endsWith('.py')) {
      setError('Please select a Python (.py) file.')
      return
    }

    if (file.name.length > 120) {
      setError('The filename must not exceed 120 characters.')
      return
    }

    if (file.size > 200003) {
      setError('This file exceeds the supported import size.')
      return
    }

    setBusy(true)

    try {
      const buffer = await file.arrayBuffer()

      let code

      try {
        code = new TextDecoder(
          'utf-8', { fatal: true }
        ).decode(buffer)
      } catch {
        setError('Please import a UTF-8 encoded Python file.')
        return
      }

      if (code.length > 50000) {
        setError(
          'Python files must not exceed 50,000 characters.'
        )
        return
      }

      if (code.includes(String.fromCharCode(0))) {
        setError('This file contains unsupported binary data.')
        return
      }

      if (!confirmDiscard()) return

      setSaved(null)
      setDraft({
        id: null,
        title: file.name,
        code,
      })

      setEditorRevision(previous => previous + 1)

    } catch {
      setError('Unable to read the selected Python file.')
    } finally {
      setBusy(false)
    }
  }

  function handleError(err) {
    if (err.status === 401) {
      onLogout()
    } else {
      setError(err.message)
    }
  }

  async function loadSnippetsPage(page) {
    const data = await fetchCollectionPage(
      `${basePath}/snippets`, page, 10
    )

    setSnippets(data.snippets)
    setPagination(data.pagination)
  }

  async function changeSnippetPage(page) {
    if (busy) return

    setBusy(true)
    setError('')

    try {
      await loadSnippetsPage(page)
    } catch (err) {
      handleError(err)
    } finally {
      setBusy(false)
    }
  }

  async function refreshAfterMutation(page, message) {
    try {
      await loadSnippetsPage(page)
    } catch (err) {
      if (err.status === 401) {
        onLogout()
      } else {
        setError(
          `${message}, but the snippet list could not refresh. ${err.message}`
        )
      }
    }
  }

  async function handleSave(event) {
    event.preventDefault()

    if (busy || !draft.title.trim()) return

    setBusy(true)
    setError('')

    const editing = draft.id !== null

    try {
      const data = await api(
        editing
          ? `${basePath}/snippets/${draft.id}`
          : `${basePath}/snippets`,
        {
          method: editing ? 'PATCH' : 'POST',
          body: {
            title: draft.title.trim(),
            language: 'python',
            code: draft.code,
          },
        }
      )

      setDraft(data.snippet)
      setSaved(data.snippet)

      await refreshAfterMutation(1, 'Snippet saved')
    } catch (err) {
      handleError(err)
    } finally {
      setBusy(false)
    }
  }

  async function handleDelete() {
    if (!saved || busy) return

    if (!window.confirm(
      `Delete "${saved.title}"? ` +
      'This also discards any unsaved changes.'
    )) return

    setBusy(true)
    setError('')

    try {
      await api(`${basePath}/snippets/${saved.id}`, {
        method: 'DELETE',
      })

      setSnippets(previous =>
        previous.filter(item => item.id !== saved.id)
      )

      setDraft(emptyDraft)
      setSaved(null)

      await refreshAfterMutation(
        pagination?.page ?? 1,
        'Snippet deleted'
      )
    } catch (err) {
      handleError(err)
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="workspace">
      <Link
        className="back-link"
        to="/dashboard"
        onClick={event => {
          if (busy || !confirmDiscard()) {
            event.preventDefault()
          }
        }}
      >
        <ArrowLeft size={18} />
        Back to projects
      </Link>

      {error && (
        <p className="error" role="alert">{error}</p>
      )}

      {loading ? (
        <p className="muted" role="status">
          Loading your workspace…
        </p>
      ) : !project ? (
        <button
          className="secondary-button"
          onClick={() => window.location.reload()}
        >
          Retry loading workspace
        </button>
      ) : (
        <>
          <div className="workspace-heading">
            <span className="eyebrow">CODE WORKSPACE</span>
            <h1>{project.name}</h1>
            <p className="muted">{project.description}</p>
          </div>

          <div className="workspace-grid">
            <aside className="panel snippet-sidebar">
              <h2>Your snippets</h2>

              <button
                className="primary-button icon-button"
                onClick={newSnippet}
                disabled={busy}
              >
                <Plus size={17} />
                New snippet
              </button>

              <button
                type="button"
                className="secondary-button icon-button"
                onClick={() => fileInputRef.current?.click()}
                disabled={busy}
              >
                <Upload size={17} />
                Import .py
              </button>

              <input
                ref={fileInputRef}
                type="file"
                accept=".py"
                onChange={importPythonFile}
                disabled={busy}
                hidden
              />

              {snippets.length === 0 && (
                <p className="muted">
                  No saved snippets yet.
                </p>
              )}

              <div className="snippet-list">
                {snippets.map(snippet => (
                  <button
                    key={snippet.id}
                    className={
                      `snippet-item ${
                        draft.id === snippet.id ? 'selected' : ''
                      }`
                    }
                    aria-pressed={draft.id === snippet.id}
                    disabled={busy}
                    onClick={() => selectSnippet(snippet)}
                  >
                    <FileCode size={17} />
                    <span>{snippet.title}</span>
                  </button>
                ))}
              </div>

              <Pagination
                pagination={pagination}
                label="snippets"
                disabled={busy}
                onChange={changeSnippetPage}
              />
            </aside>

            <section className="panel editor-panel">
              <form onSubmit={handleSave}>
                <div className="editor-toolbar">
                  <label>
                    Snippet title
                    <input
                      value={draft.title}
                      onChange={event => setDraft(previous => ({
                        ...previous,
                        title: event.target.value,
                      }))}
                      placeholder="hello_world.py"
                      maxLength={120}
                      disabled={busy}
                      required
                    />
                  </label>

                  <div className="editor-actions">
                    <button
                      className="primary-button icon-button"
                      disabled={busy || !draft.title.trim() || !dirty}
                    >
                      <Save size={17} />
                      {busy ? 'Working…' : 'Save'}
                    </button>

                    {saved && (
                      <button
                        type="button"
                        className="danger-button icon-button"
                        disabled={busy}
                        onClick={handleDelete}
                      >
                        <Trash2 size={17} />
                        Delete
                      </button>
                    )}
                  </div>
                </div>

                <div className="editor-language">
                  <span>Python</span>
                  <span>
                    {draft.code.length.toLocaleString()} characters
                  </span>
                </div>

                <AnalysisEditor
                  key={`${draft.id ?? 'new'}:${editorRevision}`}
                  code={draft.code}
                  disabled={busy}
                  onUnauthorized={onLogout}
                  onChange={code =>
                    setDraft(previous => ({
                      ...previous,
                      code,
                    }))
                  }
                />

                <p className="save-status" role="status">
                  {busy
                    ? 'Updating workspace…'
                    : dirty
                      ? 'Unsaved changes'
                      : draft.id === null
                        ? 'New snippet'
                        : 'All changes saved'}
                </p>
              </form>
            </section>
          </div>
        </>
      )}
    </main>
  )
}
