import { usePersistedState } from '@/features/persist'
import { useEffect } from 'react'

export function useDarkMode() {
  const [dark, setDark] = usePersistedState('appearance.dark', false)
  useEffect(() => {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light'
  }, [dark])
  return [dark, setDark] as const
}
