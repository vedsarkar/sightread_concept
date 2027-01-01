import { Popover, Select } from '@/components'
import { SelectItem } from '@/components/Select'
import { getKeySignatures, KEY_SIGNATURE, NOTE_LABELS } from '@/features/theory'
import { Song, SongConfig, VisualizationMode } from '@/types'
import { ChevronDown } from 'lucide-react'
import { Button, Dialog, DialogTrigger } from 'react-aria-components'
import { SegmentedToggle, SettingRow, SidebarSwitch } from './SettingsPanel'

const MODES: { id: VisualizationMode; label: string }[] = [
  { id: 'score', label: 'Score' },
  { id: 'sheet', label: 'Sheet hero' },
  { id: 'falling-notes', label: 'Piano roll' },
]

type ViewSwitcherProps = {
  config: SongConfig
  song?: Song
  onChange: (config: SongConfig) => void
}

export default function ViewSwitcher({ config, song, onChange }: ViewSwitcherProps) {
  const { visualization, noteLabels, coloredNotes, keySignature } = config
  const modeLabel = MODES.find((m) => m.id === visualization)?.label

  return (
    <div className="flex items-center gap-1 rounded-lg bg-black/30 p-0.5">
      <SegmentedToggle
        className="w-64 text-[11px]"
        value={visualization}
        options={MODES}
        onChange={(id) => onChange({ ...config, visualization: id as VisualizationMode })}
      />
      <DialogTrigger>
        <Button
          aria-label={`${modeLabel} options`}
          className="rounded-md p-1 text-gray-400 hover:text-white"
        >
          <ChevronDown className="h-4 w-4" />
        </Button>
        <Popover placement="bottom" className="w-72">
          <Dialog
            aria-label={`${modeLabel} options`}
            className="flex flex-col gap-3 p-4 outline-none"
          >
            {visualization !== 'falling-notes' && (
              <>
                <SettingRow title="Colored notes">
                  <SidebarSwitch
                    size="sm"
                    isSelected={coloredNotes}
                    onChange={(value) => onChange({ ...config, coloredNotes: value })}
                  />
                </SettingRow>
                <SettingRow title="Key signature">
                  <Select
                    aria-label="Key signature"
                    className="w-24"
                    size="sm"
                    selectedKey={keySignature ?? song?.keySignature ?? 'unknown'}
                    onSelectionChange={(key) =>
                      onChange({
                        ...config,
                        keySignature: key === 'unknown' ? undefined : (key as KEY_SIGNATURE),
                      })
                    }
                    items={[
                      { id: 'unknown', name: 'Unknown' },
                      ...getKeySignatures().map((keySig) => ({ id: keySig, name: keySig })),
                    ]}
                  >
                    {(item) => <SelectItem>{item.name}</SelectItem>}
                  </Select>
                </SettingRow>
              </>
            )}
            <SettingRow title="Note labels">
              <Select
                aria-label="Note labels"
                className="w-32"
                size="sm"
                selectedKey={noteLabels}
                onSelectionChange={(key) => onChange({ ...config, noteLabels: key as NOTE_LABELS })}
                items={[
                  { id: 'none', name: 'None' },
                  { id: 'alphabetical', name: 'Alphabetical' },
                  { id: 'fixed-do', name: 'Fixed Do' },
                ]}
              >
                {(item) => <SelectItem>{item.name}</SelectItem>}
              </Select>
            </SettingRow>
          </Dialog>
        </Popover>
      </DialogTrigger>
    </div>
  )
}
