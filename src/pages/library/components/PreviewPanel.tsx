import { SongScrubBar, useSongScrubTimes } from '@/features/controls'
import Storage from '@/features/persist/storage'
import { usePlayer } from '@/features/player'
import { SongPreview } from '@/features/SongPreview'
import PreviewIcon from '@/features/SongPreview/PreviewIcon'
import { PreviewViews } from '@/features/SongPreview/Selectors'
import { useEventListener, usePlayerState } from '@/hooks'
import type { VisualizationMode } from '@/types'
import { SongMetadata } from '@/types'
import { useAtomValue } from 'jotai'
import { ExternalLink, Link2, Pause, Play } from 'lucide-react'
import { useState } from 'react'
import { Button } from 'react-aria-components'
import { createSearchParams, useNavigate } from 'react-router'
import { LevelLabel } from '../levels'

export default function PreviewPanel({
  songMeta,
  library,
}: {
  songMeta?: SongMetadata
  library: Record<string, unknown>
}) {
  const [view, setView] = useState<VisualizationMode>('falling-notes')
  const [copy, setCopy] = useState('')
  const player = usePlayer()
  const playerState = usePlayerState()
  const navigate = useNavigate()
  const song = useAtomValue(player.song)
  const { currentTime, duration } = useSongScrubTimes()

  const playSong = () => {
    if (!songMeta) return
    player.stop()
    const search = createSearchParams({ id: songMeta.id, source: songMeta.source }).toString()
    navigate({ pathname: '/play', search: `?${search}` }, { state: { library } })
  }

  useEventListener<KeyboardEvent>('keydown', (event) => {
    const target = event.target as HTMLElement
    if (!songMeta || target.closest('input,textarea,select,a,button')) return
    if (event.key === ' ') {
      event.preventDefault()
      player.toggle()
    } else if (event.key === 'Enter' && target.getAttribute('role') !== 'row') {
      playSong()
    }
  })

  if (!songMeta) {
    return (
      <aside className="flex h-full items-center justify-center rounded-lg border border-white/10 bg-[var(--paper)] p-6 text-sm text-gray-500">
        Select a piece to preview it.
      </aside>
    )
  }

  const mastered =
    Storage.get<Record<number, number>>('mastery/' + songMeta.source + '/' + songMeta.id) ?? {}
  const bars = song?.measures ?? []
  const count = bars.filter((m) => mastered[m.number] != null).length
  const stats = [
    { label: 'Key', value: song?.keySignature ?? '—' },
    {
      label: 'Time',
      value: song?.timeSignature
        ? `${song.timeSignature.numerator}/${song.timeSignature.denominator}`
        : '—',
    },
    { label: 'Tempo', value: song?.bpms[0] ? `♩ = ${Math.round(song.bpms[0].bpm)}` : '—' },
    { label: 'Bars', value: song ? String(song.measures.length) : '—' },
  ]

  return (
    <aside className="flex h-full min-h-0 flex-col gap-2 overflow-y-auto rounded-lg border border-white/10 bg-[var(--paper)] p-4">
      <div>
        {songMeta.source === 'builtin' && (
          <button
            className="float-right text-xs"
            aria-label="Copy link"
            onClick={async () => {
              const url = new URL('/play', location.origin)
              url.search = createSearchParams({
                source: songMeta.source,
                id: songMeta.id,
              }).toString()
              try {
                await navigator.clipboard.writeText(url.href)
                setCopy('Copied')
              } catch {
                setCopy('Copy unavailable')
              }
              setTimeout(() => setCopy(''), 2000)
            }}
          >
            {copy || <Link2 size={16} />}
          </button>
        )}
        <h2 className="text-lg leading-tight font-semibold text-white">{songMeta.title}</h2>
        <div className="mt-1 flex items-center justify-between text-sm text-gray-400">
          <span>{songMeta.composer ?? 'Unknown composer'}</span>
          <LevelLabel level={songMeta.level} />
        </div>
      </div>

      <div
        className="relative min-h-44 flex-1 cursor-pointer overflow-hidden rounded-md border border-white/10 bg-[var(--paper)]"
        onClick={() => player.toggle()}
      >
        {!playerState.canPlay && (
          <PreviewIcon isLoading isPlaying={false} onPlay={() => player.play()} />
        )}
        <SongPreview view={view} key={songMeta.id} songId={songMeta.id} source={songMeta.source} />
      </div>

      <PreviewViews reverse value={view} onChange={setView} />
      <div className="flex items-center gap-3">
        <Button
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-gray-300 hover:bg-white/10 hover:text-violet-300"
          onPress={() => player.toggle()}
          aria-label={playerState.playing ? 'Pause preview' : 'Play preview'}
        >
          {playerState.playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
        </Button>
        <SongScrubBar height={6} className="flex-1" trackClassName="bg-white/10" />
        <span className="shrink-0 font-mono text-[11px] text-gray-500">
          {currentTime} / {duration}
        </span>
      </div>

      <dl className="grid grid-cols-4 gap-2 border-y border-white/10 py-3">
        {stats.map((stat) => (
          <div key={stat.label}>
            <dd className="text-sm font-semibold text-white">{stat.value}</dd>
            <dt className="text-xs text-gray-500">{stat.label}</dt>
          </div>
        ))}
      </dl>

      <div className="flex gap-2 text-sm">
        <Button onPress={playSong} className="primary-action flex-1 rounded-md py-2 font-semibold">
          Play
        </Button>

        {(['Practice', 'Edit song'] as const).map((label) => (
          <Button
            key={label}
            className="flex-1 rounded-md border border-white/10 py-2 text-xs hover:bg-white/10"
            onPress={() => {
              player.stop()
              const params = createSearchParams({ id: songMeta.id, source: songMeta.source })
              if (label === 'Practice') params.set('mode', 'practice')
              navigate(
                {
                  pathname: label === 'Edit song' ? '/song' : '/play',
                  search: '?' + params,
                },
                { state: { library } },
              )
            }}
          >
            {label}
          </Button>
        ))}
      </div>
      {bars.length > 0 && (
        <details className="rounded-md border border-white/10 p-3">
          <summary className="cursor-pointer list-none">
            <span className="block text-[10px] font-bold tracking-wide text-gray-500 uppercase">
              Progress
            </span>
            <strong>{Math.round((count * 100) / bars.length)}% mastered</strong>{' '}
            <span className="text-xs text-gray-400">
              {count} / {bars.length} bars mastered
            </span>
            <span className="mt-2 flex h-8 gap-px overflow-hidden rounded">
              {bars.map((m) => (
                <span
                  key={m.number}
                  className={
                    mastered[m.number] ? 'flex-1 bg-emerald-500' : 'flex-1 bg-[var(--rule)]'
                  }
                />
              ))}
            </span>
          </summary>
          <p className="my-2 text-xs">
            Reach 90% accuracy at full tempo in Practice. Select a bar to seek.
          </p>
          <div className="grid grid-cols-6 gap-1">
            {bars.map((m) => (
              <button
                key={m.number}
                className="rounded bg-white/10 p-1 text-xs"
                onClick={() => player.seek(m.time)}
                aria-label={'Bar ' + m.number}
              >
                {m.number}
                {mastered[m.number] ? ' ✓' : ''}
              </button>
            ))}
          </div>
        </details>
      )}
      <div className="mt-auto flex items-center justify-between text-xs text-gray-500">
        {songMeta.url ? (
          <a
            href={songMeta.url}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 hover:text-gray-300"
          >
            Source <ExternalLink className="h-3 w-3" />
          </a>
        ) : (
          <span />
        )}
        {song && (
          <span>
            {Object.keys(song.tracks).length} tracks · {song.notes.length.toLocaleString()} notes
          </span>
        )}
      </div>
    </aside>
  )
}
