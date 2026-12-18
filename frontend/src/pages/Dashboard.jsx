import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'

import {
  FolderCode,
  Plus,
  Pencil,
  Trash2,
} from 'lucide-react'

import { api } from '../api/client'
import { fetchCollectionPage } from '../api/pagination'
import Pagination from '../components/Pagination'
import useNavigationGuard from '../hooks/useNavigationGuard'

export default function Dashboard({
  user,
  onLogout,
  registerNavigationGuard,
}) {
  const [projects, setProjects] = useState([])
  const [pagination, setPagination] = useState(null)
  const [listRequest, setListRequest] = useState({ page: 1 })
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [loadFailed, setLoadFailed] = useState(false)

  const [formOpen, setFormOpen] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')

  const editingProject = projects.find(
    project => project.id === editingId
  )

  const dirty = formOpen && (
    name !== (editingProject?.name ?? '') ||
    description !== (editingProject?.description ?? '')
  )

  useNavigationGuard(
    registerNavigationGuard,
    dirty,
    busy,
    'Discard your unsaved project changes?'
  )

  useEffect(() => {
    const controller = new AbortController()

    fetchCollectionPage('/projects', listRequest.page, 10, {
      signal: controller.signal,
    })
      .then(data => {
        if (!controller.signal.aborted) {
          setProjects(data.projects)
          setPagination(data.pagination)
        }
      })
      .catch(err => {
        if (controller.signal.aborted) return

        if (err.status === 401) {
          onLogout()
        } else {
          setError(err.message)
          setLoadFailed(true)
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false)
        }
      })

    return () => controller.abort()
  }, [onLogout, listRequest])

  function reloadProjects(page) {
    setError('')
    setLoading(true)
    setLoadFailed(false)
    setListRequest({ page })
  }

  function openCreateForm() {
    setEditingId(null)
    setName('')
    setDescription('')
    setError('')
    setFormOpen(true)
  }

  function openEditForm(project) {
    setEditingId(project.id)
    setName(project.name)
    setDescription(project.description || '')
    setError('')
    setFormOpen(true)
  }

  function closeForm() {
    setFormOpen(false)
    setEditingId(null)
    setName('')
    setDescription('')
  }

  async function handleSave(event) {
    event.preventDefault()

    setBusy(true)
    setError('')

    try {
      const editing = editingId !== null

      await api(
        editing ? `/projects/${editingId}` : '/projects',
        {
          method: editing ? 'PATCH' : 'POST',
          body: {
            name: name.trim(),
            description: description.trim(),
          },
        }
      )

      closeForm()
      reloadProjects(1)
    } catch (err) {
      if (err.status === 401) {
        onLogout()
      } else {
        setError(err.message)
      }
    } finally {
      setBusy(false)
    }
  }

  async function handleDelete(project) {
    const confirmed = window.confirm(
      `Delete "${project.name}" and all its saved code snippets? ` +
      'This cannot be undone.'
    )

    if (!confirmed) return

    setBusy(true)
    setError('')

    try {
      await api(`/projects/${project.id}`, {
        method: 'DELETE',
      })

      if (editingId === project.id) {
        closeForm()
      }

      reloadProjects(pagination?.page ?? 1)
    } catch (err) {
      if (err.status === 401) {
        onLogout()
      } else {
        setError(err.message)
      }
    } finally {
      setBusy(false)
    }
  }


  return (
    <main className="dashboard">
      <div className="dashboard-heading">
        <div>
          <span className="eyebrow">YOUR COMMONS</span>

          <h1>Welcome, {user.username}.</h1>

          <p className="muted">
            Every project is an opportunity to learn.
          </p>
        </div>

      </div>

      {error && (
        <p className="error" role="alert">{error}</p>
      )}

      <section className="panel practice-entry">
        <div>
          <span className="eyebrow">THE LEARNING GROUNDS</span>
          <h2>Practice Mode</h2>
          <p className="muted">
            Strengthen your fundamentals through focused
            coding exercises.
          </p>
        </div>

        <Link
          className="primary-button icon-button"
          to="/practice"
        >
          Begin practicing
        </Link>
      </section>

      <section>
        <div className="section-heading">
          <div>
            <h2>Your projects</h2>

            <p className="muted">
              Organize your code and explore new ideas.
            </p>
          </div>

          <button
            className="primary-button icon-button"
            onClick={openCreateForm}
            disabled={loading || busy || formOpen || loadFailed}
          >
            <Plus size={18} />
            New project
          </button>
        </div>

        {formOpen && (
          <section className="panel project-form">
            <h2>
              {editingId !== null
                ? 'Edit project'
                : 'Create a project'}
            </h2>

            <form onSubmit={handleSave}>
              <label>
                Project name

                <input
                  value={name}
                  onChange={event => setName(event.target.value)}
                  placeholder="Python Fundamentals"
                  maxLength={120}
                  disabled={busy}
                  required
                />
              </label>

              <label>
                Description (optional)

                <textarea
                  value={description}
                  onChange={event =>
                    setDescription(event.target.value)
                  }
                  placeholder="What would you like to explore?"
                  maxLength={5000}
                  rows={4}
                  disabled={busy}
                />
              </label>

              <div className="form-actions">
                <button
                  className="primary-button"
                  disabled={busy || !name.trim()}
                >
                  {busy ? 'Saving…' : 'Save project'}
                </button>

                <button
                  type="button"
                  className="secondary-button"
                  onClick={closeForm}
                  disabled={busy}
                >
                  Cancel
                </button>
              </div>
            </form>
          </section>
        )}

        {loading ? (
          <p className="muted" role="status">
            Loading your projects…
          </p>
        ) : loadFailed ? (
          <button
            className="secondary-button"
            onClick={() => window.location.reload()}
          >
            Retry loading projects
          </button>
        ) : projects.length === 0 ? (
          <section className="panel empty-state">
            <FolderCode size={48} />

            <h2>A place for your ideas</h2>

            <p className="muted">
              Create your first project whenever you're
              ready to start exploring.
            </p>

            {!formOpen && (
              <button
                className="primary-button"
                onClick={openCreateForm}
                disabled={busy}
              >
                Create your first project
              </button>
            )}
          </section>
        ) : (
          <div className="project-grid">
            {projects.map(project => (
              <article
                className="panel project-card"
                key={project.id}
              >
                <FolderCode
                  className="project-icon"
                  size={30}
                />

                <h3>{project.name}</h3>

                <p className="muted project-description">
                  {project.description || 'No description yet.'}
                </p>

                <div className="project-actions">
                  {!busy && !formOpen && (
                    <Link
                      className="primary-button icon-button"
                      to={`/projects/${project.id}`}
                    >
                      <FolderCode size={16} />
                      Open
                    </Link>
                  )}

                  <button
                    className="secondary-button icon-button"
                    onClick={() => openEditForm(project)}
                    disabled={busy || formOpen}
                  >
                    <Pencil size={15} />
                    Edit
                  </button>

                  <button
                    className="danger-button icon-button"
                    onClick={() => handleDelete(project)}
                    disabled={busy || formOpen}
                  >
                    <Trash2 size={15} />
                    Delete
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}

        {!loading && !loadFailed && (
          <Pagination
            pagination={pagination}
            label="projects"
            disabled={busy || formOpen}
            onChange={reloadProjects}
          />
        )}
      </section>
    </main>
  )
}
