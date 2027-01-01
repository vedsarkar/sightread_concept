import { getNote } from '@/features/theory'
import { isBrowser } from '@/utils'
import { atom, getDefaultStore } from 'jotai'
import { useEffect, useRef, useState } from 'react'
import { PerformanceState, record } from './performance'

export { record } from './performance'

let access: Promise<MIDIAccess | undefined> | undefined

function getAccess() {
  if (!isBrowser() || !navigator.requestMIDIAccess) return
  return (access ??= navigator
    .requestMIDIAccess({ sysex: false })
    .then((midi) => {
      midi.addEventListener('statechange', ({ port }) => {
        if (!port) return
        if (port.state === 'disconnected') {
          if (port.type === 'input') {
            enabledInputDevices.get(port.id)?.removeEventListener('midimessage', onMidiMessage)
            enabledInputDevices.delete(port.id)
            midiState.resetInput(port.id)
            setEnabledIds(enabledInputIdsAtom, port.id, false)
          } else {
            enabledOutputDevices.delete(port.id)
            setEnabledIds(enabledOutputIdsAtom, port.id, false)
          }
        } else restoreDevice(port)
      })
      for (const input of midi.inputs.values()) restoreDevice(input)
      for (const output of midi.outputs.values()) restoreDevice(output)
      if (![...midi.inputs.values()].some((device) => preference(device) !== null)) {
        const piano = [...midi.inputs.values()].find(
          (device) => /piano/i.test(device.name ?? '') && !/through/i.test(device.name ?? ''),
        )
        if (piano) enableInputMidiDevice(piano)
      }
      return midi
    })
    .catch((error) => {
      access = undefined
      if (error.name !== 'NotAllowedError') console.warn('MIDI unavailable', error)
      return undefined
    }))
}

export async function getMidiInputs(): Promise<MIDIInputMap> {
  return (await getAccess())?.inputs ?? new Map()
}

export async function getMidiOutputs(): Promise<MIDIOutputMap> {
  return (await getAccess())?.outputs ?? new Map()
}

function preference(device: MIDIPort, enabled?: boolean) {
  const key = 'sightread.midi.' + device.type + '.' + device.id
  try {
    if (enabled !== undefined) localStorage.setItem(key, String(enabled))
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

function restoreDevice(port: MIDIPort) {
  if (preference(port) !== 'true') return
  if (port.type === 'input' && enabledInputDevices.get(port.id) !== port)
    enableInputMidiDevice(port as MIDIInput)
  if (port.type === 'output' && enabledOutputDevices.get(port.id) !== port)
    enableOutputMidiDevice(port as MIDIOutput)
}

type JotaiStore = ReturnType<typeof getDefaultStore>
const store: JotaiStore = getDefaultStore()

const enabledInputDevices: Map<string, MIDIInput> = new Map()
const enabledOutputDevices: Map<string, MIDIOutput> = new Map()

export const enabledInputIdsAtom = atom<Set<string>>(new Set<string>())
export const enabledOutputIdsAtom = atom<Set<string>>(new Set<string>())

function setEnabledIds(
  atomRef: typeof enabledInputIdsAtom | typeof enabledOutputIdsAtom,
  id: string,
  enabled: boolean,
) {
  const next = new Set(store.get(atomRef))
  if (enabled) {
    next.add(id)
  } else {
    next.delete(id)
  }
  store.set(atomRef, next)
}

export function isInputMidiDeviceEnabled(device: MIDIInput) {
  return enabledInputDevices.has(device.id)
}
export function isOutputMidiDeviceEnabled(device: MIDIOutput) {
  return enabledOutputDevices.has(device.id)
}

export function enableInputMidiDevice(device: MIDIInput) {
  preference(device, true)
  device.open()
  device.addEventListener('midimessage', onMidiMessage)
  enabledInputDevices.set(device.id, device)
  setEnabledIds(enabledInputIdsAtom, device.id, true)
}
export function enableOutputMidiDevice(device: MIDIOutput) {
  preference(device, true)
  device.open()
  enabledOutputDevices.set(device.id, device)
  setEnabledIds(enabledOutputIdsAtom, device.id, true)
}

export function disableInputMidiDevice(deviceParam: MIDIInput) {
  const device = enabledInputDevices.get(deviceParam.id)
  if (!device) {
    return
  }
  device.removeEventListener('midimessage', onMidiMessage as any)
  preference(device, false)
  device.close()
  midiState.resetInput(device.id)
  enabledInputDevices.delete(device.id)
  setEnabledIds(enabledInputIdsAtom, device.id, false)
}

export function disableOutputMidiDevice(deviceParam: MIDIOutput) {
  const device = enabledOutputDevices.get(deviceParam.id)
  if (!device) {
    return
  }
  device.removeEventListener('midimessage', onMidiMessage as any)
  preference(device, false)
  device.close()
  enabledOutputDevices.delete(device.id)
  setEnabledIds(enabledOutputIdsAtom, device.id, false)
}

export type MidiEvent = {
  type: 'on' | 'off'
  velocity: number
  note: number
  timeStamp: number
}

function parseMidiMessage(event: MIDIMessageEvent): MidiEvent | null {
  const data = event.data!
  if (data.length !== 3) {
    return null
  }

  let status = data[0]
  let command = status >>> 4

  // 0x8 = Note Off, 0x9 = Note On, 0xA = Polyphonic Aftertouch
  // Only process note on/off messages, ignore aftertouch and other messages
  if (command !== 0x8 && command !== 0x9) {
    return null
  }

  return {
    type: command === 0x9 ? 'on' : 'off',
    note: data[1],
    velocity: data[2],
    timeStamp: event.timeStamp,
  }
}

function getKeyConfig() {
  const white = ['C', 'D', 'E', 'F', 'G', 'A', 'B']
  const black = ['Db', 'Eb', 'Gb', 'Ab', 'Bb']

  const layouts = [
    { keys: 'zxcvbnm', notes: white, octave: 3 },
    { keys: 'sdghj', notes: black, octave: 3 },
    { keys: 'qwertyu', notes: white, octave: 4 },
    { keys: '23567', notes: black, octave: 4 },
  ]

  const map: Record<string, [string, number]> = {}
  for (const { keys, notes, octave } of layouts) {
    for (let i = 0; i < keys.length; i++) {
      const c = keys[i]
      const prefix = /\d/.test(c) ? 'Digit' : 'Key'
      const code = prefix + c.toUpperCase()
      map[code] = [notes[i], octave]
    }
  }
  return map
}

const keyboardConfig: { [key: string]: [string, number] } = getKeyConfig()

export const keyLabels = new Map(
  Object.entries(keyboardConfig).map(([code, [note, octave]]) => [
    getNote(note + octave),
    code.slice(-1),
  ]),
)

class MidiState extends PerformanceState {
  octaveDiff = 0

  keyPressedNotes = new Set<number>()

  handleKeyDown(e: KeyboardEvent, reserveFullscreen = false) {
    let { key, code, metaKey, ctrlKey, altKey } = e

    if ((code === 'KeyF' && reserveFullscreen) || metaKey || ctrlKey || altKey) {
      return
    }
    if (!(code in keyboardConfig) && key !== 'ArrowUp' && key !== 'ArrowDown') {
      return
    }

    e.preventDefault()
    e.stopPropagation()

    // Some OSes / browsers will automatically repeat a letter when held down.
    // We don't want to count those.
    if (e.repeat) {
      return
    }

    if (key === 'ArrowUp') {
      this.octaveDiff = Math.min(4, this.octaveDiff + 1)
      this.keyPressedNotes.forEach((n) => this.release(n))
      this.keyPressedNotes.clear()
    } else if (key === 'ArrowDown') {
      this.octaveDiff = Math.max(-4, this.octaveDiff - 1)
      this.keyPressedNotes.forEach((n) => this.release(n))
      this.keyPressedNotes.clear()
    } else if (code in keyboardConfig) {
      const [note, octave] = keyboardConfig[code]
      const computedOctave = octave + this.octaveDiff
      const computedNote = getNote(note + computedOctave)
      if (computedNote) {
        this.keyPressedNotes.add(computedNote)
        this.press(computedNote, 80)
      }
    }
  }

  handleKeyUp(e: KeyboardEvent) {
    const code = e.code
    if (code in keyboardConfig) {
      const [note, octave] = keyboardConfig[code]
      const computedOctave = octave + this.octaveDiff
      const computedNote = getNote(note + computedOctave)
      if (this.keyPressedNotes.delete(computedNote)) this.release(computedNote)
    }
  }

  getListenerProps(reserveFullscreen = false): {
    onKeyDown: React.KeyboardEventHandler
    onKeyUp: React.KeyboardEventHandler
    tabIndex: number
  } {
    return {
      onKeyDown: (e: React.KeyboardEvent) => this.handleKeyDown(e as any, reserveFullscreen),
      onKeyUp: (e: React.KeyboardEvent) => this.handleKeyUp(e as any),
      tabIndex: -1,
    }
  }

  getPressedNotes(): ReadonlyMap<number, { time: number; vel: number }> {
    return this.pressedNotes
  }

  pressOutput(note: number, volume: number) {
    for (const output of enabledOutputDevices) {
      const midiNoteOnCh1 = 144
      const velocity = Math.round(Math.max(0, Math.min(1, volume)) * 127)
      var data = [midiNoteOnCh1, note, velocity]
      output[1]?.send(data)
    }
  }

  releaseOutput(note: number) {
    const midiNoteOffCh1 = 128
    for (const output of enabledOutputDevices) {
      var data = [midiNoteOffCh1, note, 127]
      output[1]?.send(data)
    }
  }
}

const midiState = new MidiState()
void getAccess()

function onMidiMessage(e: MIDIMessageEvent) {
  const input = (e.currentTarget as MIDIInput).id
  if (!e.data) return
  if (e.data.length === 3 && e.data[0] >>> 4 === 11 && e.data[1] === 64) {
    midiState.setSustainPedal(e.data[2], input)
    return
  }
  const msg: MidiEvent | null = parseMidiMessage(e)
  if (!msg) {
    return
  }

  const { note, velocity } = msg
  if (msg.type === 'on' && msg.velocity > 0) {
    midiState.press(note, velocity, input)
  } else {
    midiState.release(note, input)
  }
}

export function useRecordMidi(state = midiState) {
  const [isRecording, setIsRecording] = useState(false)
  const recordCb = useRef<(() => Uint8Array | null) | null>(null)
  useEffect(
    () => () => {
      recordCb.current?.()
      recordCb.current = null
    },
    [],
  )
  function startRecording() {
    setIsRecording(true)
    // Cleanup whatever recording was already happening
    if (recordCb.current) {
      recordCb.current?.()
    }
    recordCb.current = record(state)
  }
  function stopRecording() {
    setIsRecording(false)
    const midiBytes = recordCb.current?.() ?? new Uint8Array()
    recordCb.current = null
    return midiBytes
  }

  return { startRecording, stopRecording, isRecording }
}

export default midiState
