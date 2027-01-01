import { usePersistedState } from '@/features/persist'
import Storage from '@/features/persist/storage'
import { usePlayer } from '@/features/player'
import type { Song } from '@/types'
import { useEffect, useState } from 'react'

export default function PracticeProgress({
  song,
  sessionKey,
  piece,
}: {
  song: Song
  sessionKey: string
  piece: string
}) {
  const player = usePlayer()
  const [best, setBest] = useState(() => Storage.get<Record<number, number>>(sessionKey) ?? {})
  const [bar, setBar] = useState(1)
  const [summary, setSummary] = useState('')
  const [announce, setAnnounce] = usePersistedState('practice.barResults', true)
  const [runs, setRuns] = usePersistedState('practice.runResults', true)
  useEffect(() => {
    let hits = 0,
      total = 0
    let scores = Storage.get<Record<number, number>>(sessionKey) ?? {}
    setBest(scores)
    let timer: ReturnType<typeof setTimeout>
    player.onBar = (result) => {
      hits += result.hits
      total += result.total
      if (result.total && result.accuracy >= 90 && player.getBpmModifierValue() >= 1) {
        const key = 'mastery/' + piece
        const mastered = Storage.get<Record<number, number>>(key) ?? {}
        if (result.accuracy > (mastered[result.number] ?? 0))
          Storage.set(key, { ...mastered, [result.number]: result.accuracy })
      }
      if (result.total && result.accuracy > (scores[result.number] ?? -1)) {
        scores = { ...scores, [result.number]: result.accuracy }
        Storage.set(sessionKey, scores)
        setBest(scores)
        Storage.set('progress/' + piece, {
          practiced: Object.keys(scores).length,
          measures: song.measures.length,
          updated: Date.now(),
        })
      }
      const showRun = result.finished && runs && total
      clearTimeout(timer)
      setSummary(
        showRun
          ? 'Run ' + Math.round((100 * hits) / total) + '%'
          : announce && result.total
            ? 'Bar ' + result.number + ' · ' + result.accuracy + '%'
            : '',
      )
      timer = setTimeout(() => setSummary(''), 3000)
      if (result.finished) {
        total = 0
        hits = 0
      }
    }
    const id = setInterval(
      () => setBar(player.getMeasureForTime(player.currentSongTime)?.number ?? 1),
      120,
    )
    return () => {
      player.onBar = undefined
      clearInterval(id)
      clearTimeout(timer)
    }
  }, [sessionKey, piece, player, announce, runs])
  return (
    <section
      aria-label="Practice progress"
      className="flex items-center gap-3 bg-[var(--paper)] px-3 py-1 text-xs text-gray-100"
    >
      <span className="shrink-0">
        Bar {bar} · Best {best[bar] == null ? '—' : best[bar] + '%'}
      </span>
      <div className="flex min-w-0 flex-1 gap-px overflow-hidden">
        {song.measures.map((m) => {
          const value = best[m.number]
          return (
            <button
              key={m.number}
              className="h-3 min-w-0 flex-1 rounded-sm"
              title={'Bar ' + m.number + (value == null ? '' : ' · ' + value + '%')}
              aria-label={'Seek to bar ' + m.number}
              onClick={() => player.seek(m.time)}
              style={{
                backgroundColor:
                  bar === m.number
                    ? '#c4b5fd'
                    : value == null
                      ? '#444450'
                      : value >= 90
                        ? '#34d399'
                        : value >= 65
                          ? '#fbbf24'
                          : '#fb7185',
              }}
            />
          )
        })}
      </div>
      <span
        className="max-sm:absolute max-sm:right-3 max-sm:bottom-28 max-sm:bg-zinc-800"
        role="status"
      >
        {summary}
      </span>
      <details className="relative">
        <summary className="cursor-pointer">Results</summary>
        <div className="absolute right-0 bottom-6 z-20 grid w-48 gap-2 rounded-lg bg-zinc-800 p-4 shadow-xl">
          <label>
            <input
              type="checkbox"
              checked={announce}
              onChange={(e) => setAnnounce(e.target.checked)}
            />{' '}
            After each bar
          </label>
          <label>
            <input type="checkbox" checked={runs} onChange={(e) => setRuns(e.target.checked)} /> At
            end of run
          </label>
        </div>
      </details>
    </section>
  )
}
