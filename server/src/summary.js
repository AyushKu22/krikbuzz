import { Ball, Line } from './models.js'
import { publish } from './hub.js'
import { llm } from './llm.js'

export async function summarise({ matchId, cycle, innings, score }) {
  const balls = await Ball.find({ matchId, cycle, innings }).lean()
  const bat = {}, bowl = {}, over = {}
  for (const b of balls) {
    bat[b.batter] = (bat[b.batter] ?? 0) + b.runs
    bowl[b.bowler] = (bowl[b.bowler] ?? 0) + (b.wicket ? 1 : 0)
    over[b.over] = (over[b.over] ?? 0) + b.runs + b.extras
  }
  const best = o => Object.entries(o).sort((a, b) => b[1] - a[1])[0]
  const [scorer, runs] = best(bat)
  const [bowler, wickets] = best(bowl)
  const [big, bigRuns] = best(over)
  const highlights = [
    `Top scorer: ${scorer}, ${runs} runs`,
    wickets ? `Most wickets: ${bowler}, ${wickets}` : 'No wickets fell',
    `Biggest over: over ${big}, ${bigRuns} runs`,
  ]
  let text = `Innings ${innings} ended at ${score.runs}/${score.wickets} in ${score.overs} overs.`
  try {
    const out = await llm('Write a two-sentence cricket innings summary using only these facts. Do not add or calculate numbers. Reply as JSON {"summary":string}.', JSON.stringify({ result: text, highlights }))
    if (out.summary) text = out.summary
  } catch (e) { console.error(e.message) }
  const data = { innings, text, highlights }
  await Line.updateOne({ key: 'summary' }, { text: JSON.stringify(data) }, { upsert: true })
  await publish({ type: 'summary', matchId, ...data })
}

export async function latestSummary() {
  const doc = await Line.findOne({ key: 'summary' })
  return doc ? JSON.parse(doc.text) : null
}