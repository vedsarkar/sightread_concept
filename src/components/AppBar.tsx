import { usePersistedState } from '@/features/persist'
import { LucideGithub as GitHub, Logo, Menu } from '@/icons'
import { MidiModal } from '@/pages/play/components/MidiModal'
import clsx from 'clsx'
import { Cable, MessageCircle, Moon, Sun } from 'lucide-react'
import { PropsWithChildren, useEffect, useState } from 'react'
import { Button, MenuItem, MenuTrigger, Menu as RacMenu, Separator } from 'react-aria-components'
import { Link, useLocation, useNavigate } from 'react-router'
import { Popover } from './Popover'

type NavItem = { route: string; label: string }
const navItems: NavItem[] = [
  { route: '/library', label: 'Library' },
  { route: '/jam', label: 'Free play' },
  { route: '/about', label: 'About' },
  { route: '/updates', label: 'Updates' },
]

export default function AppBar({ actions }: { actions?: React.ReactNode }) {
  const route = useLocation().pathname
  const home =
    ['/', '/about', '/lilypond-to-musicxml'].includes(route) || route.startsWith('/updates')
  const [midi, setMidi] = useState(false)
  const [dark, setDark] = usePersistedState('appearance.dark', false)
  useEffect(() => {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light'
  }, [dark])

  return (
    <div
      className="site-surface relative flex h-[50px] min-h-[50px] flex-col justify-center border-b border-[var(--rule)] bg-[var(--paper)]"
      style={{
        // This is a hack that accounts for the sometimes present scrollbar.
        // The 100vw includes scrollbar and the 100% does not, so we padLeft the difference.
        // Credit goes to: https://aykevl.nl/2014/09/fix-jumping-scrollbar
        paddingLeft: 'calc(100vw - 100%)',
      }}
    >
      <div className="flex w-full items-center gap-3 px-4 md:px-6">
        <div className="absolute top-1/2 left-4 z-10 -translate-y-1/2 md:hidden">
          <SmallWindowNav />
        </div>
        <Link
          to="/"
          aria-label="Sightread"
          className={clsx(
            'items-center gap-2 md:flex',
            home
              ? 'absolute left-1/2 flex -translate-x-1/2 md:static md:translate-x-0'
              : 'ml-6 flex md:ml-0',
          )}
        >
          <Logo height={24} width={24} />

          {home && <span className="font-serif text-2xl font-black tracking-tight">Sightread</span>}
        </Link>
        <div className="hidden grow gap-1 align-baseline whitespace-nowrap md:flex">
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
          {home && (
            <div className="ml-auto hidden items-center gap-3 pr-4 lg:flex">
              <NavIconButton to={'https://discord.gg/bJaf8qZbxy'} label="Discord" title="Discord">
                <MessageCircle size={20} />
              </NavIconButton>
              <NavIconButton
                to={'https://github.com/sightread/sightread'}
                label="GitHub"
                title="GitHub"
              >
                <GitHub size={20} />
              </NavIconButton>
            </div>
          )}
        </div>
        {actions}
        <div
          className={clsx('flex items-center gap-4 text-gray-300 md:ml-0', !actions && 'ml-auto')}
        >
          <Button
            className={home ? 'hidden md:block' : ''}
            aria-label="MIDI devices"
            onPress={() => setMidi(true)}
          >
            <Cable size={20} />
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
      <Popover className="w-[min(90vw,360px)] rounded-2xl border border-white/10 bg-[var(--paper)]/95 p-2 shadow-xl backdrop-blur">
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
            href="https://discord.gg/bJaf8qZbxy"
            target="_blank"
            className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium text-white/80 transition outline-none data-[focused]:bg-white/15 data-[pressed]:bg-white/10"
            aria-label="Discord"
          >
            <MessageCircle size={18} />
            <span className="sr-only">Discord</span>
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
