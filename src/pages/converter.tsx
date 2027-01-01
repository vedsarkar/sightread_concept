import { AppBar } from '@/components'
import { importFile, refreshImports } from '@/features/data/imports'
import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router'

export default function Converter() {
  const [source, setSource] = useState('')
  const [name, setName] = useState('score')
  const [results, setResults] = useState<string[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const job = useRef<AbortController | null>(null)
  const navigate = useNavigate()
  useEffect(() => () => job.current?.abort(), [])
  async function convert() {
    const controller = new AbortController()
    job.current = controller
    setBusy(true)
    setResults([])
    setError('')
    const timer = setTimeout(() => controller.abort(), 90000)
    try {
      const { convertLilypond } = await import('@/features/parsers/lilypond')
      setResults(await convertLilypond(source, controller.signal))
    } catch (e) {
      setError(controller.signal.aborted ? 'Conversion cancelled.' : String(e).slice(0, 1500))
    } finally {
      clearTimeout(timer)
      setBusy(false)
    }
  }
  async function open(file: File) {
    try {
      const id = await importFile(file)
      await refreshImports()
      navigate('/song?source=browser&id=' + id)
    } catch (e) {
      setError(String(e))
    }
  }
  return (
    <div className="site-surface min-h-screen bg-[#101115] text-white">
      <title>LilyPond to MusicXML | Sightread</title>
      <AppBar />
      <main className="mx-auto grid max-w-3xl gap-5 px-5 py-12">
        <h1 className="text-3xl font-semibold">LilyPond to MusicXML</h1>
        <p className="text-zinc-300">
          Choose a standalone .ly file or paste source code. Conversion runs in this browser. The
          first conversion downloads the compiler.
        </p>
        <input
          className="file:mr-3 file:rounded-lg file:bg-zinc-700 file:px-4 file:py-2"
          aria-label="LilyPond file"
          type="file"
          accept=".ly"
          disabled={busy}
          onChange={async (e) => {
            const file = e.target.files?.[0]
            if (file) {
              setName(file.name.replace(/\.ly$/i, ''))
              setSource(await file.text())
              setResults([])
            }
          }}
        />
        <textarea
          className="min-h-64 rounded-xl border border-white/15 bg-zinc-900 p-4 font-mono text-sm"
          aria-label="LilyPond source"
          value={source}
          disabled={busy}
          onChange={(e) => {
            setSource(e.target.value)
            setResults([])
          }}
          spellCheck={false}
        />
        <button
          className="justify-self-start rounded-lg bg-violet-600 px-4 py-2 font-semibold disabled:opacity-50"
          disabled={!source.trim()}
          onClick={() => (busy ? job.current?.abort() : void convert())}
        >
          {busy ? 'Cancel conversion' : 'Convert'}
        </button>
        {error && (
          <pre role="alert" className="whitespace-pre-wrap text-red-300">
            {error}
          </pre>
        )}
        {results.map((xml, i) => {
          const file = new File(
            [xml],
            name + (results.length > 1 ? '-' + (i + 1) : '') + '.musicxml',
            { type: 'application/vnd.recordare.musicxml+xml' },
          )
          return (
            <div key={i} className="flex flex-wrap items-center gap-4 rounded-xl bg-white/10 p-4">
              <span className="mr-auto">{file.name}</span>
              <button
                className="text-violet-300"
                onClick={() => {
                  const a = document.createElement('a')
                  a.href = URL.createObjectURL(file)
                  a.download = file.name
                  a.click()
                  setTimeout(() => URL.revokeObjectURL(a.href), 10000)
                }}
              >
                Download MusicXML
              </button>
              <button onClick={() => void open(file)}>Add to library</button>
            </div>
          )
        })}
        <p className="text-sm text-zinc-400">
          The export preserves pitched notes, timing and staves. Check the result for missing
          markings, repeats and grace notes.
        </p>
      </main>
    </div>
  )
}
