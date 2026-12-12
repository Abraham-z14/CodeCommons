import { useLayoutEffect } from 'react'

export default function useNavigationGuard(
  registerNavigationGuard,
  dirty,
  busy,
  message = 'Discard your unsaved changes?'
) {
  useLayoutEffect(() => {
    const unregister = registerNavigationGuard(() => {
      if (busy) return false

      return !dirty || window.confirm(message)
    })

    function warnBeforeLeaving(event) {
      event.preventDefault()
      event.returnValue = ''
    }

    if (dirty || busy) {
      window.addEventListener(
        'beforeunload',
        warnBeforeLeaving
      )
    }

    return () => {
      unregister()

      window.removeEventListener(
        'beforeunload',
        warnBeforeLeaving
      )
    }
  }, [registerNavigationGuard, dirty, busy, message])
}
