import Storage from '@/features/persist/storage'
import { ChevronDown } from '@/icons'
import { SongMetadata } from '@/types'
import { formatTime } from '@/utils'
import clsx from 'clsx'
import * as React from 'react'
import { useMemo, useState } from 'react'
import { useCollator } from 'react-aria'
import { Cell, Column, Table as RacTable, Row, TableBody, TableHeader } from 'react-aria-components'
import { levelIndex, LevelLabel } from '../../levels'

type SongsTableProps = {
  rows: SongMetadata[]
  selectedId?: string
  onSelectRow: (id: string) => void
}

type SortColumn = 'title' | 'level' | 'duration'

type SortState = {
  column: SortColumn
  direction: 'ascending' | 'descending'
}

const headerClass =
  'border-b border-white/10 px-2 sm:px-4 py-2 text-xs font-semibold tracking-wider text-gray-500 uppercase'

export default function Table({ rows, selectedId, onSelectRow }: SongsTableProps) {
  const collator = useCollator({ numeric: true, sensitivity: 'base' })
  const [sortDescriptor, setSortDescriptor] = useState<SortState>({
    column: 'level',
    direction: 'ascending',
  })

  const sorted = useMemo(() => {
    const next = [...rows]
    const { column, direction } = sortDescriptor
    next.sort((a, b) => {
      let cmp = 0
      if (column === 'duration') {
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
      className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-lg border border-white/10 bg-[#17161d]"
      style={{ fontVariantNumeric: 'tabular-nums' }}
    >
      <div className="flex min-h-0 flex-1 flex-col">
        <RacTable
          aria-label="Songs"
          className="flex h-full w-full flex-col text-sm"
          sortDescriptor={sortDescriptor}
          onSortChange={(descriptor) =>
            setSortDescriptor({
              column: descriptor.column as SortColumn,
              direction: descriptor.direction as SortState['direction'],
            })
          }
        >
          <TableHeader className="table w-full table-fixed bg-[#1c1b23]">
            <Column id="title" isRowHeader allowsSorting className={clsx(headerClass, 'text-left')}>
              {({ sortDirection }) => <SortHeader label="Piece" sortDirection={sortDirection} />}
            </Column>
            <Column
              id="level"
              allowsSorting
              className={clsx(headerClass, 'w-24 text-left sm:w-40')}
            >
              {({ sortDirection }) => <SortHeader label="Level" sortDirection={sortDirection} />}
            </Column>
            <Column
              id="progress"
              className={clsx(headerClass, 'hidden w-28 text-left lg:table-cell')}
            >
              Progress
            </Column>
            <Column
              id="duration"
              allowsSorting
              className={clsx(headerClass, 'w-16 text-right sm:w-24')}
            >
              {({ sortDirection }) => (
                <SortHeader label="Length" sortDirection={sortDirection} alignRight />
              )}
            </Column>
          </TableHeader>
          <TableBody
            className="block flex-1 overflow-y-auto"
            items={sorted}
            renderEmptyState={() => <div className="p-6 text-gray-400">No pieces match.</div>}
          >
            {(item) => (
              <Row
                id={item.id}
                className={clsx(
                  'table w-full table-fixed cursor-pointer text-gray-200 outline-none',
                  'hover:bg-white/5 data-[focus-visible]:bg-white/5',
                  item.id === selectedId && 'bg-violet-500/15 shadow-[inset_2px_0_0_#8b5cf6]',
                )}
                onAction={() => onSelectRow(item.id)}
              >
                <Cell className="border-b border-white/5 px-2 py-2 sm:px-4">
                  <span className="block truncate whitespace-nowrap">
                    {item.title}
                    {item.composer && (
                      <span className="ml-2 text-xs text-gray-500">{item.composer}</span>
                    )}
                  </span>
                </Cell>
                <Cell className="border-b border-white/5 px-2 py-2 text-gray-400 sm:px-4">
                  <LevelLabel level={item.level} />
                </Cell>
                <Cell className="hidden border-b border-white/5 px-4 py-2 lg:table-cell">
                  <Progress item={item} />
                </Cell>
                <Cell className="border-b border-white/5 px-2 py-2 text-right text-gray-400 sm:px-4">
                  {formatTime(Number(item.duration))}
                </Cell>
              </Row>
            )}
          </TableBody>
        </RacTable>
      </div>
      <div className="border-t border-white/10 bg-[#1c1b23] px-2 py-2 text-xs text-gray-500 sm:px-4">
        {sorted.length} {sorted.length === 1 ? 'piece' : 'pieces'}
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
          'h-3.5 w-3.5 shrink-0',
          !sortDirection && 'invisible',
          sortDirection === 'descending' && 'rotate-180',
        )}
      />
    </div>
  )
}

export function TableSkeleton() {
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-hidden rounded-lg border border-white/10 bg-[#17161d] p-4">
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
