import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Midi } from '@tonejs/midi'
import { PerformanceState, record } from '../src/features/midi/performance.ts'

test('pedal sustains released keys but preserves physical note-off and CC64 in MIDI', () => {
  const state = new PerformanceState()
  const stop = record(state)
  state.press(60, 80)
  state.setSustainPedal(64)
  state.release(60)
  assert(state.pressedNotes.has(60))
  state.setSustainPedal(63)
  assert(!state.pressedNotes.has(60))
  const track = new Midi(stop()!).tracks[0]
  assert.equal(track.notes.length, 1)
  assert.equal(Math.round(track.notes[0].velocity * 127), 80)
  assert.deepEqual(
    track.controlChanges[64].map((cc) => Math.round(cc.value * 127)),
    [64, 63],
  )
})
test('disconnect only silences keys owned exclusively by that input', () => {
  const state = new PerformanceState()
  state.press(60, 80, 'a')
  state.press(60, 90, 'b')
  state.setSustainPedal(127, 'b')
  state.release(60, 'b')
  state.resetInput('b')
  assert(state.pressedNotes.has(60))
  state.resetInput('a')
  assert.equal(state.pressedNotes.size, 0)
})
test('overlapping devices retain separate tracks and stopping closes held notes', () => {
  const state = new PerformanceState()
  const stop = record(state)
  state.press(60, 80, 'a')
  state.press(60, 90, 'b')
  state.release(60, 'a')
  const tracks = new Midi(stop()!).tracks
  assert.deepEqual(
    tracks.map((t) => t.channel),
    [0, 1],
  )
  assert(tracks.every((t) => t.notes.length === 1 && t.notes[0].duration > 0))
})
test('empty recording detaches its listener', () => {
  const state = new PerformanceState()
  const stop = record(state)
  assert.equal(stop(), null)
  state.press(61, 100)
  assert.equal(stop(), null)
})
