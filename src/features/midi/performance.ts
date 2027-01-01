import * as tone from '@tonejs/midi'
import type { MidiStateEvent } from '../../types'

export type PhysicalEvent = (MidiStateEvent | { type: 'sustain'; value: number; time: number }) & {
  input: string
}

export class PerformanceState {
  private inputs = new Map<string, { held: Set<number>; sounding: Set<number>; pedal: boolean }>()
  private observers = new Set<(event: PhysicalEvent) => void>()
  readonly pressedNotes = new Map<number, { time: number; vel: number }>()
  private listeners = new Set<(event: MidiStateEvent) => void>()

  subscribe(fn: (event: MidiStateEvent) => void) {
    this.listeners.add(fn)
  }
  unsubscribe(fn: (event: MidiStateEvent) => void) {
    this.listeners.delete(fn)
  }
  subscribePhysical(fn: (event: PhysicalEvent) => void) {
    this.observers.add(fn)
    return () => {
      this.observers.delete(fn)
    }
  }

  press(note: number, velocity: number, input = 'local') {
    this.handle({ type: 'down', note, velocity, input, time: Date.now() })
  }
  release(note: number, input = 'local') {
    this.handle({ type: 'up', note, input, time: Date.now() })
  }
  setSustainPedal(value: number, input = 'local') {
    this.handle({ type: 'sustain', value, input, time: Date.now() })
  }
  resetInput(input: string) {
    const state = this.inputs.get(input)
    if (!state) return
    for (const note of state.held) this.release(note, input)
    if (state.pedal) this.setSustainPedal(0, input)
    this.inputs.delete(input)
  }
  private handle(event: PhysicalEvent) {
    const { input, time } = event
    let state = this.inputs.get(input)
    if (!state) {
      state = { held: new Set(), sounding: new Set(), pedal: false }
      this.inputs.set(input, state)
    }
    this.observers.forEach((fn) => fn(event))
    if (event.type === 'down') {
      state.held.add(event.note)
      state.sounding.add(event.note)
      this.pressedNotes.set(event.note, { time, vel: event.velocity ?? 80 })
      this.listeners.forEach((fn) => fn(event))
      return
    }
    if (event.type === 'sustain') state.pedal = event.value >= 64
    else state.held.delete(event.note)
    if (state.pedal) return
    for (const note of state.sounding) {
      if (state.held.has(note)) continue
      state.sounding.delete(note)
      if ([...this.inputs.values()].some((other) => other.sounding.has(note))) continue
      this.pressedNotes.delete(note)
      this.listeners.forEach((fn) => fn({ type: 'up', note, time }))
    }
  }
}

const normalized = (value: number) => Math.max(0, Math.min(1, value / 127))

export function record(state: PerformanceState) {
  const events: PhysicalEvent[] = []
  const detach = state.subscribePhysical((event) => events.push(event))
  return () => {
    detach()
    if (!events.length) return null
    const midi = new tone.Midi()
    const tracks = new Map<string, ReturnType<typeof midi.addTrack>>()
    const starts = new Map<
      string,
      { time: number; velocity: number; note: number; input: string }
    >()
    const elapsed = (time: number) => Math.max(0, (time - events[0].time) / 1000)
    function finish(key: string, end: number) {
      const start = starts.get(key)
      if (!start) return
      starts.delete(key)
      tracks
        .get(start.input)!
        .addNote({
          midi: start.note,
          time: start.time,
          duration: Math.max(0.002, end - start.time),
          velocity: start.velocity,
          noteOffVelocity: 1,
        })
    }
    for (const event of events) {
      const { input } = event
      let track = tracks.get(input)
      if (!track) {
        const channel = tracks.size % 15
        track = midi.addTrack()
        track.channel = channel >= 9 ? channel + 1 : channel
        tracks.set(input, track)
      }
      const time = elapsed(event.time)
      if (event.type === 'sustain') {
        track.addCC({
          number: 64,
          ticks: Math.round(midi.header.secondsToTicks(time)),
          value: normalized(event.value),
        })
      } else {
        const key = input + ':' + event.note
        finish(key, time)
        if (event.type === 'down')
          starts.set(key, {
            time,
            note: event.note,
            input,
            velocity: normalized(event.velocity ?? 80),
          })
      }
    }
    const end = elapsed(Date.now())
    for (const key of starts.keys()) finish(key, end)
    return midi.toArray()
  }
}
