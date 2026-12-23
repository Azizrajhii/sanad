// Types for src/motion.js (side-effect script that sets window.Motion).
interface Window {
  Motion: {
    reduced(): boolean
    scrollBehavior(isNew: boolean): ScrollBehavior
    whenScrollSettled(scroller: Element, done: () => void): () => void
    drawHighlights(scope: Element): () => void
    setTheme(update: () => void): void
    closeDialog(dialog: HTMLDialogElement | null, done?: () => void): void
  }
}
