import { useSynced } from './sync'

type Entry = { day: string; slot: string; energy?: number; mood?: number }
const LEVELS = ['Niedrig', 'Mittel', 'Hoch']
const MOODS = ['😕', '🙂', '😄']

const today = () => new Date().toLocaleDateString('sv-SE')
const currentSlot = () => {
  const h = new Date().getHours()
  return h < 11 ? 'morgens' : h < 16 ? 'mittags' : 'abends'
}

export default function Checkin({ userId }: { userId: string }) {
  const [entries, setEntries, failed] = useSynced<Entry[]>(userId, 'checkins', [])
  const day = today()
  const slot = currentSlot()
  const current = entries.find((e) => e.day === day && e.slot === slot)

  const save = (patch: Partial<Entry>) =>
    setEntries([...entries.filter((e) => e !== current), { ...current, day, slot, ...patch }].slice(-270))

  // Bestes Zeitfenster aus den bisherigen Angaben, erst ab 3 Werten je Fenster
  const best = ['morgens', 'mittags', 'abends']
    .map((name) => {
      const values = entries.filter((e) => e.slot === name && e.energy !== undefined).map((e) => e.energy!)
      return { name, count: values.length, mean: values.reduce((a, b) => a + b, 0) / values.length }
    })
    .filter((s) => s.count >= 3)
    .sort((a, b) => b.mean - a.mean)[0]

  return (
    <section className="checkin">
      <h2>Wie geht es dir {slot}?</h2>
      <div className="choices" role="group" aria-label="Energie">
        {LEVELS.map((label, i) => (
          <button key={label} aria-pressed={current?.energy === i} onClick={() => save({ energy: i })}>{label}</button>
        ))}
      </div>
      <div className="choices" role="group" aria-label="Stimmung">
        {MOODS.map((face, i) => (
          <button key={face} aria-label={['schlecht', 'gut', 'sehr gut'][i]} aria-pressed={current?.mood === i}
            onClick={() => save({ mood: i })}>{face}</button>
        ))}
      </div>
      {current?.energy === 0 && <p>Gerade lieber etwas Leichtes. Schweres kann warten.</p>}
      {current?.energy === 2 && <p>Guter Moment für deine schwerste Aufgabe.</p>}
      {best && <p>Bisher hast du {best.name} die meiste Energie.</p>}
      {failed && <p>Noch nicht synchronisiert.</p>}
    </section>
  )
}
