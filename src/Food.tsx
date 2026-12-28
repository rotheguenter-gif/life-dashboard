import { useState } from 'react'
import { useSynced } from './sync'

export type Item = { id: string; text: string; done: boolean }
type Dish = { name: string; items: string[] }
type Props = { userId: string; list: Item[]; setList: (next: Item[]) => void }

export const addItems = (list: Item[], texts: string[]) => {
  const open = new Set(list.filter((i) => !i.done).map((i) => i.text.toLowerCase()))
  const fresh = texts.filter((t) => !open.has(t.toLowerCase()))
  return [...list, ...fresh.map((text) => ({ id: `${Date.now()}-${text}`, text, done: false }))]
}

const BASE: Dish[] = [
  { name: 'Spaghetti Aglio e Olio (15 min)', items: ['Spaghetti', 'Knoblauch', 'Olivenöl', 'Parmesan'] },
  { name: 'Wraps mit Hähnchen (20 min)', items: ['Wraps', 'Hähnchenbrust', 'Salat', 'Tomaten', 'Joghurt'] },
  { name: 'Gemüsepfanne mit Reis (20 min)', items: ['Reis', 'TK-Pfannengemüse', 'Sojasoße', 'Eier'] },
  { name: 'Gnocchi mit Tomate und Mozzarella (15 min)', items: ['Gnocchi', 'Passierte Tomaten', 'Mozzarella', 'Basilikum'] },
  { name: 'Rührei mit Brot und Salat (10 min)', items: ['Eier', 'Brot', 'Salat', 'Butter'] },
  { name: 'Chili aus einem Topf (30 min)', items: ['Hackfleisch', 'Kidneybohnen', 'Mais', 'Passierte Tomaten', 'Zwiebeln'] },
]
const DAYS = ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag']

export default function Food({ userId, list, setList }: Props) {
  const [plan, setPlan] = useSynced<string[]>(userId, 'mealplan', ['', '', '', '', ''])
  const [own, setOwn] = useSynced<Dish[]>(userId, 'dishes', [])
  const [item, setItem] = useState('')
  const [dish, setDish] = useState('')
  const [parts, setParts] = useState('')
  const dishes = [...BASE, ...own]
  const needed = plan.flatMap((name) => dishes.find((d) => d.name === name)?.items ?? [])

  return (
    <>
      <section className="food">
        <h2>Essen in der Woche</h2>
        {DAYS.map((day, i) => (
          <label className="row" key={day}>
            <span className="dayname">{day}</span>
            <select value={plan[i]} onChange={(e) => setPlan(plan.map((p, n) => (n === i ? e.target.value : p)))}>
              <option value="">offen</option>
              {dishes.map((d) => <option key={d.name}>{d.name}</option>)}
            </select>
          </label>
        ))}
        <button disabled={needed.length === 0} onClick={() => setList(addItems(list, [...new Set(needed)]))}>Zutaten auf die Liste</button>
        <details>
          <summary>+ Eigenes Gericht</summary>
          <form onSubmit={(e) => {
            e.preventDefault()
            if (!dish.trim() || dishes.some((d) => d.name === dish.trim())) return
            setOwn([...own, { name: dish.trim(), items: parts.split(',').map((p) => p.trim()).filter(Boolean) }])
            setDish('')
            setParts('')
          }}>
            <div className="row"><input type="text" value={dish} placeholder="Name" aria-label="Name des Gerichts" onChange={(e) => setDish(e.target.value)} /></div>
            <div className="row"><input type="text" value={parts} placeholder="Zutaten, mit Komma getrennt" aria-label="Zutaten" onChange={(e) => setParts(e.target.value)} /></div>
            <button>Speichern</button>
          </form>
        </details>
      </section>

      <section className="shopping">
        <h2>Einkaufsliste</h2>
        {list.map((i) => (
          <label className="row" key={i.id}>
            <input type="checkbox" checked={i.done}
              onChange={() => setList(list.map((x) => (x.id === i.id ? { ...x, done: !x.done } : x)))} />
            <span className={i.done ? 'done' : ''}>{i.text}</span>
          </label>
        ))}
        <form className="row" onSubmit={(e) => {
          e.preventDefault()
          if (!item.trim()) return
          setList(addItems(list, [item.trim()]))
          setItem('')
        }}>
          <input type="text" value={item} placeholder="Artikel" aria-label="Artikel" onChange={(e) => setItem(e.target.value)} />
          <button>Dazu</button>
        </form>
        {list.some((i) => i.done) && <button onClick={() => setList(list.filter((i) => !i.done))}>Erledigte entfernen</button>}
      </section>
    </>
  )
}
