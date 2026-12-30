import documents from './documents.json'

export type LibraryDoc = (typeof documents)[number]
export const DOCS: LibraryDoc[] = documents
export const docById = (id: string | null | undefined) => DOCS.find((d) => d.id === id)

const thumbs = import.meta.glob<string>('../assets/pages/*/*-160.webp', { eager: true, query: '?url&no-inline', import: 'default' })
const covers = import.meta.glob<string>('../assets/pages/*/*-480.webp', { eager: true, query: '?url&no-inline', import: 'default' })
const posters = import.meta.glob<string>('../assets/pages/*/*-1000.webp', { eager: true, query: '?url&no-inline', import: 'default' })

export const pageThumb = (id: string, page: number) => thumbs[`../assets/pages/${id}/p${page}-160.webp`]
export const cover = (id: string) => covers[`../assets/pages/${id}/p1-480.webp`]
export const poster = (id: string) => posters[`../assets/pages/${id}/p1-1000.webp`]
/** One image per page, shown until pdf.js has painted the page. */
export const pagePosters = (d: LibraryDoc) => Array.from({ length: d.pages }, (_, i) => (i ? pageThumb(d.id, i + 1) : poster(d.id)))

/** Link to the demo with this question in the field (not sent) and this document open. */
export const askLink = (id: string, q: string) => `/demo?doc=${id}&q=${encodeURIComponent(q)}`
