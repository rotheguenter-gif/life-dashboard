import type { Session } from '@supabase/supabase-js'
import { useEffect, useState } from 'react'
import { supabase, useSynced } from './sync'
import Timeline from './Timeline'
import Commute from './Commute'
import Checkin from './Checkin'
import Habits from './Habits'
import Review from './Review'
import Food, { addItems, type Item } from './Food'

type Todo = { text: string; done: boolean }
type Note = { id: number; text: string }
type Weather = { temp: number; icon: string; place: string }

const HOME = { name: 'Unterbach', lat: 51.2, lon: 6.89 }
const WORK = { name: 'Niederheidt', lat: 50.96, lon: 6.12 }

// Während der Arbeitszeit zählt der Arbeitsort, sonst der Wohnort.
function currentPlace(now = new Date()) {
  const day = now.getDay()
  const hour = now.getHours() + now.getMinutes() / 60
  const end = day === 5 ? 12 : 15.5
  return day >= 1 && day <= 5 && hour >= 6 && hour < end ? WORK : HOME
}

function load<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : fallback
  } catch {
    return fallback
  }
}

function useStored<T>(key: string, fallback: T) {
  const [value, setValue] = useState<T>(() => load(key, fallback))
  useEffect(() => localStorage.setItem(key, JSON.stringify(value)), [key, value])
  return [value, setValue] as const
}

function sky(icon: string) {
  if (icon.includes('thunder')) return { kind: 'storm', label: 'Gewitter' }
  if (['rain', 'sleet', 'hail'].includes(icon)) return { kind: 'rain', label: 'Regen' }
  if (icon === 'snow') return { kind: 'snow', label: 'Schnee' }
  if (icon === 'fog') return { kind: 'fog', label: 'Nebel' }
  if (icon === 'clear-night' || icon === 'partly-cloudy-night') return { kind: 'night', label: 'Klare Nacht' }
  if (icon === 'clear-day') return { kind: 'sun', label: 'Sonnig' }
  if (icon === 'partly-cloudy-day') return { kind: 'sun', label: 'Heiter' }
  return { kind: 'cloud', label: icon === 'wind' ? 'Windig' : 'Bewölkt' }
}

function useWeather() {
  const [weather, setWeather] = useStored<Weather | null>('weather', null)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    async function refresh() {
      const p = currentPlace()
      try {
        const res = await fetch(`https://api.brightsky.dev/current_weather?lat=${p.lat}&lon=${p.lon}`)
        if (!res.ok) throw new Error(String(res.status))
        const data = await res.json()
        setWeather({ temp: data.weather.temperature, icon: data.weather.icon ?? 'cloudy', place: p.name })
        setFailed(false)
      } catch {
        setFailed(true)
      }
    }
    refresh()
    const timer = setInterval(refresh, 10 * 60 * 1000)
    return () => clearInterval(timer)
  }, [setWeather])
  return { weather, failed }
}

function Dashboard({ userId }: { userId: string }) {
  const { weather, failed } = useWeather()
  const [todos, setTodos, todosFailed] = useSynced<Todo[]>(userId, 'top3', [0, 1, 2].map(() => ({ text: '', done: false })))
  const [notes, setNotes, notesFailed] = useSynced<Note[]>(userId, 'notes', [])
  const [draft, setDraft] = useState('')
  const [shopping, setShopping] = useSynced<Item[]>(userId, 'shopping', [])
  const now = sky(weather?.icon ?? 'cloudy')

  const change = (i: number, patch: Partial<Todo>) =>
    setTodos(todos.map((t, n) => (n === i ? { ...t, ...patch } : t)))

  // Ein freies Feld ist leer oder schon abgehakt.
  const free = todos.findIndex((t) => !t.text.trim() || t.done)
  const toTask = (note: Note) => {
    change(free, { text: note.text, done: false })
    setNotes(notes.filter((x) => x.id !== note.id))
  }

  return (
    <div className={`sky ${now.kind}`}>
      <div className="deco" aria-hidden="true" />
      <main>
        <header>
          <h1>Heute</h1>
          <p>{new Date().toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' })}</p>
          <p className="weather">
            {weather ? `${Math.round(weather.temp)} °C, ${now.label}, ${weather.place}` : 'Wetter wird geladen …'}
          </p>
          {failed && <p>Keine Verbindung zum Wetterdienst, du siehst den letzten Stand.</p>}
          {(todosFailed || notesFailed) && <p>Noch nicht synchronisiert, die Einträge sind lokal gespeichert.</p>}
          <button onClick={() => void supabase.auth.signOut()}>Abmelden</button>
        </header>

        <Commute />

        <Timeline userId={userId} />

        <Checkin userId={userId} />

        <section className="top3">
          <h2>Deine Top 3</h2>
          {todos.map((t, i) => (
            <div className="row" key={i}>
              <input type="checkbox" checked={t.done} aria-label={`Priorität ${i + 1} erledigt`}
                onChange={(e) => change(i, { done: e.target.checked })} />
              <input type="text" value={t.text} className={t.done ? 'done' : ''} placeholder={`Priorität ${i + 1}`}
                aria-label={`Priorität ${i + 1}`} onChange={(e) => change(i, { text: e.target.value })} />
            </div>
          ))}
        </section>

        <section className="notes">
          <h2>Gedanken</h2>
          <form className="row" onSubmit={(e) => {
            e.preventDefault()
            if (!draft.trim()) return
            setNotes([{ id: Date.now(), text: draft.trim() }, ...notes])
            setDraft('')
          }}>
            <input type="text" value={draft} placeholder="Was geht dir durch den Kopf?" aria-label="Neuer Gedanke"
              onChange={(e) => setDraft(e.target.value)} />
            <button>Merken</button>
          </form>
          <ul>
            {notes.map((n) => (
              <li key={n.id}>
                <span>{n.text}</span>
                <div className="actions">
                  <button onClick={() => toTask(n)} disabled={free < 0}>{free < 0 ? 'Top 3 voll' : 'Als Aufgabe'}</button>
                  <a className="button" target="_blank" rel="noreferrer"
                    href={`https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(n.text)}`}>Als Termin</a>
                  <button onClick={() => {
                    setShopping(addItems(shopping, [n.text]))
                    setNotes(notes.filter((x) => x.id !== n.id))
                  }}>Als Einkauf</button>
                  <button onClick={() => setNotes(notes.filter((x) => x.id !== n.id))}>Löschen</button>
                </div>
              </li>
            ))}
          </ul>
        </section>

        <Habits userId={userId} />

        <Food userId={userId} list={shopping} setList={setShopping} />

        <Review userId={userId} todos={todos} notes={notes} onApply={(texts) => {
          setTodos([0, 1, 2].map((i) => ({ text: texts[i] ?? '', done: false })))
          setNotes(notes.filter((n) => !texts.includes(n.text)))
        }} />
      </main>
    </div>
  )
}

function Login() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [message, setMessage] = useState('')
  return (
    <div className="sky cloud">
      <main>
        <section className="notes">
          <h2>Anmelden</h2>
          <form onSubmit={async (e) => {
            e.preventDefault()
            const { error } = await supabase.auth.signInWithPassword({ email, password })
            setMessage(error ? `Anmeldung fehlgeschlagen: ${error.message}` : '')
          }}>
            <div className="row"><input type="text" inputMode="email" autoComplete="username" placeholder="E-Mail"
              aria-label="E-Mail" value={email} onChange={(e) => setEmail(e.target.value)} /></div>
            <div className="row"><input type="password" autoComplete="current-password" placeholder="Passwort"
              aria-label="Passwort" value={password} onChange={(e) => setPassword(e.target.value)} /></div>
            <button>Anmelden</button>
          </form>
          <p>{message}</p>
        </section>
      </main>
    </div>
  )
}

export default function App() {
  const [session, setSession] = useState<Session | null>()
  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((_event, next) => setSession(next))
    return () => data.subscription.unsubscribe()
  }, [])
  if (session === undefined) return null
  return session ? <Dashboard key={session.user.id} userId={session.user.id} /> : <Login />
}
