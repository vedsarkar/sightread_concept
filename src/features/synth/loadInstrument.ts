import { InstrumentName, SoundFont } from './types'
import { parseMidiJsSoundfont } from './utils'

export const soundfonts: { [key in InstrumentName]?: SoundFont } = {}
const downloading: { [key in InstrumentName]?: Promise<void> } = {}

export async function loadInstrument(instrument: InstrumentName) {
  // Already downloaded.
  if (soundfonts[instrument]) {
    return Promise.resolve()
  }
  // In-progress already.
  if (downloading[instrument]) {
    return downloading[instrument]
  }

  // Original link:https://gleitz.github.io/midi-js-soundfonts/FluidR3_GM/${instrument}-mp3.js
  const soundfontDir = instrument === 'acoustic_grand_piano' ? 'SalC5Light2' : 'FluidR3_GM'
  downloading[instrument] = fetch(
    `${import.meta.env.BASE_URL}soundfonts/${soundfontDir}/${instrument}-mp3.js`,
  )
    .then(async (response) => {
      if (!response.ok) throw new Error(`Cannot load ${instrument}: ${response.status}`)
      soundfonts[instrument] = await parseMidiJsSoundfont(await response.text())
    })
    .finally(() => {
      delete downloading[instrument]
    })
  return downloading[instrument]
}
