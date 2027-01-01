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
import { Button, Dialog, DialogTrigger, Menu, MenuItem, MenuTrigger } from 'react-aria-components'
import { createSearchParams, Link, useLocation, useNavigate, useParams } from 'react-router'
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
  const location = useLocation()
  const restored = location.state?.library
  const songs = useSongManifest()
  const isInitialized = useAtomValue(isInitializedAtom)
  const [importMode, setImportMode] = useState<'files' | 'folder'>()
  const path = useParams()['*'] ?? ''
  const { contains } = useFilter({ sensitivity: 'base' })
  const [keyFilter, setKeyFilter] = useState<string>(restored?.keyFilter ?? '')
  const [style, setStyle] = useState<string>(restored?.style ?? '')
  const [format, setFormat] = useState<string>(restored?.format ?? '')
  const [length, setLength] = useState<string>(restored?.length ?? '')
  const [search, setSearch] = useState<string>(restored?.search ?? '')
  const [showAllComposers, setShowAllComposers] = useState(false)
  const [selectedId, setSelectedId] = useState<string | undefined>(restored?.id)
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

  const library = {
    path: location.pathname,
    id: selected?.id,
    search,
    keyFilter,
    style,
    length,
    format,
  }
  const query = selected
    ? '?' + createSearchParams({ source: selected.source, id: selected.id })
    : ''
  const files = filter.kind === 'files'
  const selectRow = (id: string) => setSelectedId(id)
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
        <div className="grid min-h-0 flex-1 grid-cols-1 gap-4 px-3 py-3 md:grid-cols-[170px_minmax(0,1fr)] md:px-5 xl:grid-cols-[170px_minmax(0,1fr)_380px]">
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
            <div className="flex flex-wrap items-center gap-2 md:flex-nowrap">
              <div className="min-w-0 flex-1">
                <SearchBox
                  value={search}
                  placeholder="Search pieces, composers…"
                  onSearch={setSearch}
                />
              </div>
              <DialogTrigger>
                <Button className="rounded-md border border-white/10 px-3 py-2 text-sm md:hidden">
                  Filters
                </Button>
                <Popover
                  placement="bottom end"
                  className="site-surface w-72 max-w-[94vw] rounded-xl border shadow-lg"
                >
                  <Dialog aria-label="Filters" className="grid gap-2 p-3 text-sm outline-none">
                    {!files && (
                      <label className="grid grid-cols-[5rem_1fr] items-center">
                        Level
                        <select
                          className="rounded border border-white/10 p-2"
                          value={filter.kind === 'level' ? filter.level : ''}
                          onChange={(e) =>
                            setFilter(
                              e.target.value
                                ? { kind: 'level', level: e.target.value as Level }
                                : { kind: 'all' },
                            )
                          }
                        >
                          <option value="">Any</option>
                          {LEVELS.map((l) => (
                            <option key={l.id} value={l.id}>
                              {l.label}
                            </option>
                          ))}
                        </select>
                      </label>
                    )}
                    {availableFacets.map((f) => (
                      <label key={f.label} className="grid grid-cols-[5rem_1fr] items-center">
                        {f.label}
                        <select
                          className="min-w-0 rounded border border-white/10 p-2"
                          value={f.value}
                          onChange={(e) => f.set(e.target.value)}
                        >
                          <option value="">Any</option>
                          {f.values.map((v) => (
                            <option key={v}>{v}</option>
                          ))}
                        </select>
                      </label>
                    ))}
                    {!files && (
                      <label className="grid grid-cols-[5rem_1fr] items-center">
                        Composer
                        <select
                          className="min-w-0 rounded border border-white/10 p-2"
                          value={filter.kind === 'composer' ? filter.composer : ''}
                          onChange={(e) =>
                            setFilter(
                              e.target.value
                                ? { kind: 'composer', composer: e.target.value }
                                : { kind: 'all' },
                            )
                          }
                        >
                          <option value="">Any</option>
                          {composers.map(([name]) => (
                            <option key={name}>{name}</option>
                          ))}
                        </select>
                      </label>
                    )}
                  </Dialog>
                </Popover>
              </DialogTrigger>
              <div className="h-0 basis-full md:hidden" />
              <div className="mr-auto flex gap-4 text-sm font-semibold md:hidden">
                <button
                  aria-pressed={!files}
                  className="border-b-2 border-transparent py-2 aria-pressed:border-violet-500"
                  onClick={() => setFilter({ kind: 'all' })}
                >
                  Collection
                </button>
                <button
                  aria-pressed={files}
                  className="border-b-2 border-transparent py-2 aria-pressed:border-violet-500"
                  onClick={() => setFilter({ kind: 'files' })}
                >
                  My files
                </button>
              </div>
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
            {isInitialized ? (
              <Table
                key={JSON.stringify([path, search, style, keyFilter, length, format])}
                rows={rows}
                previewEnabled
                selectedId={selected?.id}
                onSelectRow={selectRow}
              />
            ) : (
              <TableSkeleton />
            )}
            {selected && (
              <div className="-mx-3 -mb-3 flex items-center gap-3 border-t border-white/5 px-4 py-3 xl:hidden">
                <div className="min-w-0">
                  <strong className="block truncate text-sm">{selected.title}</strong>
                  <div className="truncate text-xs text-gray-400">
                    {LEVELS.find((l) => l.id === selected.level)?.label ??
                      selected.composer ??
                      selected.file}
                  </div>
                </div>
                <MenuTrigger>
                  <Button aria-label="Song options" className="p-2">
                    •••
                  </Button>
                  <Popover className="site-surface w-44 rounded-xl border p-2 shadow-lg">
                    <Menu aria-label="Song options">
                      <MenuItem
                        className="cursor-pointer rounded p-2 text-sm data-[focused]:bg-[var(--wash)]"
                        onAction={() => navigate('/song' + query, { state: { library } })}
                      >
                        Edit song
                      </MenuItem>
                    </Menu>
                  </Popover>
                </MenuTrigger>
                <Link
                  state={{ library }}
                  className="primary-action ml-auto rounded-md px-6 py-2 text-sm font-semibold"
                  to={'/play' + query}
                >
                  Play
                </Link>
              </div>
            )}
          </main>

          <div className="hidden min-h-0 xl:block">
            {windowWidth >= PREVIEW_MIN_WIDTH && (
              <PreviewPanel library={library} songMeta={selected} />
            )}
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
