import { Ball, Prediction } from './models.js'
import { publish } from './hub.js'
import { comment } from './commentary.js'
import { summarise } from './summary.js'
import { fixture } from './teams.js'

export const OVERS = 20
export const BUCKETS = ['0-5', '6-10', '11+']
export const title = () => fixture(state.cycle).map(t => t.name).join(' vs ')

export const state = { cycle: 1, innings: 1, over: 0, seq: 0, inningsOver: false, latest: null }
export const apply = b => Object.assign(state,
  { cycle: b.cycle, innings: b.innings, over: b.over, seq: b.seq, inningsOver: b.inningsOver, latest: b })

// The only over that is open for predictions
export function target() {
  const { cycle, innings, over, inningsOver } = state
  if (!inningsOver && over < OVERS) return { cycle, innings, over: over + 1 }
  return innings === 1 ? { cycle, innings: 2, over: 1 } : { cycle: cycle + 1, innings: 1, over: 1 }
}

function seeded(a) {
  return () => {
    a = (a + 0x6D2B79F5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
const fresh = n => ({ n, legal: 0, runs: 0, wickets: 0, striker: 0, other: 1, next: 2, overRuns: 0, rand: seeded(n) })
let inn = fresh(1), cycle = 1, chase = null, busy = false

export async function tick() {
  if (busy) return
  busy = true
  try {
    const r = inn.rand()
    const extraType = r < 0.04 ? 'wide' : r < 0.06 ? 'noball' : null
    const wicket = !extraType && inn.rand() < 0.05
    const runs = wicket || extraType === 'wide' ? 0 : [0, 0, 0, 1, 1, 1, 1, 2, 4, 6][Math.floor(inn.rand() * 10)]
    const extras = extraType ? 1 : 0
    const legal = !extraType
    const over = Math.floor(inn.legal / 6) + 1
    const [first, second] = fixture(cycle)
    const batting = inn.n === 1 ? first : second
    const bowling = inn.n === 1 ? second : first
    const batter = batting.players[inn.striker]
    const bowler = bowling.players[6 + ((over - 1) % 5)]
    const ballInOver = (inn.legal % 6) + 1

    if (legal) inn.legal++
    inn.runs += runs + extras
    inn.overRuns += runs + extras
    if (wicket) { inn.wickets++; inn.striker = inn.next++ }
    else if (runs % 2) [inn.striker, inn.other] = [inn.other, inn.striker]

    const inningsOver = inn.wickets === 10 || inn.legal === OVERS * 6 || (chase !== null && inn.runs >= chase)
    const overEnd = inningsOver || (legal && inn.legal % 6 === 0)
    const score = {
      match: `${first.name} vs ${second.name}`,
      team: batting.name,
      runs: inn.runs, wickets: inn.wickets, overs: `${Math.floor(inn.legal / 6)}.${inn.legal % 6}`,
      runRate: inn.legal ? Number((inn.runs * 6 / inn.legal).toFixed(2)) : 0, target: chase,

    }
    const data = {
      matchId: 'demo', seq: state.seq + 1, cycle, innings: inn.n, over, ballInOver,
      batter, bowler, runs, extras, extraType, wicket, legal, inningsOver, score
    }

    apply(data) // locks this over before any await
    await Ball.create(data)
    await publish({ type: 'ball', ...data })
    comment(data) // deliberately not awaited

    if (overEnd) {
      await settle(data, inn.overRuns)
      inn.overRuns = 0
      if (!inningsOver) [inn.striker, inn.other] = [inn.other, inn.striker]
    }
    if (inningsOver) {
      summarise(data).catch(console.error)
      if (inn.n === 1) { chase = inn.runs + 1; inn = fresh(2) }
      else { chase = null; cycle++; inn = fresh(1) }
    }
  } finally {
    busy = false
  }
}

async function settle({ matchId, cycle, innings, over }, total) {
  const actual = total <= 5 ? 0 : total <= 10 ? 1 : 2
  for (const [i, bucket] of BUCKETS.entries()) {
    const gap = Math.abs(i - actual)
    const points = gap === 0 ? 10 : gap === 1 ? 3 : 0
    await Prediction.updateMany({ matchId, cycle, innings, over, bucket }, { points })
  }
}

export async function startSimulator() {
  const last = await Ball.findOne({ matchId: 'demo' }).sort({ seq: -1 }).lean()
  if (last) {
    cycle = last.cycle + 1
    Object.assign(state, { cycle, seq: last.seq })
  }
  const loop = async () => {
    await tick().catch(console.error)
    setTimeout(loop, 2000)
  }
  loop()
}