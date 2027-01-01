import { useSize } from '@/hooks'
import type { Song, SongConfig, SongMeasure, SongNote } from '@/types'
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  Accidental,
  Annotation,
  Beam,
  Dot,
  Formatter,
  Renderer,
  Stave,
  StaveConnector,
  StaveNote,
  Voice,
} from 'vexflow'
import { usePlayer } from '../player'
import { transposeKeySignature } from '../theory'

const pitches = ['c', 'c#', 'd', 'd#', 'e', 'f', 'f#', 'g', 'g#', 'a', 'a#', 'b']
const lengths = [16, 12, 8, 6, 4, 3, 2, 1]

// Quantize each hand separately. Chord attacks share one stem and common duration.
function notation(
  song: Song,
  bar: SongMeasure,
  notes: SongNote[],
  clef: 'treble' | 'bass',
  config: SongConfig,
) {
  const start = song.secondsToTicks(bar.time)
  const grid = (time: number) => Math.round(((song.secondsToTicks(time) - start) * 4) / song.ppq)
  const size = Math.max(1, Math.min(128, grid(bar.time + bar.duration)))
  const groups = new Map<number, SongNote[]>()
  for (const note of notes) {
    const slot = Math.max(0, Math.min(size - 1, grid(note.time)))
    groups.set(slot, [...(groups.get(slot) ?? []), note])
  }
  const ticks: StaveNote[] = []
  const attacks = [...groups.keys()].sort((a, b) => a - b)

  let cursor = 0
  while (cursor < size) {
    const chord = groups.get(cursor)
    const next = attacks.find((t) => t > cursor) ?? size
    const limit = chord
      ? Math.max(1, Math.min(next, grid(chord[0].time + chord[0].duration)) - cursor)
      : next - cursor
    const units = lengths.find((l) => l <= limit)!
    const dotted = [3, 6, 12].includes(units)
    const duration = String(16 / (dotted ? units / 1.5 : units))
    const keys = chord
      ? [...new Set(chord.map((n) => n.midiNote + config.transpose))]
          .sort((a, b) => a - b)
          .map((n) => pitches[((n % 12) + 12) % 12] + '/' + (Math.floor(n / 12) - 1))
      : [clef === 'bass' ? 'd/3' : 'b/4']
    const tick = new StaveNote({
      keys,
      clef,
      duration: duration + (dotted ? 'd' : '') + (chord ? '' : 'r'),
      auto_stem: true,
    })
    if (dotted) Dot.buildAndAttach([tick], { all: true })
    if (chord) {
      if (config.noteLabels !== 'none') {
        const names = keys.map((k) => {
          const name = k.split('/')[0]
          return config.noteLabels === 'fixed-do'
            ? ['Do', 'Re', 'Mi', 'Fa', 'Sol', 'La', 'Si']['cdefgab'.indexOf(name[0])] +
                name.slice(1)
            : name.toUpperCase()
        })
        tick.addModifier(
          new Annotation(names.join(' '))
            .setFont('Arial', 10)
            .setVerticalJustification(clef === 'bass' ? 'bottom' : 'top'),
          0,
        )
      }
      if (config.coloredNotes)
        tick.setStyle({
          fillStyle: clef === 'bass' ? '#0369a1' : '#6d28d9',
          strokeStyle: '#4338ca',
        })
    }
    ticks.push(tick)
    cursor += units
  }
  return new Voice({ num_beats: size, beat_value: 16 }).setStrict(false).addTickables(ticks)
}

export default function Score({ song, config }: { song: Song; config: SongConfig }) {
  const player = usePlayer()
  const { width, height, measureRef } = useSize()
  const host = useRef<HTMLDivElement>(null)
  const marker = useRef<HTMLDivElement>(null)
  const [page, setPage] = useState(0)
  const [failed, setFailed] = useState(false)
  const cols = Math.max(1, Math.floor(width / 320))
  const rows = Math.max(1, Math.floor(height / 240))
  const count = cols * rows
  const byBar = useMemo(() => Map.groupBy(song.notes, (n) => n.measure), [song])
  useEffect(() => {
    const root = host.current
    if (!root || !width || !height || !song.measures.length) return
    root.replaceChildren()
    const w = width / cols
    const h = Math.min(305, height / rows)
    const bounds: { left: number; right: number; top: number; bar: SongMeasure }[] = []
    try {
      const renderer = new Renderer(root, Renderer.Backends.SVG)
      renderer.resize(width, height)
      const context = renderer.getContext()
      const key = transposeKeySignature(
        config.keySignature ?? song.keySignature ?? 'C',
        config.transpose ?? 0,
      )
      song.measures.slice(page * count, (page + 1) * count).forEach((bar, index) => {
        const col = index % cols
        const x = col * w + 12,
          y = Math.floor(index / cols) * h + 12
        const signature =
          song.timeSignatures?.findLast((s) => s.time <= bar.time) ?? song.timeSignature
        const notes = byBar.get(bar.number) ?? []
        const staves = [new Stave(x, y, w - 24), new Stave(x, y + 102, w - 24)]
        const voices = staves.map((stave, i) => {
          const clef = i === 0 ? 'treble' : 'bass'
          if (!col) stave.addClef(clef).addKeySignature(key)
          if (
            signature &&
            (bar.number === 1 || song.timeSignatures?.some((s) => s.time === bar.time))
          )
            stave.addTimeSignature(signature.numerator + '/' + signature.denominator)
          if (!i) stave.setMeasure(bar.number)
          stave.setContext(context).draw()
          return notation(
            song,
            bar,
            notes.filter((n) => {
              const hand = config.tracks[n.track]?.hand
              const bass =
                Object.keys(song.tracks).length === 1 || !hand || hand === 'none'
                  ? n.midiNote < 60
                  : hand === 'left'
              return bass === (i === 1)
            }),
            clef,
            config,
          )
        })
        new StaveConnector(staves[0], staves[1]).setType('singleLeft').setContext(context).draw()
        const left = Math.max(...staves.map((s) => s.getNoteStartX()))
        const right = x + w - 34
        voices.forEach((v) => Accidental.applyAccidentals([v], key))
        const beams = voices.flatMap((v) => Beam.generateBeams(v.getTickables() as StaveNote[]))
        const formatter = new Formatter()
        voices.forEach((v) => formatter.joinVoices([v]))
        formatter.format(voices, Math.max(30, right - left))
        voices.forEach((v, i) => {
          staves[i].setNoteStartX(left)
          v.draw(context, staves[i])
        })
        beams.forEach((b) => b.setContext(context).draw())
        bounds.push({ left, right, top: y, bar })
      })
      setFailed(false)
    } catch (error) {
      console.warn('Score engraving failed', error)
      setFailed(true)
      return
    }
    function seek(e: MouseEvent) {
      if (height < 280) return
      const rect = root!.getBoundingClientRect()
      const x = e.clientX - rect.left,
        y = e.clientY - rect.top
      const position = bounds[Math.floor(y / h) * cols + Math.floor(x / w)]
      if (position)
        player.seek(
          Math.min(
            song.duration,
            position.bar.time +
              position.bar.duration *
                Math.max(0, Math.min(1, (x - position.left) / (position.right - position.left))),
          ),
        )
    }
    let frame: number
    function update() {
      const time = player.getTime()
      const index = Math.max(
        0,
        song.measures.findLastIndex((m) => m.time <= time),
      )
      const current = Math.floor(index / count)
      if (current !== page) setPage(current)
      const box = bounds[index % count]
      if (box && marker.current) {
        const ratio = Math.min(1, Math.max(0, (time - box.bar.time) / box.bar.duration))
        marker.current.style.transform =
          'translate(' +
          (box.left + ratio * (box.right - box.left)) +
          'px,' +
          (box.top + 16) +
          'px)'
      }
      frame = requestAnimationFrame(update)
    }
    root.addEventListener('click', seek)
    update()
    return () => {
      root.removeEventListener('click', seek)
      cancelAnimationFrame(frame)
    }
  }, [width, height, cols, rows, count, page, song, byBar, config, player])
  return (
    <div
      ref={measureRef}
      className="absolute inset-0 overflow-hidden bg-white text-black"
      aria-label="Score"
    >
      <div className={height >= 280 ? 'cursor-crosshair' : ''} ref={host} />
      {height >= 280 && song.measures.length > count && (
        <div className="absolute right-4 bottom-1 flex gap-3 rounded-md bg-white/90 px-2 text-sm text-zinc-700">
          <button
            aria-label="Previous page"
            disabled={!page}
            className="disabled:opacity-30"
            onClick={() => player.seek(song.measures[(page - 1) * count].time)}
          >
            ←
          </button>
          <span>
            {page + 1} / {Math.ceil(song.measures.length / count)}
          </span>
          <button
            aria-label="Next page"
            disabled={(page + 1) * count >= song.measures.length}
            className="disabled:opacity-30"
            onClick={() => player.seek(song.measures[(page + 1) * count].time)}
          >
            →
          </button>
        </div>
      )}
      {failed ? (
        <p className="absolute inset-0 bg-white p-6">
          Could not engrave this measure. Switch to Sheet Hero or Piano roll.
        </p>
      ) : (
        <div
          ref={marker}
          className="pointer-events-none absolute top-0 left-0 h-48 w-0.5 bg-violet-500"
        />
      )}
    </div>
  )
}
