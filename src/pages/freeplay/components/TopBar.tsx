import { Tooltip } from '@/components'
import AppBar from '@/components/AppBar'
import { PickInstrument } from '@/features/controls'
import { InstrumentName } from '@/features/synth'
import { StartRecord, StopRecord } from '@/icons'
import clsx from 'clsx'
import { Users } from 'lucide-react'
import { MouseEvent } from 'react'
import { TooltipTrigger } from 'react-aria-components'

type TopBarProps = {
  isError: boolean
  isLoading: boolean
  isRecordingAudio: boolean
  value: InstrumentName
  onChange: (instrument: InstrumentName) => void
  onJam: () => void
  jamOpen: boolean
  onClickRecord: (e: MouseEvent<any>) => void
}

export default function TopBar({
  isError,
  isLoading,
  isRecordingAudio,
  value,
  onChange,
  onJam,
  jamOpen,
  onClickRecord,
}: TopBarProps) {
  const recordTooltip = isRecordingAudio ? 'Stop recording' : 'Start recording audio'

  return (
    <AppBar
      actions={
        <div className="ml-9 flex min-w-0 items-center gap-1 overflow-x-auto text-sm font-medium md:ml-auto md:gap-4 md:pr-5">
          <RecordPillButton
            className="ml-auto"
            isRecording={isRecordingAudio}
            tooltip={recordTooltip}
            onClick={onClickRecord}
          />
          <button
            aria-expanded={jamOpen}
            onClick={onJam}
            className="flex items-center gap-2 rounded px-2 py-1 hover:bg-white/10"
          >
            <Users size={16} />
            Jam
          </button>
          <div className="flex items-center gap-1 [&_.border-zinc-700]:border-transparent [&_.border-zinc-700]:bg-transparent">
            <span className="h-3 w-3 shrink-0 rounded-full bg-[#2878ba]" />
            <PickInstrument
              className="w-auto min-w-[110px] sm:min-w-[160px]"
              isLoading={isLoading}
              errorMessage={isError ? 'Error loading instruments' : undefined}
              value={value}
              onChange={onChange}
            />
          </div>
        </div>
      }
    />
  )
}

type RecordPillButtonProps = {
  isRecording: boolean
  tooltip: string
  onClick: (e: MouseEvent<any>) => void
  className?: string
}

function RecordPillButton({ isRecording, tooltip, onClick, className }: RecordPillButtonProps) {
  return (
    <TooltipTrigger>
      <button
        type="button"
        className={clsx(
          className,
          'flex h-8 items-center gap-2 rounded px-3 text-sm font-medium transition',
          isRecording
            ? 'border border-violet-500/30 bg-violet-500/10 text-red-500 hover:bg-violet-500/20'
            : 'border border-transparent hover:bg-white/10',
        )}
        onClick={onClick}
        onMouseDown={(event) => event.preventDefault()}
      >
        {isRecording ? (
          <StopRecord size={14} />
        ) : (
          <StartRecord size={14} className="text-red-500" />
        )}
        <span>{isRecording ? 'Stop' : 'Record'}</span>
      </button>
      <Tooltip>{tooltip}</Tooltip>
    </TooltipTrigger>
  )
}
