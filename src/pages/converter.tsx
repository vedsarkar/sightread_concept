import { AppBar, MarketingFooter } from '@/components'
import { importFile, refreshImports } from '@/features/data/imports'
import { Segments } from '@/features/SongPreview/Selectors'
import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router'

export default function Converter() {
  const [source, setSource] = useState('')
  const [mode, setMode] = useState<'upload' | 'paste'>('upload')
  const [files, setFiles] = useState<Record<string, string>>({})
  const [entry, setEntry] = useState('')
  const name = mode === 'paste' ? 'score' : entry.split('/').pop()?.replace(/\.ly$/i, '') || 'score'
  const input = mode === 'upload' ? (files[entry] ?? '') : source
  const folder = useRef<HTMLInputElement>(null)
  const picker = useRef<HTMLInputElement>(null)
  async function load(list: FileList) {
    const scores = Array.from(list).filter((f) => /\.(ly|ily)$/i.test(f.name))
    setError('')
    setResults([])
    setFiles({})
    setEntry('')
    if (!scores.some((f) => /\.ly$/i.test(f.name))) {
      setError('Choose a .ly score and its include files.')
      return
    }
    if (scores.length > 500 || scores.reduce((n, f) => n + f.size, 0) > 20 * 1024 * 1024) {
      setError('Choose up to 500 source files totaling 20 MB or less.')
      return
    }
    setBusy(true)
    try {
      const next: Record<string, string> = Object.create(null)
      for (const file of scores) {
        const path = file.webkitRelativePath?.split('/').slice(1).join('/') || file.name
        if (
          path.split('/').some((part) => !part || part === '..' || part === '.') ||
          path.includes('\\') ||
          path in next
        )
          throw Error('Invalid or duplicate path. Choose the containing folder instead.')
        next[path] = await file.text()
      }
      const roots = Object.keys(next).filter((path) => /\.ly$/i.test(path))
      setFiles(next)
      setEntry(roots.find((path) => /(^|\/)main\.ly$/i.test(path)) ?? roots[0])
    } catch (e) {
      setError(String(e))
    } finally {
      setBusy(false)
    }
  }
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
      const extras = { ...files }
      delete extras[entry]
      setResults(
        await convertLilypond(
          input,
          controller.signal,
          mode === 'upload' ? { filename: entry, files: extras } : undefined,
        ),
      )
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
    <div className="site-surface flex min-h-screen flex-col">
      <title>LilyPond to MusicXML | Sightread</title>
      <AppBar />
      <main className="mx-auto grid w-full max-w-[736px] gap-5 px-5 py-16">
        <h1 className="text-4xl font-black tracking-tight md:text-5xl">LilyPond to MusicXML</h1>
        <p className="text-zinc-300">
          Convert a .ly file to MusicXML. Files stay in your browser.{' '}
          <a className="text-violet-400" href="#conversion-help">
            How it works
          </a>
        </p>
        <fieldset disabled={busy} className="mt-4 w-80 max-w-full">
          <Segments
            label="Input method"
            items={[
              ['upload', 'Upload file'],
              ['paste', 'Paste source'],
            ]}
            value={mode}
            onChange={(v) => {
              setMode(v)
              setError('')
              setResults([])
            }}
          />
        </fieldset>
        {mode === 'upload' ? (
          <div
            className="flex min-h-48 flex-col items-center justify-center gap-4 rounded-lg border-2 border-dashed border-[var(--line)] p-4 text-center"
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault()
              if (!busy) void load(e.dataTransfer.files)
            }}
          >
            {entry ? (
              <label>
                Main score{' '}
                <select
                  className="max-w-64 rounded border p-1"
                  aria-label="Main score"
                  disabled={busy}
                  value={entry}
                  onChange={(e) => {
                    setEntry(e.target.value)
                    setResults([])
                    setError('')
                  }}
                >
                  {Object.keys(files)
                    .filter((path) => /\.ly$/i.test(path))
                    .map((path) => (
                      <option key={path}>{path}</option>
                    ))}
                </select>{' '}
                · {Object.keys(files).length} files
              </label>
            ) : (
              <span>Drop a .ly file here</span>
            )}
            <div className="flex gap-2">
              {[picker, folder].map((ref) => (
                <button
                  key={ref === picker ? 'files' : 'folder'}
                  className="rounded border border-white/10 px-4 py-2 text-sm font-semibold shadow-sm"
                  disabled={busy}
                  onClick={() => ref.current?.click()}
                >
                  {ref === picker ? 'Choose files' : 'Choose folder'}
                </button>
              ))}
            </div>
            <input
              hidden
              type="file"
              ref={picker}
              multiple
              accept=".ly,.ily"
              aria-label="LilyPond files"
              onChange={(e) => {
                if (e.target.files) void load(e.target.files)
                e.target.value = ''
              }}
            />
            <input
              hidden
              type="file"
              ref={folder}
              multiple
              {...{ webkitdirectory: '' }}
              aria-label="LilyPond folder"
              onChange={(e) => {
                if (e.target.files) void load(e.target.files)
                e.target.value = ''
              }}
            />
            <span className="text-xs text-gray-400">
              Choose a folder or multiple files for scores with <code>\include</code>.
            </span>
          </div>
        ) : (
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
        )}
        <button
          className="primary-action justify-self-start rounded-md px-4 py-2 font-semibold disabled:opacity-50"
          disabled={!input.trim()}
          onClick={() => (busy ? job.current?.abort() : void convert())}
        >
          {busy ? 'Cancel conversion' : 'Convert to MusicXML'}
        </button>
        {error && (
          <pre role="alert" className="whitespace-pre-wrap text-red-500">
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
        <details id="conversion-help" className="text-sm text-zinc-400">
          <summary className="cursor-pointer">How it works</summary>The first conversion loads the
          compiler. Choose the main score if the folder contains multiple .ly files. The export
          preserves pitched notes, timing and staves. Check the result for missing markings, repeats
          and grace notes.
        </details>
      </main>
      <div className="mt-auto">
        <MarketingFooter />
      </div>
    </div>
  )
}
