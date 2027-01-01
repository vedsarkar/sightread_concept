import { useEventListener } from '@/hooks'
import { Search } from '@/icons'
import { useRef } from 'react'

export type SearchBoxProps = {
  onSearch: (val: string) => void
  value?: string
  placeholder: string
  autoFocus?: boolean
}

export function SearchBox({ value, onSearch, placeholder, autoFocus }: SearchBoxProps) {
  const inputRef = useRef<HTMLInputElement>(null)

  useEventListener<KeyboardEvent>('keydown', (event) => {
    const target = event.target as HTMLElement
    if (event.key === '/' && !['INPUT', 'TEXTAREA'].includes(target.tagName)) {
      event.preventDefault()
      inputRef.current?.focus()
    }
  })

  return (
    <div className="relative h-9 w-full">
      <input
        ref={inputRef}
        type="search"
        value={value}
        onChange={(e) => onSearch(e.target.value)}
        className="absolute h-full w-full rounded-md border border-white/10 bg-[var(--paper)] pr-10 pl-9 text-sm text-gray-100 placeholder:text-gray-500 focus:border-violet-500 focus:outline-none"
        placeholder={placeholder}
        autoFocus={autoFocus}
      />
      <Search size={18} className="absolute top-1/2 left-3 -translate-y-1/2 text-gray-500" />
      <kbd className="absolute top-1/2 right-2 hidden -translate-y-1/2 rounded border border-white/10 px-1.5 font-mono text-[11px] text-gray-500 md:block">
        /
      </kbd>
    </div>
  )
}
