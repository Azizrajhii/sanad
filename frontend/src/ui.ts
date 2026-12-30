// Small shared browser state: theme, media queries, announcements. Safe to render on the server (all values start false).
import { useSyncExternalStore } from 'react'
import { flushSync } from 'react-dom'

const themeListeners = new Set<() => void>()
const isDark = () => document.documentElement.classList.contains('dark')

export const useDark = () =>
  useSyncExternalStore(
    (cb) => {
      themeListeners.add(cb)
      return () => themeListeners.delete(cb)
    },
    isDark,
    () => false,
  )

export function toggleTheme() {
  const next = !isDark()
  window.Motion.setTheme(() => {
    document.documentElement.classList.toggle('dark', next)
    flushSync(() => themeListeners.forEach((cb) => cb()))
    document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')!.content = getComputedStyle(document.documentElement).getPropertyValue('--color-bg').trim()
  })
  localStorage.setItem('sanad-theme', next ? 'dark' : 'light')
  announce(next ? 'Dark mode on' : 'Light mode on')
}

export const useMedia = (query: string) =>
  useSyncExternalStore(
    (cb) => {
      const mq = window.matchMedia(query)
      mq.addEventListener('change', cb)
      return () => mq.removeEventListener('change', cb)
    },
    () => window.matchMedia(query).matches,
    () => false,
  )
export const useDesktop = () => useMedia('(min-width: 64rem)')

let said = { text: '', n: 0 }
let onSay: (() => void) | undefined

/** Polite announcement. Never use a text that e2e or the screenshot scripts look up on the page. */
export function announce(text: string) {
  said = { text, n: said.n + 1 }
  onSay?.()
}
export const useAnnouncement = () =>
  useSyncExternalStore(
    (cb) => {
      onSay = cb
      return () => {
        onSay = undefined
      }
    },
    () => said,
    () => said,
  )
