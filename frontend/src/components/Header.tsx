import { FolderOpen, Moon, SquarePen, Sun, Upload } from 'lucide-react'

interface Props {
  dark: boolean
  onToggleTheme: () => void
  onNewChat: () => void
  onUpload: () => void
  onDocuments: () => void
}

const iconBtn =
  'inline-flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-indigo-500 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white'

export function Logo() {
  return (
    <svg viewBox="0 0 32 32" className="size-9 shrink-0" aria-hidden>
      <rect width="32" height="32" rx="8" fill="#4f46e5" />
      <path d="M10 8h9l5 5v11a2 2 0 0 1-2 2H10a2 2 0 0 1-2-2V10a2 2 0 0 1 2-2z" fill="#fff" opacity=".95" />
      <path d="M12 15h8M12 19h8M12 23h5" stroke="#4f46e5" strokeWidth="2" strokeLinecap="round" />
      <circle cx="23" cy="9" r="4" fill="#facc15" />
    </svg>
  )
}

export function Header({ dark, onToggleTheme, onNewChat, onUpload, onDocuments }: Props) {
  return (
    <header className="border-b border-slate-200 bg-white/80 backdrop-blur dark:border-slate-800 dark:bg-slate-950/80">
      <div className="flex items-center gap-3 px-4 py-3">
        <Logo />
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h1 className="text-lg font-bold tracking-tight">Sanad</h1>
            <span className="hidden rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-medium text-amber-800 sm:inline dark:bg-amber-500/15 dark:text-amber-200">
              Demo — fictional company Nova Systems
            </span>
          </div>
          <p className="truncate text-xs text-slate-500 dark:text-slate-400">Ask your documents. Get cited answers.</p>
        </div>
        <nav className="ml-auto flex items-center gap-0.5" aria-label="Actions">
          <button type="button" onClick={onUpload} className={`${iconBtn} text-indigo-600 dark:text-indigo-300`} aria-label="Try your own PDF">
            <Upload className="size-4" aria-hidden />
            <span className="hidden md:inline">Try your own PDF</span>
          </button>
          <button type="button" onClick={onNewChat} className={iconBtn} aria-label="New chat">
            <SquarePen className="size-4" aria-hidden />
            <span className="hidden md:inline">New chat</span>
          </button>
          <button type="button" onClick={onDocuments} className={`${iconBtn} lg:hidden`} aria-label="Documents">
            <FolderOpen className="size-4" aria-hidden />
          </button>
          <button type="button" onClick={onToggleTheme} className={iconBtn} aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}>
            {dark ? <Sun className="size-4" aria-hidden /> : <Moon className="size-4" aria-hidden />}
          </button>
        </nav>
      </div>
      <p className="border-t border-amber-200/60 bg-amber-50 px-4 py-1 text-center text-[11px] font-medium text-amber-800 sm:hidden dark:border-amber-500/20 dark:bg-amber-500/10 dark:text-amber-200">
        Demo — fictional company Nova Systems
      </p>
    </header>
  )
}
