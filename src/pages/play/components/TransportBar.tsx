import { Popover, Slider, Tooltip } from '@/components'
import { useSongScrubTimes } from '@/features/controls'
import { usePlayer } from '@/features/player'
import { Hands } from '@/features/SongPreview/Selectors'
import { Check, Gauge, Hourglass, Metronome, Pause, Play, Repeat, SkipBack, Volume2 } from '@/icons'
import type { Hand } from '@/types'
import { round } from '@/utils'
import clsx from 'clsx'
import { useAtomValue } from 'jotai'
import { Ellipsis, Maximize, VolumeX } from 'lucide-react'
import React from 'react'
import {
  Button,
  Dialog,
  DialogTrigger,
  Menu,
  MenuItem,
  MenuTrigger,
  TooltipTrigger,
} from 'react-aria-components'
import { ControlSwitch } from './ControlSwitch'
import { getSpeedPresetOptions } from './speedPresets'
import { toggleFullscreen } from './TopBar'

type TransportBarProps = {
  hand: Hand
  onHand: (v: Hand) => void
  countdown: boolean
  onCountdown: () => void
  isPlaying: boolean
  isLoading: boolean
  onTogglePlaying: () => void
  onClickRestart: () => void
  isLooping: boolean
  onToggleLoop: () => void
  isWaiting: boolean
  onToggleWaiting: () => void
  isMetronomeOn: boolean
  onToggleMetronome: () => void
}

export default function TransportBar({
  hand,
  onHand,
  countdown,
  onCountdown,
  isPlaying,
  isLoading,
  onTogglePlaying,
  onClickRestart,
  isLooping,
  onToggleLoop,
  isWaiting,
  onToggleWaiting,
  isMetronomeOn,
  onToggleMetronome,
}: TransportBarProps) {
  const player = usePlayer()
  const { currentTime, duration } = useSongScrubTimes()
  const bpmModifier = useAtomValue(player.getBpmModifier())
  const volume = useAtomValue(player.volume)
  const previousVolume = React.useRef(1)
  const measure = player.getMeasureForTime(player.getTime())?.number ?? 1
  const isBpmModified = Math.abs(bpmModifier - 1) > 0.001

  const speedOptions = getSpeedPresetOptions(bpmModifier)

  return (
    <div className="flex h-12 items-center justify-between border-t border-[var(--rule)] bg-[var(--paper)] px-2 text-gray-200 sm:px-4">
      <div className="flex items-center gap-3">
        <Button
          className="text-gray-400 transition hover:text-white"
          aria-label="Restart"
          onPress={onClickRestart}
          onMouseDown={(event) => event.preventDefault()}
        >
          <SkipBack className="h-5 w-5" />
        </Button>
        <Button
          className="primary-action flex h-10 w-10 items-center justify-center rounded-full transition hover:bg-violet-500 active:scale-95"
          aria-label={isPlaying ? 'Pause' : 'Play'}
          onPress={onTogglePlaying}
          onMouseDown={(event) => event.preventDefault()}
        >
          {isLoading ? (
            <div className="h-4 w-4 animate-spin rounded-full border-2 border-white/70 border-t-transparent" />
          ) : isPlaying ? (
            <Pause className="h-5 w-5" />
          ) : (
            <Play className="h-5 w-5" />
          )}
        </Button>
        <div className="hidden items-center gap-2 pl-2 sm:flex">
          <button
            aria-label={volume ? 'Mute' : 'Unmute'}
            onClick={() => {
              if (volume) previousVolume.current = volume
              player.setVolume(volume ? 0 : previousVolume.current)
            }}
          >
            {volume ? <Volume2 className="h-4 w-4 text-gray-400" /> : <VolumeX size={16} />}
          </button>
          <div className="w-20 [--color-purple-hover:var(--ink)] [--color-purple-primary:var(--secondary-ink)] xl:w-24">
            <Slider
              orientation="horizontal"
              min={0}
              max={1}
              step={0.01}
              value={[volume]}
              onValueChange={(val) => player.setVolume(val[0])}
              className="h-2 w-full"
            />
          </div>
        </div>
      </div>
      <div className="flex items-center gap-2 xl:gap-4">
        <div className="flex flex-col items-end select-none">
          <div className="flex items-baseline gap-1 font-mono select-none">
            <span className="text-sm font-semibold text-white select-none">{currentTime}</span>
            <span className="hidden text-[11px] text-gray-500 select-none sm:inline">
              / {duration}
            </span>
          </div>
          <span className="text-[10px] font-semibold tracking-wider text-gray-400 uppercase select-none">
            Measure {measure}
          </span>
        </div>
        <div className="hidden xl:block">
          <Hands value={hand} onChange={onHand} />
        </div>
        <div className="hidden h-6 w-px bg-[var(--line)] md:block" />
        <div className="hidden items-center gap-2 xl:flex">
          <TogglePill
            isActive={isMetronomeOn}
            label="Metronome"
            content="Metronome"
            icon={<Metronome />}
            onPress={onToggleMetronome}
          />
          <TogglePill
            isActive={isWaiting}
            label="Wait mode"
            icon={<Hourglass />}
            content="Wait"
            onPress={onToggleWaiting}
          />
        </div>
        <div className="hidden h-6 w-px bg-[var(--line)] xl:block" />
        <button
          aria-pressed={countdown}
          onClick={onCountdown}
          className="hidden rounded border border-[var(--line)] px-2 py-1 text-xs aria-pressed:border-violet-500 aria-pressed:text-violet-400 xl:block"
        >
          Countdown
        </button>
        <TogglePill
          isActive={isLooping}
          label="Loop"
          icon={<Repeat />}
          content="Loop"
          onPress={onToggleLoop}
        />
        <div className="hidden xl:block">
          {' '}
          <MenuTrigger>
            <TooltipTrigger>
              <Button
                className={clsx(
                  'flex items-center gap-1.5 rounded border px-2.5 py-1 text-xs font-medium transition',
                  isBpmModified
                    ? 'border-violet-500/30 bg-violet-500/10 text-violet-400 hover:bg-violet-500/20'
                    : 'border-transparent bg-[var(--paper)] text-gray-300 hover:bg-[var(--wash)]',
                )}
              >
                <Gauge
                  className={
                    isBpmModified ? 'h-3.5 w-3.5 text-violet-400' : 'h-3.5 w-3.5 text-gray-400'
                  }
                />
                {round(bpmModifier * 100)}%
              </Button>
              <Tooltip>Playback speed</Tooltip>
            </TooltipTrigger>
            <Popover placement="top" className="site-surface min-w-[96px] p-0.5 text-sm">
              <Menu
                className="outline-none"
                onAction={(key) => {
                  const option = speedOptions.find((entry) => entry.id === key)
                  if (!option) {
                    return
                  }
                  player.setBpmModifier(option.value)
                }}
              >
                {speedOptions.map((option) => {
                  const isSelected = Math.abs(option.value - bpmModifier) < 0.001
                  return (
                    <MenuItem
                      id={option.id}
                      key={option.id}
                      className={clsx(
                        'flex items-center justify-between rounded-md px-2.5 py-1.5 text-xs font-medium text-zinc-200 transition outline-none',
                        'data-[focused]:bg-[var(--wash)]',
                        isSelected && 'bg-zinc-800 text-white',
                      )}
                    >
                      {option.label}
                      {isSelected && <Check className="h-3.5 w-3.5 text-white" />}
                    </MenuItem>
                  )
                })}
              </Menu>
            </Popover>
          </MenuTrigger>
        </div>
        <div className="xl:hidden">
          <DialogTrigger>
            <Button
              aria-label="More playback controls"
              className="rounded border border-white/10 p-1"
            >
              <Ellipsis size={18} />
            </Button>
            <Popover className="site-surface rounded-xl border p-4 shadow-lg" placement="top end">
              <Dialog
                aria-label="Playback controls"
                className="grid w-56 gap-4 text-sm font-semibold outline-none"
              >
                <label className="flex items-center justify-between">
                  Speed
                  <select
                    aria-label="Speed"
                    value={bpmModifier}
                    className="w-24 rounded border border-white/10 p-2"
                    onChange={(e) => player.setBpmModifier(+e.target.value)}
                  >
                    {speedOptions.map((o) => (
                      <option key={o.id} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                </label>
                <div className="flex items-center justify-between">
                  Hands
                  <Hands value={hand} onChange={onHand} />
                </div>
                <ControlSwitch label="Wait mode" checked={isWaiting} toggle={onToggleWaiting} />
                <ControlSwitch
                  label="Metronome"
                  checked={isMetronomeOn}
                  toggle={onToggleMetronome}
                />
                <ControlSwitch label="Countdown" checked={countdown} toggle={onCountdown} />
              </Dialog>
            </Popover>
          </DialogTrigger>
        </div>
        <Button
          aria-label="Full screen"
          onPress={() => void toggleFullscreen().catch(console.warn)}
        >
          <Maximize size={18} />
        </Button>
      </div>
    </div>
  )
}

type TogglePillProps = {
  isActive: boolean
  label: string
  icon: React.ReactElement<{ className: string }>
  content?: React.ReactNode
  onPress: () => void
  showStateText?: boolean
}

function TogglePill({
  isActive,
  label,
  icon,
  content,
  onPress,
  showStateText = true,
}: TogglePillProps) {
  const iconClasses = isActive ? 'h-3.5 w-3.5 text-violet-400' : 'h-3.5 w-3.5 text-gray-400'
  const styledIcon = React.cloneElement(icon, { className: iconClasses })
  const showContent = content !== undefined || showStateText
  return (
    <TooltipTrigger>
      <Button
        aria-pressed={isActive}
        aria-label={label}
        className={`flex items-center gap-1.5 rounded px-2.5 py-1 text-xs font-medium transition ${
          isActive
            ? 'border border-violet-500/30 bg-violet-500/10 text-violet-400 hover:bg-violet-500/20'
            : 'border border-transparent bg-[var(--paper)] text-gray-300 hover:bg-[var(--wash)]'
        }`}
        onPress={onPress}
        onMouseDown={(event) => event.preventDefault()}
      >
        {styledIcon}
        {showContent &&
          (content ? (
            <span className="hidden min-w-7 text-center sm:block">{content}</span>
          ) : (
            <span className="relative inline-flex min-w-7 justify-center">
              <span className="invisible">OFF</span>
              <span
                className={clsx(
                  'absolute inset-0 flex items-center justify-center transition-opacity',
                  isActive ? 'opacity-100' : 'opacity-0',
                )}
              >
                ON
              </span>
              <span
                className={clsx(
                  'absolute inset-0 flex items-center justify-center transition-opacity',
                  isActive ? 'opacity-0' : 'opacity-100',
                )}
              >
                OFF
              </span>
            </span>
          ))}
      </Button>
      <Tooltip>{label}</Tooltip>
    </TooltipTrigger>
  )
}
