import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'

import {
  ChevronDown,
  UserRound,
  LogOut,
} from 'lucide-react'

import AppearanceControl from './AppearanceControl'

export default function ProfileMenu({
  user,
  onNavigate,
  onSignOut,
  signingOut,
}) {
  const menuRef = useRef(null)
  const [error, setError] = useState('')

  const initial = user.username
    ?.trim()
    .charAt(0)
    .toUpperCase() || '?'

  useEffect(() => {
    function handleOutsideClick(event) {
      const menu = menuRef.current

      if (menu && !menu.contains(event.target)) {
        menu.open = false
      }
    }

    function handleEscape(event) {
      const menu = menuRef.current

      if (event.key === 'Escape' && menu?.open) {
        menu.open = false
        menu.querySelector('summary')?.focus()
      }
    }

    document.addEventListener(
      'pointerdown', handleOutsideClick
    )

    document.addEventListener(
      'keydown', handleEscape
    )

    return () => {
      document.removeEventListener(
        'pointerdown', handleOutsideClick
      )

      document.removeEventListener(
        'keydown', handleEscape
      )
    }
  }, [])

  async function signOut() {
    setError('')

    try {
      await onSignOut()
    } catch (err) {
      setError(err.message || 'Unable to sign out.')
    }
  }

  return (
    <details className="profile-menu" ref={menuRef}>
      <summary aria-label="Account options">
        <span className="profile-avatar">
          {initial}
        </span>

        <ChevronDown size={16} />
      </summary>

      <div className="profile-dropdown">
        <div className="profile-identity">
          <span className="profile-avatar large">
            {initial}
          </span>

          <div>
            <strong>{user.username}</strong>
            <small>CodeCommons learner</small>
          </div>
        </div>

        <Link
          className="profile-option"
          to="/profile"
          onClick={event => {
            onNavigate(event)

            if (!event.defaultPrevented) {
              menuRef.current.open = false
            }
          }}
        >
          <UserRound size={18} />
          My profile &amp; progress
        </Link>

        <div className="profile-preferences">
          <AppearanceControl />
        </div>

        <button
          type="button"
          className="profile-option profile-signout"
          onClick={signOut}
          disabled={signingOut}
        >
          <LogOut size={18} />

          {signingOut ? 'Signing out…' : 'Sign out'}
        </button>

        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
      </div>
    </details>
  )
}
