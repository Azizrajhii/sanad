import { useEffect, useRef } from 'react'
import { FolderOpen, Moon, SquarePen, Sun, Upload } from 'lucide-react'

interface Props {
  dark: boolean
  onToggleTheme: () => void
  onNewChat: () => void
  onUpload: (opener: HTMLElement) => void
  onDocuments: (opener: HTMLElement) => void
}

const icon = { className: 'size-5', strokeWidth: 1.75, 'aria-hidden': true } as const

export function Header({ dark, onToggleTheme, onNewChat, onUpload, onDocuments }: Props) {
  const ref = useRef<HTMLElement>(null)

  // The mobile sheet starts right under the header, so the demo badge stays in view.
  useEffect(() => {
    const el = ref.current!
    const ro = new ResizeObserver(() => document.documentElement.style.setProperty('--header-h', `${el.offsetHeight}px`))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  return (
    <header ref={ref} className="app-header relative z-(--z-header) flex-none bg-card shadow-hair">
      <div className="flex h-header items-center gap-3 px-edge">
        <h1 translate="no" className="font-head text-display">Sanad</h1>
        <p translate="no" className="demo-badge hidden rounded-box border border-edge px-2.5 py-1 sm:block">Demo — fictional company Nova Systems</p>
        <nav className="-me-3 ms-auto flex items-center gap-1 md:gap-2 lg:me-0" aria-label="Actions">
          <button type="button" onClick={(e) => onUpload(e.currentTarget)} className="btn hidden md:inline-flex">
            <Upload {...icon} /> Try your own PDF
          </button>
          <button type="button" onClick={onNewChat} className="btn hidden lg:inline-flex" title="Start a new conversation">
            <SquarePen {...icon} /> New chat
          </button>
          <button type="button" onClick={(e) => onDocuments(e.currentTarget)} className="btn-icon lg:hidden" aria-label="Documents" title="Open the documents and viewer">
            <FolderOpen {...icon} />
          </button>
          <button type="button" onClick={onNewChat} className="btn-icon lg:hidden" aria-label="New chat" title="Start a new conversation">
            <SquarePen {...icon} />
          </button>
          <button type="button" onClick={onToggleTheme} className="btn-icon theme-toggle" aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'} title={dark ? 'Light mode' : 'Dark mode'}>
            {dark ? <Sun {...icon} /> : <Moon {...icon} />}
          </button>
        </nav>
      </div>
      <p translate="no" className="demo-badge flex h-strip items-center border-t border-rule px-edge sm:hidden">Demo — fictional company Nova Systems</p>
    </header>
  )
}
