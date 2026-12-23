// Types for src/motion.js (side-effect script that sets window.Motion).
interface Window {
  Motion: {
    reduced(): boolean
    scrollBehavior(isNew: boolean): ScrollBehavior
    drawHighlights(scope: Element, opts?: { scroller?: Element; smooth?: boolean }): () => void
    setTheme(update: () => void): void
    closeDialog(dialog: HTMLDialogElement | null, done?: () => void): void
  }
}
