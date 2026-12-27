import { useEffect, useState } from 'react'
import { supabase } from './sync'

type Event = { id: string; title: string; allDay: boolean; start: string; end: string }
type Data = { day: string; connected: boolean; events: Event[] }

const time = (iso: string) => new Date(iso).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })

export default function Timeline({ userId }: { userId: string }) {
  const key = `${userId}:calendar`
  const [data, setData] = useState<Data | null>(() => {
    const saved: Data | null = JSON.parse(localStorage.getItem(key) ?? 'null')
    return saved?.day === new Date().toDateString() ? saved : null
  })
  const [problem, setProblem] = useState('')

  useEffect(() => {
    async function load() {
      const from = new Date()
      from.setHours(0, 0, 0, 0)
      const to = new Date(from)
      to.setDate(to.getDate() + 1)
      const res = await supabase.functions.invoke('google-auth', {
        body: { action: 'events', from: from.toISOString(), to: to.toISOString() },
      })
      if (res.error) return setProblem('Kalender gerade nicht erreichbar.')
      const next = { day: from.toDateString(), connected: res.data.connected, events: res.data.events ?? [] }
      localStorage.setItem(key, JSON.stringify(next))
      setData(next)
      setProblem('')
    }
    void load()
    const timer = setInterval(() => void load(), 5 * 60 * 1000)
    return () => clearInterval(timer)
  }, [key])

  async function connect() {
    const res = await supabase.functions.invoke('google-auth', { body: { action: 'connect' } })
    if (res.error) return setProblem('Verbinden hat nicht geklappt.')
    window.location.href = res.data.url
  }

  const timed = data?.events.filter((e) => !e.allDay) ?? []
  return (
    <section className="timeline">
      <h2>Dein Tag</h2>
      {problem && <p>{problem}</p>}
      {data && !data.connected && <button onClick={() => void connect()}>Google Kalender verbinden</button>}
      {data?.connected && data.events.length === 0 && <p>Heute stehen keine Termine an.</p>}
      <ul>
        {data?.events.filter((e) => e.allDay).map((e) => <li key={e.id}>Ganztägig: {e.title}</li>)}
        {timed.map((e, i) => {
          // Lücke zum bisher spätesten Ende davor, in Minuten
          const before = Math.max(...timed.slice(0, i).map((x) => Date.parse(x.end)))
          const gap = Math.round((Date.parse(e.start) - before) / 60000)
          return (
            <li key={e.id}>
              {i > 0 && <small>{gap < 0 ? 'Überschneidung' : gap < 15 ? `Nur ${gap} min Puffer` : `${gap} min frei`}</small>}
              <span><b>{time(e.start)}–{time(e.end)}</b> {e.title}</span>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
