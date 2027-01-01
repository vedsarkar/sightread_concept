import midi from '@/features/midi'
import { parseSignal } from './protocol'

export type Member = { id: string; name: string; host: boolean }
type Peer = {
  pc: RTCPeerConnection
  data?: RTCDataChannel
  pending: RTCIceCandidateInit[]
  volume: number
}
export function join(
  code: string,
  name: string,
  roster: (self: string, players: Member[]) => void,
  status: (message: string) => void,
  connected: (ids: string[]) => void,
) {
  const url = new URL('/api/jam/ws', location.href)
  url.protocol = location.protocol === 'https:' ? 'wss:' : 'ws:'
  url.search = new URLSearchParams({ code, name }).toString()
  const socket = new WebSocket(url)
  const peers = new Map<string, Peer>()
  function send(msg: object) {
    if (socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify(msg))
  }
  function update() {
    connected(
      [...peers]
        .filter(
          ([, peer]) => peer.pc.connectionState === 'connected' && peer.data?.readyState === 'open',
        )
        .map(([id]) => id),
    )
  }
  function close(id: string) {
    const peer = peers.get(id)
    peers.delete(id)
    peer?.pc.close()
    midi.resetInput('peer:' + id)
  }
  function receive(id: string, value: unknown) {
    const peer = peers.get(id)
    const note = parseSignal(value)
    if (!note || !peer?.volume) return
    const input = 'peer:' + id
    if (note.type === 'down')
      midi.press(note.note, Math.max(1, Math.round((note.velocity ?? 80) * peer.volume)), input)
    else if (note.type === 'up') midi.release(note.note, input)
    else if (note.type === 'sustain') midi.setSustainPedal(note.value, input)
  }
  function add(id: string, initiator: boolean) {
    const pc = new RTCPeerConnection({
      iceServers: import.meta.env.VITE_JAM_STUN ? [{ urls: import.meta.env.VITE_JAM_STUN }] : [],
    })
    const peer: Peer = { pc, pending: [], volume: 1 }
    peers.set(id, peer)
    const input = 'peer:' + id
    function attach(channel: RTCDataChannel) {
      if (peer.data) {
        channel.close()
        return
      }
      peer.data = channel
      channel.onopen = update
      channel.onclose = () => {
        midi.resetInput(input)
        update()
      }
      channel.onmessage = (e) => {
        if (!peer.volume || !peers.has(id) || typeof e.data !== 'string' || e.data.length > 256)
          return
        try {
          receive(id, JSON.parse(e.data))
        } catch {
          return
        }
      }
    }
    pc.onicecandidate = ({ candidate }) => {
      if (candidate) send({ to: id, candidate })
    }
    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'connected') update()
      if (pc.connectionState === 'failed' || pc.connectionState === 'disconnected') {
        midi.resetInput(input)
        update()
      }
    }
    if (initiator) {
      attach(pc.createDataChannel('notes'))
      void pc
        .setLocalDescription()
        .then(() => send({ to: id, description: pc.localDescription }))
        .catch(() => status('Could not create a connection.'))
    } else pc.ondatachannel = (e) => attach(e.channel)
  }
  socket.onmessage = async (event) => {
    const { players, self, from, description, candidate, signal } = JSON.parse(event.data)
    if (players) {
      const ids = (players as Member[]).map((member) => member.id)
      for (const id of peers.keys()) if (!ids.includes(id)) close(id)
      for (const id of ids) if (id !== self && !peers.has(id)) add(id, self < id)
      roster(self, players)
      update()
      return
    }
    if (signal) {
      receive(from, signal)
      return
    }
    const peer = peers.get(from)
    if (!peer) return
    const { pc, pending } = peer
    try {
      if (description) {
        await pc.setRemoteDescription(description)
        for (const ice of pending.splice(0)) await pc.addIceCandidate(ice)
        if (description.type === 'offer') {
          await pc.setLocalDescription()
          send({ to: from, description: pc.localDescription })
        }
      } else if (candidate) {
        if (pc.remoteDescription) await pc.addIceCandidate(candidate)
        else if (pending.length < 64) pending.push(candidate)
      }
    } catch {
      status('Could not connect to a participant.')
    }
  }
  const detach = midi.subscribePhysical((e) => {
    if (e.input.startsWith('peer:')) return
    const signal = parseSignal(e)
    for (const [to, peer] of peers) {
      if (peer.pc.connectionState === 'connected' && peer.data?.readyState === 'open')
        peer.data.send(JSON.stringify(signal))
      else send({ to, signal })
    }
  })
  const timer = setInterval(() => {
    if (socket.readyState === WebSocket.OPEN) socket.send('ping')
  }, 30000)
  function cleanup() {
    clearInterval(timer)
    detach()
    for (const id of peers.keys()) close(id)
  }
  socket.onopen = () => status('')
  socket.onclose = (e) => {
    cleanup()
    roster('', [])
    status(e.reason || 'Room disconnected or unavailable.')
  }
  return {
    end: () => send({ end: true }),
    remove: (to: string) => send({ to, remove: true }),
    volume(id: string, value: number) {
      const peer = peers.get(id)
      if (peer) peer.volume = value
      if (!value) midi.resetInput('peer:' + id)
    },
    leave() {
      socket.onclose = null
      socket.onmessage = null
      socket.onopen = null
      cleanup()
      socket.close()
    },
  }
}
