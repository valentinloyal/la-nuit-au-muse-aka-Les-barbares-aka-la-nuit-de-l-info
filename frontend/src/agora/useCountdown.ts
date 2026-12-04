import { useEffect, useState } from 'react'

/** Millisecondes restantes avant `deadline`, mises à jour chaque seconde. */
export function useCountdown(deadline: string | undefined) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (!deadline) return
    const timer = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [deadline])
  return deadline ? Math.max(0, new Date(deadline).getTime() - now) : undefined
}

const pad = (value: number) => String(value).padStart(2, '0')

/** « 3 j 04 h 12 min 05 s », ou sans les jours quand il en reste moins d’un. */
export function formatCountdown(milliseconds: number) {
  const total = Math.floor(milliseconds / 1000)
  const days = Math.floor(total / 86_400)
  const time = `${pad(Math.floor(total / 3600) % 24)} h ${pad(Math.floor(total / 60) % 60)} min ${pad(total % 60)} s`
  return days > 0 ? `${days} j ${time}` : time
}
