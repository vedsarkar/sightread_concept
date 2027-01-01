export type Signal =
  | { type: 'down' | 'up'; note: number; velocity?: number }
  | { type: 'sustain'; value: number }

function byte(n: unknown) {
  return typeof n === 'number' && Number.isFinite(n) && n >= 0 && n <= 127
}
export function parseSignal(value: unknown): Signal | null {
  if (!value || typeof value !== 'object' || !('type' in value)) return null
  if (value.type === 'sustain' && 'value' in value && byte(value.value))
    return { type: 'sustain', value: value.value as number }
  if (!('note' in value) || !Number.isInteger(value.note) || !byte(value.note)) return null
  const note = value.note as number
  if (value.type === 'up') return { type: 'up', note }
  if (value.type === 'down' && 'velocity' in value && byte(value.velocity))
    return { type: 'down', note, velocity: value.velocity as number }
  return null
}
