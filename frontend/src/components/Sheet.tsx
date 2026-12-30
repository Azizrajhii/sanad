import { useEffect, useRef, type ReactNode } from 'react'

const pushed = () => !!history.state?.sheet

/** The PDF as a modal sheet below 1024px. Closes with its button, Esc or the browser's Back button. */
export function Sheet({ children, onClose }: { children: (close: () => void) => ReactNode; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  const close = () => window.Motion.closeDialog(ref.current)

  useEffect(() => {
    const dialog = ref.current!
    if (!dialog.open) dialog.showModal()
    dialog.focus()
    if (!pushed()) history.pushState({ ...history.state, sheet: 1 }, '') // keeps the router's own state
    window.addEventListener('popstate', close)
    return () => window.removeEventListener('popstate', close)
  }, [])

  return (
    <dialog
      ref={ref}
      className="sheet"
      tabIndex={-1}
      aria-label="Document viewer"
      onCancel={(e) => {
        if (e.target !== e.currentTarget) return // the file input fires a bubbling "cancel" too
        e.preventDefault()
        close()
      }}
      onClose={() => {
        if (pushed()) history.back()
        onClose()
      }}
    >
      {children(close)}
    </dialog>
  )
}
