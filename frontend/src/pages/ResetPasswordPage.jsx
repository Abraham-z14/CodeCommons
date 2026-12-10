import { useState } from 'react'
import {
  Link,
  useLocation,
  useNavigate,
} from 'react-router-dom'

import { api } from '../api/client'

export default function ResetPasswordPage({ onReset }) {
  const location = useLocation()
  const navigate = useNavigate()

  const [token, setToken] = useState(() =>
    new URLSearchParams(
      location.hash.slice(1)
    ).get('token') || ''
  )

  const [showPassword, setShowPassword] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function handleSubmit(event) {
    event.preventDefault()

    const form = new FormData(event.currentTarget)

    const password = form.get('password')
    const confirmation = form.get('confirmation')

    setError('')

    if (password !== confirmation) {
      setError('Passwords do not match.')
      return
    }

    setBusy(true)

    try {
      const data = await api('/auth/reset-password', {
        method: 'POST',
        body: {
          token: token.trim(),
          password,
        },
      })

      onReset()

      navigate('/login', {
        replace: true,
        state: {
          message: data.message,
        },
      })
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
        <h1>Set a new password</h1>

        <p className="muted">
          Choose a new password to regain access to your workspace.
        </p>

        {error && <p className="error" role="alert">{error}</p>}

        <form onSubmit={handleSubmit}>
          <label>
            Recovery code
            <input
              type="password"
              value={token}
              onChange={event => setToken(event.target.value)}
              autoComplete="off"
              maxLength={43}
              required
            />
          </label>

          <div className="password-group">
            <label htmlFor="new-password">
              New password
            </label>

            <div className="password-field">
              <input
                id="new-password"
                name="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                minLength={12}
                maxLength={128}
                required
              />

              <button
                type="button"
                className="password-toggle"
                onClick={() => setShowPassword(value => !value)}
              >
                {showPassword ? 'Hide' : 'Show'}
              </button>
            </div>
          </div>

          <label>
            Confirm new password
            <input
              name="confirmation"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              minLength={12}
              maxLength={128}
              required
            />
          </label>

          <small>
            Use at least 12 characters.
            Existing login sessions will be signed out.
          </small>

          <button className="primary-button" disabled={busy}>
            {busy ? 'Resetting…' : 'Reset password'}
          </button>
        </form>

        <p className="auth-switch">
          <Link to="/recover">Request another recovery code</Link>
        </p>

        <p className="auth-switch">
          <Link to="/login">Back to sign in</Link>
        </p>
      </section>
    </main>
  )
}
