import { vi } from 'vitest'

/** jsdom no calcula layout: da tamaño a los elementos para que la lista virtualizada pinte filas. */
export function stubLayout(width = 320, height = 600): void {
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({ width, height, top: 0, left: 0, right: width, bottom: height, x: 0, y: 0, toJSON: () => ({}) })
  Object.defineProperty(HTMLElement.prototype, 'offsetHeight', { configurable: true, get: () => height })
  Object.defineProperty(HTMLElement.prototype, 'offsetWidth', { configurable: true, get: () => width })
}

export function stubMatchMedia(matches: (query: string) => boolean): void {
  window.matchMedia = ((query: string) =>
    ({ matches: matches(query), media: query, onchange: null, addEventListener: () => {}, removeEventListener: () => {}, addListener: () => {}, removeListener: () => {}, dispatchEvent: () => false }) as MediaQueryList)
}
