import { Tooltip } from '@/components'
import AppBar from '@/components/AppBar'
import { InstrumentName } from '@/features/synth'
import { StartRecord, StopRecord } from '@/icons'
import clsx from 'clsx'
import { Users } from 'lucide-react'
import { MouseEvent } from 'react'
import { TooltipTrigger } from 'react-aria-components'
import SoundPicker from './SoundPicker'

type TopBarProps = {
  color: string
  onColor: (color: string) => void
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
  color,
  onColor,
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
        <div className="ml-auto flex min-w-0 items-center gap-1 overflow-x-auto text-sm font-medium md:ml-auto md:gap-4 md:pr-5">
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
            <span className="max-md:sr-only">Jam</span>
          </button>
          <SoundPicker {...{ color, onColor, isError, isLoading, value, onChange }} />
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
        <span className="max-md:sr-only">{isRecording ? 'Stop' : 'Record'}</span>
      </button>
      <Tooltip>{tooltip}</Tooltip>
    </TooltipTrigger>
  )
}
