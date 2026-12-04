import { create } from 'zustand'

export type Theme = 'light' | 'dark'
const KEY = 'dvr.theme'

function initial(): Theme {
  const current = document.documentElement.dataset.theme
  return current === 'dark' ? 'dark' : 'light'
}

interface ThemeState {
  theme: Theme
  toggle: () => void
}

export const useTheme = create<ThemeState>((set, get) => ({
  theme: initial(),
  toggle: () => {
    const theme: Theme = get().theme === 'dark' ? 'light' : 'dark'
    document.documentElement.dataset.theme = theme
    try {
      localStorage.setItem(KEY, theme)
    } catch {
      // Sin almacenamiento: el tema vale solo para esta visita.
    }
    set({ theme })
  },
}))
