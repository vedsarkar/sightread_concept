import { expect, test } from 'bun:test'
import { parseMidiJsSoundfontJson } from './utils'

const header = "if (typeof(MIDI) === 'undefined') var MIDI = {};\nMIDI.Soundfont.piano = {\n"

test('parses soundfonts without a trailing comma', () => {
  const text =
    header + '  "A0": "data:audio/mp3;base64,AAA=",\n  "B0": "data:audio/mp3;base64,BBB="\n};\n'
  expect(parseMidiJsSoundfontJson(text)).toEqual({
    A0: 'data:audio/mp3;base64,AAA=',
    B0: 'data:audio/mp3;base64,BBB=',
  })
})

test('parses soundfonts with a trailing comma', () => {
  const text = header + '  "A0": "data:audio/mp3;base64,AAA=",\n};\n'
  expect(parseMidiJsSoundfontJson(text)).toEqual({ A0: 'data:audio/mp3;base64,AAA=' })
})
