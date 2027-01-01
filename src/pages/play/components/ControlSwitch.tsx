export function ControlSwitch({
  label,
  checked,
  toggle,
  disabled = false,
}: {
  label: string
  checked: boolean
  toggle: () => void
  disabled?: boolean
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={toggle}
      className="flex w-full items-center gap-2 text-sm font-medium disabled:opacity-40"
    >
      <span
        className={
          'inline-flex h-5 w-9 shrink-0 rounded-full p-0.5 ' +
          (checked ? 'bg-[#6842ad]' : 'bg-[var(--line)]')
        }
      >
        <span
          className={
            'size-4 rounded-full bg-white shadow-sm transition-transform ' +
            (checked ? 'translate-x-4' : '')
          }
        />
      </span>
      {label}
    </button>
  )
}
