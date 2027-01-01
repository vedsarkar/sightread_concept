import { Sizer } from '@/components'
import { usePersistedState } from '@/features/persist'
import { LucideGithub as GitHub, Logo, Menu, Youtube } from '@/icons'
import { MidiModal } from '@/pages/play/components/MidiModal'
import clsx from 'clsx'
import { KeyboardMusic, Moon, Sun } from 'lucide-react'
import { PropsWithChildren, useEffect, useState } from 'react'
import { Button, MenuItem, MenuTrigger, Menu as RacMenu, Separator } from 'react-aria-components'
import { Link, useLocation, useNavigate } from 'react-router'
import { Popover } from './Popover'

type NavItem = { route: string; label: string }
const navItems: NavItem[] = [
  { route: '/library', label: 'Library' },
  { route: '/jam', label: 'Free play' },
  { route: '/updates', label: 'Updates' },
  { route: '/about', label: 'About' },
]

export default function AppBar() {
  const [midi, setMidi] = useState(false)
  const [dark, setDark] = usePersistedState('appearance.dark', false)
  useEffect(() => {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light'
  }, [dark])

  return (
    <div
      className="site-surface relative flex h-[50px] min-h-[50px] flex-col justify-center border-b border-[#20222a] bg-[#15161b]"
      style={{
        // This is a hack that accounts for the sometimes present scrollbar.
        // The 100vw includes scrollbar and the 100% does not, so we padLeft the difference.
        // Credit goes to: https://aykevl.nl/2014/09/fix-jumping-scrollbar
        paddingLeft: 'calc(100vw - 100%)',
      }}
    >
      <div className="mx-auto flex w-full items-center justify-center pl-6 md:max-w-(--breakpoint-lg)">
        <div className="absolute top-1/2 left-4 z-10 -translate-y-1/2 md:hidden">
          <SmallWindowNav />
        </div>
        <Link to={'/'} className="hover:text-purple-hover flex items-baseline text-white">
          <Logo height={24} width={24} className="relative top-[3px]" />
          <Sizer width={8} />
          <span className="text-2xl font-extralight"> SIGHTREAD</span>
        </Link>
        <div className="hidden grow justify-evenly gap-1 pl-4 align-baseline whitespace-nowrap md:flex">
          {navItems.map((nav) => {
            return (
              <NavItem
                to={nav.route}
                key={nav.label}
                label={nav.label}
                activeClassName="bg-white/10 text-white"
              />
            )
          })}
          <div className="ml-auto hidden items-center gap-3 pr-4 lg:flex">
            <NavIconButton
              to={'https://www.youtube.com/channel/UCGf2AlCRD3ZCc8ahkqBMtqA'}
              label="YouTube"
              title="YouTube"
            >
              <Youtube size={20} />
            </NavIconButton>
            <NavIconButton
              to={'https://github.com/sightread/sightread'}
              label="GitHub"
              title="GitHub"
            >
              <GitHub size={20} />
            </NavIconButton>
          </div>
        </div>
        <div className="absolute right-3 flex items-center gap-3 text-gray-300 md:static md:pr-4">
          <Button aria-label="MIDI devices" onPress={() => setMidi(true)}>
            <KeyboardMusic size={20} />
          </Button>
          <Button
            aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
            onPress={() => setDark(!dark)}
          >
            {dark ? <Sun size={19} /> : <Moon size={19} />}
          </Button>
        </div>
        {midi && <MidiModal isOpen onClose={() => setMidi(false)} />}
      </div>
    </div>
  )
}

function SmallWindowNav() {
  const navigate = useNavigate()
  const currentRoute = useLocation().pathname
  return (
    <MenuTrigger>
      <Button aria-label="Open menu" className="inline-flex">
        <Menu height={24} width={24} className="block text-white" />
      </Button>
      <Popover className="w-[min(90vw,360px)] rounded-2xl border border-white/10 bg-[#17161d]/95 p-2 shadow-xl backdrop-blur">
        <RacMenu className="outline-none">
          {navItems.map((nav) => {
            return (
              <MenuItem
                key={nav.label}
                onAction={() => navigate(nav.route)}
                className={clsx(
                  'flex w-full items-center rounded-xl px-3 py-2 text-base font-medium text-white/90 transition outline-none',
                  'data-[focused]:bg-white/15 data-[pressed]:bg-white/10',
                )}
              >
                {nav.label}
              </MenuItem>
            )
          })}
          <Separator className="mx-2 my-1 border-t border-white/10" />
          <MenuItem
            href="https://github.com/sightread/sightread"
            target="_blank"
            className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium text-white/80 transition outline-none data-[focused]:bg-white/15 data-[pressed]:bg-white/10"
            aria-label="GitHub"
          >
            <GitHub size={18} className="t-[2px] relative" />
            <span className="sr-only">GitHub</span>
          </MenuItem>
          <MenuItem
            href="https://www.youtube.com/channel/UCGf2AlCRD3ZCc8ahkqBMtqA"
            target="_blank"
            className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium text-white/80 transition outline-none data-[focused]:bg-white/15 data-[pressed]:bg-white/10"
            aria-label="YouTube"
          >
            <Youtube size={18} />
            <span className="sr-only">YouTube</span>
          </MenuItem>
        </RacMenu>
      </Popover>
    </MenuTrigger>
  )
}

function NavItem(
  props: PropsWithChildren<{
    to: string
    className?: string
    label: string
    activeClassName?: string
  }>,
) {
  const currentRoute = useLocation().pathname
  return (
    <Link
      to={props.to}
      className={clsx(
        'inline-flex items-center justify-center rounded-md px-3 py-1.5 text-sm font-medium text-gray-300 transition-colors hover:bg-white/5 hover:text-white active:bg-white/10',
        props.className,
        (currentRoute === props.to || currentRoute.startsWith(props.to + '/')) &&
          (props.activeClassName || 'font-bold'),
      )}
    >
      {props.label}
    </Link>
  )
}

function NavIconButton(
  props: PropsWithChildren<{ to: string; label: string; title?: string; className?: string }>,
) {
  return (
    <Link
      to={props.to}
      aria-label={props.label}
      title={props.title ?? props.label}
      className={clsx(
        'flex h-9 w-9 items-center justify-center rounded-md text-gray-300 transition-colors hover:bg-white/5 hover:text-white active:bg-white/10',
        props.className,
      )}
    >
      {props.children}
      <span className="sr-only">{props.label}</span>
    </Link>
  )
}
