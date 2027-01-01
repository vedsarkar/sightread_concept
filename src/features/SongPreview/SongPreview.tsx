import { useSong } from '@/features/data'
import { usePlayer } from '@/features/player'
import { getHandSettings, SongVisualizer } from '@/features/SongVisualization'
import { Hand, SongSource, VisualizationMode } from '@/types'
import { useEffect, useMemo } from 'react'
import { getDefaultSongSettings } from '../SongVisualization/utils'

interface SongPreviewProps {
  view?: VisualizationMode
  hand?: Hand
  songId: string
  source: SongSource
}

function SongPreview({ songId, source, view = 'score', hand = 'both' }: SongPreviewProps) {
  const { data: song, error, mutate } = useSong(songId, source)
  const player = usePlayer()
  const songConfig = useMemo(() => {
    const defaults = getDefaultSongSettings(song)
    return {
      ...defaults,
      visualization: 'score' as const,
      countdownEnabled: false,
      metronome: { ...defaults.metronome, enabled: false, volume: 0 },
    }
  }, [song])

  useEffect(() => {
    if (!song) {
      return
    }
    void player.setSong(song, songConfig)
    return () => player.stop()
  }, [song, player, songConfig])

  useEffect(() => {
    player.setPreviewHand(hand)
    return () => player.setPreviewHand('both')
  }, [player, hand, song])
  const visualConfig = useMemo(() => ({ ...songConfig, visualization: view }), [songConfig, view])
  if (error)
    return (
      <div role="alert" className="site-surface grid h-full place-items-center text-sm">
        Couldn’t load preview.{' '}
        <button
          onClick={(event) => {
            event.stopPropagation()
            void mutate()
          }}
        >
          Retry
        </button>
      </div>
    )
  return (
    <SongVisualizer
      song={song}
      config={visualConfig}
      getTime={() => player.getTime()}
      hand={hand}
      handSettings={getHandSettings(songConfig)}
    />
  )
}

export type { SongPreviewProps }
export { SongPreview }
