import {
  decodeEventDocument,
  type Rational,
  type ScoreBlock,
} from '@sightread/lilypond-eventdocument'
import { compile } from '@sightread/lilypond-wasm'

const divisions = 960
const ratio = (r: Rational) => r.numerator / r.denominator
const ticks = (r: Rational) => Math.round(ratio(r) * divisions * 4)
const escape = (s: string) =>
  s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')

export async function convertLilypond(
  source: string,
  signal: AbortSignal,
  project?: { files: Record<string, string>; filename: string },
) {
  const result = await compile(source, { signal, ...project })
  const bytes = Object.entries(result.files).find(([name]) => name.endsWith('.events.json'))?.[1]
  if (!bytes) throw Error('No score found in the source.')
  const document = decodeEventDocument(new TextDecoder().decode(bytes))
  const scores = document.scores.filter((score) =>
    score.events.some((e) => e.kind === 'note' && e.pitch),
  )
  if (!scores.length) throw Error('No pitched notes found.')
  return scores.map(toMusicXml)
}

function toMusicXml(score: ScoreBlock) {
  const steps = score.events.filter((e) => e.kind === 'step')
  const notes = score.events
    .filter((e) => e.kind === 'note')
    .flatMap((e) => {
      if (!e.pitch || !e.duration || e.moment.grace.numerator) return []
      const { octave, step, alteration } = e.pitch
      const duration = Math.round(
        4 *
          divisions *
          2 ** -e.duration.log *
          (2 - 2 ** -e.duration.dots) *
          ratio(e.duration.scale),
      )
      return [
        {
          time: ticks(e.moment.main),
          voice: e.voice,
          staff: e.staff,
          duration,
          pitch:
            '<pitch><step>' +
            'CDEFGAB'[step] +
            '</step><alter>' +
            2 * ratio(alteration) +
            '</alter><octave>' +
            (octave + 4) +
            '</octave></pitch>',
        },
      ]
    })
    .sort((a, b) => a.time - b.time)
  const staffIds = [...new Set(notes.map((n) => n.staff))].sort((a, b) => a - b)
  const voices = [...new Set(notes.map((n) => n.voice))]
  const initial = notes[0]?.time ?? 0
  const bars = new Map<number, { numerator: number; denominator: number }>()
  let meter = { numerator: 4, denominator: 4 }
  for (const step of steps) {
    meter = step.time ?? meter
    bars.set(ticks(step.moment.main), meter)
  }
  if (!steps.length || initial < ticks(steps[0].moment.main))
    bars.set(Math.min(0, initial), { numerator: 4, denominator: 4 })
  const starts = [...bars.keys()].sort((a, b) => a - b)
  const end = notes.reduce((n, e) => Math.max(n, e.time + e.duration), 0)
  const tempo = score.events.find((e) => e.kind === 'tempo')
  const measures: string[] = []
  let pos = 0
  for (const [index, start] of starts.entries()) {
    if (start >= end) break
    const limit = Math.min(end, starts[index + 1] ?? end)
    const { numerator, denominator } = bars.get(start)!
    const attrs =
      '<divisions>' +
      divisions +
      '</divisions><time><beats>' +
      numerator +
      '</beats><beat-type>' +
      denominator +
      '</beat-type></time><staves>' +
      staffIds.length +
      '</staves>'
    const clefs = staffIds
      .map((id, i) => {
        const bass = score.events.some(
          (e) => e.kind === 'clef' && e.staff === id && e.glyph === 'clefs.F',
        )
        return (
          '<clef number="' +
          (i + 1) +
          '"><sign>' +
          (bass ? 'F' : 'G') +
          '</sign><line>' +
          (bass ? 4 : 2) +
          '</line></clef>'
        )
      })
      .join('')
    let xml =
      '<measure number="' +
      (index + 1) +
      '"><attributes>' +
      attrs +
      (index === 0 ? clefs : '') +
      '</attributes>'
    if (index === 0 && tempo)
      xml += '<direction><sound tempo="' + ratio(tempo.wholesPerMinute) * 4 + '"/></direction>'
    let cursor = start
    const move = (to: number) => {
      if (to === cursor) return
      const tag = to > cursor ? 'forward' : 'backup'
      xml += '<' + tag + '><duration>' + Math.abs(to - cursor) + '</duration></' + tag + '>'
      cursor = to
    }
    const first = pos
    while (pos < notes.length && notes[pos].time < limit) pos++
    for (const [voice, events] of Map.groupBy(notes.slice(first, pos), (n) => n.voice)) {
      let previous: number | undefined
      for (const n of events) {
        const chord = n.time === previous
        if (!chord) move(n.time)
        xml +=
          '<note>' +
          (chord ? '<chord/>' : '') +
          n.pitch +
          '<duration>' +
          n.duration +
          '</duration><voice>' +
          (voices.indexOf(voice) + 1) +
          '</voice><staff>' +
          (staffIds.indexOf(n.staff) + 1) +
          '</staff></note>'
        previous = n.time
        if (!chord) cursor += n.duration
      }
    }
    move(limit)
    measures.push(xml + '</measure>')
  }
  return (
    '<?xml version="1.0" encoding="UTF-8"?><score-partwise version="4.0"><work><work-title>' +
    escape(score.header.title ?? 'Score') +
    '</work-title></work><part-list><score-part id="P1"><part-name>Piano</part-name></score-part></part-list><part id="P1">' +
    measures.join('') +
    '</part></score-partwise>'
  )
}
