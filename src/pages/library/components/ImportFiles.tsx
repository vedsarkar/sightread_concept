import { importedAtom, importFile, refreshImports, removeImport } from '@/features/data/imports'
import { useAtomValue } from 'jotai'
import { useState } from 'react'
import { Link } from 'react-router'

export default function ImportFiles({ onDone }: { onDone: () => void }) {
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const files = useAtomValue(importedAtom)
  async function add(list: File[]) {
    setBusy(true)
    const errors: string[] = []
    try {
      for (const file of list) {
        try {
          await importFile(file)
        } catch (e) {
          errors.push(file.name + ': ' + (e as Error).message)
        }
      }
      await refreshImports()
      if (!errors.length) onDone()
      else setMessage(errors.join('\n'))
    } catch (e) {
      setMessage(String(e))
    } finally {
      setBusy(false)
    }
  }
  return (
    <section
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault()
        if (!busy) void add(Array.from(e.dataTransfer.files))
      }}
      className="border-b bg-white p-5 text-gray-900"
    >
      <h2 className="mb-2 text-lg font-semibold">Import files</h2>
      <p className="text-sm">
        Drop files here or choose them below. For ABC and LilyPond, the first score is imported.
      </p>
      <p className="mb-3 text-sm text-gray-600">
        MIDI, MusicXML, MXL, ABC or LilyPond · Saved in this browser
      </p>
      <input
        aria-label="Import scores"
        type="file"
        multiple
        accept=".mid,.midi,.xml,.musicxml,.mxl,.abc,.ly"
        disabled={busy}
        className="w-full text-sm file:mr-3 file:rounded-lg file:bg-violet-600 file:px-4 file:py-2 file:text-white"
        onChange={(e) => {
          const list = Array.from(e.target.files ?? [])
          e.target.value = ''
          if (list.length) void add(list)
        }}
      />
      <div role="status" className="text-sm whitespace-pre-wrap">
        {busy ? 'Importing…' : message}
      </div>
      <Link
        className="mt-3 inline-block text-sm text-violet-700 underline"
        to="/lilypond-to-musicxml"
      >
        Convert a LilyPond file
      </Link>
      <ul className="mt-2 max-h-36 overflow-auto">
        {files.map((file) => (
          <li key={file.id} className="flex justify-between gap-4 py-1 text-sm">
            <span className="truncate">{file.file}</span>
            <button
              className="text-red-700"
              disabled={busy}
              onClick={() => {
                if (confirm('Remove ' + file.file + ' from this browser?'))
                  void removeImport(file.id).catch((e) => setMessage(String(e)))
              }}
            >
              Remove
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}
