import { create } from 'zustand'

type Kind = 'success' | 'error' | 'info'
interface ToastItem {
  id: number
  kind: Kind
  message: string
}
interface ToastState {
  items: ToastItem[]
  push: (kind: Kind, message: string) => void
  dismiss: (id: number) => void
}

let seq = 0
export const useToasts = create<ToastState>((set, get) => ({
  items: [],
  push: (kind, message) => {
    const id = ++seq
    set((s) => ({ items: [...s.items, { id, kind, message }] }))
    setTimeout(() => get().dismiss(id), kind === 'error' ? 8000 : 5000)
  },
  dismiss: (id) => set((s) => ({ items: s.items.filter((t) => t.id !== id) })),
}))

export const toast = {
  success: (m: string) => useToasts.getState().push('success', m),
  error: (m: string) => useToasts.getState().push('error', m),
  info: (m: string) => useToasts.getState().push('info', m),
}
