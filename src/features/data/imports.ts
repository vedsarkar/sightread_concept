import type { SongMetadata } from '@/types'
import { createStore, del, get, set, values } from 'idb-keyval'
import { atom, getDefaultStore } from 'jotai'
import { parseFile } from '../parsers/file'

const library = () => createStore('sightread-imports', 'scores')
let db: ReturnType<typeof library> | undefined
const database = () => (db ??= library())
type Entry = { metadata: SongMetadata; file: File }
export const importedAtom = atom<SongMetadata[]>([])
export async function refreshImports() {
  const entries = await values<Entry>(database())
  getDefaultStore().set(
    importedAtom,
    entries.map((e) => e.metadata),
  )
}
export async function importFile(file: File) {
  const song = await parseFile(file)
  if (!song.notes.length) throw Error('No playable notes found')
  const id = crypto.randomUUID()
  const metadata: SongMetadata = {
    source: 'browser',
    id,
    file: file.name,
    title: file.name.replace(/\.[^.]+$/, ''),
    duration: song.duration,
    keySignature: song.keySignature,
    difficulty: 0,
  }
  await set(id, { file, metadata }, database())
  return id
}
export async function removeImport(id: string) {
  await del(id, database())
  await refreshImports()
}
export async function loadImport(id: string) {
  const entry = await get<Entry>(id, database())
  if (!entry) throw Error('File unavailable in this browser')
  return parseFile(entry.file)
}
