import { createClient } from '@supabase/supabase-js'
import { useCallback, useEffect, useRef, useState } from 'react'

export const supabase = createClient(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
)

type Local<T> = { value: T; dirty: boolean }

// Speichert zuerst lokal und gleicht dann mit Supabase ab.
export function useSynced<T>(userId: string, key: string, fallback: T) {
  const storageKey = `${userId}:${key}`
  const [initial] = useState<Local<T>>(() => {
    const saved = localStorage.getItem(storageKey)
    if (saved) return JSON.parse(saved)
    const old = localStorage.getItem(key) // Einträge von vor der Anmeldung
    return old ? { value: JSON.parse(old), dirty: true } : { value: fallback, dirty: false }
  })
  const local = useRef(initial)
  const timer = useRef(0)
  const [value, setValue] = useState(initial.value)
  const [failed, setFailed] = useState(false)

  const store = useCallback((next: Local<T>) => {
    local.current = next
    localStorage.setItem(storageKey, JSON.stringify(next))
    setValue(next.value)
  }, [storageKey])

  const sync = useCallback(async () => {
    if (local.current.dirty) {
      const sent = local.current.value
      const { error } = await supabase.from('user_data')
        .upsert({ user_id: userId, key, value: sent, updated_at: new Date().toISOString() })
      setFailed(!!error)
      if (!error && local.current.value === sent) store({ value: sent, dirty: false })
    } else {
      const { data, error } = await supabase.from('user_data').select('value').eq('key', key).maybeSingle()
      setFailed(!!error)
      if (data && !local.current.dirty) store({ value: data.value as T, dirty: false })
    }
  }, [userId, key, store])

  useEffect(() => {
    const run = () => void sync()
    run()
    const channel = supabase.channel(`${key}-${Math.random()}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'user_data', filter: `user_id=eq.${userId}` }, run)
      .subscribe()
    window.addEventListener('online', run)
    document.addEventListener('visibilitychange', run)
    return () => {
      void supabase.removeChannel(channel)
      window.removeEventListener('online', run)
      document.removeEventListener('visibilitychange', run)
    }
  }, [userId, key, sync])

  const update = (next: T) => {
    store({ value: next, dirty: true })
    clearTimeout(timer.current)
    timer.current = window.setTimeout(() => void sync(), 600)
  }
  return [value, update, failed] as const
}
