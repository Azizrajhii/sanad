import { useEffect, useRef } from 'react'
import { FileUp, FolderOpen, Moon, Plus, Sun } from 'lucide-react'

interface Props {
  dark: boolean
  onToggleTheme: () => void
  onNewChat: () => void
  onUpload: (opener: HTMLElement) => void
  onDocuments: (opener: HTMLElement) => void
}

const icon = { className: 'size-4 flex-none', 'aria-hidden': true } as const
const wide = 'max-lg:w-(--touch) max-lg:px-0' // icon only below 1024px; aria-label names it there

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
    <header ref={ref} className="topbar flex-none">
      <div className="flex items-center gap-2.5" translate="no">
        <img src="/favicon.svg" alt="" width="34" height="34" className="max-[359px]:hidden" />
        <div>
          <h1 className="brand-name">Sanad<span className="period" aria-hidden>.</span></h1>
          <p className="mt-1 hidden text-xs text-(--muted) xl:block">Ask your documents. Get cited answers.</p>
        </div>
      </div>
      <p className="demo-pill" translate="no"><span className="dot" aria-hidden />Demo — fictional company <b>Nova Systems</b></p>
      <nav className="flex items-center gap-2 max-md:ms-auto max-sm:gap-1.5" aria-label="Actions">
        <button type="button" onClick={(e) => onDocuments(e.currentTarget)} className="btn btn-icon lg:hidden" aria-label="Documents" title="Open the documents and viewer">
          <FolderOpen {...icon} />
        </button>
        <button type="button" onClick={(e) => onUpload(e.currentTarget)} className={`btn ${wide}`} aria-label="Try your own PDF" title="Try your own PDF">
          <FileUp {...icon} /> <span className="max-lg:hidden">Try your own PDF</span>
        </button>
        <button type="button" onClick={onNewChat} className={`btn btn-primary ${wide}`} aria-label="New chat" title="Start a new conversation">
          <Plus {...icon} /> <span className="max-lg:hidden">New chat</span>
        </button>
        <button type="button" onClick={onToggleTheme} className="btn btn-icon" aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'} title={dark ? 'Light mode' : 'Dark mode'}>
          {dark ? <Sun {...icon} /> : <Moon {...icon} />}
        </button>
      </nav>
    </header>
  )
}
