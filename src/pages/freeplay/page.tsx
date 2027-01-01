import midiState, { useRecordMidi } from '@/features/midi'
import { usePersistedState } from '@/features/persist'
import { SongVisualizer } from '@/features/SongVisualization'
import { InstrumentName, useSynth } from '@/features/synth'
import { useLazyStableRef, useWindowWidth } from '@/hooks'
import { MidiStateEvent, SongConfig } from '@/types'
import { bytesToBase64 } from '@/utils'
import { useCallback, useEffect, useState } from 'react'
import { useParams } from 'react-router'
import RecordingModal from './components/RecordingModal'
import TopBar from './components/TopBar'
import JamBar from './JamBar'
import KeyboardRange, { keyboardRange } from './KeyboardRange'
import FreePlayer from './utils/free-player'

export default function FreePlay() {
  const [instrumentName, setInstrumentName] = usePersistedState<InstrumentName>(
    'jam.instrument',
    'acoustic_grand_piano',
  )
  const [color, onColor] = usePersistedState('jam.color', '#2878ba')
  const [offset, setOffset] = useState(0)
  const width = useWindowWidth()
  const range = width < 768 ? keyboardRange(width, offset) : undefined
  const synthState = useSynth(instrumentName)
  const freePlayer = useLazyStableRef(() => new FreePlayer())
  const { code } = useParams()
  const [jamOpen, setJamOpen] = useState(Boolean(code))
  const { isRecording, startRecording, stopRecording } = useRecordMidi(midiState)
  const [recordingPreview, setRecordingPreview] = useState('')

  const handleNoteDown = useCallback(
    (note: number, velocity: number = 80) => {
      synthState.synth.playNote(note, velocity)
      freePlayer.addNote(note, velocity)
    },
    [freePlayer, synthState.synth],
  )

  const handleNoteUp = useCallback(
    (note: number) => {
      synthState.synth.stopNote(note)
      freePlayer.releaseNote(note)
    },
    [freePlayer, synthState.synth],
  )

  useEffect(() => {
    const handleMidiStateEvent = (e: MidiStateEvent) => {
      if (e.type === 'up') {
        handleNoteUp(e.note)
      } else {
        handleNoteDown(e.note, e.velocity)
      }
    }
    midiState.subscribe(handleMidiStateEvent)
    return () => {
      midiState.unsubscribe(handleMidiStateEvent)
    }
  }, [handleNoteDown, handleNoteUp])

  return (
    <>
      <title>Free Play | Sightread</title>
      <div
        className="flex h-screen w-screen flex-col outline-none"
        {...midiState.getListenerProps()}
        autoFocus
      >
        <TopBar
          color={color}
          onColor={onColor}
          onJam={() => setJamOpen(!jamOpen)}
          jamOpen={jamOpen}
          onClickRecord={(e) => {
            e.stopPropagation()
            if (!isRecording) {
              startRecording()
            } else {
              const midiBytes = stopRecording()
              if (midiBytes !== null) {
                const base64MidiData = bytesToBase64(midiBytes)
                setRecordingPreview(base64MidiData)
              }
            }
          }}
          isRecordingAudio={isRecording}
          isLoading={synthState.loading}
          isError={synthState.error}
          value={instrumentName}
          onChange={(name) => setInstrumentName(name)}
        />
        <div
          hidden={!jamOpen}
          className="site-surface absolute top-16 right-3 z-20 w-72 max-w-[94vw] rounded-xl border p-3 text-sm shadow-lg"
        >
          <div className="flex items-center justify-between border-b border-white/10 pb-2">
            <strong>Jam</strong>
            <button aria-label="Close jam panel" onClick={() => setJamOpen(false)}>
              ✕
            </button>
          </div>
          <JamBar />
        </div>
        <RecordingModal
          show={recordingPreview.length > 0}
          onClose={() => setRecordingPreview('')}
          songMeta={{ source: 'base64', id: recordingPreview }}
          instrument={instrumentName}
        />
        <div className="relative grow">
          <SongVisualizer
            song={freePlayer.song}
            config={
              {
                visualization: 'falling-notes',
                noteLabels: 'none',
                countdownEnabled: false,
                transpose: 0,
                loop: {
                  enabled: false,
                  range: { start: 0, end: 0 },
                },
                metronome: {
                  enabled: false,
                  volume: 0.6,
                  speed: 1,
                  emphasizeFirst: true,
                },
              } as SongConfig
            }
            hand="both"
            handSettings={{ 1: { hand: 'right' } }}
            getTime={() => freePlayer.getTime()}
            constrictView={false}
            keyboardRange={range}
            noteColor={color}
          />
        </div>
        {range && <KeyboardRange range={range} onMove={setOffset} />}
      </div>
    </>
  )
}
