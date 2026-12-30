// Recorded evaluation results: scripts/build_frontend_data.py writes proof.json from eval/.
import type { Source } from '../api'
import proof from './proof.json'

export interface Example { id: string; lang: string; question: string; answer: string; source: Source }

export const { summary, retrieved, context, refusal } = proof
export const examples = proof.examples as unknown as Record<'q25' | 'q15' | 'q29', Example>
export const RUN_DATE = new Date(`${summary.date}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
export const LANG: Record<string, { tag: string; label: string }> = { fr: { tag: 'fr', label: 'French' }, en: { tag: 'en', label: 'English' }, derja: { tag: 'aeb-Latn', label: 'Derja' } }
export const seconds = (s: number, digits = 1) => `${s.toFixed(digits)} s`
