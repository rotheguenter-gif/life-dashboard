import { useEffect, useState } from 'react'
import { supabase } from './sync'

type Event = { id: string; title: string; allDay: boolean; start: string; end: string }
type Data = { day: string; connected: boolean; events: Event[] }

const time = (iso: string) => new Date(iso).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })

export default function Timeline({ userId }: { userId: string }) {
  const key = `${userId}:week`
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
      to.setDate(to.getDate() + 7)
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
    // Nach dem Speichern in Google sofort neu laden
    const back = () => { if (document.visibilityState === 'visible') void load() }
    document.addEventListener('visibilitychange', back)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', back)
    }
  }, [key])

  async function connect() {
    const res = await supabase.functions.invoke('google-auth', { body: { action: 'connect' } })
    if (res.error) return setProblem('Verbinden hat nicht geklappt.')
    window.location.href = res.data.url
  }

  const days = Array.from({ length: 7 }, (_, i) => {
    const from = new Date()
    from.setHours(0, 0, 0, 0)
    from.setDate(from.getDate() + i)
    const to = new Date(from)
    to.setDate(to.getDate() + 1)
    // Ganztägige Termine haben nur ein Datum und zählen nach Ortszeit
    const ms = (v: string) => new Date(v.length === 10 ? `${v}T00:00` : v).getTime()
    const events = data?.events.filter((e) => ms(e.start) < to.getTime() && ms(e.end) > from.getTime()) ?? []
    return { from, events }
  })

  return (
    <section className="timeline">
      <h2>Deine nächsten 7 Tage</h2>
      {problem && <p>{problem}</p>}
      {data && !data.connected && <button onClick={() => void connect()}>Google Kalender verbinden</button>}
      <NewEvent />
      {data?.connected && (
        <div className="week">
          {days.map(({ from, events }, d) => {
            const timed = events.filter((e) => !e.allDay)
            return (
              <div className="day" key={from.toISOString()}>
                <h3>{d === 0 ? 'Heute' : from.toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'numeric' })}</h3>
                <ul>
                  {events.length === 0 && <li><small>Frei</small></li>}
                  {events.filter((e) => e.allDay).map((e) => <li key={e.id}>Ganztägig: {e.title}</li>)}
                  {timed.map((e, i) => {
                    const before = Math.max(...timed.slice(0, i).map((x) => Date.parse(x.end)))
                    const gap = Math.round((Date.parse(e.start) - before) / 60000)
                    return (
                      <li key={e.id}>
                        {i > 0 && gap < 15 && <small>{gap < 0 ? 'Überschneidung' : `Nur ${gap} min Puffer`}</small>}
                        <b>{time(e.start)}–{time(e.end)}</b> {e.title}
                      </li>
                    )
                  })}
                </ul>
              </div>
            )
          })}
        </div>
      )}
    </section>
  )
}

function NewEvent() {
  const [title, setTitle] = useState('')
  const [date, setDate] = useState('')
  const [from, setFrom] = useState('17:00')
  const [to, setTo] = useState('18:00')

  return (
    <details>
      <summary>+ Neuer Termin</summary>
      <form onSubmit={(e) => {
        e.preventDefault()
        const end = new Date(`${date}T${to}`)
        if (to <= from) end.setDate(end.getDate() + 1) // geht über Mitternacht
        const pad = (n: number) => String(n).padStart(2, '0')
        const endDay = `${end.getFullYear()}${pad(end.getMonth() + 1)}${pad(end.getDate())}`
        const dates = `${date.replaceAll('-', '')}T${from.replace(':', '')}00/${endDay}T${to.replace(':', '')}00`
        const params = new URLSearchParams({ action: 'TEMPLATE', text: title, dates, ctz: 'Europe/Berlin' })
        window.open(`https://calendar.google.com/calendar/render?${params}`, '_blank', 'noopener')
      }}>
        <div className="row"><input type="text" required placeholder="Titel" aria-label="Titel" value={title} onChange={(e) => setTitle(e.target.value)} /></div>
        <div className="row"><input type="date" required aria-label="Datum" value={date} onChange={(e) => setDate(e.target.value)} /></div>
        <div className="row">
          <input type="time" required aria-label="Beginn" value={from} onChange={(e) => setFrom(e.target.value)} />
          <input type="time" required aria-label="Ende" value={to} onChange={(e) => setTo(e.target.value)} />
        </div>
        <button>In Google speichern</button>
      </form>
    </details>
  )
}
