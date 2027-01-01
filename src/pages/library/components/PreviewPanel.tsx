import { SongScrubBar, useSongScrubTimes } from '@/features/controls'
import { usePlayer } from '@/features/player'
import { SongPreview } from '@/features/SongPreview'
import PreviewIcon from '@/features/SongPreview/PreviewIcon'
import { useEventListener, usePlayerState } from '@/hooks'
import { SongMetadata } from '@/types'
import { useAtomValue } from 'jotai'
import { ExternalLink, Pause, Play } from 'lucide-react'
import { Button } from 'react-aria-components'
import { createSearchParams, useNavigate } from 'react-router'
import { LevelLabel } from '../levels'

export default function PreviewPanel({ songMeta }: { songMeta?: SongMetadata }) {
  const player = usePlayer()
  const playerState = usePlayerState()
  const navigate = useNavigate()
  const song = useAtomValue(player.song)
  const { currentTime, duration } = useSongScrubTimes()

  const playSong = () => {
    if (!songMeta) return
    player.stop()
    const search = createSearchParams({ id: songMeta.id, source: songMeta.source }).toString()
    navigate({ pathname: '/play', search: `?${search}` })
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
      <aside className="flex h-full items-center justify-center rounded-lg border border-white/10 bg-[#17161d] p-6 text-sm text-gray-500">
        Select a piece to preview it.
      </aside>
    )
  }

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
    <aside className="flex h-full min-h-0 flex-col gap-4 overflow-y-auto rounded-lg border border-white/10 bg-[#17161d] p-5">
      <div>
        <h2 className="text-lg leading-tight font-semibold text-white">{songMeta.title}</h2>
        <div className="mt-1 flex items-center justify-between text-sm text-gray-400">
          <span>{songMeta.composer ?? 'Unknown composer'}</span>
          <LevelLabel level={songMeta.level} />
        </div>
      </div>

      <div
        className="relative h-56 shrink-0 cursor-pointer overflow-hidden rounded-md border border-white/10 bg-[#0f1014]"
        onClick={() => player.toggle()}
      >
        {!playerState.canPlay && (
          <PreviewIcon isLoading isPlaying={false} onPlay={() => player.play()} />
        )}
        <SongPreview key={songMeta.id} songId={songMeta.id} source={songMeta.source} />
      </div>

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

      <Button
        onPress={playSong}
        className="rounded-lg bg-violet-600 py-3 font-semibold text-white transition hover:bg-violet-500 active:bg-violet-700"
      >
        Play
      </Button>

      <div className="flex gap-2">
        {(['Tracks', 'Practice'] as const).map((label) => (
          <Button
            key={label}
            className="flex-1 rounded-lg bg-white/10 py-2 text-sm hover:bg-white/20"
            onPress={() => {
              player.stop()
              const params = createSearchParams({ id: songMeta.id, source: songMeta.source })
              if (label === 'Practice') params.set('mode', 'practice')
              navigate({ pathname: label === 'Tracks' ? '/song' : '/play', search: '?' + params })
            }}
          >
            {label}
          </Button>
        ))}
      </div>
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
