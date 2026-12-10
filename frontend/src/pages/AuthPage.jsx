import { useState } from 'react'
import { Link, useNavigate, useLocation } from 'react-router-dom'
import { api } from '../api/client'

export default function AuthPage({ mode, onLogin }) {
  const registering = mode === 'register'
  const navigate = useNavigate()
  const location = useLocation()

  const [showPassword, setShowPassword] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    setBusy(true)

    const form = new FormData(event.currentTarget)

    const credentials = {
      ...(registering
        ? { email: form.get('email') }
        : { identifier: form.get('identifier') }),
      password: form.get('password'),
    }

    try {
      if (registering) {
        await api('/auth/register', {
          method: 'POST',
          body: {
            ...credentials,
            username: form.get('username'),
          },
        })

        navigate('/login', {
          replace: true,
          state: {
            message: 'Account created. You can now sign in.',
          },
        })
      } else {
        const data = await api('/auth/login', {
          method: 'POST',
          body: credentials,
        })

        onLogin(data.user)
      }
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="auth-layout">
      <section className="welcome">
        <span className="eyebrow">YOUR LEARNING WORKSPACE</span>

        <h1>Understand code.<br />Build with confidence.</h1>

        <p>For anyone, from anywhere, willing to learn.</p>

        <p className="muted">
          Explore your code, understand your mistakes,
          and develop your skills at your own pace.
        </p>
      </section>

      <section className="panel auth-panel">
        <h2>
          {registering ? 'Create your account' : 'Welcome back'}
        </h2>

        <p className="muted">
          {registering
            ? 'Begin your learning journey.'
            : 'Continue your learning journey.'}
        </p>

        {error && (
          <p className="error" role="alert">{error}</p>
        )}

        {!registering && location.state?.message && (
          <p className="notice" role="status">
            {location.state.message}
          </p>
        )}

        <form onSubmit={handleSubmit}>
          {registering && (
            <label>
              Username
              <input
                name="username"
                autoComplete="username"
                minLength={3}
                maxLength={80}
                pattern="[a-zA-Z0-9_]+"
                required
              />
            </label>
          )}

          <label>
            {registering ? 'Email address' : 'Username or email'}
            <input
              name={registering ? 'email' : 'identifier'}
              type={registering ? 'email' : 'text'}
              autoComplete={registering ? 'email' : 'username'}
              maxLength={255}
              placeholder={
                registering ? 'you@example.com' : 'Username or email'
              }
              required
            />
          </label>

          <div className="password-group">
            <label htmlFor="account-password">Password</label>

            <div className="password-field">
              <input
                id="account-password"
                name="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete={
                  registering ? 'new-password' : 'current-password'
                }
                minLength={registering ? 12 : undefined}
                maxLength={128}
                required
              />

              <button
                type="button"
                className="password-toggle"
                aria-controls="account-password"
                onClick={() => setShowPassword(value => !value)}
              >
                {showPassword ? 'Hide' : 'Show'}
              </button>
            </div>
          </div>

          {registering && (
            <small>Use at least 12 characters.</small>
          )}

          <button className="primary-button" disabled={busy}>
            {busy
              ? 'Please wait…'
              : registering ? 'Create account' : 'Sign in'}
          </button>
        </form>

        {!registering && (
          <p className="forgot-link">
            <Link to="/recover">
              Forgot password or username?
            </Link>
          </p>
        )}

        <p className="auth-switch">
          {registering
            ? 'Already registered? '
            : 'New to CodeCommons? '}

          <Link to={registering ? '/login' : '/register'}>
            {registering ? 'Sign in' : 'Create account'}
          </Link>
        </p>
      </section>
    </main>
  )
}
