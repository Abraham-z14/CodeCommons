import {
  useEffect,
  useLayoutEffect,
  useState,
} from 'react'

import { ThemeContext } from './themeContext'

const storageKey = 'codecommons.appearance'
const validThemes = ['dark', 'light', 'auto']

function getSavedTheme() {
  try {
    const saved = localStorage.getItem(storageKey)
    return validThemes.includes(saved) ? saved : 'dark'
  } catch {
    return 'dark'
  }
}

export default function ThemeProvider({ children }) {
  const [appearance, setAppearance] = useState(getSavedTheme)

  const [systemDark, setSystemDark] = useState(() =>
    window.matchMedia(
      '(prefers-color-scheme: dark)'
    ).matches
  )

  useEffect(() => {
    const media = window.matchMedia(
      '(prefers-color-scheme: dark)'
    )

    function handleChange(event) {
      setSystemDark(event.matches)
    }

    media.addEventListener('change', handleChange)

    return () => {
      media.removeEventListener('change', handleChange)
    }
  }, [])

  const theme = appearance === 'auto'
    ? systemDark ? 'dark' : 'light'
    : appearance

  useLayoutEffect(() => {
    document.documentElement.dataset.theme = theme
    document.documentElement.style.colorScheme = theme
  }, [theme])

  useEffect(() => {
    try {
      localStorage.setItem(storageKey, appearance)
    } catch {
      // Appearance remains available for this session.
    }
  }, [appearance])

  function changeAppearance(value) {
    if (validThemes.includes(value)) {
      setAppearance(value)
    }
  }

  return (
    <ThemeContext.Provider value={{
      appearance,
      theme,
      changeAppearance,
    }}>
      {children}
    </ThemeContext.Provider>
  )
}
