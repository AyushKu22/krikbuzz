import { WebSocketServer } from 'ws'
import { createClient } from 'redis'
import { Ball } from './models.js'

const rooms = new Map()
let pub
let onBall = () => {}

function deliver(msg) {
  if (msg.type === 'ball') onBall(msg)
  for (const ws of rooms.get(msg.matchId) ?? []) {
    if (ws.held) ws.held.push(msg)
    else if (ws.readyState === 1) ws.send(JSON.stringify(msg))
  }
}

export const publish = msg => pub ? pub.publish('match', JSON.stringify(msg)) : deliver(msg)

export async function initBus(listener) {
  onBall = listener
  if (!process.env.REDIS_URL) return
  pub = createClient({ url: process.env.REDIS_URL })
  const sub = pub.duplicate()
  await Promise.all([pub.connect(), sub.connect()])
  await sub.subscribe('match', raw => deliver(JSON.parse(raw)))
}

export function attachWs(server) {
  new WebSocketServer({ server, path: '/ws' }).on('connection', async (ws, req) => {
    const q = new URL(req.url, 'http://x').searchParams
    const id = q.get('matchId')
    if (id !== 'demo') return ws.close(1008, 'Unknown match')
    if (!rooms.has(id)) rooms.set(id, new Set())
    ws.held = []
    rooms.get(id).add(ws)
    ws.on('close', () => rooms.get(id).delete(ws))
    ws.on('error', () => ws.terminate())

    let last = Number(q.get('since')) || 0
    const missed = await Ball.find({ matchId: id, seq: { $gt: last } }, { _id: 0, __v: 0 }).sort({ seq: 1 }).lean()
    for (const b of missed) {
      ws.send(JSON.stringify({ type: 'ball', ...b }))
      last = b.seq
    }
    for (const m of ws.held) if (m.type !== 'ball' || m.seq > last) ws.send(JSON.stringify(m))
    ws.held = null
  })
}