import { lazy, Suspense } from 'react'
import { useEffect, useState, useRef, useCallback } from 'react'
import {
  Routes,
  Route,
  Navigate,
  Link,
  NavLink,
  useLocation,
} from 'react-router-dom'

import { FolderCode, GraduationCap } from 'lucide-react'

import { api } from './api/client'
import AuthPage from './pages/AuthPage'
import Dashboard from './pages/Dashboard'
import LoadingScreen from './components/LoadingScreen'

import RecoveryPage from './pages/RecoveryPage'
import ResetPasswordPage from './pages/ResetPasswordPage'

const ProjectPage = lazy(() => import('./pages/ProjectPage'))
const PracticePage = lazy(() => import('./pages/PracticePage'))

export default function App() {
  const { pathname } = useLocation()

  const [session, setSession] = useState({
    loading: true,
    user: null,
    error: '',
  })

  useEffect(() => {
    const controller = new AbortController()

    api('/auth/me', { signal: controller.signal })
      .then(({ user }) => {
        setSession({ loading: false, user, error: '' })
      })
      .catch((err) => {
        if (controller.signal.aborted) return

        setSession({
          loading: false,
          user: null,
          error: err.status === 401 ? '' : err.message,
        })
      })

    return () => controller.abort()
  }, [])

  function handleLogin(user) {
    setSession({ loading: false, user, error: '' })
  }

  function handleLogout() {
    setSession({ loading: false, user: null, error: '' })
  }

  const navigationGuard = useRef(null)

  const registerNavigationGuard = useCallback(guard => {
    navigationGuard.current = guard

    return () => {
      if (navigationGuard.current === guard) {
        navigationGuard.current = null
      }
    }
  }, [])

  function handleHeaderNavigation(event) {
    if (
      event.defaultPrevented ||
      event.button !== 0 ||
      event.ctrlKey ||
      event.metaKey ||
      event.shiftKey ||
      event.altKey
    ) return

    if (
      event.currentTarget.pathname === window.location.pathname
    ) return

    if (navigationGuard.current?.() === false) {
      event.preventDefault()
    }
  }

  const { loading, user, error } = session

  return (
    <>
      <header className="site-header">
        <Link
          className="brand brand-home"
          to={user ? '/dashboard' : '/login'}
          onClick={handleHeaderNavigation}
          aria-label="CodeCommons home"
        >
          <span className="brand-mark" aria-hidden="true">
            <img
              className="codecommons-logo"
              src="/codecommons-logo.png"
              alt=""
            />
          </span>

          <span>CodeCommons</span>
        </Link>

        {user && !loading && (
          <nav
            className="global-navigation"
            aria-label="Main navigation"
          >
            <NavLink
              to="/dashboard"
              onClick={handleHeaderNavigation}
              className={({ isActive }) =>
                `global-nav-link ${isActive ? 'active' : ''}`
              }
            >
              <FolderCode size={18} />
              Projects
            </NavLink>

            <NavLink
              to="/practice"
              onClick={handleHeaderNavigation}
              className={({ isActive }) =>
                `global-nav-link ${isActive ? 'active' : ''}`
              }
            >
              <GraduationCap size={19} />
              Practice Mode
            </NavLink>
          </nav>
        )}
      </header>

      {loading ? (
        <LoadingScreen message="Initializing your workspace" />
      ) : error ? (
        <main className="center-message">
          <p className="error" role="alert">{error}</p>
          <button onClick={() => window.location.reload()}>
            Retry connection
          </button>
        </main>
      ) : (
        <Suspense fallback={
          <LoadingScreen message="Preparing your workspace" />
        }>
          <div key={pathname} className="cc-route-transition">
          <Routes>
          <Route
            path="/recover"
            element={<RecoveryPage />}
          />

          <Route
            path="/reset-password"
            element={
              <ResetPasswordPage onReset={handleLogout} />
            }
          />

          <Route
            path="/"
            element={
              <Navigate
                to={user ? '/dashboard' : '/login'}
                replace
              />
            }
          />

          <Route
            path="/login"
            element={
              user
                ? <Navigate to="/dashboard" replace />
                : <AuthPage
                    key="login"
                    mode="login"
                    onLogin={handleLogin}
                  />
            }
          />

          <Route
            path="/register"
            element={
              user
                ? <Navigate to="/dashboard" replace />
                : <AuthPage
                    key="register"
                    mode="register"
                    onLogin={handleLogin}
                  />
            }
          />

          <Route
            path="/dashboard"
            element={
              user
                ? <Dashboard
                    user={user}
                    onLogout={handleLogout}
                  />
                : <Navigate to="/login" replace />
            }
          />

          <Route
            path="/projects/:projectId"
            element={
              user
                ? <ProjectPage
                    onLogout={handleLogout}
                    registerNavigationGuard={registerNavigationGuard}
                  />
                : <Navigate to="/login" replace />
            }
          />

          <Route
            path="/practice"
            element={
              user
                ? <PracticePage
                    onLogout={handleLogout}
                    registerNavigationGuard={registerNavigationGuard}
                  />
                : <Navigate to="/login" replace />
            }
          />

          <Route
            path="*"
            element={<Navigate to="/" replace />}
          />
        </Routes>
          </div>
        </Suspense>
      )}
    </>
  )
}
