import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { GraduationCap } from 'lucide-react'

import { api } from '../api/client'
import AppearanceControl from '../components/AppearanceControl'

export default function ProfilePage({ user, onLogout }) {
  const [exercises, setExercises] = useState(null)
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

    return () => controller.abort()
  }, [onLogout])

  const summary = (exercises ?? []).reduce(
    (totals, exercise) => ({
      xp: totals.xp + exercise.progress.xp,
      completed: totals.completed +
        Number(exercise.progress.completed),
      attempts: totals.attempts +
        exercise.progress.attempts,
    }),
    { xp: 0, completed: 0, attempts: 0 }
  )

  return (
    <main className="dashboard profile-page">
      <span className="eyebrow">YOUR LEARNING SPACE</span>

      <h1>My profile</h1>

      <section className="panel profile-account">
        <div className="profile-identity">
          <span className="profile-avatar extra-large">
            {user.username?.charAt(0).toUpperCase()}
          </span>

          <div>
            <h2>{user.username}</h2>
            <p className="muted">CodeCommons learner</p>
          </div>
        </div>

        <div className="profile-information">
          <small>Username</small>
          <strong>{user.username}</strong>

          {user.email && (
            <>
              <small>Email address</small>
              <span>{user.email}</span>
            </>
          )}
        </div>
      </section>

      <section className="panel">
        <h2>My learning progress</h2>

        <p className="muted">
          Every attempt is an opportunity to improve.
        </p>

        {error ? (
          <p className="error" role="alert">{error}</p>
        ) : exercises === null ? (
          <p role="status">Loading your progress…</p>
        ) : (
          <div className="practice-summary">
            <div className="panel practice-stat">
              <small>Total XP</small>
              <strong>{summary.xp}</strong>
            </div>

            <div className="panel practice-stat">
              <small>Completed</small>
              <strong>
                {summary.completed}/{exercises.length}
              </strong>
            </div>

            <div className="panel practice-stat">
              <small>Attempts</small>
              <strong>{summary.attempts}</strong>
            </div>
          </div>
        )}

        <Link className="profile-option" to="/practice">
          <GraduationCap size={18} />
          Continue practicing
        </Link>
      </section>

      <section className="panel">
        <h2>Personalization</h2>

        <p className="muted">
          Make CodeCommons comfortable for you.
        </p>

        <AppearanceControl />
      </section>
    </main>
  )
}
