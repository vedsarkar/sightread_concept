import { Tooltip } from '@/components'
import { ArrowLeft, BarChart2, KeyboardMusic, Settings } from '@/icons'
import { Song, SongConfig } from '@/types'
import clsx from 'clsx'
import { Maximize } from 'lucide-react'
import React, { MouseEvent, PropsWithChildren } from 'react'
import { Button, TooltipTrigger } from 'react-aria-components'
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
  onClickMidi: (e: MouseEvent<any>) => void
  onClickStats: (e: MouseEvent<any>) => void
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
  isSettingsOpen,
  onToggleSettings,
  config,
  song,
  onChangeConfig,
}: TopBarProps) {
  return (
    <div className="site-surface relative z-10 h-24 w-screen border-b border-[var(--rule)] bg-[var(--paper)] px-4 lg:h-14">
      <div className="flex h-14 items-center justify-between">
        <div className="flex items-center gap-3">
          <ButtonWithTooltip tooltip="Back" onClick={onClickBack}>
            <ArrowLeft size={24} />
          </ButtonWithTooltip>
          <div className="flex flex-col">
            {title && (
              <span
                className="hidden max-w-[170px] truncate text-sm font-semibold text-white md:block"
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
        <div className="absolute top-14 left-1/2 -translate-x-1/2 lg:top-1/2 lg:-translate-y-1/2">
          <ViewSwitcher config={config} song={song} onChange={onChangeConfig} />
        </div>
        <div className="flex items-center gap-3 md:gap-5">
          <Button
            aria-pressed={practice}
            onPress={onPractice}
            className="rounded-lg bg-white/10 px-3 py-1.5 text-sm text-white aria-pressed:bg-violet-600"
          >
            Practice
          </Button>
          <ButtonWithTooltip
            tooltip={statsVisible ? 'Hide Stats' : 'Show Stats'}
            isActive={statsVisible}
            onClick={onClickStats}
          >
            <BarChart2 size={20} />
          </ButtonWithTooltip>
          <ButtonWithTooltip tooltip="Choose a MIDI device" onClick={onClickMidi}>
            <KeyboardMusic size={24} />
          </ButtonWithTooltip>
          <ButtonWithTooltip
            tooltip="Full screen (F)"
            onPress={() => void toggleFullscreen().catch(console.warn)}
          >
            <Maximize size={20} />
          </ButtonWithTooltip>
          <ButtonWithTooltip
            tooltip="Settings"
            isActive={isSettingsOpen}
            onClick={onToggleSettings}
          >
            <Settings size={24} />
          </ButtonWithTooltip>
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
