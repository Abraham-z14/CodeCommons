import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import CodeMirror from '@uiw/react-codemirror'
import { python } from '@codemirror/lang-python'

import {
  ArrowLeft,
  Plus,
  Save,
  Trash2,
  FileCode,
} from 'lucide-react'

import { api } from '../api/client'

const extensions = [python()]

const emptyDraft = {
  id: null,
  title: '',
  code: '',
}

export default function ProjectPage({ onLogout }) {
  const { projectId } = useParams()

  return (
    <ProjectWorkspace
      key={projectId}
      projectId={projectId}
      onLogout={onLogout}
    />
  )
}

function ProjectWorkspace({ projectId, onLogout }) {
  const basePath = `/projects/${projectId}`

  const [project, setProject] = useState(null)
  const [snippets, setSnippets] = useState([])
  const [draft, setDraft] = useState(emptyDraft)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const saved = snippets.find(item => item.id === draft.id)

  const dirty =
    draft.title !== (saved?.title ?? '') ||
    draft.code !== (saved?.code ?? '')

  useEffect(() => {
    const controller = new AbortController()
    const options = { signal: controller.signal }

    Promise.all([
      api(basePath, options),
      api(`${basePath}/snippets`, options),
    ])
      .then(([projectData, snippetData]) => {
        if (controller.signal.aborted) return

        setProject(projectData.project)
        setSnippets(snippetData.snippets)

        if (snippetData.snippets.length > 0) {
          setDraft(snippetData.snippets[0])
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

  useEffect(() => {
    if (!dirty && !busy) return

    function warnBeforeLeaving(event) {
      event.preventDefault()
      event.returnValue = ''
    }

    window.addEventListener('beforeunload', warnBeforeLeaving)

    return () => {
      window.removeEventListener(
        'beforeunload',
        warnBeforeLeaving
      )
    }
  }, [dirty, busy])

  function confirmDiscard() {
    return !dirty || window.confirm(
      'Discard your unsaved changes?'
    )
  }

  function selectSnippet(snippet) {
    if (busy || !confirmDiscard()) return

    setDraft(snippet)
    setError('')
  }

  function newSnippet() {
    if (busy || !confirmDiscard()) return

    setDraft(emptyDraft)
    setError('')
  }

  function handleError(err) {
    if (err.status === 401) {
      onLogout()
    } else {
      setError(err.message)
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

      setSnippets(previous => [
        data.snippet,
        ...previous.filter(
          item => item.id !== data.snippet.id
        ),
      ])

      setDraft(data.snippet)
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

                <div className="code-editor">
                  <CodeMirror
                    value={draft.code}
                    height="420px"
                    theme="dark"
                    extensions={extensions}
                    editable={!busy}
                    readOnly={busy}
                    onChange={code =>
                      setDraft(previous => ({
                        ...previous,
                        code,
                      }))
                    }
                  />
                </div>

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
