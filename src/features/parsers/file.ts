import parseMidi from './parse-midi'
import parseMusicXml from './parse-xml'

export async function parseFile(file: File) {
  if (file.size > 24 * 1024 * 1024) throw Error('File exceeds 24 MB')
  const data = new Uint8Array(await file.arrayBuffer())
  if (data[0] === 77 && data[1] === 84) return parseMidi(data)
  const decoder = new TextDecoder()
  if (/\.abc$/i.test(file.name)) {
    const { default: abc } = await import('abcjs')
    const tunes = abc.synth.getMidiFile(decoder.decode(data), { midiOutputType: 'binary' })
    if (!tunes[0]) throw Error('No ABC tune found')
    return parseMidi(tunes[0])
  }
  if (/\.ly$/i.test(file.name)) {
    const { convertLilypond } = await import('./lilypond')
    const [score] = await convertLilypond(decoder.decode(data), AbortSignal.timeout(90000))
    return parseMusicXml(score)
  }
  if (data[0] !== 80 || data[1] !== 75) return parseMusicXml(decoder.decode(data))
  const { unzipSync } = await import('fflate')
  let remaining = 32 * 1024 * 1024
  const files = unzipSync(data, {
    filter(entry) {
      if (!/\.(musicxml|xml)$/i.test(entry.name)) return false
      remaining -= entry.originalSize
      if (remaining < 0) throw Error('Expanded MusicXML exceeds 32 MB')
      return true
    },
  })
  const container = files['META-INF/container.xml']
  const root =
    container &&
    new DOMParser()
      .parseFromString(decoder.decode(container), 'application/xml')
      .querySelector('rootfile')
      ?.getAttribute('full-path')
  const path = root ?? Object.keys(files).find((name) => !name.startsWith('META-INF/'))
  if (!path || !files[path]) throw Error('Missing MusicXML document')
  return parseMusicXml(decoder.decode(files[path]))
}
