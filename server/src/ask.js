import { Ball } from './models.js'
import { state } from './match.js'
import { llm } from './llm.js'

const NO = 'I can only answer from this match’s data: score, run rate, top scorer and top wicket-taker.'

async function intentOf(q) {
  const s = q.trim().toLowerCase().replace(/[?.!\s]+$/, '')
  if (/^(who is |who's )?(the )?top scorer$/.test(s) || /^who has (scored )?the most runs$/.test(s)) return 'top_scorer'
  if (/^(who has |who's taken )?(the )?most wickets$/.test(s)) return 'top_bowler'
  if (/^(what is |what's )?(the )?(current )?run rate$/.test(s)) return 'run_rate'
  if (/^(what is |what's )?(the )?score$/.test(s)) return 'score'
  try {
    const out = await llm('Classify a question about the current cricket match. Reply as JSON {"intent":"top_scorer"|"top_bowler"|"run_rate"|"score"|"other"}. Use "other" unless the intent fits exactly. A question naming a team, player, innings, over, past match or required rate is "other".', q)
    return out.intent
  } catch { return 'other' }
}

async function best(field, sum) {
  const [top] = await Ball.aggregate([
    { $match: { matchId: 'demo', cycle: state.cycle } },
    { $group: { _id: `$${field}`, n: { $sum: sum } } },
    { $sort: { n: -1, _id: 1 } }, { $limit: 1 },
  ])
  return top
}

export async function answer(q) {
  const intent = await intentOf(q)
  const s = state.latest?.score
  if (intent === 'other' || !s) return NO
  if (intent === 'score') return `${s.runs}/${s.wickets} after ${s.overs} overs.`
  if (intent === 'run_rate') return `The run rate is ${s.runRate}.`
  if (intent === 'top_scorer') {
    const t = await best('batter', '$runs')
    return t ? `${t._id} is the top scorer with ${t.n} runs.` : NO
  }
  if (intent === 'top_bowler') {
    const t = await best('bowler', { $cond: ['$wicket', 1, 0] })
    return t?.n ? `${t._id} has the most wickets: ${t.n}.` : 'No wickets have fallen yet.'
  }
  return NO
}