import { useEffect, useState } from 'react'
import { supabase } from './sync'

type Route = { seconds: number; delay: number; km: number; from: string; to: string }
type Trip = { toWork: boolean; at: Date }

const at = (base: Date, hour: number, minute = 0) => {
  const d = new Date(base)
  d.setHours(hour, minute, 0, 0)
  return d
}
const time = (d: Date) => d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })

// Welche Fahrt steht als Nächstes an?
function nextTrip(now: Date): Trip {
  const workday = (d: Date) => d.getDay() >= 1 && d.getDay() <= 5
  if (workday(now)) {
    const end = now.getDay() === 5 ? at(now, 12) : at(now, 15, 30)
    if (now < at(now, 6)) return { toWork: true, at: at(now, 5) }
    if (now.getTime() < end.getTime() + 3 * 3600_000) return { toWork: false, at: end }
  }
  const day = new Date(now)
  do day.setDate(day.getDate() + 1)
  while (!workday(day))
  return { toWork: true, at: at(day, 5) }
}

export default function Commute() {
  const [state, setState] = useState<{ trip: Trip; route: Route } | null>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    async function load() {
      const trip = nextTrip(new Date())
      const departAt = trip.at > new Date() ? trip.at.toISOString() : undefined
      const res = await supabase.functions.invoke('pendel', { body: { toWork: trip.toWork, departAt } })
      setFailed(!!res.error)
      if (!res.error) setState({ trip, route: res.data })
    }
    void load()
    const timer = setInterval(() => void load(), 5 * 60 * 1000)
    return () => clearInterval(timer)
  }, [])

  if (!state) return <section className="commute"><h2>Pendeln</h2><p>{failed ? 'Verkehrsdaten gerade nicht erreichbar.' : 'Route wird geladen …'}</p></section>

  const { trip, route } = state
  const depart = new Date(Math.max(trip.at.getTime(), Date.now()))
  const arrive = new Date(depart.getTime() + route.seconds * 1000)
  // 10 Minuten Reserve bis Arbeitsbeginn um 6 Uhr
  const latest = new Date(at(trip.at, 6).getTime() - (route.seconds + 600) * 1000)
  return (
    <section className="commute">
      <h2>{trip.toWork ? 'Zur Arbeit' : 'Nach Hause'}</h2>
      <p><b>{Math.round(route.seconds / 60)} min</b>, {route.km} km
        {route.delay >= 60 && `, davon ${Math.round(route.delay / 60)} min Stau`}</p>
      <p>{trip.at.toLocaleDateString('de-DE', { weekday: 'long' })}: ab {time(depart)}, an {time(arrive)}</p>
      {trip.toWork && <p>Spätestens losfahren um <b>{time(latest)}</b></p>}
      <p><small>{route.from} nach {route.to}</small></p>
      {failed && <p>Stand nicht mehr aktuell.</p>}
    </section>
  )
}
