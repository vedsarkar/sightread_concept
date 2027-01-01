import { resolve, sep } from 'node:path'
import type { ServerWebSocket } from 'bun'
import { parseSignal } from '../src/features/jam/protocol'

type Client = { code: string; id: string; name: string }
type Room = { members: Map<string, ServerWebSocket<Client>>; expires: number; host: string }
function roster(room: Room) {
  const players = Array.from(room.members, ([id, ws]) => ({
    id,
    name: ws.data.name,
    host: id === room.host,
  }))
  for (const [self, socket] of room.members) socket.send(JSON.stringify({ self, players }))
}
const root = resolve('build/client')
const rooms = new Map<string, Room>()
const unavailable = () => new Response('Room unavailable', { status: 404 })
const server = Bun.serve<Client>({
  hostname: process.env.JAM_HOST ?? '127.0.0.1',
  port: Number(process.env.PORT ?? 4173),
  async fetch(req, server) {
    const url = new URL(req.url)
    if (url.pathname.startsWith('/api/jam/')) {
      if (req.headers.get('origin') !== (process.env.JAM_ORIGIN ?? url.origin))
        return new Response('Origin mismatch', { status: 403 })
      if (url.pathname === '/api/jam/create' && req.method === 'POST') {
        if (rooms.size >= 200) return new Response('Server busy', { status: 503 })
        const code = crypto.randomUUID().replaceAll('-', '').slice(0, 16)
        rooms.set(code, { members: new Map(), host: '', expires: Date.now() + 300000 })
        return Response.json({ code })
      }
      const code = url.searchParams.get('code') ?? ''
      const room = rooms.get(code)
      if (url.pathname !== '/api/jam/ws' || !room || room.members.size >= 8) return unavailable()
      const name = url.searchParams.get('name')?.trim().slice(0, 32) || 'Pianist'
      if (server.upgrade(req, { data: { code, id: crypto.randomUUID(), name } })) return
      return unavailable()
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') return new Response(null, { status: 405 })
    let file: string
    try {
      file = resolve(root, '.' + decodeURIComponent(url.pathname))
    } catch {
      return new Response(null, { status: 400 })
    }
    if (file.startsWith(root + sep) && !file.includes('\0') && !url.pathname.endsWith('/')) {
      const asset = Bun.file(file)
      if (await asset.exists()) return new Response(asset)
    }
    return new Response(Bun.file(root + '/index.html'))
  },
  websocket: {
    maxPayloadLength: 32768,
    idleTimeout: 120,
    open(ws) {
      const { code, id } = ws.data
      const room = rooms.get(code)
      if (!room || room.members.size >= 8) return ws.close(1008)
      if (!room.members.size) room.host = id
      room.members.set(id, ws)
      roster(room)
    },
    message(ws, data) {
      const { code, id } = ws.data
      const room = rooms.get(code)
      if (!room || !room.members.has(id) || typeof data !== 'string' || data === 'ping') return
      let msg
      try {
        msg = JSON.parse(data)
      } catch {
        return
      }
      if (!msg || typeof msg !== 'object') return
      if (msg.end && id === room.host) {
        rooms.delete(code)
        for (const socket of room.members.values()) socket.close(1000, 'Jam ended')
        return
      }
      const target = room.members.get(msg.to)
      if (!target || target === ws) return
      if (msg.remove && id === room.host) {
        room.members.delete(msg.to)
        target.close(1000, 'Removed by host')
        roster(room)
        return
      }
      const signal = parseSignal(msg.signal)
      if (signal) {
        target.send(JSON.stringify({ from: id, signal }))
        return
      }
      if (msg.description || msg.candidate)
        target.send(
          JSON.stringify({ from: id, description: msg.description, candidate: msg.candidate }),
        )
    },
    close(ws) {
      const { code, id } = ws.data
      const room = rooms.get(code)
      if (!room || !room.members.delete(id)) return
      room.expires = Date.now() + 300000
      if (room.host === id) room.host = room.members.keys().next().value ?? ''
      roster(room)
    },
  },
})
setInterval(() => {
  for (const [code, room] of rooms)
    if (!room.members.size && room.expires < Date.now()) rooms.delete(code)
}, 60000)
console.log('Serving Sightread and Jam at', server.url.href)
