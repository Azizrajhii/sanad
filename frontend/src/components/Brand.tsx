/** The name in Arabic: one text node, never split or letter-spaced. */
export const NameAr = () => <span className="name-ar" lang="ar" dir="rtl">سند</span>

export const DemoLabel = ({ className = '' }: { className?: string }) => <p className={`demo-label ${className}`}>Demo — fictional company Nova Systems</p>

/** Citation number, as a mark (not a control). */
export const Num = ({ n, open }: { n: number; open?: boolean }) => <span className="cite-num" data-open={open || undefined} aria-hidden>{n}</span>
