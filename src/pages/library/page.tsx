import { AppBar, Modal, Popover } from '@/components'
import { useSongManifest } from '@/features/data/library'
import { isInitializedAtom } from '@/features/persist/persistence'
import { useEventListener, useWindowWidth } from '@/hooks'
import { Level, SongMetadata } from '@/types'
import clsx from 'clsx'
import { useAtomValue } from 'jotai'
import { ChevronDown, Files, FolderOpen } from 'lucide-react'
import { PropsWithChildren, useMemo, useState } from 'react'
import { useFilter } from 'react-aria'
import { Button, Menu, MenuItem, MenuTrigger } from 'react-aria-components'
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
      return song.source === 'builtin'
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
  const [importMode, setImportMode] = useState<'files' | 'folder'>()
  const path = useParams()['*'] ?? ''
  const { contains } = useFilter({ sensitivity: 'base' })
  const [keyFilter, setKeyFilter] = useState('')
  const [style, setStyle] = useState('')
  const [format, setFormat] = useState('')
  const [length, setLength] = useState('')
  const [search, setSearch] = useState('')
  const [showAllComposers, setShowAllComposers] = useState(false)
  const [selectedId, setSelectedId] = useState<string>()
  const windowWidth = useWindowWidth()
  const navigate = useNavigate()

  useEventListener<KeyboardEvent>('keydown', (event) => {
    if (event.key === 'Escape') setImportMode(undefined)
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
    setKeyFilter('')
    setStyle('')
    setFormat('')
    setLength('')
    navigate('/library' + (next.kind === 'all' ? '' : '/' + filterPath(next)))
  }
  const fileCount = songs.filter((s) => s.source !== 'builtin').length
  const formatOf = (s: SongMetadata) => s.file.split('.').pop()?.toLowerCase() ?? ''
  const lengthOf = (s: SongMetadata) =>
    s.duration < 60 ? 'Under 1 min' : s.duration <= 180 ? '1–3 min' : 'Over 3 min'
  const facets = [
    {
      label: 'Style',
      value: style,
      set: setStyle,
      values: [...new Set(songs.map((s) => s.style ?? '').filter(Boolean))].sort(),
    },
    {
      label: 'Key',
      value: keyFilter,
      set: setKeyFilter,
      values: [...new Set(songs.map((s) => s.keySignature ?? '').filter(Boolean))].sort(),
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
  ]
  const availableFacets = facets.filter((f) =>
    filter.kind === 'files' ? f.label !== 'Style' : f.label !== 'Format',
  )
  const rows = songs.filter(
    (s) =>
      matches(s, filter) &&
      (!keyFilter || s.keySignature === keyFilter) &&
      (filter.kind === 'files' || !style || s.style === style) &&
      (filter.kind !== 'files' || !format || formatOf(s) === format) &&
      (!length || lengthOf(s) === length) &&
      (!search || contains(s.title, search) || contains(s.composer ?? '', search)),
  )
  const selected =
    rows.find((s) => s.id === selectedId) ??
    [...rows].sort(
      (a, b) =>
        LEVELS.findIndex((l) => l.id === a.level) - LEVELS.findIndex((l) => l.id === b.level) ||
        a.title.localeCompare(b.title, undefined, { numeric: true, sensitivity: 'base' }),
    )[0]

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
        show={!!importMode}
        onClose={() => setImportMode(undefined)}
        className="w-[min(100vw,500px)]"
      >
        <div className="max-h-[85vh] overflow-auto rounded-xl bg-white">
          {importMode === 'files' ? (
            <ImportFiles
              onDone={() => {
                setImportMode(undefined)
                setFilter({ kind: 'files' })
              }}
            />
          ) : (
            <ManageFoldersForm onClose={() => setImportMode(undefined)} />
          )}
        </div>
      </Modal>
      <div className="site-surface flex h-screen w-full flex-col overflow-hidden bg-[var(--paper)] text-gray-200">
        <div className="shrink-0">
          <AppBar />
        </div>
        <div className="grid min-h-0 flex-1 grid-cols-1 gap-4 px-5 py-3 md:grid-cols-[170px_minmax(0,1fr)] xl:grid-cols-[170px_minmax(0,1fr)_380px]">
          <nav className="-my-3 -ml-3 hidden min-h-0 flex-col overflow-y-auto border-r border-[var(--rule)] py-3 pr-2 text-[13px] md:flex">
            <FilterItem
              active={isActive({ kind: 'all' })}
              count={songs.length - fileCount}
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
            <div className="mt-4 px-2 text-xs text-gray-500">Filters</div>
            <Facet title="Level" expanded>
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
            </Facet>
            {availableFacets.map((f) =>
              f.label === 'Format' ? (
                <select
                  key={f.label}
                  aria-label="Format"
                  value={f.value}
                  onChange={(e) => f.set(e.target.value)}
                  className="mt-1 rounded p-1 text-xs"
                >
                  <option value="">Format</option>
                  {f.values.map((v) => (
                    <option key={v} value={v}>
                      {v.toUpperCase()}
                    </option>
                  ))}
                </select>
              ) : (
                <Facet key={f.label} title={f.value || f.label}>
                  {f.values.map((v) => (
                    <button
                      key={v}
                      aria-pressed={v === f.value}
                      className="w-full rounded px-2 py-1 text-left hover:bg-white/10 aria-pressed:bg-white/10"
                      onClick={() => f.set(f.value === v ? '' : v)}
                    >
                      {v}
                    </button>
                  ))}
                </Facet>
              ),
            )}
            <Facet title="Composer" expanded>
              {visibleComposers.map(([composer, count]) => (
                <FilterItem
                  key={composer}
                  active={isActive({ kind: 'composer', composer })}
                  count={count}
                  onPress={() => setFilter({ kind: 'composer', composer })}
                >
                  {composer.replace(
                    /^(.+) (\S+)$/,
                    (_, first, last) =>
                      first
                        .split(' ')
                        .map((word: string) => word[0] + '.')
                        .join(' ') +
                      ' ' +
                      last,
                  )}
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
            </Facet>
          </nav>

          <main className="flex min-h-0 min-w-0 flex-col gap-2">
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
              <MenuTrigger>
                <Button className="inline-flex shrink-0 items-center gap-2 rounded-md border border-white/10 px-3 py-2 text-sm font-medium shadow-sm">
                  <Files size={15} />
                  Import
                  <ChevronDown size={14} />
                </Button>
                <Popover
                  placement="bottom end"
                  className="site-surface w-48 rounded-lg border p-2 shadow-lg"
                >
                  <Menu aria-label="Import scores" className="text-sm outline-none">
                    <MenuItem
                      className="flex items-center gap-2 rounded p-2 outline-none data-[focused]:bg-[var(--wash)]"
                      onAction={() => setImportMode('files')}
                    >
                      <Files size={16} />
                      Music files
                    </MenuItem>
                    {'showDirectoryPicker' in globalThis && (
                      <MenuItem
                        className="flex items-center gap-2 rounded p-2 outline-none data-[focused]:bg-[var(--wash)]"
                        onAction={() => setImportMode('folder')}
                      >
                        <FolderOpen size={16} />
                        Folder
                      </MenuItem>
                    )}
                  </Menu>
                </Popover>
              </MenuTrigger>
            </div>
            <div className="flex flex-wrap gap-1 text-xs md:hidden">
              {availableFacets.map((f) => (
                <select
                  key={f.label}
                  aria-label={f.label}
                  className="max-w-24 rounded border border-white/10 p-1"
                  value={f.value}
                  onChange={(e) => f.set(e.target.value)}
                >
                  <option value="">{f.label}</option>
                  {f.values.map((v) => (
                    <option key={v}>{v}</option>
                  ))}
                </select>
              ))}
            </div>
            {isInitialized ? (
              <Table
                key={JSON.stringify([path, search, style, keyFilter, length, format])}
                rows={rows}
                previewEnabled={windowWidth >= PREVIEW_MIN_WIDTH}
                selectedId={selected?.id}
                onSelectRow={selectRow}
              />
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

function Facet({
  title,
  children,
  expanded = false,
}: PropsWithChildren<{ title: string; expanded?: boolean }>) {
  return (
    <details open={expanded} className="my-1">
      <summary className="cursor-pointer truncate px-2 py-1 font-semibold marker:text-gray-500">
        {title}
      </summary>
      <div className="pl-4">{children}</div>
    </details>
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
        'flex w-full items-center justify-between rounded-md px-2 py-1 text-left transition-colors',
        active ? 'bg-white/10 text-white' : 'text-gray-400 hover:bg-white/5 hover:text-gray-200',
      )}
    >
      <span className="truncate">{children}</span>
      <span className="text-xs text-gray-500 tabular-nums">{count}</span>
    </button>
  )
}
