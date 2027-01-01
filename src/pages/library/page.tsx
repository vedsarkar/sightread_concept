import { AppBar, Modal } from '@/components'
import { useSongManifest } from '@/features/data/library'
import { isInitializedAtom } from '@/features/persist/persistence'
import { useEventListener, useWindowWidth } from '@/hooks'
import { Level, SongMetadata } from '@/types'
import { breakpoints } from '@/utils'
import clsx from 'clsx'
import { useAtomValue } from 'jotai'
import { FolderOpen } from 'lucide-react'
import { PropsWithChildren, useMemo, useState } from 'react'
import { createSearchParams, useNavigate } from 'react-router'
import { Table } from './components'
import ManageFoldersForm from './components/AddFolderForm'
import PreviewPanel from './components/PreviewPanel'
import { SearchBox } from './components/Table/SearchBox'
import { TableSkeleton } from './components/Table/Table'
import { LEVELS } from './levels'

const COMPOSERS_SHOWN = 7

type Filter =
  | { kind: 'all' }
  | { kind: 'files' }
  | { kind: 'level'; level: Level }
  | { kind: 'composer'; composer: string }

function matches(song: SongMetadata, filter: Filter) {
  switch (filter.kind) {
    case 'all':
      return true
    case 'files':
      return song.source !== 'builtin'
    case 'level':
      return song.level === filter.level
    case 'composer':
      return song.composer === filter.composer
  }
}

function countBy(songs: SongMetadata[], key: (s: SongMetadata) => string | undefined) {
  const counts = new Map<string, number>()
  for (const song of songs) {
    const k = key(song)
    if (k) counts.set(k, (counts.get(k) ?? 0) + 1)
  }
  return counts
}

export default function LibraryPage() {
  const songs = useSongManifest()
  const isInitialized = useAtomValue(isInitializedAtom)
  const [isImportOpen, setImportOpen] = useState(false)
  const [filter, setFilter] = useState<Filter>({ kind: 'all' })
  const [search, setSearch] = useState('')
  const [showAllComposers, setShowAllComposers] = useState(false)
  const [selectedId, setSelectedId] = useState<string>()
  const windowWidth = useWindowWidth()
  const navigate = useNavigate()

  useEventListener<KeyboardEvent>('keydown', (event) => {
    if (event.key === 'Escape') setImportOpen(false)
  })

  const levelCounts = useMemo(() => countBy(songs, (s) => s.level), [songs])
  const composers = useMemo(
    () =>
      [...countBy(songs, (s) => s.composer)].sort(
        (a, b) => b[1] - a[1] || a[0].localeCompare(b[0]),
      ),
    [songs],
  )
  const fileCount = songs.filter((s) => s.source !== 'builtin').length
  const rows = useMemo(() => songs.filter((s) => matches(s, filter)), [songs, filter])
  const selected = songs.find((s) => s.id === selectedId)

  const selectRow = (id: string) => {
    const song = songs.find((s) => s.id === id)
    if (windowWidth >= breakpoints.lg || !song) {
      setSelectedId(id)
      return
    }
    const search = createSearchParams({ id: song.id, source: song.source }).toString()
    navigate({ pathname: '/play', search: `?${search}` })
  }

  const isActive = (f: Filter) => JSON.stringify(f) === JSON.stringify(filter)
  const visibleComposers = showAllComposers ? composers : composers.slice(0, COMPOSERS_SHOWN)

  return (
    <>
      <title>Library | Sightread</title>
      <Modal
        show={isImportOpen}
        onClose={() => setImportOpen(false)}
        className="w-[min(100vw,500px)]"
      >
        <ManageFoldersForm onClose={() => setImportOpen(false)} />
      </Modal>
      <div className="flex h-screen w-full flex-col overflow-hidden bg-[#0f1014] text-gray-200">
        <div className="shrink-0">
          <AppBar />
        </div>
        <div className="grid min-h-0 flex-1 grid-cols-1 gap-4 p-4 md:grid-cols-[200px_1fr] lg:grid-cols-[200px_1fr_340px]">
          <nav className="hidden min-h-0 flex-col gap-1 overflow-y-auto text-sm md:flex">
            <FilterItem
              active={isActive({ kind: 'all' })}
              count={songs.length}
              onPress={() => setFilter({ kind: 'all' })}
            >
              All pieces
            </FilterItem>
            <FilterItem
              active={isActive({ kind: 'files' })}
              count={fileCount}
              onPress={() => setFilter({ kind: 'files' })}
            >
              My files
            </FilterItem>
            <SidebarHeading>Level</SidebarHeading>
            {LEVELS.map(({ id, label }) => (
              <FilterItem
                key={id}
                active={isActive({ kind: 'level', level: id })}
                count={levelCounts.get(id) ?? 0}
                onPress={() => setFilter({ kind: 'level', level: id })}
              >
                {label}
              </FilterItem>
            ))}
            <SidebarHeading>Composer</SidebarHeading>
            {visibleComposers.map(([composer, count]) => (
              <FilterItem
                key={composer}
                active={isActive({ kind: 'composer', composer })}
                count={count}
                onPress={() => setFilter({ kind: 'composer', composer })}
              >
                {composer}
              </FilterItem>
            ))}
            {composers.length > COMPOSERS_SHOWN && (
              <button
                className="px-3 py-1 text-left text-xs text-gray-500 hover:text-gray-300"
                onClick={() => setShowAllComposers((v) => !v)}
              >
                {showAllComposers ? 'Show fewer' : `All ${composers.length} composers`}
              </button>
            )}
          </nav>

          <main className="flex min-h-0 flex-col gap-3">
            <div className="flex items-center gap-3">
              <SearchBox placeholder="Search pieces, composers…" onSearch={setSearch} />
              <button
                className="inline-flex shrink-0 items-center gap-2 rounded-md border border-white/10 bg-[#17161d] px-3 py-2 text-sm font-medium text-gray-200 hover:bg-white/5"
                onClick={(e) => {
                  e.stopPropagation()
                  setImportOpen(true)
                }}
              >
                <FolderOpen className="h-4 w-4" />
                Import
              </button>
            </div>
            {isInitialized ? (
              <Table
                rows={rows}
                search={search}
                selectedId={selected?.id}
                onSelectRow={selectRow}
              />
            ) : (
              <TableSkeleton />
            )}
          </main>

          <div className="hidden min-h-0 lg:block">
            <PreviewPanel songMeta={selected} />
          </div>
        </div>
      </div>
    </>
  )
}

function SidebarHeading({ children }: PropsWithChildren) {
  return (
    <h3 className="mt-4 mb-1 px-3 text-xs font-semibold tracking-wider text-gray-500 uppercase">
      {children}
    </h3>
  )
}

function FilterItem({
  children,
  active,
  count,
  onPress,
}: PropsWithChildren<{ active: boolean; count: number; onPress: () => void }>) {
  return (
    <button
      onClick={onPress}
      aria-pressed={active}
      className={clsx(
        'flex items-center justify-between rounded-md px-3 py-1.5 text-left transition-colors',
        active ? 'bg-white/10 text-white' : 'text-gray-400 hover:bg-white/5 hover:text-gray-200',
      )}
    >
      <span className="truncate">{children}</span>
      <span className="text-xs text-gray-500 tabular-nums">{count}</span>
    </button>
  )
}
