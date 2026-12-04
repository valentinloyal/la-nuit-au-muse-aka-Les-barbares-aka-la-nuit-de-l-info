import type { CSSProperties, ReactNode } from 'react'
import TopBar from '../components/TopBar'
import { Link } from '../navigation'
import './salon.css'

/** Étoiles fixes du salon : positions déterministes pour un rendu stable. */
function starSize(index: number) {
  if (index % 9 === 0) return 2.2
  return index % 3 === 0 ? 1.5 : 1
}

const STARS = Array.from({ length: 70 }, (_, index) => ({
  id: `etoile-${index}`,
  x: (index * 47.3) % 100,
  y: (index * 29.7) % 100,
  size: starSize(index),
  delay: (index % 7) * 0.6,
}))

export function SalonBackdrop() {
  return (
    <div className="salon-backdrop" aria-hidden="true">
      {STARS.map((star) => (
        <span key={star.id} className="salon-star" style={{
          left: `${star.x}%`, top: `${star.y * 0.7}%`, width: star.size, height: star.size,
          animationDelay: `${star.delay}s`,
        } as CSSProperties} />
      ))}
    </div>
  )
}

/** Gabarit commun du casino, des caisses et du compte : ciel de nuit, barre du haut et en-tête. */
export function SalonLayout({ eyebrow, title, intro, aside, back, accent, children }: {
  eyebrow?: string
  title: ReactNode
  intro?: ReactNode
  aside?: ReactNode
  back?: { href: string; label: string }
  accent?: string
  children: ReactNode
}) {
  return (
    <div className="salon" style={accent ? { '--case-accent': accent } as CSSProperties : undefined}>
      <SalonBackdrop />
      <TopBar />
      <main className="salon-shell">
        {back && <Link className="salon-back" href={back.href}>{back.label}</Link>}
        <header className="salon-heading">
          <div>
            {eyebrow && <p className="salon-eyebrow">{eyebrow}</p>}
            <h1 tabIndex={-1}>{title}</h1>
            {intro && <div className="salon-intro">{intro}</div>}
          </div>
          {aside && <div className="salon-aside">{aside}</div>}
        </header>
        {children}
      </main>
    </div>
  )
}
