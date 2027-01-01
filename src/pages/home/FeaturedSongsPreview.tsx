import { SongScrubBar, useSongScrubTimes } from '@/features/controls'
import { usePlayer } from '@/features/player'
import { Hands, PreviewViews } from '@/features/SongPreview/Selectors'
import { SongPreview } from '@/features/SongPreview/SongPreview'
import { useEventListener, useOnUnmount, usePlayerState } from '@/hooks'
import { Pause, Play } from '@/icons'
import { Hand, VisualizationMode } from '@/types'
import type { SongSource } from '@/types'
import clsx from 'clsx'
import { useAtomValue } from 'jotai'
import { Volume2, VolumeX } from 'lucide-react'
import { useRef, useState } from 'react'

const FEATURED_SONGS: { [id: string]: { source: SongSource; id: string } } = {
  gymnopedie: { source: 'builtin', id: 'gymnopedie-no1.mid' },
  ode: { source: 'builtin', id: 'ode-to-joy.mid' },
  canon: { source: 'builtin', id: 'canon-in-d.mid' },
}

export function FeaturedSongsPreview({
  marginTop = 0,
  className,
}: {
  marginTop?: number
  className?: string
}) {
  const playerState = usePlayerState()
  const [currentSong, setCurrentSong] = useState<keyof typeof FEATURED_SONGS>('gymnopedie')
  const { id: songId, source } = FEATURED_SONGS[currentSong]
  const [view, setView] = useState<VisualizationMode>('score')
  const [hand, setHand] = useState<Hand>('both')
  const { currentTime, duration } = useSongScrubTimes()
  const player = usePlayer()
  const volume = useAtomValue(player.volume)
  const initial = useRef(volume)
  useEventListener('keydown', (event: Event) => {
    const e = event as KeyboardEvent
    if (e.key === ' ' && !(e.target as HTMLElement).closest('select,button,input')) {
      e.preventDefault()
      player.toggle()
      return
    }
  })

  useOnUnmount(() => {
    player.pause()
    player.setVolume(initial.current)
  })
  return (
    <div
      className={clsx(
        'flex h-[350px] flex-col overflow-hidden rounded-2xl border border-[var(--line)] shadow-xl md:h-[400px] lg:h-[440px]',
        className,
      )}
      style={{ marginTop }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 bg-[var(--wash)] px-3 py-2 text-xs font-semibold">
        <select
          aria-label="Preview piece"
          className="min-w-0 flex-1 bg-transparent"
          value={currentSong}
          onChange={(e) => setCurrentSong(e.target.value)}
        >
          <option value="gymnopedie">Gymnopédie No. 1 · Erik Satie</option>
          <option value="ode">Ode to Joy · Beethoven</option>
          <option value="canon">Canon in D · Pachelbel</option>
        </select>
        <div className="hidden sm:block">
          <PreviewViews value={view} onChange={setView} />
        </div>
        <select
          aria-label="View"
          className="rounded border border-white/10 p-1 sm:hidden"
          value={view}
          onChange={(e) => setView(e.target.value as VisualizationMode)}
        >
          <option value="score">Score</option>
          <option value="sheet">Sheet hero</option>
          <option value="falling-notes">Piano roll</option>
        </select>
      </div>
      <div className="relative min-h-0 flex-1 overflow-hidden">
        <SongPreview songId={songId} source={source} view={view} hand={hand} />
      </div>
      <div className="flex items-center gap-2 border-t border-[var(--line)] px-3 py-2 font-mono text-xs">
        <button
          disabled={!playerState.canPlay}
          className="primary-action rounded-full p-2.5 disabled:opacity-40"
          aria-label={playerState.playing ? 'Pause preview' : 'Play preview'}
          onClick={() => player.toggle()}
        >
          {playerState.playing ? <Pause size={18} /> : <Play size={18} />}
        </button>
        <span>{currentTime}</span>
        <SongScrubBar height={6} className="min-w-8 flex-1" trackClassName="bg-[var(--line)]" />
        <span className="hidden sm:block">{duration}</span>
        <div className="hidden sm:block">
          <Hands value={hand} onChange={setHand} />
        </div>
        <button
          aria-label={volume ? 'Mute' : 'Unmute'}
          onClick={() => player.setVolume(volume ? 0 : initial.current || 1)}
        >
          {volume ? <Volume2 size={16} /> : <VolumeX size={16} />}
        </button>
      </div>
    </div>
  )
}
