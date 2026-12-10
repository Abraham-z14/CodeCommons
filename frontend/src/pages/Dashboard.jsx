import { useState } from 'react'
import { api } from '../api/client'

export default function Dashboard({ user, onLogout }) {
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function handleLogout() {
    setBusy(true)
    setError('')

    try {
      await api('/auth/logout', { method: 'POST' })
      onLogout()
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
          <p className="muted">Your personal learning workspace.</p>
        </div>

        <button
          className="secondary-button"
          onClick={handleLogout}
          disabled={busy}
        >
          {busy ? 'Signing out…' : 'Sign out'}
        </button>
      </div>

      {error && (
        <p className="error" role="alert">{error}</p>
      )}

      <section className="panel">
        <h2>Your projects</h2>
        <p className="muted">Project management is coming next.</p>
      </section>
    </main>
  )
}
