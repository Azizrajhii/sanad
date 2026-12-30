// Search inside one document, on the word boxes made at build time (src/data/words, PDF points).
import type { BBox } from './api'

export type Word = [x0: number, y0: number, x1: number, y1: number, text: string]
export interface Hit {
  page: number
  rects: BBox[]
}

const fold = (s: string) => s.toLowerCase().normalize('NFKD').replace(/\p{M}/gu, '').replace(/[’‘]/g, "'").replace(/\s+/g, ' ')

/** Every match in reading order. A match marks the whole words it touches, one box per line, and never crosses a page. */
export function findHits(pages: Word[][], query: string): Hit[] {
  const q = fold(query).trim()
  if (q.length < 2) return []
  return pages.flatMap((words, p) => {
    const hits: Hit[] = []
    const ends: number[] = []
    let text = ''
    for (const w of words) {
      text += fold(w[4])
      ends.push(text.length)
      text += ' '
    }
    for (let at = text.indexOf(q); at >= 0; at = text.indexOf(q, at + q.length)) {
      const rects: BBox[] = []
      for (let i = ends.findIndex((end) => end > at); i < words.length && (i ? ends[i - 1] + 1 : 0) < at + q.length; i++) {
        const [x0, y0, x1, y1] = words[i]
        const line = rects.at(-1)
        if (line && Math.abs(line[1] - y0) < 3 && x0 >= line[0]) rects[rects.length - 1] = [line[0], Math.min(line[1], y0), x1, Math.max(line[3], y1)]
        else rects.push([x0, y0, x1, y1])
      }
      hits.push({ page: p + 1, rects })
    }
    return hits
  })
}
