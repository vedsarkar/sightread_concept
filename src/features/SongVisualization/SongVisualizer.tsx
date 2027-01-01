import { Canvas } from '@/components'
import * as touchscroll from '@/features/SongVisualization/touchscroll'
import { transposeKeySignature } from '@/features/theory'
import { useSize } from '@/hooks'
import { Hand, Song, SongConfig } from '@/types'
import { lazy, LegacyRef, Suspense, useEffect, useMemo, useRef } from 'react'
import { usePlayer } from '../player'
import { GivenState, render } from './canvas-renderer'
import { buildHeroScore } from './heroRhythm'
import { waitForImages } from './images'
import { PIXELS_PER_SECOND as pps } from './utils'

type HandSettings = {
  [trackId: string]: {
    hand: Hand | 'none'
  }
}

type CanvasRendererProps = {
  song: Song | undefined
  config: SongConfig
  hand: Hand
  handSettings: HandSettings
  getTime: () => number
  keyboardRange?: { startNote: number; endNote: number }
  noteColor?: string
  constrictView?: boolean
  selectedRange?: { start: number; end: number }
  enableTouchscroll?: boolean
  game?: boolean
}

function CanvasRenderer({
  song,
  config,
  hand,
  handSettings,
  selectedRange,
  getTime,
  keyboardRange,
  noteColor,
  constrictView = true,
  enableTouchscroll = false,
  game = false,
}: CanvasRendererProps) {
  const parts = Object.entries(handSettings)
    .map(([id, v]) => id + v.hand)
    .join(',')
  const hero = useMemo(
    () =>
      song && config.visualization === 'sheet'
        ? buildHeroScore(song, handSettings, hand)
        : undefined,
    [song, config.visualization, parts, hand],
  )
  const isReady = useRef(false)
  const { width, height, measureRef } = useSize()
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const player = usePlayer()

  useEffect(() => {
    waitForImages().then(() => (isReady.current = true))
  })

  const canvasRect: DOMRect = useMemo(() => {
    return canvasRef.current?.getBoundingClientRect() ?? {}
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [width, height]) as DOMRect

  function renderCanvas(ctx: CanvasRenderingContext2D, { width, height }: any) {
    if (!song || !isReady.current) {
      return
    }

    const baseKeySignature = config.keySignature ?? song.keySignature
    const transpose = config.transpose ?? 0
    const effectiveKeySignature = baseKeySignature ?? 'C'
    const state: GivenState = {
      time: getTime(),
      visualization: config.visualization === 'score' ? 'sheet' : config.visualization,
      noteLabels: config.noteLabels,
      coloredNotes: config.coloredNotes,
      transpose,
      windowWidth: width,
      height,
      pps,
      hands: handSettings,
      hand,
      ctx,
      items: song.items,
      keyboardRange,
      noteColor,
      constrictView: !!constrictView,
      keySignature: transposeKeySignature(effectiveKeySignature, transpose),
      displayKeySignature: baseKeySignature
        ? transposeKeySignature(baseKeySignature, transpose)
        : undefined,
      timeSignature:
        song.timeSignatures?.findLast((m) => m.time <= getTime()) ?? song.timeSignature,
      canvasRect,
      selectedRange,
      game,
      player,
    }
    render(state, hero)
  }

  return (
    <div
      className="absolute h-full w-full touch-none"
      aria-label={hero ? 'Sheet Hero' : 'Piano roll'}
      ref={measureRef}
      onPointerMove={(e) => enableTouchscroll && touchscroll.handleMove(player, e.nativeEvent)}
      onPointerDown={(e) => enableTouchscroll && touchscroll.handleDown(player, e.nativeEvent)}
      onPointerUp={(e) => enableTouchscroll && touchscroll.handleUp(player, e.nativeEvent)}
    >
      <Canvas ref={canvasRef as LegacyRef<HTMLCanvasElement>} render={renderCanvas} />
    </div>
  )
}

const Score = lazy(() => import('./Score'))
export default function SongVisualizer(props: CanvasRendererProps) {
  if (props.config.visualization === 'sheet' && props.config.pianoRollBelow)
    return (
      <div className="absolute inset-0 grid grid-rows-[57%_43%]">
        <div className="relative min-h-0">
          <CanvasRenderer {...props} />
        </div>
        <div className="relative min-h-0 overflow-hidden border-t border-[var(--rule)]">
          <CanvasRenderer {...props} config={{ ...props.config, visualization: 'falling-notes' }} />
        </div>
      </div>
    )
  if (props.config.visualization !== 'score') return <CanvasRenderer {...props} />
  return (
    <Suspense fallback={<div className="p-6 text-gray-600">Engraving score…</div>}>
      {props.song && <Score song={props.song} config={props.config} />}
    </Suspense>
  )
}
