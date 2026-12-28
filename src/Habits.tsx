import { useState } from 'react'
import { useSynced } from './sync'

type Habit = { id: number; name: string; days: string[] }
const dayKey = (back: number) => {
  const d = new Date()
  d.setDate(d.getDate() - back)
  return d.toLocaleDateString('sv-SE')
}

export default function Habits({ userId }: { userId: string }) {
  const [habits, setHabits, failed] = useSynced<Habit[]>(userId, 'habits', [])
  const [name, setName] = useState('')

  const toggle = (habit: Habit) => {
    const day = dayKey(0)
    const days = habit.days.includes(day) ? habit.days.filter((d) => d !== day) : [...habit.days, day]
    setHabits(habits.map((h) => (h.id === habit.id ? { ...h, days: days.slice(-400) } : h)))
  }

  return (
    <section className="habits">
      <h2>Gewohnheiten</h2>
      <ul>
        {habits.map((h) => (
          <li key={h.id}>
            <span>{h.name} <small>{[0, 1, 2, 3, 4, 5, 6].filter((i) => h.days.includes(dayKey(i))).length} von 7 Tagen</small></span>
            <span>
              <button aria-pressed={h.days.includes(dayKey(0))} onClick={() => toggle(h)}>
                {h.days.includes(dayKey(0)) ? '✓ Erledigt' : 'Heute'}
              </button>{' '}
              <button aria-label={`${h.name} entfernen`} onClick={() => setHabits(habits.filter((x) => x.id !== h.id))}>✕</button>
            </span>
          </li>
        ))}
      </ul>
      <form className="row" onSubmit={(e) => {
        e.preventDefault()
        if (!name.trim()) return
        setHabits([...habits, { id: Date.now(), name: name.trim(), days: [] }])
        setName('')
      }}>
        <input type="text" value={name} placeholder="Neue Gewohnheit" aria-label="Neue Gewohnheit" onChange={(e) => setName(e.target.value)} />
        <button>Hinzufügen</button>
      </form>
      {failed && <p>Noch nicht synchronisiert.</p>}
    </section>
  )
}
