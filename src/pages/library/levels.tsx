import { Level } from '@/types'
import clsx from 'clsx'

export const LEVELS: { id: Level; label: string }[] = [
  { id: 'first-steps', label: 'First Steps' },
  { id: 'beginner', label: 'Beginner' },
  { id: 'intermediate', label: 'Intermediate' },
  { id: 'proficient', label: 'Proficient' },
  { id: 'advanced', label: 'Advanced' },
]

export function levelIndex(level?: Level) {
  return LEVELS.findIndex((l) => l.id === level)
}

export function LevelBars({ level }: { level?: Level }) {
  const filled = levelIndex(level) + 1
  return (
    <span className="inline-flex h-3 items-end gap-[2px]" aria-hidden>
      {LEVELS.map((_, i) => (
        <span
          key={i}
          className={clsx('w-[3px] rounded-sm', i < filled ? 'bg-[var(--ink)]' : 'bg-white/15')}
          style={{ height: `${40 + i * 15}%` }}
        />
      ))}
    </span>
  )
}

export function LevelLabel({ level }: { level?: Level }) {
  const label = LEVELS.find((l) => l.id === level)?.label
  if (!label) return <span className="text-gray-600">—</span>
  return (
    <span className="inline-flex items-center gap-2">
      <LevelBars level={level} />
      {label}
    </span>
  )
}
