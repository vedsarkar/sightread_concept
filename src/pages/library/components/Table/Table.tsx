import Storage from '@/features/persist/storage'
import { ChevronDown } from '@/icons'
import { SongMetadata } from '@/types'
import { formatTime } from '@/utils'
import clsx from 'clsx'
import * as React from 'react'
import { useMemo, useState } from 'react'
import { useCollator } from 'react-aria'
import { Cell, Column, Table as RacTable, Row, TableBody, TableHeader } from 'react-aria-components'
import { LevelBars, levelIndex, LevelLabel } from '../../levels'

type SongsTableProps = {
  rows: SongMetadata[]
  previewEnabled: boolean
  selectedId?: string
  onSelectRow: (id: string) => void
}

type SortColumn = 'composer' | 'title' | 'level' | 'duration'

type SortState = {
  column: SortColumn
  direction: 'ascending' | 'descending'
}

const headerClass = 'border-b border-white/10 px-2 py-1.5 text-xs font-semibold text-gray-500'

export default function Table({ rows, selectedId, onSelectRow, previewEnabled }: SongsTableProps) {
  const collator = useCollator({ numeric: true, sensitivity: 'base' })
  const [sortDescriptor, setSortDescriptor] = useState<SortState>({
    column: 'level',
    direction: 'ascending',
  })

  const [page, setPage] = useState(0)
  const pageSize = 40
  const pages = Math.max(1, Math.ceil(rows.length / pageSize))
  const current = Math.min(page, pages - 1)
  const offset = current * pageSize
  const showProgress = rows.some((row) => row.source !== 'builtin')
  const sorted = useMemo(() => {
    const next = [...rows]
    const { column, direction } = sortDescriptor
    next.sort((a, b) => {
      let cmp = 0
      if (column === 'composer') {
        cmp = collator.compare(a.composer ?? '', b.composer ?? '')
      } else if (column === 'duration') {
        cmp = a.duration - b.duration
      } else if (column === 'level') {
        cmp = levelIndex(a.level) - levelIndex(b.level)
      }
      if (cmp === 0) {
        cmp = collator.compare(a.title, b.title)
      }
      return direction === 'descending' ? -cmp : cmp
    })
    return next
  }, [collator, rows, sortDescriptor])

  return (
    <div
      className="flex min-h-0 flex-1 flex-col overflow-hidden bg-[var(--paper)]"
      style={{ fontVariantNumeric: 'tabular-nums' }}
    >
      <div className="flex min-h-0 flex-1 flex-col">
        <RacTable
          aria-label="Songs"
          className="flex h-full w-full flex-col text-[13px]"
          sortDescriptor={sortDescriptor}
          onSortChange={(descriptor) => {
            setPage(0)
            setSortDescriptor({
              column: descriptor.column as SortColumn,
              direction: descriptor.direction as SortState['direction'],
            })
          }}
        >
          <TableHeader className="table w-full table-fixed bg-[var(--paper)]">
            <Column id="title" isRowHeader allowsSorting className={clsx(headerClass, 'text-left')}>
              {({ sortDirection }) => <SortHeader label="Piece" sortDirection={sortDirection} />}
            </Column>
            <Column
              id="composer"
              allowsSorting={!showProgress}
              className={clsx(headerClass, 'hidden w-40 text-left lg:table-cell')}
            >
              {({ sortDirection }) =>
                showProgress ? (
                  'Progress'
                ) : (
                  <SortHeader label="Composer" sortDirection={sortDirection} />
                )
              }
            </Column>
            <Column
              id="level"
              allowsSorting
              className={clsx(headerClass, 'w-16 text-left sm:w-32')}
            >
              {({ sortDirection }) => <SortHeader label="Level" sortDirection={sortDirection} />}
            </Column>
            <Column
              id="duration"
              allowsSorting
              className={clsx(headerClass, 'w-[70px] text-right sm:w-20')}
            >
              {({ sortDirection }) => (
                <SortHeader label="Length" sortDirection={sortDirection} alignRight />
              )}
            </Column>
          </TableHeader>
          <TableBody
            className="block flex-1 overflow-y-auto"
            key={current}
            dependencies={[selectedId, showProgress]}
            items={sorted.slice(offset, offset + pageSize)}
            renderEmptyState={() => <div className="p-6 text-gray-400">No pieces match.</div>}
          >
            {(item) => (
              <Row
                id={item.id}
                className={clsx(
                  'table w-full table-fixed cursor-pointer text-gray-200 outline-none max-sm:h-11',
                  'hover:bg-white/5 data-[focus-visible]:bg-white/5',
                  item.id === selectedId && 'bg-[var(--wash)] shadow-[inset_2px_0_0_#8b5cf6]',
                )}
                onAction={() => onSelectRow(item.id)}
              >
                <Cell className="border-b border-white/5 px-2 py-1.5 sm:px-2">
                  <span className="block truncate whitespace-nowrap">
                    {item.title}
                    {item.composer && (
                      <span
                        className={clsx('ml-2 text-xs text-gray-500', !showProgress && 'lg:hidden')}
                      >
                        {item.composer}
                      </span>
                    )}
                  </span>
                </Cell>
                <Cell className="hidden w-40 truncate border-b border-white/5 px-2 py-1.5 text-gray-400 lg:table-cell">
                  {showProgress ? <Progress item={item} /> : item.composer}
                </Cell>
                <Cell className="w-16 border-b border-white/5 px-2 py-1.5 text-gray-400 sm:w-32 sm:px-2">
                  <span className="hidden sm:inline">
                    <LevelLabel level={item.level} />
                  </span>
                  <span className="sm:hidden" aria-label={item.level}>
                    <LevelBars level={item.level} />
                  </span>
                </Cell>

                <Cell className="w-[70px] border-b border-white/5 px-2 py-1.5 text-right text-gray-400 sm:w-20 sm:px-2">
                  {formatTime(Number(item.duration))}
                </Cell>
              </Row>
            )}
          </TableBody>
        </RacTable>
      </div>
      <div className="border-t border-white/10 bg-[var(--paper)] px-2 py-1.5 text-xs text-gray-500 sm:px-2">
        <div className="flex items-center gap-4">
          <span role="status" className="mr-auto">
            {sorted.length ? offset + 1 : 0}–{Math.min(offset + pageSize, sorted.length)} of{' '}
            {sorted.length} pieces
          </span>
          <button
            aria-label="Previous page"
            disabled={!current}
            onClick={() => {
              setPage(current - 1)
              if (previewEnabled) onSelectRow(sorted[offset - pageSize].id)
            }}
          >
            ‹
          </button>
          {current + 1} / {pages}
          <button
            aria-label="Next page"
            disabled={current + 1 >= pages}
            onClick={() => {
              setPage(current + 1)
              if (previewEnabled) onSelectRow(sorted[offset + pageSize].id)
            }}
          >
            ›
          </button>
        </div>
      </div>
    </div>
  )
}

function SortHeader({
  label,
  sortDirection,
  alignRight,
}: {
  label: string
  sortDirection?: 'ascending' | 'descending'
  alignRight?: boolean
}) {
  return (
    <div className={clsx('flex items-center gap-1', alignRight && 'justify-end')}>
      <span className="truncate">{label}</span>
      <ChevronDown
        className={clsx(
          'hidden h-3.5 w-3.5 shrink-0 sm:block',
          !sortDirection && 'hidden sm:invisible',
          sortDirection === 'descending' && 'rotate-180',
        )}
      />
    </div>
  )
}

export function TableSkeleton() {
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-hidden bg-[var(--paper)] p-4">
      {Array.from({ length: 10 }).map((_, index) => (
        <div key={index} className="shimmer h-5 rounded bg-white/5" />
      ))}
    </div>
  )
}

function Progress({ item }: { item: SongMetadata }) {
  const record = Storage.get<{ practiced: number; measures: number; updated: number }>(
    ['progress', item.source, item.id].join('/'),
  )
  if (!record) return <span className="text-gray-500">—</span>
  return (
    <div
      className="text-xs text-gray-400"
      title={'Last improved ' + new Date(record.updated).toLocaleDateString()}
    >
      <progress
        className="block h-1.5 w-full accent-violet-600"
        aria-label="Measures practiced"
        max={record.measures}
        value={record.practiced}
      />
      {record.practiced} / {record.measures} bars
    </div>
  )
}
