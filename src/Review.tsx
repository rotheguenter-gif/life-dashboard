import { useState } from 'react'
import { useSynced } from './sync'

type Todo = { text: string; done: boolean }
type Props = { userId: string; todos: Todo[]; notes: { text: string }[]; onApply: (texts: string[]) => void }
type Entry = { day: string; good: string }

export default function Review({ userId, todos, notes, onApply }: Props) {
  const [reviews, setReviews] = useSynced<Entry[]>(userId, 'reviews', [])
  const [picked, setPicked] = useState<string[] | null>(null)
  const [saved, setSaved] = useState(false)
  const day = new Date().toLocaleDateString('sv-SE')
  const good = reviews.find((r) => r.day === day)?.good ?? ''

  // Vorschlag: zuerst Unerledigtes, dann die ältesten Gedanken
  const open = todos.filter((t) => t.text.trim() && !t.done).map((t) => t.text)
  const candidates = [...new Set([...open, ...notes.map((n) => n.text).reverse()])]
  const chosen = (picked ?? candidates.slice(0, 3)).filter((c) => candidates.includes(c))

  const toggle = (text: string) => {
    setSaved(false)
    setPicked(chosen.includes(text) ? chosen.filter((c) => c !== text) : [...chosen, text].slice(0, 3))
  }

  return (
    <section className="review">
      <details open={new Date().getHours() >= 18}>
        <summary>Abend-Review</summary>
        <p>Heute erledigt: {todos.filter((t) => t.done && t.text).length} von {todos.filter((t) => t.text).length}</p>
        <div className="row">
          <input type="text" value={good} placeholder="Was lief heute gut?" aria-label="Was lief heute gut?"
            onChange={(e) => setReviews([...reviews.filter((r) => r.day !== day), { day, good: e.target.value }].slice(-400))} />
        </div>
        <h3>Top 3 für morgen</h3>
        {candidates.length === 0 && <p>Nichts offen. Trag neue Gedanken ein, dann schlage ich sie hier vor.</p>}
        {candidates.map((c) => (
          <label className="row" key={c}>
            <input type="checkbox" checked={chosen.includes(c)} disabled={!chosen.includes(c) && chosen.length >= 3}
              onChange={() => toggle(c)} />
            {c}
          </label>
        ))}
        <button disabled={chosen.length === 0} onClick={() => { onApply(chosen); setPicked(null); setSaved(true) }}>
          Übernehmen
        </button>
        {saved && <p>Steht in deinen Top 3.</p>}
      </details>
    </section>
  )
}
