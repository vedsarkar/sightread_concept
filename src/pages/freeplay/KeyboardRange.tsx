import { isBlack } from '@/features/theory'
import { ChevronLeft, ChevronRight } from 'lucide-react'

const whites = Array.from({ length: 88 }, (_, i) => i + 21).filter((n) => !isBlack(n))
export function keyboardRange(width: number, offset: number) {
  const size = Math.min(whites.length, Math.max(8, Math.round(width / 39)))
  const start = Math.max(
    0,
    Math.min(whites.length - size, Math.round((whites.length - size) / 2) + offset),
  )
  return { start, size, startNote: whites[start], endNote: whites[start + size - 1] }
}
export default function KeyboardRange({
  range,
  onMove,
}: {
  range: ReturnType<typeof keyboardRange>
  onMove: (offset: number) => void
}) {
  const { start, size } = range
  const max = whites.length - size
  const move = (next: number) => onMove(Math.min(max, Math.max(0, next)) - Math.round(max / 2))
  return (
    <div className="site-surface flex h-14 shrink-0 items-center gap-3 px-4">
      <button aria-label="Octave down" disabled={!start} onClick={() => move(start - 7)}>
        <ChevronLeft size={18} />
      </button>
      <div
        className="relative h-8 grow overflow-hidden rounded border border-[var(--line)]"
        style={{
          background:
            'repeating-linear-gradient(to right, transparent 0 calc(100% / 52 - 1px), var(--line) calc(100% / 52 - 1px) calc(100% / 52))',
        }}
      >
        <div
          className="absolute inset-y-0 rounded border-2 border-violet-500 bg-violet-500/20"
          style={{ left: (start * 100) / 52 + '%', width: (size * 100) / 52 + '%' }}
        />
        <input
          type="range"
          aria-label="Keyboard range"
          min={0}
          max={max}
          value={start}
          onChange={(e) => move(+e.target.value)}
          className="absolute inset-0 h-full w-full cursor-grab opacity-0"
        />
      </div>
      <button aria-label="Octave up" disabled={start === max} onClick={() => move(start + 7)}>
        <ChevronRight size={18} />
      </button>
    </div>
  )
}
