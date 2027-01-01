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
import { appendBrace, staffGeometry } from './grandStaff'
import { addChord, pitchColors, staffStops, svgPaint, type Stop } from './pitchPaint'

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
  const margin = Math.max(18, Math.min(width * 0.078, (width - 620) / 2))
  const usable = width - 2 * margin
  const cols = Math.max(1, Math.floor(usable / (config.noteLabels !== 'none' ? 290 : 180)))
  const rows = Math.max(1, Math.floor(height / 334))
  const count = cols * rows
  const byBar = useMemo(() => Map.groupBy(song.notes, (n) => n.measure), [song])
  useEffect(() => {
    const root = host.current
    if (!root || !width || !height || !song.measures.length) return
    root.replaceChildren()
    const pickup = player.getCountdownTimeReference_(0)
    const header = cols > 1 ? 48 : 0
    const cell = (usable - header) / cols
    const h = Math.min(356, height / rows)
    const gap = Math.max(96, Math.min(148, h - 165))
    const bounds: { left: number; right: number; top: number; bar: SongMeasure }[] = []
    try {
      const renderer = new Renderer(root, Renderer.Backends.SVG)
      renderer.resize(width, height)
      const context = renderer.getContext()
      const svg = root.querySelector('svg')!
      if (config.coloredNotes && document.documentElement.dataset.theme === 'dark') {
        svg.setAttribute('fill', '#fffcf0')
        svg.setAttribute('stroke', '#fffcf0')
      }
      function paintGroup(group: SVGElement, paint: string) {
        for (const el of group.querySelectorAll<SVGElement>('path,rect,text,line,polygon')) {
          if (el.getAttribute('fill') !== 'none') el.style.fill = paint
          if (
            el.getAttribute('stroke') !== 'none' &&
            (el.hasAttribute('stroke') ||
              el.tagName === 'line' ||
              el.getAttribute('fill') === 'none')
          )
            el.style.stroke = paint
        }
      }
      const key = transposeKeySignature(
        config.keySignature ?? song.keySignature ?? 'C',
        config.transpose ?? 0,
      )
      const systems = new Map<number, { groups: SVGElement[]; lines: Stop[][] }>()
      song.measures.slice(page * count, (page + 1) * count).forEach((bar, index) => {
        const col = index % cols
        const w = cell + (col ? 0 : header)
        const x = margin + col * cell + (col ? header : 0),
          y = Math.floor(index / cols) * h + Math.max(8, (h - gap - 106) / 2)
        const signature =
          song.timeSignatures?.findLast((s) => s.time <= Math.max(pickup, bar.time)) ??
          song.timeSignature
        const notes = byBar.get(bar.number) ?? []
        const staves = [new Stave(x, y, w), new Stave(x, y + gap, w)]
        const staffGroups: SVGElement[] = []
        const voices = staves.map((stave, i) => {
          const clef = i === 0 ? 'treble' : 'bass'
          if (!col) stave.addClef(clef).addKeySignature(key)
          if (
            signature &&
            (bar.number === 1 ||
              (bar.time > pickup && song.timeSignatures?.some((s) => s.time === bar.time)))
          )
            stave.addTimeSignature(signature.numerator + '/' + signature.denominator)
          if (!i && !col && index + page * count > 0) stave.setMeasure(bar.number)
          if (config.coloredNotes) staffGroups.push(context.openGroup('pitch-staff'))
          stave.setContext(context).draw()
          if (config.coloredNotes) context.closeGroup()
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
        const top = staves[0].getYForLine(0)
        const bottom = staves[1].getYForLine(4)
        const space = staves[0].getYForLine(1) - top
        if (!col) appendBrace(svg, x, top, bottom, space, svg.getAttribute('fill') || '#100f0f')
        if (col === cols - 1 || bar === song.measures.at(-1)) {
          context.save()
          context.fillRect(
            x + w - (staffGeometry.bar * space) / 2,
            top,
            staffGeometry.bar * space,
            bottom - top,
          )
          context.restore()
        }
        new StaveConnector(staves[0], staves[1]).setType('singleLeft').setContext(context).draw()
        const left = Math.max(...staves.map((s) => s.getNoteStartX()))
        const right = x + w - 8
        voices.forEach((v) => Accidental.applyAccidentals([v], key))
        const beams = voices.flatMap((v) => Beam.generateBeams(v.getTickables() as StaveNote[]))
        const formatter = new Formatter()
        voices.forEach((v) => formatter.joinVoices([v]))
        formatter.format(voices, Math.max(30, right - left))
        voices.forEach((v, i) => {
          staves[i].setNoteStartX(left)
          v.draw(context, staves[i])
        })
        const stopsFor = (tick: StaveNote): Stop[] =>
          tick.getKeys().map((k, i) => [tick.getYs()[i], pitchColors[k[0].toUpperCase()]])
        if (config.coloredNotes)
          voices.forEach((voice, i) => {
            const id = Math.floor(index / cols) * 2 + i
            const system = systems.get(id) ?? { groups: [], lines: staffStops() }
            systems.set(id, system)
            system.groups.push(staffGroups[i])
            for (const tick of voice.getTickables() as StaveNote[]) {
              if (tick.isRest()) continue
              const chord = stopsFor(tick)
              addChord(
                system.lines,
                tick.getAbsoluteX(),
                chord.sort((a, b) => a[0] - b[0]).map((c) => c[1]),
              )
              const group = tick.getSVGElement()
              if (group) paintGroup(group, svgPaint(svg, chord, true))
            }
          })
        beams.forEach((b) => {
          const group = config.coloredNotes ? context.openGroup('pitch-beam') : null
          b.setContext(context).draw()
          if (group) {
            context.closeGroup()
            const stops = b
              .getNotes()
              .filter((n) => !n.isRest())
              .map<Stop>((n) => {
                const chord = stopsFor(n as StaveNote).sort((a, b) => a[0] - b[0])
                return [n.getStemX(), chord[b.getStemDirection() > 0 ? 0 : chord.length - 1][1]]
              })
            if (stops.length) paintGroup(group, svgPaint(svg, stops))
          }
        })
        bounds.push({
          left: voices[0].getTickables()[0]?.getAbsoluteX() ?? left,
          right,
          top: y,
          bar,
        })
      })
      for (const { groups, lines } of systems.values()) {
        if (!lines[0].length) continue
        const paints = lines.map((line) => svgPaint(svg, line))
        for (const group of groups) {
          group.querySelectorAll<SVGPathElement>('.vf-stave > path').forEach((path, i) => {
            path.style.stroke = paints[i % 5]
          })
        }
      }
      for (const path of svg.querySelectorAll<SVGPathElement>('.vf-stave > path')) {
        path.style.strokeLinecap = 'round'
        path.style.strokeWidth = String(staffGeometry.line * 10)
        if (!path.style.stroke) path.style.stroke = '#686762'
        else path.style.strokeOpacity = '0.65'
      }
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
      if (x < margin || x >= width - margin || y >= rows * h) return
      const position =
        bounds[Math.floor(y / h) * cols + Math.max(0, Math.floor((x - margin - header) / cell))]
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
        marker.current.style.height = gap + 64 + 'px'
        marker.current.style.transform =
          'translate(' +
          (box.left - 8 + ratio * (box.right - box.left)) +
          'px,' +
          (box.top + 28) +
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
      className="absolute inset-0 overflow-hidden bg-[var(--paper)] text-black"
      aria-label="Score"
    >
      <div
        className={config.coloredNotes ? 'cursor-crosshair' : 'cursor-crosshair dark:invert'}
        ref={host}
      />
      {height >= 280 && song.measures.length > count && (
        <div className="absolute right-4 bottom-1 flex gap-3 rounded-md bg-[var(--paper)] px-2 text-sm text-[var(--ink)]">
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
          className="pointer-events-none absolute top-0 left-0 w-7 rounded-sm bg-violet-900/25"
        />
      )}
    </div>
  )
}
