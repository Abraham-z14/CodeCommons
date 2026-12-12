import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import CodeMirror from '@uiw/react-codemirror'
import { python } from '@codemirror/lang-python'

import {
  ArrowLeft,
  Wrench,
  ShieldCheck,
  Workflow,
  Brain,
  Lightbulb,
  CheckCircle,
  RotateCcw,
} from 'lucide-react'

import { api } from '../api/client'
import useNavigationGuard from '../hooks/useNavigationGuard'
import LearningProgress from '../features/practice/LearningProgress'

const extensions = [python()]

const categories = {
  incorrect: { label: 'Repair', Icon: Wrench },
  warning: { label: 'Strengthen', Icon: ShieldCheck },
  simplification: { label: 'Simplify', Icon: Workflow },
  learning: { label: 'Understand', Icon: Brain },
}

export default function PracticePage({
  onLogout,
  registerNavigationGuard,
}) {
  const [exercises, setExercises] = useState([])
  const [selectedId, setSelectedId] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    const controller = new AbortController()

    api('/practice', { signal: controller.signal })
      .then(data => {
        if (!controller.signal.aborted) {
          setExercises(data.exercises)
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
  }, [onLogout])

  const selected = exercises.find(
    exercise => exercise.id === selectedId
  )

  const summary = exercises.reduce((totals, exercise) => ({
    xp: totals.xp + exercise.progress.xp,
    completed: totals.completed +
      Number(exercise.progress.completed),
    attempts: totals.attempts + exercise.progress.attempts,
  }), {
    xp: 0,
    completed: 0,
    attempts: 0,
  })

  function updateProgress(id, progress) {
    setExercises(previous =>
      previous.map(exercise =>
        exercise.id === id
          ? { ...exercise, progress }
          : exercise
      )
    )
  }

  return (
    <main className="dashboard practice-page">
      {!selected && (
        <Link className="back-link" to="/dashboard">
          <ArrowLeft size={18} />
          Back to dashboard
        </Link>
      )}

      <span className="eyebrow">THE LEARNING GROUNDS</span>

      <h1>Practice Mode</h1>

      <p className="muted">
        Strengthen your skills at your own pace.
        Assistance is always available, never required.
      </p>

      {loading ? (
        <p role="status">Loading your exercises…</p>
      ) : error ? (
        <>
          <p className="error" role="alert">{error}</p>

          <button
            className="secondary-button"
            onClick={() => window.location.reload()}
          >
            Retry
          </button>
        </>
      ) : (
        <>
          <div className="practice-summary">
            <div className="panel practice-stat">
              <span className="muted">Experience</span>
              <strong>{summary.xp} XP</strong>
            </div>

            <div className="panel practice-stat">
              <span className="muted">Completed</span>
              <strong>
                {summary.completed}/{exercises.length}
              </strong>
            </div>

            <div className="panel practice-stat">
              <span className="muted">Attempts</span>
              <strong>{summary.attempts}</strong>
            </div>
          </div>

          {!selected && (
            <LearningProgress
              exercises={exercises}
              onSelect={setSelectedId}
              onUnauthorized={onLogout}
            />
          )}

          {selected ? (
            <ExerciseEditor
              key={selected.id}
              exercise={selected}
              onBack={() => setSelectedId(null)}
              onProgress={updateProgress}
              registerNavigationGuard={registerNavigationGuard}
              onUnauthorized={onLogout}
            />
          ) : (
            <div className="practice-grid">
              {exercises.map(exercise => {
                const { label, Icon } =
                  categories[exercise.category]

                const progress = exercise.progress

                return (
                  <article
                    className={
                      `panel practice-card ${exercise.category}`
                    }
                    key={exercise.id}
                  >
                    <div className="practice-category">
                      <Icon size={24} />
                      <strong>{label}</strong>
                    </div>

                    <h2>{exercise.title}</h2>

                    <small>{exercise.difficulty}</small>

                    <progress
                      value={progress.best_score ?? 0}
                      max={100}
                      aria-label={`${exercise.title} best score`}
                    />

                    <p className="muted">
                      {progress.attempts === 0
                        ? 'Not attempted yet'
                        : `Best: ${progress.best_score}% · Latest: ${progress.latest_score}%`}
                    </p>

                    {progress.completed && (
                      <span className="completed-label">
                        <CheckCircle size={16} />
                        Completed · {progress.xp} XP earned
                      </span>
                    )}

                    <button
                      className="secondary-button"
                      onClick={() => setSelectedId(exercise.id)}
                    >
                      {progress.completed
                        ? 'Practice again'
                        : progress.attempts
                          ? 'Continue practicing'
                          : 'Begin practice'}
                    </button>
                  </article>
                )
              })}
            </div>
          )}
        </>
      )}
    </main>
  )
}

function ExerciseEditor({
  exercise,
  onBack,
  onProgress,
  onUnauthorized,
  registerNavigationGuard,
}) {
  const [code, setCode] = useState(exercise.starter_code)
  const [showHint, setShowHint] = useState(false)
  const [usedHint, setUsedHint] = useState(false)
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState(null)
  const [error, setError] = useState('')

  const category = categories[exercise.category]

  useNavigationGuard(
    registerNavigationGuard,
    !result && code !== exercise.starter_code,
    busy,
    'Leave this unfinished exercise?'
  )

  function handleChange(value) {
    setCode(value)
    setResult(null)
    setError('')
  }

  function handleHint() {
    if (!showHint) {
      setUsedHint(true)
    }

    setShowHint(previous => !previous)
  }

  function handleReset() {
    if (
      code !== exercise.starter_code &&
      !window.confirm('Restore the original exercise code?')
    ) return

    setCode(exercise.starter_code)
    setResult(null)
    setError('')
    setShowHint(false)
  }

  function handleBack() {
    if (
      !result &&
      code !== exercise.starter_code &&
      !window.confirm('Leave this unfinished exercise?')
    ) return

    onBack()
  }

  async function handleSubmit() {
    if (busy || !code.trim()) return

    setBusy(true)
    setError('')
    setResult(null)

    try {
      const data = await api(
        `/practice/${exercise.id}/attempts`,
        {
          method: 'POST',
          body: {
            code,
            used_hint: usedHint,
          },
        }
      )

      setResult(data.result)
      onProgress(exercise.id, data.progress)
    } catch (err) {
      if (err.status === 401) {
        onUnauthorized()
      } else {
        setError(err.message)
      }
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className={`panel exercise-panel ${exercise.category}`}>
      <button
        type="button"
        className="secondary-button icon-button"
        onClick={handleBack}
        disabled={busy}
      >
        <ArrowLeft size={17} />
        Exercise library
      </button>

      <div className="practice-category">
        <strong>{category.label} · {exercise.difficulty}</strong>
      </div>

      <h2>{exercise.title}</h2>

      <p>{exercise.instructions}</p>

      <div className="code-editor">
        <CodeMirror
          value={code}
          height="280px"
          theme="dark"
          extensions={extensions}
          editable={!busy}
          readOnly={busy}
          onChange={handleChange}
        />
      </div>

      <small>
        {code.length.toLocaleString()} / 10,000 characters
      </small>

      <div className="form-actions">
        <button
          type="button"
          className="primary-button"
          disabled={
            busy ||
            !code.trim() ||
            code.length > 10000
          }
          onClick={handleSubmit}
        >
          {busy ? 'Checking…' : 'Check my answer'}
        </button>

        <button
          type="button"
          className="secondary-button icon-button"
          onClick={handleHint}
          aria-expanded={showHint}
          disabled={busy}
        >
          <Lightbulb size={16} />
          {showHint ? 'Hide hint' : 'Show hint'}
        </button>

        <button
          type="button"
          className="secondary-button icon-button"
          onClick={handleReset}
          disabled={busy}
        >
          <RotateCcw size={16} />
          Restore starter code
        </button>
      </div>

      {showHint && (
        <div className="practice-hint">
          <strong>Hint</strong>
          <p>{exercise.hint}</p>
          <small>Using a hint does not reduce your XP.</small>
        </div>
      )}

      {error && (
        <p className="error" role="alert">{error}</p>
      )}

      {result && (
        <section className="practice-result" aria-live="polite">
          <span className="eyebrow">YOUR RESULTS</span>

          <h2>{result.score}%</h2>

          <p>{result.feedback}</p>

          <progress
            value={result.score}
            max={100}
            aria-label="Current attempt score"
          />

          {result.checks.map(check => (
            <div
              className={
                `practice-check ${check.passed ? 'passed' : ''}`
              }
              key={check.description}
            >
              <span>{check.passed ? '✓' : '○'}</span>
              {check.description}
            </div>
          ))}

          {result.completed ? (
            <p className="notice">
              Exercise completed. Your achievement is saved.
            </p>
          ) : (
            <p className="muted">
              Your progress is saved.
              Try another approach whenever you're ready.
            </p>
          )}

          <small>
            Best score: {exercise.progress.best_score ?? 0}%
            {' · '}
            Total attempts: {exercise.progress.attempts}
          </small>
        </section>
      )}
    </section>
  )
}
