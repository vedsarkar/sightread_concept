import { AppBar, Modal } from '@/components'
import { useSongManifest } from '@/features/data/library'
import { isInitializedAtom } from '@/features/persist/persistence'
import { useEventListener, useWindowWidth } from '@/hooks'
import { Level, SongMetadata } from '@/types'
import clsx from 'clsx'
import { useAtomValue } from 'jotai'
import { FolderOpen } from 'lucide-react'
import { PropsWithChildren, useMemo, useState } from 'react'
import { useFilter } from 'react-aria'
import { createSearchParams, useNavigate, useParams } from 'react-router'
import { Table } from './components'
import ManageFoldersForm from './components/AddFolderForm'
import ImportFiles from './components/ImportFiles'
import PreviewPanel from './components/PreviewPanel'
import { SearchBox } from './components/Table/SearchBox'
import { TableSkeleton } from './components/Table/Table'
import { LEVELS } from './levels'

const COMPOSERS_SHOWN = 7
// Matches Tailwind's xl breakpoint, where the preview panel appears
const PREVIEW_MIN_WIDTH = 1280

type Filter =
  | { kind: 'all' }
  | { kind: 'files' }
  | { kind: 'level'; level: Level }
  | { kind: 'composer'; composer: string }

function filterPath(filter: Filter) {
  switch (filter.kind) {
    case 'all':
      return ''
    case 'files':
      return 'files'
    case 'level':
      return 'levels/' + filter.level
    case 'composer':
      return (
        'composers/' +
        (filter.composer === 'Trad.' ? 'Traditional' : filter.composer)
          .normalize('NFD')
          .replace(/\p{M}/gu, '')
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-|-$/g, '')
      )
  }
}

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
  const path = useParams()['*'] ?? ''
  const { contains } = useFilter({ sensitivity: 'base' })
  const [style, setStyle] = useState('')
  const [format, setFormat] = useState('')
  const [length, setLength] = useState('')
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
  const filters: Filter[] = [
    { kind: 'all' },
    { kind: 'files' },
    ...LEVELS.map(({ id }) => ({ kind: 'level' as const, level: id })),
    ...composers.map(([composer]) => ({ kind: 'composer' as const, composer })),
  ]
  const filter = filters.find((f) => filterPath(f) === path) ?? filters[0]
  function setFilter(next: Filter) {
    setSelectedId(undefined)
    setStyle('')
    setFormat('')
    setLength('')
    navigate('/library' + (next.kind === 'all' ? '' : '/' + filterPath(next)))
  }
  const fileCount = songs.filter((s) => s.source !== 'builtin').length
  const formatOf = (s: SongMetadata) => s.file.split('.').pop()?.toLowerCase() ?? ''
  const lengthOf = (s: SongMetadata) =>
    s.duration < 60 ? 'Under 1 min' : s.duration <= 180 ? '1–3 min' : 'Over 3 min'
  const rows = songs.filter(
    (s) =>
      matches(s, filter) &&
      (!style || s.style === style) &&
      (!format || formatOf(s) === format) &&
      (!length || lengthOf(s) === length) &&
      (!search || contains(s.title, search) || contains(s.composer ?? '', search)),
  )
  const selected = rows.find((s) => s.id === selectedId) ?? rows[0]

  const selectRow = (id: string) => {
    const song = songs.find((s) => s.id === id)
    if (windowWidth >= PREVIEW_MIN_WIDTH || !song) {
      setSelectedId(id)
      return
    }
    const search = createSearchParams({ id: song.id, source: song.source }).toString()
    navigate({ pathname: '/song', search: `?${search}` })
  }

  const isActive = (f: Filter) => JSON.stringify(f) === JSON.stringify(filter)
  const visibleComposers =
    showAllComposers || filter.kind === 'composer' ? composers : composers.slice(0, COMPOSERS_SHOWN)

  return (
    <>
      <title>Library | Sightread</title>
      <Modal
        show={isImportOpen}
        onClose={() => setImportOpen(false)}
        className="w-[min(100vw,500px)]"
      >
        <div className="max-h-[85vh] overflow-auto rounded-xl bg-white">
          <ImportFiles
            onDone={() => {
              setImportOpen(false)
              setFilter({ kind: 'files' })
            }}
          />
          {'showDirectoryPicker' in globalThis && (
            <ManageFoldersForm onClose={() => setImportOpen(false)} />
          )}
        </div>
      </Modal>
      <div className="site-surface flex h-screen w-full flex-col overflow-hidden bg-[#0f1014] text-gray-200">
        <div className="shrink-0">
          <AppBar />
        </div>
        <div className="grid min-h-0 flex-1 grid-cols-1 gap-4 p-4 md:grid-cols-[200px_1fr] xl:grid-cols-[200px_1fr_380px]">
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

          <main className="flex min-h-0 min-w-0 flex-col gap-3">
            <select
              aria-label="Filter library"
              className="rounded bg-zinc-800 p-2 md:hidden"
              value={filterPath(filter)}
              onChange={(e) => setFilter(filters[e.target.selectedIndex])}
            >
              {filters.map((f) => (
                <option key={filterPath(f)} value={filterPath(f)}>
                  {f.kind === 'all'
                    ? 'All pieces'
                    : f.kind === 'files'
                      ? 'My files'
                      : f.kind === 'composer'
                        ? f.composer
                        : LEVELS.find((l) => l.id === f.level)?.label}
                </option>
              ))}
            </select>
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
            <div className="flex flex-wrap items-center gap-2 text-xs">
              {[
                {
                  label: 'Style',
                  value: style,
                  set: setStyle,
                  values: [...new Set(songs.map((s) => s.style ?? '').filter(Boolean))].sort(),
                },
                {
                  label: 'Length',
                  value: length,
                  set: setLength,
                  values: ['Under 1 min', '1–3 min', 'Over 3 min'],
                },
                {
                  label: 'Format',
                  value: format,
                  set: setFormat,
                  values: [...new Set(songs.map(formatOf))].sort(),
                },
              ].map((f) => (
                <select
                  key={f.label}
                  aria-label={f.label}
                  className="max-w-32 rounded-md border border-white/10 bg-[#191a20] p-2"
                  value={f.value}
                  onChange={(e) => f.set(e.target.value)}
                >
                  <option value="">{f.label}</option>
                  {f.values.map((v) => (
                    <option key={v} value={v}>
                      {f.label === 'Format' ? v.toUpperCase() : v}
                    </option>
                  ))}
                </select>
              ))}
              <span className="ml-auto text-zinc-400" role="status">
                {rows.length} of {songs.length}
              </span>
            </div>
            {isInitialized ? (
              <Table rows={rows} selectedId={selected?.id} onSelectRow={selectRow} />
            ) : (
              <TableSkeleton />
            )}
          </main>

          <div className="hidden min-h-0 xl:block">
            {windowWidth >= PREVIEW_MIN_WIDTH && <PreviewPanel songMeta={selected} />}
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
