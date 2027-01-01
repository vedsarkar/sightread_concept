import { PickInstrument, SongScrubBar } from '@/features/controls'
import { useSong } from '@/features/data'
import { useSongMetadata } from '@/features/data/library'
import { usePlayer } from '@/features/player'
import { getDefaultSongSettings, getSongSettings } from '@/features/SongVisualization'
import { useEventListener, usePlayerState, useSongSettings } from '@/hooks'
import type { SongSource, TrackSetting } from '@/types'
import { useEffect, useMemo } from 'react'
import { Link, useSearchParams } from 'react-router'

export default function SongSetup() {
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
  function change(index: number, patch: Partial<TrackSetting>) {
    const updated = { ...config.tracks }
    if (patch.hand && patch.hand !== 'none') {
      for (const [key, value] of Object.entries(updated))
        if (value.hand === patch.hand) updated[+key] = { ...value, hand: 'none' }
    }
    updated[index] = { ...updated[index], ...patch }
    save({ ...config, tracks: updated })
    if (patch.sound != null) player.setTrackVolume(index, patch.sound ? 1 : 0)
    if (patch.instrument)
      void player
        .setTrackInstrument(index, patch.instrument)
        .then(() => player.setTrackVolume(index, updated[index].sound ? 1 : 0))
  }
  return (
    <div className="min-h-screen bg-[#101115] text-zinc-100">
      <title>Song setup | Sightread</title>
      <header className="flex flex-wrap items-center gap-4 border-b border-white/10 bg-zinc-900 p-4">
        <Link to="/library" className="text-violet-300">
          ← Library
        </Link>
        <h1 className="mr-auto truncate font-semibold">{metadata?.title ?? 'Song setup'}</h1>
        <button
          disabled={!song}
          onClick={() => {
            if (song) {
              const defaults = getDefaultSongSettings(song)
              save(defaults)
              void player.setSong(song, { ...defaults, countdownEnabled: false })
            }
          }}
        >
          Reset
        </button>
        {song && (
          <Link className="rounded-lg bg-violet-600 px-4 py-2 font-semibold" to={'/play?' + params}>
            Open song
          </Link>
        )}
      </header>
      <main className="mx-auto grid max-w-5xl gap-4 p-5">
        {error ? (
          <p role="alert">This file is unavailable. Return to your library to import it.</p>
        ) : !song ? (
          <p>Loading tracks…</p>
        ) : (
          <>
            <div className="flex flex-wrap items-center gap-4">
              <button className="rounded-md bg-white/10 px-4 py-2" onClick={() => player.toggle()}>
                {state.playing ? 'Pause' : 'Play preview'}
              </button>
              <SongScrubBar height={8} className="min-w-32 flex-1" />
              <label>
                Transpose{' '}
                <select
                  className="rounded bg-zinc-800 p-2"
                  value={config.transpose}
                  onChange={(e) => {
                    const transpose = Number(e.target.value)
                    save({ ...config, transpose })
                    player.applyTransposeConfig(transpose)
                  }}
                >
                  {Array.from({ length: 25 }, (_, i) => (
                    <option key={i} value={i - 12}>
                      {i - 12}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            {Object.entries(config.tracks).map(([key, track]) => {
              const index = Number(key)
              const notes = tracks.get(index) ?? []
              const bins = Array<number>(96).fill(0)
              for (const note of notes)
                bins[Math.min(95, Math.floor((96 * note.time) / song.duration))]++
              const peak = Math.max(1, ...bins)
              return (
                <section
                  key={key}
                  className="grid gap-4 rounded-xl border border-white/10 bg-[#191a20] p-4"
                >
                  <div className="flex flex-wrap items-center gap-3">
                    <h2 className="mr-auto font-semibold">
                      {track.track.name || 'Track ' + (index + 1)}{' '}
                      <span className="ml-2 text-sm font-normal text-zinc-400">
                        {notes.length} notes
                      </span>
                    </h2>
                    <PickInstrument
                      value={track.instrument}
                      onChange={(instrument) => change(index, { instrument })}
                    />
                    <select
                      className="rounded bg-zinc-800 p-2"
                      aria-label={'Hand for track ' + (index + 1)}
                      value={track.hand}
                      onChange={(e) =>
                        change(index, { hand: e.target.value as TrackSetting['hand'] })
                      }
                    >
                      <option value="left">Left hand</option>
                      <option value="right">Right hand</option>
                      <option value="none">Accompaniment</option>
                    </select>
                    <label>
                      <input
                        type="checkbox"
                        checked={track.sound}
                        onChange={(e) => change(index, { sound: e.target.checked })}
                      />{' '}
                      Sound
                    </label>
                  </div>
                  <div aria-hidden className="flex h-12 items-end gap-px">
                    {bins.map((v, i) => (
                      <span
                        key={i}
                        className="flex-1 rounded-t bg-violet-400"
                        style={{ height: (100 * v) / peak + '%' }}
                      />
                    ))}
                  </div>
                </section>
              )
            })}
          </>
        )}
      </main>
    </div>
  )
}
