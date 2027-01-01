import { expect, test } from 'bun:test'
import { buildHeroScore, writtenDuration } from '../src/features/SongVisualization/heroRhythm'
import { inferKey } from '../src/features/theory'
import type { Song, SongNote } from '../src/types'

const hands = { 0: { hand: 'right' }, 1: { hand: 'left' } } as const
function attack(time: number, duration: number, track = 0, midiNote = 60): SongNote {
  return { type: 'note', track, midiNote, time, duration, measure: 1 + Math.floor(time / 4) }
}
function fixture(notes: SongNote[]): Song {
  return {
    notes,
    items: notes,
    duration: 8,
    tracks: {},
    measures: [0, 4].map((time, i) => ({ type: 'measure', time, number: i + 1, duration: 4 })),
    bpms: [{ bpm: 60, time: 0 }],
    ppq: 480,
    secondsToTicks: (t) => t * 480,
    ticksToSeconds: (t) => t / 480,
    timeSignature: { numerator: 4, denominator: 4 },
  }
}
test('Sheet Hero groups chords, keeps rhythms and suppresses the unused bass staff', () => {
  const chart = buildHeroScore(
    fixture([
      attack(0, 1.98),
      attack(0, 2, 0, 64),
      ...Array.from({ length: 4 }, (_, i) => attack(2 + i * 0.5, 0.48)),
    ]),
    hands,
    'both',
  )
  expect(chart.sides).toEqual(['right'])
  const groups = chart.bars[0].right
  expect(groups.map((g) => g.length)).toEqual([1, 4])
  expect(groups[0][0].length).toBe(2)
  expect(groups[0][0].notes.length).toBe(2)
  expect(writtenDuration(1.49)).toBe(1.5)
  expect(writtenDuration(0.247)).toBe(0.25)
})
test('Sheet Hero keeps sustained voices, rests and ties across bars during hand selection', () => {
  const song = fixture([attack(0, 3, 1, 40), attack(1, 2, 1, 48), attack(2, 3)])
  const chart = buildHeroScore(song, hands, 'both')
  expect(chart.sides).toEqual(['right', 'left'])
  expect(chart.bars[0].left[0][0].length).toBe(3)
  expect(chart.bars[0].right[0][0].notes).toHaveLength(0)
  expect(chart.bars[1].right[0][0].continuing).toBe(true)
  expect(chart.bars[1].right[0][0].length).toBe(1)
  expect(buildHeroScore(song, hands, 'left').sides).toEqual(['left'])
})
test('Missing key inference prefers simple diatonic spellings and skips sparse data', () => {
  expect(
    inferKey([62, 64, 66, 67, 69, 71, 73].map((midiNote) => ({ midiNote, duration: 1 }))),
  ).toBe('D')
  expect(inferKey([attack(0, 1)])).toBeUndefined()
})

test('fast passages keep two noteheads of space per sixteenth', () => {
  const song = fixture([attack(0, 0.25), attack(0.25, 0.25)])
  song.bpms[0].bpm = 160
  expect(buildHeroScore(song, hands, 'both').spacing / 4).toBeGreaterThanOrEqual(44)
})

test('dark notation has AA contrast against gray paper', async () => {
  const { darkPaper, darkPitches } = await import('../src/features/SongVisualization/pitchPaint')
  function luminance(hex: string) {
    return [0.2126, 0.7152, 0.0722].reduce((sum, weight, i) => {
      const c = parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16) / 255
      return sum + weight * (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
    }, 0)
  }
  const contrast = (a: string, b: string) => {
    const x = luminance(a) + 0.05,
      y = luminance(b) + 0.05
    return Math.max(x, y) / Math.min(x, y)
  }
  expect(contrast(darkPaper, '#000000')).toBeGreaterThanOrEqual(4.5)
  for (const pitch of Object.values(darkPitches)) {
    expect(contrast(darkPaper, pitch)).toBeGreaterThanOrEqual(3)
    expect(contrast('#100f0f', pitch)).toBeGreaterThanOrEqual(4.5)
  }
})
