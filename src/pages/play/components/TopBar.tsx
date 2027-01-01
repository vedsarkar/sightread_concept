import { Popover, Tooltip } from '@/components'
import { useWindowWidth } from '@/hooks'
import { ArrowLeft } from '@/icons'
import { Song, SongConfig } from '@/types'
import clsx from 'clsx'
import { Cable, ChevronDown, Ellipsis, SlidersHorizontal, Target } from 'lucide-react'
import React, { MouseEvent, PropsWithChildren } from 'react'
import { Button, Dialog, DialogTrigger, TooltipTrigger } from 'react-aria-components'
import { ControlSwitch } from './ControlSwitch'
import ViewSwitcher from './ViewSwitcher'

export async function toggleFullscreen() {
  if (document.fullscreenElement) await document.exitFullscreen()
  else await document.documentElement.requestFullscreen?.()
}

type TopBarProps = {
  practice: boolean
  onPractice: () => void
  title?: string
  subtitle?: string
  onClickBack: () => void
  onClickMidi: () => void
  onClickStats: () => void
  announce: boolean
  runs: boolean
  onBar: () => void
  onRun: () => void
  statsVisible: boolean
  isSettingsOpen: boolean
  onToggleSettings: () => void
  config: SongConfig
  song?: Song
  onChangeConfig: (config: SongConfig) => void
}

export default function TopBar({
  practice,
  onPractice,
  onClickBack,
  title,
  subtitle,
  onClickMidi,
  statsVisible,
  onClickStats,
  announce,
  runs,
  onBar,
  onRun,
  isSettingsOpen,
  onToggleSettings,
  config,
  song,
  onChangeConfig,
}: TopBarProps) {
  const compact = useWindowWidth() < 1024
  return (
    <div className="site-surface relative z-20 h-14 w-screen border-b border-[var(--rule)] bg-[var(--paper)] px-4 lg:h-14">
      <div className="flex h-14 items-center justify-between">
        <div className="flex items-center gap-3">
          <ButtonWithTooltip tooltip="Back" onClick={onClickBack}>
            <ArrowLeft size={24} />
          </ButtonWithTooltip>
          <div className="flex flex-col">
            {title && (
              <span
                className="hidden max-w-[170px] truncate text-sm font-semibold text-white lg:block"
                title={title}
              >
                {title}
              </span>
            )}
            {subtitle && (
              <span className="text-xs font-medium tracking-wider text-gray-500 uppercase">
                {subtitle}
              </span>
            )}
          </div>
        </div>
        <div className="flex items-center gap-4">
          <div className="lg:absolute lg:top-1/2 lg:left-1/2 lg:-translate-x-1/2 lg:-translate-y-1/2">
            <ViewSwitcher config={config} song={song} onChange={onChangeConfig} />
          </div>
          <div className="flex items-center rounded-md lg:bg-[var(--wash)]">
            {!compact && (
              <Button
                aria-pressed={practice}
                onPress={onPractice}
                className="flex items-center gap-2 rounded-md px-3 py-2 text-xs font-semibold aria-pressed:text-violet-400"
              >
                <Target size={16} />
                Practice
              </Button>
            )}
            <DialogTrigger>
              <Button aria-label={compact ? 'Practice' : 'Practice options'} className="lg:p-2">
                {compact ? (
                  <Target size={20} className={practice ? 'text-violet-400' : ''} />
                ) : (
                  <ChevronDown size={14} />
                )}
              </Button>
              <Popover
                placement="bottom end"
                className="site-surface rounded-xl border p-3 shadow-lg"
              >
                <Dialog aria-label="Practice options" className="grid w-56 gap-3 outline-none">
                  {compact ? (
                    <ControlSwitch label="Practice" checked={practice} toggle={onPractice} />
                  ) : (
                    <strong className="text-xs uppercase">Practice options</strong>
                  )}
                  <ControlSwitch
                    label="Show floating stats"
                    checked={statsVisible}
                    toggle={onClickStats}
                    disabled={compact && !practice}
                  />
                  <ControlSwitch
                    label="Toast after each bar"
                    checked={announce}
                    toggle={onBar}
                    disabled={!practice}
                  />
                  <ControlSwitch
                    label="Toast after each run"
                    checked={runs}
                    toggle={onRun}
                    disabled={!practice}
                  />
                </Dialog>
              </Popover>
            </DialogTrigger>
          </div>
          <ButtonWithTooltip
            tooltip="Song settings"
            isActive={isSettingsOpen}
            onClick={onToggleSettings}
          >
            <SlidersHorizontal size={20} />
          </ButtonWithTooltip>
          {compact ? (
            <DialogTrigger>
              <Button aria-label="More">
                <Ellipsis size={20} />
              </Button>
              <Popover className="site-surface rounded-xl border p-3 shadow-lg">
                <Dialog aria-label="More" className="outline-none">
                  {({ close }) => (
                    <Button
                      className="flex items-center gap-3 text-sm"
                      onPress={() => {
                        close()
                        onClickMidi()
                      }}
                    >
                      <Cable size={18} />
                      MIDI devices
                    </Button>
                  )}
                </Dialog>
              </Popover>
            </DialogTrigger>
          ) : (
            <ButtonWithTooltip tooltip="MIDI devices" onPress={onClickMidi}>
              <Cable size={21} />
            </ButtonWithTooltip>
          )}
        </div>
      </div>
    </div>
  )
}

type ButtonWithTooltipProps = PropsWithChildren<
  React.ComponentProps<typeof Button> & { tooltip: string; isActive?: boolean }
>

export function ButtonWithTooltip({
  tooltip,
  children,
  isActive,
  className,
  ...rest
}: ButtonWithTooltipProps) {
  return (
    <TooltipTrigger delay={0}>
      <Button
        {...rest}
        aria-label={rest['aria-label'] ?? tooltip}
        aria-pressed={typeof isActive === 'boolean' ? isActive : undefined}
        className={clsx(
          className,
          isActive ? 'fill-purple-primary text-purple-primary' : 'fill-white text-white',
          'hover:fill-purple-hover hover:text-purple-hover',
        )}
      >
        {children}
      </Button>
      <Tooltip> {tooltip} </Tooltip>
    </TooltipTrigger>
  )
}
