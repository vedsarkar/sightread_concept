import type { Hand, HandSettings, Song, SongNote } from '@/types'

export type Side = 'right' | 'left'
export type Attack = {
  beat: number
  length: number
  notes: SongNote[]
  continuing: boolean
  lowerVoice?: boolean
}
export type HeroBar = {
  start: number
  end: number
  right: Attack[][]
  left: Attack[][]
}
export type HeroScore = {
  bars: HeroBar[]
  sides: Side[]
  quarter: (time: number) => number
  spacing: number
}

// Durations are measured in quarter notes, independent of playback speed.
const values = [4, 3, 2, 1.5, 1, 0.75, 0.5, 0.375, 0.25, 0.1875, 0.125]
export function writtenDuration(length: number) {
  return values.reduce((best, value) =>
    Math.abs(length - value) < Math.abs(length - best) ? value : best,
  )
}

function groupBeams(events: Attack[], start: number, compound: boolean) {
  const groups: Attack[][] = []
  for (const event of events) {
    const last = groups.at(-1)
    const previous = last?.at(-1)
    const span = compound ? 1.5 : 2
    const block = (beat: number) => Math.floor((beat - start + 0.001) / span)
    if (
      last &&
      previous &&
      event.notes.length &&
      previous.notes.length &&
      event.length < 1 &&
      previous.length < 1 &&
      block(event.beat) === block(previous.beat) &&
      event.beat - previous.beat <= previous.length + 0.04
    )
      last.push(event)
    else groups.push([event])
  }
  return groups
}

function voice(
  notes: SongNote[],
  quarter: (t: number) => number,
  start: number,
  end: number,
  compound: boolean,
) {
  const chords = new Map<number, SongNote[]>()
  for (const note of notes) {
    const beat = Math.max(start, Math.round(quarter(note.time) * 24) / 24)
    const group = chords.get(beat) ?? []
    group.push(note)
    chords.set(beat, group)
  }
  const attacks = [...chords.keys()].sort((a, b) => a - b)
  const events: Attack[] = []
  let cursor = start
  function rests(until: number) {
    while (until - cursor >= 0.24) {
      const length = values.find((v) => v <= until - cursor + 0.01) ?? 0.125
      events.push({ beat: cursor, length, notes: [], continuing: false })
      cursor += length
    }
  }
  if (!attacks.length) return [[{ beat: start, length: 4, notes: [], continuing: false }]]
  for (const [i, beat] of attacks.entries()) {
    rests(beat)
    const chord = chords.get(beat)!
    const limit = (attacks[i + 1] ?? end) - beat
    const held = Math.max(...chord.map((n) => quarter(n.time + n.duration) - beat))
    // Close short articulation gaps without converting deliberate rests into sustain.
    // Keep an overlapping sustained bass or melody separate from later attacks.
    const overlap = held > limit + 0.25 && i + 1 < attacks.length
    const length = writtenDuration(
      overlap ? Math.min(end - beat, held) : held >= limit * 0.78 ? limit : held,
    )
    const next = chords.get(attacks[i + 1])
    if (overlap && next) {
      const low =
        Math.min(...chord.map((n) => n.midiNote)) < Math.min(...next.map((n) => n.midiNote))
      events.push({
        beat,
        length,
        notes: chord,
        continuing: chord.every((n) => quarter(n.time) < start - 0.015),
        lowerVoice: low,
      })
      cursor = Math.max(cursor, beat + length)
      continue
    }
    events.push({
      beat,
      length,
      notes: chord,
      continuing: chord.every((n) => quarter(n.time) < start - 0.015),
    })
    cursor = Math.max(cursor, beat + length)
  }
  rests(end)
  return groupBeams(events, start, compound)
}

export function buildHeroScore(song: Song, hands: HandSettings, hand: Hand): HeroScore {
  const quarter = (time: number) => song.secondsToTicks(Math.max(0, time)) / song.ppq
  const bars: HeroBar[] = song.measures.map((m) => ({
    start: quarter(m.time),
    end: quarter(m.time + m.duration),
    right: [],
    left: [],
  }))
  const parts = bars.map((): Record<Side, SongNote[]> => ({ left: [], right: [] }))
  const used = new Set<Side>()
  const indexes = new Map(song.measures.map((bar, index) => [bar.number, index]))
  for (const note of song.notes) {
    const side = hands[note.track]?.hand
    if ((side !== 'left' && side !== 'right') || (hand !== 'both' && side !== hand)) continue
    const index = indexes.get(note.measure)
    if (index == null) continue
    used.add(side)
    const until = quarter(note.time + note.duration)
    for (let i = index; i < bars.length && (i === index || bars[i].start < until - 0.03); i++)
      parts[i][side].push(note)
  }
  const sides = (['right', 'left'] as const).filter((side) => used.has(side))
  if (!sides.length) sides.push(hand === 'left' ? 'left' : 'right')
  bars.forEach((bar, i) => {
    const meter =
      song.timeSignatures?.findLast((t) => t.time <= song.measures[i].time) ?? song.timeSignature
    for (const side of sides)
      bar[side] = voice(
        parts[i][side],
        quarter,
        bar.start,
        bar.end,
        meter?.denominator === 8 && meter.numerator % 3 === 0,
      )
  })
  const tempo = song.bpms[0]?.bpm || 120
  return { bars, sides, quarter, spacing: Math.min(94, Math.max(70, 9400 / tempo)) }
}
