import { importFile, refreshImports } from '@/features/data/imports'
import { base64ToBytes } from '@/utils'
import { Library, X } from 'lucide-react'
import { useState } from 'react'
import { useSearchParams } from 'react-router'

export function SaveSharedSong({ data }: { data: string }) {
  const [params, setParams] = useSearchParams()
  const [title, setTitle] = useState(() => 'Shared song ' + new Date().toISOString().slice(0, 10))
  const [hidden, setHidden] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  if (hidden) return null
  async function save() {
    if (busy || !title.trim()) return
    setBusy(true)
    try {
      const id = await importFile(
        new File([base64ToBytes(data).slice()], title.trim() + '.mid', { type: 'audio/midi' }),
      )
      await refreshImports()
      const next = new URLSearchParams(params)
      next.set('source', 'browser')
      next.set('id', id)
      setParams(next, { replace: true })
    } catch {
      setError('Could not save this song in the browser. Keep the original link and try again.')
      setBusy(false)
    }
  }
  return (
    <form
      className="site-surface absolute top-2 left-1/2 z-10 flex w-max max-w-[92vw] -translate-x-1/2 flex-wrap items-center justify-start gap-2 rounded-lg border p-2 text-sm shadow-lg sm:justify-center"
      onSubmit={(e) => {
        e.preventDefault()
        void save()
      }}
      onKeyDown={(e) => e.stopPropagation()}
      onKeyUp={(e) => e.stopPropagation()}
    >
      <span className="text-gray-400">This song is only saved in this link.</span>
      <input
        aria-label="Song title"
        maxLength={100}
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        className="w-48 rounded border border-white/10 p-1"
      />
      <button
        type="submit"
        disabled={busy || !title.trim()}
        className="primary-action flex items-center gap-2 rounded px-3 py-1.5 font-medium"
      >
        <Library size={14} />
        Save to library
      </button>
      <button type="button" aria-label="Dismiss" onClick={() => setHidden(true)}>
        <X size={16} />
      </button>
      {error && <span role="alert">{error}</span>}
    </form>
  )
}
