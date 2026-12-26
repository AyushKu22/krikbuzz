import { Ball, Line } from './models.js'
import { publish } from './hub.js'
import { llm } from './llm.js'

const queue = []
const keyOf = b => [b.batter, b.bowler, b.runs, b.extraType, b.wicket].join('|')

async function send(b, text) {
  await Ball.updateOne({ matchId: b.matchId, seq: b.seq }, { commentary: text })
  await publish({ type: 'commentary', matchId: b.matchId, seq: b.seq, text })
}

export async function comment(b) {
  try {
    const hit = await Line.findOne({ key: keyOf(b) })
    if (hit) await send(b, hit.text)
    else queue.push(b)
  } catch (e) { console.error(e) }
}

setInterval(async () => {
  if (!queue.length) return
  const batch = queue.splice(0, 10)
  try {
    const facts = batch.map(({ batter, bowler, runs, extraType, wicket }) => ({ batter, bowler, runs, extraType, wicket }))
    const out = await llm('Write one short cricket commentary line per ball, using only the given facts. No scores or statistics. Never mention shot type, direction, fielders or anything else not in the facts. Reply as JSON {"lines":[string]} in the same order.', JSON.stringify(facts))
    for (const [i, b] of batch.entries()) {
      const text = out.lines?.[i]
      if (!text) { queue.push(b); continue }
      await Line.updateOne({ key: keyOf(b) }, { text }, { upsert: true })
      await send(b, text)
    }
  } catch (e) {
    console.error(e.message)
    for (const b of batch) await send(b, `${b.bowler} to ${b.batter}: ${b.wicket ? 'OUT' : b.extraType ?? `${b.runs} run(s)`}`).catch(console.error)
  }
}, 9000)