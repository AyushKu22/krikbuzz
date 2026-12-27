import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent } from '@/components/ui/card'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'
import { Skeleton } from '@/components/ui/skeleton'

const BUCKETS = ['0-5', '6-10', '11+']

const stored = () => {
  try { return JSON.parse(localStorage.getItem('session')) } catch { return null }
}

async function api(path, body, token) {
  const res = await fetch('/api' + path, {
    method: body ? 'POST' : 'GET',
    headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
    body: body && JSON.stringify(body),
  })
  const data = await res.json().catch(() => null)
  if (!res.ok || !data) {
    throw Object.assign(new Error(data?.error ?? 'Cannot reach the server. Try again.'), { status: res.status })
  }
  return data
}

function useLive() {
  const [balls, setBalls] = useState([])
  const [chat, setChat] = useState([])
  const [online, setOnline] = useState(false)
  const [summary, setSummary] = useState(null)
  useEffect(() => {
    let ws, timer, last = 0, stopped = false, seen = Date.now()
    const connect = () => {
      seen = Date.now()
      const proto = location.protocol === 'https:' ? 'wss' : 'ws'
      ws = new WebSocket(`${proto}://${location.host}/ws?matchId=demo&since=${last}`)
      ws.onopen = () => {
        setOnline(true)
        api('/matches/demo/summary').then(d => setSummary(d.summary)).catch(() => {})
      }
      ws.onmessage = e => {
        seen = Date.now()
        const m = JSON.parse(e.data)
        if (m.type === 'ball' && m.seq > last) { last = m.seq; setBalls(b => [m, ...b].slice(0, 60)) }
        if (m.type === 'commentary') setBalls(b => b.map(x => x.seq === m.seq ? { ...x, commentary: m.text } : x))
        if (m.type === 'chat') setChat(c => [...c, m].slice(-50))
        if (m.type === 'summary') setSummary(m)
      }
      ws.onclose = () => { setOnline(false); if (!stopped) timer = setTimeout(connect, 1000) }
    }
    api('/matches/demo')
      .then(d => { last = Math.max(0, (d.latest?.seq ?? 0) - 30) })
      .catch(() => {})
      .finally(() => !stopped && connect())
    api('/matches/demo/chat').then(d => setChat(d.messages)).catch(() => {})
    const watch = setInterval(() => {
      if (!ws || Date.now() - seen < 8000) return
      ws.onclose = ws.onmessage = null
      ws.close()
      clearTimeout(timer)
      setOnline(false)
      connect()
    }, 2000)
    return () => { stopped = true; clearInterval(watch); clearTimeout(timer); ws?.close() }
  }, [])
  return { balls, chat, online, summary }
}

const label = b => b.wicket ? 'W' : b.extraType === 'wide' ? 'Wd' : b.extraType === 'noball' ? 'Nb' : b.runs
const tone = b =>
  b.wicket ? 'bg-red-600 text-white'
  : b.runs === 6 ? 'bg-violet-700 text-white'
  : b.runs === 4 ? 'bg-blue-700 text-white'
  : 'bg-neutral-200 text-neutral-900'

function Ball({ b }) {
  return <span className={`grid size-8 shrink-0 place-items-center rounded-full text-sm font-bold ${tone(b)}`}>{label(b)}</span>
}

function Scoreboard({ balls, online }) {
  const now = balls[0]
  if (!now) return <Skeleton className="h-40 w-full rounded-xl" aria-label="Loading score" />
  const { runs, wickets, overs, runRate, target } = now.score
  const [done, part] = overs.split('.').map(Number)
  const left = 120 - (done * 6 + part)
  const thisOver = balls.filter(b => b.cycle === now.cycle && b.innings === now.innings && b.over === now.over).reverse()
  return (
    <header className="rounded-xl bg-emerald-900 p-4 text-white">
      <h2 className="text-lg font-bold">{now.score.match}</h2>
      <p className="text-sm">{online ? '● Live simulation' : 'Reconnecting…'} {now.score.team && `${now.score.team} batting`}</p>
      <h1 className="text-5xl font-bold tabular-nums">{runs}/{wickets}</h1>
      <p>Overs {overs}, run rate {runRate}</p>
      {target && <p className="font-semibold">
        {runs >= target ? 'Target reached' : `Need ${target - runs} from ${left} balls`}
      </p>}
      <ul className="mt-3 flex flex-wrap gap-2" aria-label="This over">
        {thisOver.map(b => <li key={b.seq}><Ball b={b} /></li>)}
      </ul>
    </header>
  )
}

export default function App() {
  const { balls, chat, online, summary } = useLive()
  const [session, setSession] = useState(stored)
  const [note, setNote] = useState('')
  const [answer, setAnswer] = useState('')
  const [board, setBoard] = useState([])
  const [open, setOpen] = useState(null)
  const [picked, setPicked] = useState('')
  const now = balls[0]
  const token = session?.token
  const overKey = open && `${open.cycle}-${open.innings}-${open.over}`

  useEffect(() => {
    api('/matches/demo').then(d => setOpen(d.open)).catch(() => {})
    api('/matches/demo/leaderboard').then(d => setBoard(d.leaderboard)).catch(() => {})
  }, [now?.innings, now?.over, now?.inningsOver])

  useEffect(() => {
    if (!note) return
    const t = setTimeout(() => setNote(''), 4000)
    return () => clearTimeout(t)
  }, [note])

  const signIn = next => {
    setSession(next)
    try { localStorage.setItem('session', JSON.stringify(next)) } catch { /* stays signed in until refresh */ }
  }

  const run = async fn => {
    try { await fn() } catch (e) {
      if (e.status === 401 && token) signIn(null)
      setNote(e.message)
    }
  }

  const submit = fn => e => {
    e.preventDefault()
    const form = e.currentTarget
    const values = Object.fromEntries(new FormData(form, e.nativeEvent.submitter))
    run(async () => { await fn(values); form.reset() })
  }

  const predict = bucket => run(async () => {
    await api('/matches/demo/predictions', { innings: open.innings, over: open.over, bucket }, token)
    setPicked(`${overKey}:${bucket}`)
    setNote(`Saved ${bucket} for over ${open.over}`)
  })

  return (
    <main className="mx-auto grid max-w-md gap-4 p-4 lg:max-w-5xl lg:grid-cols-2 lg:items-start">
      <div className="space-y-4">
        <Scoreboard balls={balls} online={online} />

        {summary && <Card><CardContent className="space-y-2">
          <h2 className="font-semibold">Innings {summary.innings} summary</h2>
          <p>{summary.text}</p>
          <ul className="list-disc pl-5">{summary.highlights.map(h => <li key={h}>{h}</li>)}</ul>
        </CardContent></Card>}

        <Card><CardContent className="space-y-3">
          {session ? <>
            <div className="flex items-center justify-between">
              <h2 className="font-semibold">{open ? `Runs in over ${open.over}, innings ${open.innings}?` : 'Predictions'}</h2>
              <Button variant="ghost" onClick={() => signIn(null)}>Log out</Button>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {BUCKETS.map(bucket => {
                const on = picked === `${overKey}:${bucket}`
                return <Button key={bucket} className="h-11" variant={on ? 'default' : 'outline'}
                  aria-pressed={on} disabled={!open} onClick={() => predict(bucket)}>{bucket}</Button>
              })}
            </div>
          </> : <form className="space-y-2" onSubmit={submit(async v => {
            signIn(await api(`/auth/${v.mode}`, v))
          })}>
            <h2 className="font-semibold">Log in to predict and chat</h2>
            <Input name="name" aria-label="Name" placeholder="Name (sign up only)" autoComplete="name" />
            <Input name="email" type="email" aria-label="Email" placeholder="Email" autoComplete="email" required />
            <Input name="password" type="password" aria-label="Password" placeholder="Password (6+ characters)" required />
            <div className="flex gap-2">
              <Button type="submit" name="mode" value="login">Log in</Button>
              <Button type="submit" name="mode" value="signup" variant="outline">Sign up</Button>
            </div>
          </form>}
        </CardContent></Card>
      </div>

      <Tabs defaultValue="balls">
        <TabsList className="w-full">
          <TabsTrigger value="balls">Balls</TabsTrigger>
          <TabsTrigger value="chat">Chat</TabsTrigger>
          <TabsTrigger value="ask">Ask</TabsTrigger>
          <TabsTrigger value="board">Leaders</TabsTrigger>
        </TabsList>

        <TabsContent value="balls">
          {!balls.length && <p>Waiting for the first ball.</p>}
          <ul>
            {balls.slice(0, 30).map((b, i) => <li key={b.seq}>
              {i > 0 && b.innings !== balls[i - 1].innings &&
                <h3 className="pt-4 font-semibold">{b.score.team} innings</h3>}
              <div className="flex items-center gap-3 border-b py-2">
                <span className="w-9 text-sm tabular-nums text-neutral-500">{b.over - 1}.{b.ballInOver}</span>
                <Ball b={b} />
                <p className="text-sm">{b.commentary}</p>
              </div>
            </li>)}
          </ul>
        </TabsContent>

        <TabsContent value="chat" className="space-y-3">
          {session ? <form className="flex gap-2" onSubmit={submit(v => api('/matches/demo/chat', v, token))}>
            <Input name="text" aria-label="Chat message" placeholder="Cheer here" maxLength={300} required />
            <Button type="submit">Send</Button>
          </form> : <p>Log in to join the chat.</p>}
          {!chat.length && <p>Be the first to cheer.</p>}
          <ul className="space-y-1">
            {[...chat].reverse().map(m => <li key={m.id ?? m._id}><b>{m.name}:</b> {m.text}</li>)}
          </ul>
        </TabsContent>

        <TabsContent value="ask" className="space-y-3">
          {session ? <form className="flex gap-2" onSubmit={submit(async v => {
            setAnswer((await api('/matches/demo/ask', v, token)).answer)
          })}>
            <Input name="question" aria-label="Ask the match" placeholder="Who is the top scorer?" required />
            <Button type="submit">Ask</Button>
          </form> : <p>Log in to ask about the match.</p>}
          <p aria-live="polite">{answer}</p>
        </TabsContent>

        <TabsContent value="board">
          {!board.length && <p>No points yet. Make a prediction to get on the board.</p>}
          <ol>
            {board.map((r, i) => <li key={r.userId} className="flex justify-between border-b py-2">
              <span>{i + 1}. {r.name}</span><b>{r.points}</b>
            </li>)}
          </ol>
        </TabsContent>
      </Tabs>

      <p role="status" className={note ? 'fixed inset-x-4 bottom-4 mx-auto max-w-md rounded-lg bg-neutral-900 p-3 text-white' : 'sr-only'}>{note}</p>
    </main>
  )
}