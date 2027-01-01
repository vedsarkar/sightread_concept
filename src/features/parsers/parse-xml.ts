import { Midi } from '@tonejs/midi'
import { getKeySignatureFromMidi } from '../theory/key-signature'
import parseMidi from './parse-midi'

// Expand ordinary repeats before calculating ticks, separately for each part.
function unfold(part: Element) {
  const original = Array.from(part.children)
  const measures: Element[] = []
  let start = 0
  for (const [index, measure] of original.entries()) {
    if (measure.querySelector('repeat[direction="forward"]')) start = index
    measures.push(measure)
    const back = measure.querySelector('repeat[direction="backward"]')
    if (back) {
      const times = Math.max(1, Math.min(8, Number(back.getAttribute('times') ?? 2)))
      for (let n = 1; n < times; n++) {
        for (const next of original.slice(start, index + 1)) {
          if (!next.querySelector('ending[number="1"]')) measures.push(next)
        }
      }
      start = index + 1
    }
  }
  return measures
}

// Work in ticks so moving between voices never accumulates wall-clock rounding errors.
export default function parseMusicXml(text: string) {
  const doc = new DOMParser().parseFromString(text, 'application/xml')
  if (doc.documentElement.localName !== 'score-partwise')
    throw Error('Expected a partwise MusicXML score')
  const midi = new Midi()
  const { header } = midi
  const pitches: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }
  const tempo = new Map([[0, 120]])
  const meter = new Map<number, number[]>([[0, [4, 4]]])
  const starts: number[] = []
  const parts = Array.from(doc.querySelectorAll('score-partwise > part'))
  const fifths = doc.querySelector('key fifths')?.textContent
  for (const [partIndex, part] of parts.entries()) {
    let divisions = 1,
      cursor = 0,
      lastOnset = 0
    const tracks = new Map<number, ReturnType<Midi['addTrack']>>()
    const ties = new Map<string, { ticks: number; durationTicks: number }>()
    for (const [index, measure] of unfold(part).entries()) {
      starts[index] ??= cursor
      cursor = starts[index]
      let end = cursor
      for (const el of Array.from(measure.children)) {
        const value = (selector: string, fallback = 0) =>
          Number(el.querySelector(selector)?.textContent ?? fallback)
        if (el.localName === 'attributes') {
          divisions = value('divisions', divisions)
          if (!(divisions > 0)) throw Error('Invalid MusicXML divisions')
          const beats = value('time beats'),
            unit = value('time beat-type')
          if (
            Number.isInteger(beats) &&
            beats > 0 &&
            beats <= 64 &&
            [1, 2, 4, 8, 16, 32, 64].includes(unit)
          )
            meter.set(cursor, [beats, unit])
          continue
        }
        const bpm = Number(
          el.getAttribute('tempo') ??
            el.querySelector('sound')?.getAttribute('tempo') ??
            value('per-minute'),
        )
        if (bpm > 0 && bpm <= 1000) tempo.set(cursor, bpm)
        const length = Math.round((value('duration') * header.ppq) / divisions)
        if (!Number.isFinite(length) || length < 0 || length > header.ppq * 256)
          throw Error('Invalid MusicXML duration')
        if (el.localName === 'backup') cursor = Math.max(starts[index], cursor - length)
        if (el.localName === 'forward') cursor += length
        if (el.localName === 'note' && length) {
          if (!el.querySelector('chord')) {
            lastOnset = cursor
            cursor += length
          }
          end = Math.max(end, lastOnset + length)
          const step = el.querySelector('pitch step')?.textContent?.trim()
          if (!step) continue
          const pitch = pitches[step] + 12 * (1 + value('octave')) + Math.round(value('alter'))
          if (!Number.isInteger(pitch) || pitch < 0 || pitch > 127)
            throw Error('Invalid MusicXML pitch')
          const staff = value('staff', 1)
          let track = tracks.get(staff)
          if (!track) {
            track = midi.addTrack()
            track.name = staff === 2 || partIndex === 1 ? 'left' : 'right'
            tracks.set(staff, track)
          }
          const key = [staff, value('voice'), pitch].join('/')
          const prior = ties.get(key)
          const continues = el.querySelector('tie[type="start"]')
          if (prior && el.querySelector('tie[type="stop"]')) {
            prior.durationTicks = lastOnset + length - prior.ticks
            if (!continues) ties.delete(key)
          } else {
            track.addNote({ midi: pitch, ticks: lastOnset, durationTicks: length, velocity: 0.75 })
            if (continues)
              ties.set(key, track.notes.findLast((n) => n.ticks === lastOnset && n.midi === pitch)!)
          }
        }
        end = Math.max(cursor, end)
      }
      cursor = end
      if (cursor > header.ppq * 100000) throw Error('Score exceeds playback limit')
    }
  }
  header.tempos = Array.from(tempo, ([ticks, bpm]) => ({ ticks, bpm }))
  header.timeSignatures = Array.from(meter, ([ticks, timeSignature]) => ({ ticks, timeSignature }))
  header.update()
  const song = parseMidi(midi.toArray())
  if (!song.notes.length) throw Error('No pitched notes in score')
  if (fifths != null) song.keySignature = getKeySignatureFromMidi(Number(fifths), 0)
  return song
}
