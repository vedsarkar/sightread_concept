import { PickInstrument, SongScrubBar, useSongScrubTimes } from '@/features/controls'
import { useSong } from '@/features/data'
import { useSongMetadata } from '@/features/data/library'
import { usePlayer } from '@/features/player'
import { getDefaultSongSettings, getSongSettings } from '@/features/SongVisualization'
import { getKeySignatures, type KEY_SIGNATURE } from '@/features/theory'
import { useEventListener, usePlayerState, useSongSettings } from '@/hooks'
import type { SongSource, TrackSetting } from '@/types'
import { ArrowLeft, Pause, Play, Volume2, VolumeX } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router'

export default function SongSetup() {
  const { currentTime, duration } = useSongScrubTimes()
  const [muted, setMuted] = useState(false)
  const [solo, setSolo] = useState<number>()
  const marker = useRef<HTMLDivElement>(null)
  const { state: routeState } = useLocation()
  const backTo = routeState?.library?.path ?? '/library'
  const [params] = useSearchParams()
  const source = params.get('source') as SongSource
  const raw = params.get('id') ?? ''
  const id = source === 'builtin' && !raw.endsWith('.mid') ? raw + '.mid' : raw
  const { data: song, error } = useSong(id, source)
  const metadata = useSongMetadata(id, source)
  const player = usePlayer()
  const state = usePlayerState()
  const [config, save] = useSongSettings(id)
  const tracks = useMemo(() => Map.groupBy(song?.notes ?? [], (note) => note.track), [song])
  useEffect(() => {
    if (!song) return
    const settings = getSongSettings(id, song)
    save(settings)
    void player.setSong(song, { ...settings, countdownEnabled: false, waiting: false })
    return () => player.stop()
  }, [id, song, player, save])
  useEventListener<KeyboardEvent>('keydown', (event) => {
    if (
      event.code === 'Space' &&
      !event.repeat &&
      !(event.target as HTMLElement).closest('input,select,button,a')
    ) {
      event.preventDefault()
      player.toggle()
    }
  })
  useEffect(() => {
    if (!state.canPlay) return
    for (const [id, track] of Object.entries(config.tracks))
      player.setTrackVolume(id, !muted && (solo == null ? track.sound : solo === +id) ? 1 : 0)
  }, [player, muted, solo, state.canPlay, config.tracks])
  useEffect(() => {
    if (!song) return
    function tick() {
      if (marker.current)
        marker.current.style.setProperty(
          '--cursor',
          (player.getTime() / Math.max(player.getDuration(), 0.001)) * 100 + '%',
        )
    }
    const timer = setInterval(tick, 50)
    return () => clearInterval(timer)
  }, [player, song])
  function transpose(delta: number) {
    const transpose = Math.max(-12, Math.min(12, config.transpose + delta))
    save({ ...config, transpose })
    player.applyTransposeConfig(transpose)
  }
  function change(index: number, patch: Partial<TrackSetting>) {
    const updated = { ...config.tracks }
    if (patch.hand && patch.hand !== 'none') {
      for (const [key, value] of Object.entries(updated))
        if (value.hand === patch.hand) updated[+key] = { ...value, hand: 'none' }
    }
    updated[index] = { ...updated[index], ...patch }
    save({ ...config, tracks: updated })
    if (patch.sound != null) setSolo(undefined)
    if (patch.instrument)
      void player
        .setTrackInstrument(index, patch.instrument)
        .then(() =>
          player.setTrackVolume(
            index,
            !muted && (solo == null ? updated[index].sound : solo === index) ? 1 : 0,
          ),
        )
  }
  return (
    <div className="site-surface flex min-h-screen flex-col">
      <title>Song setup | Sightread</title>
      <header className="flex flex-wrap items-center gap-4 border-b border-white/5 px-5 py-3 text-sm">
        <Link state={routeState} to={backTo} aria-label="Library">
          <ArrowLeft size={20} />
        </Link>
        <h1 className="mr-auto truncate font-semibold">
          {metadata?.title ?? (source === 'base64' ? 'Shared song' : 'Song setup')}
        </h1>
        <div className="flex items-center gap-3">
          Transpose
          <button
            disabled={!song || config.transpose <= -12}
            aria-label="Transpose down"
            onClick={() => transpose(-1)}
          >
            −
          </button>
          {config.transpose}
          <button
            aria-label="Transpose up"
            disabled={!song || config.transpose >= 12}
            onClick={() => transpose(1)}
          >
            +
          </button>
        </div>
        <label>
          Key signature{' '}
          <select
            aria-label="Key signature"
            value={config.keySignature ?? song?.keySignature ?? ''}
            onChange={(e) =>
              save({
                ...config,
                keySignature: (e.target.value || undefined) as KEY_SIGNATURE | undefined,
              })
            }
          >
            <option value="">Unknown</option>
            {getKeySignatures().map((key) => (
              <option key={key}>{key}</option>
            ))}
          </select>
        </label>
        <button
          disabled={!song}
          onClick={() => {
            if (song) {
              const defaults = getDefaultSongSettings(song)
              setSolo(undefined)
              save(defaults)
              void player.setSong(song, { ...defaults, countdownEnabled: false })
            }
          }}
        >
          Reset
        </button>
        {song && (
          <Link
            className="primary-action rounded-md px-4 py-2 font-semibold"
            state={routeState}
            to={'/play?' + params}
          >
            Play
          </Link>
        )}
      </header>
      <main ref={marker} className="flex-1">
        {error ? (
          <p role="alert">This file is unavailable. Return to your library to import it.</p>
        ) : !song ? (
          <p>Loading tracks…</p>
        ) : (
          <>
            {Object.entries(config.tracks).map(([key, track]) => {
              const index = Number(key)
              const notes = tracks.get(index) ?? []
              const low = notes.reduce((v, n) => Math.min(v, n.midiNote), 127)
              const high = notes.reduce((v, n) => Math.max(v, n.midiNote), 0)
              const color =
                track.hand === 'left' ? '#d1642e' : track.hand === 'right' ? '#2878ba' : '#878580'
              return (
                <section
                  key={key}
                  className="flex flex-wrap items-center gap-3 border-b border-white/5 px-5 py-2 text-sm"
                >
                  <select
                    className="size-8 cursor-pointer appearance-none rounded text-center font-semibold"
                    style={{ background: color, color: 'white' }}
                    aria-label={'Hand for track ' + (index + 1)}
                    value={track.hand}
                    onChange={(e) =>
                      change(index, { hand: e.target.value as TrackSetting['hand'] })
                    }
                  >
                    <option value="left">L</option>
                    <option value="right">R</option>
                    <option value="none">–</option>
                  </select>
                  <h2 className="w-24 truncate font-semibold" title={notes.length + ' notes'}>
                    {track.track.name || 'Track ' + (index + 1)}
                  </h2>
                  <PickInstrument
                    className="w-48"
                    value={track.instrument}
                    onChange={(instrument) => change(index, { instrument })}
                  />
                  <button
                    aria-label={'Solo track ' + (index + 1)}
                    aria-pressed={solo === index}
                    onClick={() => {
                      if (solo === index && state.playing) {
                        player.pause()
                        setSolo(undefined)
                      } else {
                        setSolo(index)
                        if (!state.playing) player.play()
                      }
                    }}
                  >
                    {solo === index && state.playing ? <Pause size={16} /> : <Play size={16} />}
                  </button>
                  <button
                    aria-label={'Sound for track ' + (index + 1)}
                    aria-pressed={track.sound}
                    onClick={() => change(index, { sound: !track.sound })}
                  >
                    {track.sound ? <Volume2 size={16} /> : <VolumeX size={16} />}
                  </button>
                  <button
                    aria-label={'Seek track ' + (index + 1)}
                    className="relative h-14 min-w-48 flex-1 overflow-hidden rounded bg-[var(--wash)]"
                    onClick={(e) => {
                      const rect = e.currentTarget.getBoundingClientRect()
                      player.seek(
                        e.detail ? ((e.clientX - rect.left) / rect.width) * song.duration : 0,
                      )
                    }}
                  >
                    <svg viewBox="0 0 1000 56" preserveAspectRatio="none" className="h-full w-full">
                      {song.measures.map((m) => (
                        <rect
                          key={m.number}
                          x={(1000 * m.time) / song.duration}
                          width="1"
                          height="56"
                          fill="var(--line)"
                        />
                      ))}
                      {notes.map((note, i) => (
                        <rect
                          key={i}
                          x={(1000 * note.time) / song.duration}
                          y={2 + (48 * (high - note.midiNote)) / Math.max(1, high - low)}
                          width={Math.max(1, (1000 * note.duration) / song.duration - 1)}
                          height="3"
                          fill={color}
                        />
                      ))}
                    </svg>
                    <span
                      className="absolute inset-y-0 w-0.5 bg-violet-500"
                      style={{ left: 'var(--cursor,0%)' }}
                    />
                  </button>
                </section>
              )
            })}
          </>
        )}
      </main>
      <footer className="sticky bottom-0 flex items-center gap-4 border-t border-white/5 bg-[var(--paper)] p-4">
        <button
          className="primary-action rounded-full p-2"
          disabled={!state.canPlay}
          aria-label={state.playing ? 'Pause preview' : 'Play preview'}
          onClick={() => {
            setSolo(undefined)
            player.toggle()
          }}
        >
          {state.playing ? <Pause size={18} /> : <Play size={18} />}
        </button>
        <SongScrubBar height={6} className="min-w-32 flex-1" />
        <span className="font-mono text-xs">
          {currentTime} / {duration}
        </span>
        <button
          aria-label={muted ? 'Unmute' : 'Mute'}
          aria-pressed={muted}
          onClick={() => setMuted(!muted)}
        >
          {muted ? <VolumeX size={20} /> : <Volume2 size={20} />}
        </button>
      </footer>
    </div>
  )
}
