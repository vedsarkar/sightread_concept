import { expect, test } from 'bun:test'
import { strToU8, zipSync } from 'fflate'
import { JSDOM } from 'jsdom'
import { parseSignal } from '../src/features/jam/protocol'
import { parseFile } from '../src/features/parsers/file'
import { scoreBar } from '../src/features/player/practice'

const xml = `<score-partwise><part id="P1"><measure number="1">
<attributes><divisions>2</divisions><time><beats>4</beats><beat-type>4</beat-type></time></attributes>
<direction><sound tempo="60"/></direction>
<note><pitch><step>C</step><octave>4</octave></pitch><duration>2</duration><staff>1</staff><tie type="start"/></note>
<note><chord/><pitch><step>E</step><octave>4</octave></pitch><duration>2</duration><staff>1</staff></note>
<note><pitch><step>C</step><octave>4</octave></pitch><duration>2</duration><staff>1</staff><tie type="stop"/></note>
<backup><duration>4</duration></backup>
<note><pitch><step>C</step><octave>3</octave></pitch><duration>4</duration><staff>2</staff></note>
</measure></part></score-partwise>`

test('MusicXML and MXL preserve stacked notes, ties, staves and tempo', async () => {
  const original = globalThis.DOMParser
  const window = new JSDOM().window
  globalThis.DOMParser = window.DOMParser
  try {
    const archive = zipSync({
      'META-INF/container.xml': strToU8(
        '<container><rootfiles><rootfile full-path="part.musicxml"/></rootfiles></container>',
      ),
      'part.musicxml': strToU8(xml),
    })
    for (const file of [
      new File([xml], 'part.xml'),
      new File([Uint8Array.from(archive)], 'part.mxl'),
    ]) {
      const song = await parseFile(file)
      expect(song.notes).toHaveLength(3)
      expect(song.duration).toBeCloseTo(2)
      expect(song.notes.every((n) => n.time === 0)).toBe(true)
      expect(Object.keys(song.tracks)).toHaveLength(2)
      expect(song.secondsToTicks(1)).toEqual(song.ppq)
      expect(scoreBar(1, song.notes, new Set(song.notes.slice(0, 2)), 1, true).accuracy).toBe(50)
    }
    const repeat = xml.replace(
      '</measure>',
      '<barline><repeat direction="backward"/></barline></measure>',
    )
    const repeated = await parseFile(new File([repeat], 'repeat.xml'))
    expect(repeated.notes.length).toBe(6)
    expect(repeated.duration).toBeCloseTo(4)
    await expect(parseFile(new File(['<broken>'], 'broken.xml'))).rejects.toThrow()
  } finally {
    globalThis.DOMParser = original
    window.close()
  }
})
test('Jam serializes only playable events without local device information', () => {
  expect(parseSignal({ type: 'down', note: 65, velocity: 80, input: 'private' })).toEqual({
    type: 'down',
    note: 65,
    velocity: 80,
  })
  expect(parseSignal({ type: 'down', note: 128, velocity: 50 })).toBeNull()
  expect(parseSignal({ type: 'up', note: 3.5 })).toBeNull()
  expect(parseSignal({ type: 'sustain', value: -5 })).toBeNull()
  expect(parseSignal({ type: 'sustain', value: 127 })).toEqual({ type: 'sustain', value: 127 })
  expect(parseSignal({ type: 'other' })).toBeNull()
})
