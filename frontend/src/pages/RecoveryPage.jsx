import { useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api/client'

export default function RecoveryPage() {
  const [mode, setMode] = useState('password')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  async function handleSubmit(event) {
    event.preventDefault()

    const form = new FormData(event.currentTarget)

    setBusy(true)
    setError('')
    setMessage('')

    try {
      const data = await api(`/auth/forgot-${mode}`, {
        method: 'POST',
        body: {
          email: form.get('email'),
        },
      })

      setMessage(data.message)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="recovery-layout">
      <section className="panel recovery-panel">
        <span className="eyebrow">ACCOUNT RECOVERY</span>
        <h1>Recover your account</h1>

        <p className="muted">
          Enter the email associated with your CodeCommons account.
        </p>

        {error && <p className="error" role="alert">{error}</p>}

        {message && (
          <p className="notice" role="status">{message}</p>
        )}

        <form onSubmit={handleSubmit}>
          <fieldset disabled={busy}>
            <legend>What do you need help with?</legend>

            <label className="radio-option">
              <input
                type="radio"
                name="recovery-mode"
                checked={mode === 'password'}
                onChange={() => setMode('password')}
              />
              Reset my password
            </label>

            <label className="radio-option">
              <input
                type="radio"
                name="recovery-mode"
                checked={mode === 'username'}
                onChange={() => setMode('username')}
              />
              Recover my username
            </label>
          </fieldset>

          <label>
            Email address
            <input
              name="email"
              type="email"
              autoComplete="email"
              maxLength={255}
              placeholder="you@example.com"
              required
            />
          </label>

          <button className="primary-button" disabled={busy}>
            {busy ? 'Submitting…' : 'Send recovery instructions'}
          </button>
        </form>

        {import.meta.env.DEV && (
          <p className="muted development-note">
            Development mode: recovery messages are captured
            by the local mail server.
          </p>
        )}

        <p className="auth-switch">
          <Link to="/login">Back to sign in</Link>
        </p>
      </section>
    </main>
  )
}
