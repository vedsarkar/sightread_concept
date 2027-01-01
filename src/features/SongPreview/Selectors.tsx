import type { Hand, VisualizationMode } from '@/types'

export function Segments<T extends string>({
  items,
  value,
  onChange,
  label,
}: {
  items: readonly (readonly [T, string])[]
  value: T
  onChange: (id: T) => void
  label: string
}) {
  return (
    <div role="group" aria-label={label} className="segments">
      {items.map(([id, text]) => (
        <button key={id} aria-pressed={value === id} onClick={() => onChange(id)}>
          {text}
        </button>
      ))}
    </div>
  )
}
const modes = [
  ['score', 'Score'],
  ['sheet', 'Sheet hero'],
  ['falling-notes', 'Piano roll'],
] as const
export function PreviewViews({
  value,
  onChange,
  reverse = false,
}: {
  value: VisualizationMode
  onChange: (v: VisualizationMode) => void
  reverse?: boolean
}) {
  return (
    <Segments
      label="View"
      items={reverse ? [...modes].reverse() : modes}
      value={value}
      onChange={onChange}
    />
  )
}
export function Hands({ value, onChange }: { value: Hand; onChange: (v: Hand) => void }) {
  return (
    <Segments
      label="Hands"
      items={[
        ['both', 'Both'],
        ['left', 'Left'],
        ['right', 'Right'],
      ]}
      value={value}
      onChange={onChange}
    />
  )
}
