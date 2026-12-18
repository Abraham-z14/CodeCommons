import { useEffect, useRef, useState } from 'react'
import {
  NotebookPen,
  Plus,
  Pencil,
  Trash2,
  Save,
  Search,
  Lock,
  Lightbulb,
  CircleHelp,
} from 'lucide-react'

import { api } from '../api/client'
import { fetchCollectionPage } from '../api/pagination'
import Pagination from '../components/Pagination'
import LoadingScreen from '../components/LoadingScreen'
import useNavigationGuard from '../hooks/useNavigationGuard'

const categories = {
  reflection: 'Reflection',
  breakthrough: 'Breakthrough',
  question: 'Question',
  mistake: 'Mistake',
  goal: 'Goal',
  note: 'Note',
}

const prompts = {
  reflection: 'What did you learn today?',
  breakthrough: 'What finally clicked for you?',
  question: 'What would you like to understand better?',
  mistake: 'What went wrong, and what did it teach you?',
  goal: 'What would you like to accomplish?',
  note: 'What would you like to remember?',
}

const emptyDraft = {
  id: null,
  title: '',
  category: 'reflection',
  content: '',
}

function formatDate(value) {
  return new Date(value).toLocaleString(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  })
}

export default function JournalPage({
  onLogout,
  registerNavigationGuard,
}) {
  const [entries, setEntries] = useState([])
  const [pagination, setPagination] = useState(null)
  const [summary, setSummary] = useState({
    total: 0,
    breakthroughs: 0,
    questions: 0,
  })
  const [listRequest, setListRequest] = useState({ page: 1 })
  const [listLoading, setListLoading] = useState(false)
  const [draft, setDraft] = useState(null)
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('all')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [loadError, setLoadError] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [retry, setRetry] = useState(0)

  const titleRef = useRef(null)
  const editorKey = draft?.id

  const original = draft?.id != null
    ? entries.find(entry => entry.id === draft.id)
    : emptyDraft

  const dirty = Boolean(draft && (
    draft.title !== original?.title ||
    draft.category !== original?.category ||
    draft.content !== original?.content
  ))

  useNavigationGuard(
    registerNavigationGuard,
    dirty,
    busy,
    'Discard your unsaved journal entry?'
  )

  useEffect(() => {
    const controller = new AbortController()

    fetchCollectionPage('/journal', listRequest.page, 10, {
      signal: controller.signal,
      params: {
        search: search.trim(),
        category: filter,
      },
    })
      .then(data => {
        if (controller.signal.aborted) return
        setEntries(data.entries)
        setPagination(data.pagination)
        setSummary(data.summary)
        setListLoading(false)
        setLoading(false)
      })
      .catch(err => {
        if (controller.signal.aborted) return

        if (err.status === 401) {
          onLogout()
          return
        }

        setLoadError(err.message)
        setListLoading(false)
        setLoading(false)
      })

    return () => controller.abort()
  }, [onLogout, retry, listRequest, search, filter])

  useEffect(() => {
    if (editorKey !== undefined) {
      titleRef.current?.focus()
    }
  }, [editorKey])

  const visible = listLoading ? [] : entries

  function reloadEntries(page) {
    setListLoading(true)
    setLoadError('')
    setListRequest({ page })
  }

  function confirmDiscard() {
    return !dirty || window.confirm(
      'Discard your unsaved journal entry?'
    )
  }

  function openEntry(entry = emptyDraft) {
    if (busy || !confirmDiscard()) return

    setDraft({
      id: entry.id,
      title: entry.title,
      category: entry.category,
      content: entry.content,
    })

    setError('')
    setNotice('')
  }

  function closeEditor() {
    if (busy || !confirmDiscard()) return
    setDraft(null)
    setError('')
  }

  function updateDraft(field, value) {
    setDraft(previous => ({
      ...previous,
      [field]: value,
    }))
  }

  async function saveEntry(event) {
    event.preventDefault()

    if (
      busy ||
      !draft ||
      !draft.title.trim() ||
      !draft.content.trim()
    ) return

    setBusy(true)
    setError('')
    setNotice('')

    const creating = draft.id === null

    try {
      await api(
        creating ? '/journal' : `/journal/${draft.id}`,
        {
          method: creating ? 'POST' : 'PATCH',
          body: {
            title: draft.title.trim(),
            category: draft.category,
            content: draft.content,
          },
        }
      )

      setDraft(null)
      setSearch('')
      setFilter('all')
      reloadEntries(1)
      setNotice(creating ? 'Journal entry saved.' : 'Journal entry updated.')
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

  async function deleteEntry(entry) {
    if (busy || draft) return

    if (!window.confirm(
      `Permanently delete "${entry.title}"?`
    )) return

    setBusy(true)
    setError('')
    setNotice('')

    try {
      await api(`/journal/${entry.id}`, {
        method: 'DELETE',
      })

      reloadEntries(pagination?.page ?? 1)

      setNotice('Journal entry deleted.')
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

  if (loading) {
    return <LoadingScreen message="Opening your learning journal" />
  }

  if (loadError) {
    return (
      <main className="center-message">
        <p className="error" role="alert">{loadError}</p>
        <button
          className="secondary-button"
          onClick={() => {
            setLoadError('')
            setLoading(true)
            setRetry(previous => previous + 1)
          }}
        >
          Retry connection
        </button>
      </main>
    )
  }

  return (
    <main className="dashboard journal-page">
      <div className="dashboard-heading">
        <div>
          <h1 className="journal-title">
            <NotebookPen size={30} />
            My learning journal
          </h1>

          <p className="muted">
            Reflect. Understand. Grow.
          </p>
        </div>

        <button
          type="button"
          className="primary-button icon-button"
          onClick={() => openEntry()}
          disabled={busy || listLoading}
        >
          <Plus size={19} />
          New entry
        </button>
      </div>

      <div className="journal-stats">
        <section className="panel journal-stat">
          <NotebookPen size={22} />
          <strong>{summary.total}</strong>
          <span>Total entries</span>
        </section>

        <section className="panel journal-stat">
          <Lightbulb size={22} />
          <strong>
            {summary.breakthroughs}
          </strong>
          <span>Breakthroughs</span>
        </section>

        <section className="panel journal-stat">
          <CircleHelp size={22} />
          <strong>
            {summary.questions}
          </strong>
          <span>Questions</span>
        </section>
      </div>

      {error && (
        <p className="error" role="alert">{error}</p>
      )}

      {notice && (
        <p className="journal-notice" role="status">{notice}</p>
      )}

      {draft && (
        <section className="panel journal-editor">
          <h2>
            {draft.id === null ? 'New journal entry' : 'Edit journal entry'}
          </h2>

          <form onSubmit={saveEntry}>
            <label htmlFor="journal-title">Title</label>
            <input
              id="journal-title"
              ref={titleRef}
              value={draft.title}
              onChange={e => updateDraft('title', e.target.value)}
              placeholder="Give your discovery a name"
              maxLength={120}
              disabled={busy}
              required
            />

            <label htmlFor="journal-category">Entry type</label>
            <select
              id="journal-category"
              value={draft.category}
              onChange={e => updateDraft('category', e.target.value)}
              disabled={busy}
            >
              {Object.entries(categories).map(([key, label]) => (
                <option key={key} value={key}>{label}</option>
              ))}
            </select>

            <label htmlFor="journal-content">
              {prompts[draft.category]}
            </label>

            <textarea
              id="journal-content"
              value={draft.content}
              onChange={e => updateDraft('content', e.target.value)}
              placeholder="Write your thoughts here..."
              rows={10}
              maxLength={20000}
              disabled={busy}
              required
            />

            <p className="muted journal-counter">
              {draft.content.length.toLocaleString()} / 20,000 characters
            </p>

            <div className="form-actions">
              <button
                type="submit"
                className="primary-button icon-button"
                disabled={
                  busy ||
                  !dirty ||
                  !draft.title.trim() ||
                  !draft.content.trim()
                }
              >
                <Save size={17} />
                {busy ? 'Saving…' : 'Save entry'}
              </button>

              <button
                type="button"
                className="secondary-button"
                onClick={closeEditor}
                disabled={busy}
              >
                Cancel
              </button>

              {dirty && (
                <span className="muted">Unsaved changes</span>
              )}
            </div>
          </form>
        </section>
      )}

      <div className="journal-filters">
        <div className="journal-search">
          <Search size={18} aria-hidden="true" />

          <input
            type="search"
            aria-label="Search journal entries"
            placeholder="Search your journal..."
            value={search}
            maxLength={200}
            disabled={busy || Boolean(draft)}
            onChange={e => {
              setSearch(e.target.value)
              reloadEntries(1)
            }}
          />
        </div>

        <select
          aria-label="Filter journal by entry type"
          value={filter}
          disabled={busy || Boolean(draft)}
          onChange={e => {
            setFilter(e.target.value)
            reloadEntries(1)
          }}
        >
          <option value="all">All entry types</option>

          {Object.entries(categories).map(([key, label]) => (
            <option key={key} value={key}>{label}</option>
          ))}
        </select>
      </div>

      <p className="muted" role="status">
        {listLoading
          ? 'Loading journal entries…'
          : `Showing ${visible.length} of ${pagination?.total ?? 0} matching entries`}
      </p>

      <div className="journal-entries">
        {visible.map(entry => (
          <article className="panel journal-entry" key={entry.id}>
            <div className="journal-entry-heading">
              <span className={`journal-category ${entry.category}`}>
                {categories[entry.category]}
              </span>

              <span className="muted journal-date">
                Updated {formatDate(entry.updated_at)}
              </span>
            </div>

            <h2>{entry.title}</h2>
            <div className="journal-content">{entry.content}</div>

            <div className="form-actions">
              <button
                type="button"
                className="secondary-button icon-button"
                onClick={() => openEntry(entry)}
                disabled={busy}
              >
                <Pencil size={16} />
                Edit
              </button>

              <button
                type="button"
                className="secondary-button icon-button"
                onClick={() => deleteEntry(entry)}
                disabled={busy || Boolean(draft)}
              >
                <Trash2 size={16} />
                Delete
              </button>
            </div>
          </article>
        ))}
      </div>

      {!listLoading && (
        <Pagination
          pagination={pagination}
          label="entries"
          disabled={busy || Boolean(draft)}
          onChange={reloadEntries}
        />
      )}

      {!listLoading && visible.length === 0 && (
        <section className="panel empty-state">
          <NotebookPen size={42} />

          <h2>
            {summary.total === 0
              ? 'Every discovery starts somewhere.'
              : 'No matching entries'}
          </h2>

          <p>
            {summary.total === 0
              ? 'Record your first question, discovery, or learning experience.'
              : 'Try another search or entry type.'}
          </p>

          <button
            type="button"
            className="secondary-button"
            disabled={busy}
            onClick={() => {
              if (summary.total === 0) {
                openEntry()
              } else {
                setSearch('')
                setFilter('all')
                reloadEntries(1)
              }
            }}
          >
            {summary.total === 0 ? 'Write your first entry' : 'Clear filters'}
          </button>
        </section>
      )}

      <footer className="journal-privacy muted">
        <Lock size={15} />
        Your journal is private to your account.
      </footer>
    </main>
  )
}
