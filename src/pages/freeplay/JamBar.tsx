import { join, type Member } from '@/features/jam/session'
import { useEffect, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router'

export default function JamBar() {
  const navigate = useNavigate()
  const { code } = useParams()
  const [players, setPlayers] = useState<Member[]>([])
  const [connected, setConnected] = useState<string[]>([])
  const [self, setSelf] = useState('')
  const [name, setName] = useState('')
  const [status, setStatus] = useState('')
  const [entry, setEntry] = useState<{ code: string; name: string }>()
  const session = useRef<ReturnType<typeof join> | null>(null)
  async function create() {
    setStatus('Creating room…')
    try {
      const response = await fetch('/api/jam/create', { method: 'POST' })
      if (!response.ok) throw Error()
      const { code } = await response.json()
      if (!/^[a-f0-9]{16}$/.test(code)) throw Error()
      setEntry({ code, name })
      navigate('/jam/' + code)
    } catch {
      setStatus('Room service unavailable. Solo play is still available.')
    }
  }
  useEffect(() => {
    if (!code || entry?.code !== code) return
    if (!window.RTCPeerConnection) {
      setStatus('WebRTC is unavailable in this browser.')
      return
    }
    setStatus('Connecting…')
    session.current = join(
      code,
      entry.name,
      (id, list) => {
        setSelf(id)
        setPlayers(list)
      },
      setStatus,
      setConnected,
    )
    return () => {
      session.current?.leave()
      session.current = null
      setPlayers([])
      setConnected([])
    }
  }, [code, entry])
  const host = players.some((p) => p.id === self && p.host)
  const button = 'rounded-lg bg-violet-600 px-3 py-1.5 font-semibold text-white hover:bg-violet-500'
  return (
    <div
      className="flex flex-wrap items-center gap-3 border-b border-white/10 bg-[#1c1b23] px-4 py-2 text-sm text-gray-200"
      onKeyDown={(e) => {
        if ((e.target as HTMLElement).matches('input')) e.stopPropagation()
      }}
      onKeyUp={(e) => {
        if ((e.target as HTMLElement).matches('input')) e.stopPropagation()
      }}
    >
      <strong>{code ? 'Jam' : 'Free Play'}</strong>
      {!players.length ? (
        <>
          <input
            aria-label="Your name"
            placeholder="Your name"
            maxLength={32}
            className="w-32 rounded-md bg-white/10 px-3 py-1.5"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <button
            className={button}
            onClick={() => (code ? setEntry({ code, name }) : void create())}
          >
            {code ? 'Join jam' : 'Start a jam'}
          </button>
          <span className="text-xs text-zinc-400">
            Jams share notes and pedal events with other players, using the room server when a
            direct connection is unavailable.
          </span>
        </>
      ) : (
        <>
          <span>{players.length} connected</span>
          <button
            className={button}
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(location.href)
                setStatus('Link copied')
              } catch {
                setStatus(location.href)
              }
            }}
          >
            Copy invite link
          </button>
          <details className="relative">
            <summary className="cursor-pointer">Players ({players.length})</summary>
            <div className="absolute top-8 right-0 z-30 grid w-64 gap-3 rounded-xl bg-zinc-800 p-4 shadow-lg">
              {players.map((p) => (
                <div key={p.id} className="grid gap-1">
                  <strong className="truncate">
                    {p.name}
                    {p.id === self ? ' (you)' : ''}
                    {p.host ? ' · Host' : ''}
                  </strong>
                  {p.id !== self && (
                    <>
                      <span className="text-xs text-zinc-300">
                        {connected.includes(p.id) ? 'Direct' : 'Room server'}
                      </span>
                      <input
                        type="range"
                        min={0}
                        max={1}
                        step={0.01}
                        defaultValue={1}
                        aria-label={p.name + ' volume'}
                        onChange={(e) => session.current?.volume(p.id, Number(e.target.value))}
                      />
                      {host && (
                        <button
                          className="text-left text-red-300"
                          onClick={() => session.current?.remove(p.id)}
                        >
                          Remove {p.name}
                        </button>
                      )}
                    </>
                  )}
                </div>
              ))}
            </div>
          </details>
          {host && <button onClick={() => session.current?.end()}>End jam</button>}
        </>
      )}
      {code && (
        <button
          onClick={() => {
            setEntry(undefined)
            setStatus('')
            navigate('/jam')
          }}
        >
          Leave
        </button>
      )}
      <span role="status" className="break-all">
        {status}
      </span>
    </div>
  )
}
