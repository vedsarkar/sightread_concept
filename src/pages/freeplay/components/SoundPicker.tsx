import { Popover } from '@/components'
import { gmInstruments, InstrumentName } from '@/features/synth'
import { formatInstrumentName } from '@/utils'
import { Check, Piano } from 'lucide-react'
import { useState } from 'react'
import { Button, Dialog, DialogTrigger } from 'react-aria-components'

const colors = {
  red: '#c83d32',
  orange: '#cb6120',
  yellow: '#bd9400',
  green: '#788c21',
  teal: '#29988c',
  blue: '#2878ba',
  purple: '#7659b7',
  pink: '#b64587',
}
const label = (id: InstrumentName) =>
  id === 'acoustic_grand_piano' ? 'Grand Piano' : formatInstrumentName(id)
export default function SoundPicker({
  value,
  onChange,
  color,
  onColor,
  isLoading,
  isError,
}: {
  value: InstrumentName
  onChange: (value: InstrumentName) => void
  color: string
  onColor: (value: string) => void
  isLoading: boolean
  isError: boolean
}) {
  const [query, setQuery] = useState('')
  const name = Object.keys(colors).find((k) => colors[k as keyof typeof colors] === color)
  return (
    <DialogTrigger onOpenChange={() => setQuery('')}>
      <Button
        aria-busy={isLoading}
        data-error={isError}
        aria-label={'Your sound: ' + label(value) + ', ' + name + ' notes'}
        className="relative flex items-center gap-2 p-2"
      >
        <Piano className="md:hidden" size={19} />
        <span
          className="size-3 rounded-full max-md:absolute max-md:right-0 max-md:bottom-0"
          style={{ background: color }}
        />
        <span className="hidden max-w-44 truncate md:block">{label(value)}</span>
      </Button>
      <Popover
        placement="bottom end"
        className="site-surface w-72 max-w-[95vw] rounded-xl border shadow-xl"
      >
        <Dialog aria-label="Your sound" className="grid gap-2 p-3 text-sm outline-none">
          <strong>Your sound</strong>
          <span className="text-xs text-gray-400">Note color</span>
          <div className="flex gap-1.5 border-b border-white/10 pb-3">
            {Object.entries(colors).map(([key, c]) => (
              <button
                key={key}
                aria-label={key + ' notes'}
                aria-pressed={color === c}
                onClick={() => onColor(c)}
                style={{ background: c }}
                className="size-4 rounded-full aria-pressed:outline-2 aria-pressed:outline-offset-2"
              />
            ))}
          </div>
          <label className="text-xs text-gray-400">
            Instrument
            <input
              className="mt-2 w-full rounded border border-white/10 p-2 text-sm"
              onKeyDown={(e) => {
                if (e.key !== 'Escape') e.stopPropagation()
              }}
              placeholder="Filter instruments"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
          {isLoading && <span role="status">Loading instrument…</span>}
          {isError && (
            <span role="alert" className="text-red-500">
              Error loading instrument
            </span>
          )}
          <div className="max-h-[min(38vh,240px)] overflow-y-auto">
            {gmInstruments
              .filter((i) => label(i).toLowerCase().includes(query.trim().toLowerCase()))
              .map((i) => (
                <button
                  key={i}
                  className="flex w-full justify-between rounded p-1 text-left hover:bg-white/10 aria-pressed:font-bold"
                  aria-pressed={i === value}
                  onClick={() => onChange(i)}
                >
                  {label(i)}
                  {i === value && <Check size={14} />}
                </button>
              ))}
          </div>
        </Dialog>
      </Popover>
    </DialogTrigger>
  )
}
