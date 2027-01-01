import type { SongNote } from '@/types'

export type Result = {
  number: number
  hits: number
  total: number
  accuracy: number
  finished: boolean
}
export function scoreBar(
  number: number,
  notes: SongNote[],
  correct: Set<SongNote>,
  extra: number,
  finished: boolean,
): Result {
  const hits = notes.filter((n) => correct.has(n)).length
  const total = notes.length + extra
  return { number, hits, total, accuracy: total ? Math.round((100 * hits) / total) : 0, finished }
}
