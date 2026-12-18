import { useEffect, useState } from 'react'
import { fetchCollectionPage } from '../../api/pagination'
import Pagination from '../../components/Pagination'

function recommendationRank(exercise) {
  const progress = exercise.progress

  if (progress.attempts > 0 && !progress.completed) {
    return 0
  }

  if (progress.attempts === 0) {
    return 1
  }

  if (progress.latest_score < 100) {
    return 2
  }

  return 3
}

function recommendationReason(exercise) {
  const progress = exercise.progress

  if (progress.attempts === 0) {
    return 'Explore a concept you have not practiced yet.'
  }

  if (!progress.completed) {
    return 'Build on your previous attempts and strengthen your understanding.'
  }

  return 'Revisit this concept whenever you want to reinforce it.'
}

export default function LearningProgress({
  exercises,
  onSelect,
  onUnauthorized,
}) {
  const [history, setHistory] = useState([])
  const [pagination, setPagination] = useState(null)
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [retry, setRetry] = useState(0)
  const [suggestionIndex, setSuggestionIndex] = useState(0)

  useEffect(() => {
    const controller = new AbortController()

    fetchCollectionPage('/practice/history', page, 12, {
      signal: controller.signal,
    })
      .then(data => {
        if (!controller.signal.aborted) {
          setHistory(data.attempts)
          setPagination(data.pagination)
        }
      })
      .catch(err => {
        if (controller.signal.aborted) return

        if (err.status === 401) {
          onUnauthorized()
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
  }, [onUnauthorized, retry, page])

  const ranked = [...exercises].sort(
    (a, b) =>
      recommendationRank(a) - recommendationRank(b)
  )

  const suggested = ranked.length
    ? ranked[suggestionIndex % ranked.length]
    : null

  const assisted = exercises.reduce(
    (total, item) =>
      total + item.progress.assisted_completions,
    0
  )

  const independent = exercises.reduce(
    (total, item) =>
      total + item.progress.independent_completions,
    0
  )

  const recent = history.slice(-12)

  function changeHistoryPage(nextPage) {
    setLoading(true)
    setError('')
    setPage(nextPage)
  }

  function retryHistory() {
    setLoading(true)
    setError('')
    setRetry(previous => previous + 1)
  }

  return (
    <section className="learning-progress">
      {suggested && (
        <article className="panel recommendation-panel">
          <span className="eyebrow">
            SUGGESTED PRACTICE
          </span>

          <h2>{suggested.title}</h2>

          <p className="muted">
            {recommendationReason(suggested)}
          </p>

          <div className="form-actions">
            <button
              type="button"
              className="primary-button"
              onClick={() => onSelect(suggested.id)}
            >
              Practice
            </button>

            <button
              type="button"
              className="secondary-button"
              disabled={ranked.length < 2}
              onClick={() =>
                setSuggestionIndex(previous => previous + 1)
              }
            >
              Another suggestion
            </button>
          </div>
        </article>
      )}

      <article className="panel history-panel">
        <span className="eyebrow">
          YOUR LEARNING JOURNEY
        </span>

        <h2>Practice history</h2>

        <div className="completion-stats">
          <div>
            <strong className="assisted-stat">
              {assisted}
            </strong>
            <small>Completions with hints</small>
          </div>

          <div>
            <strong className="independent-stat">
              {independent}
            </strong>
            <small>Completions without hints</small>
          </div>
        </div>

        <p className="muted">
          Both approaches are valuable.
          Using a hint never reduces your XP.
        </p>

        {loading ? (
          <p role="status">Loading practice history...</p>
        ) : error ? (
          <>
            <p className="error" role="alert">{error}</p>

            <button
              type="button"
              className="secondary-button"
              onClick={retryHistory}
            >
              Retry history
            </button>
          </>
        ) : recent.length === 0 ? (
          <p className="muted">
            Your practice history will appear
            after your first submission.
          </p>
        ) : (
          <>
            <h3>
              {pagination?.page === 1
                ? 'Recent attempt scores'
                : 'Earlier attempt scores'}
            </h3>

            <div className="history-chart">
              {recent.map((attempt, index) => {
                const exercise = exercises.find(
                  item => item.id === attempt.exercise_id
                )

                return (
                  <div
                    className="history-row"
                    key={attempt.id}
                    title={exercise?.title ?? attempt.exercise_id}
                  >
                    <small>#{(
                      (pagination?.total ?? history.length)
                      - ((pagination?.page ?? 1) - 1)
                        * (pagination?.per_page ?? 12)
                      - recent.length + index + 1
                    )}</small>

                    <div className="history-track">
                      <div
                        className={
                          `history-bar ${
                            attempt.used_hint
                              ? 'assisted'
                              : 'independent'
                          }`
                        }
                        style={{ width: `${attempt.score}%` }}
                      />
                    </div>

                    <span>{attempt.score}%</span>

                    <small>
                      {attempt.used_hint
                        ? 'With hint'
                        : 'No hint'}
                    </small>
                  </div>
                )
              })}
            </div>

            <small>
              Showing {recent.length} attempts from your history.
              Attempt scores measure exercise performance,
              not overall programming mastery.
            </small>
          </>
        )}

        {!loading && !error && (
          <Pagination
            pagination={pagination}
            label="attempts"
            onChange={changeHistoryPage}
          />
        )}
      </article>
    </section>
  )
}
