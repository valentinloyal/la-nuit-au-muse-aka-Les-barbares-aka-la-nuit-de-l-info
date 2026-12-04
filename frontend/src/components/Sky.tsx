import { useEffect, useState } from 'react'
import { skyAt } from '../lib/sky'

/** Progression du défilement de la page, de 0 à 1. */
function useScrollProgress(): number {
  const [progress, setProgress] = useState(0)
  useEffect(() => {
    let frame = 0
    const update = () => {
      frame = 0
      const max = document.documentElement.scrollHeight - window.innerHeight
      setProgress(max > 0 ? window.scrollY / max : 0)
    }
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update)
    }
    update()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
    }
  }, [])
  return progress
}

// Étoiles fixes, placées une fois pour toutes (pseudo-aléatoire reproductible).
const STARS = Array.from({ length: 90 }, (_, i) => {
  const seed = (i * 7919) % 1000
  return { x: (seed * 37) % 100, y: (seed * 61) % 70, r: seed % 3 === 0 ? 1.6 : 1, o: 0.4 + (seed % 6) / 10 }
})

/** Fond fixe de la page : le ciel passe de la nuit au jour au fil des années. */
export default function Sky() {
  const sky = skyAt(useScrollProgress())

  useEffect(() => {
    document.documentElement.dataset.sky = sky.darkText ? 'day' : 'night'
  }, [sky.darkText])

  return (
    <div aria-hidden="true" className="fixed inset-0 -z-10 overflow-hidden" data-testid="sky">
      <div className="absolute inset-0" style={{ background: `linear-gradient(${sky.top}, ${sky.bottom})` }} />
      <svg className="absolute inset-0 size-full" style={{ opacity: sky.night }} preserveAspectRatio="none">
        {STARS.map((star) => (
          <circle key={`${star.x}-${star.y}`} cx={`${star.x}%`} cy={`${star.y}%`} r={star.r} fill="#fff" opacity={star.o} />
        ))}
      </svg>
      <div
        className="absolute left-[38vw] top-[7vh] size-16 sm:left-[58vw] rounded-full bg-[#fdf6e3] shadow-[inset_-14px_-6px_0_0_#d9d2bd,0_0_80px_10px_rgba(253,246,227,0.25)] sm:size-24"
        style={{ opacity: sky.night }}
      />
      <div
        className="absolute left-1/2 size-[26rem] -translate-x-1/2 rounded-full bg-[radial-gradient(circle,#fff6d6_0%,#ffd27a_35%,rgba(255,190,110,0)_70%)]"
        style={{ top: `${100 - sky.sun * 85}%`, opacity: sky.sun > 0 ? 1 : 0 }}
      />
    </div>
  )
}
