import type { ReactNode } from 'react'
import technology from '../assets/events/technologie.svg'

/** Illustrations utilisées lorsque les événements n’ont pas de photo. */
const seeded = (n: number) => Array.from({ length: n }, (_, i) => ((i + 1) * 7919) % 997)

function Space() {
  return (
    <>
      <defs>
        <linearGradient id="space-bg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0b0624" />
          <stop offset="1" stopColor="#2a1260" />
        </linearGradient>
        <radialGradient id="space-planet" cx="0.35" cy="0.3" r="0.8">
          <stop offset="0" stopColor="#ffb38a" />
          <stop offset="0.55" stopColor="#d4517a" />
          <stop offset="1" stopColor="#3b1263" />
        </radialGradient>
      </defs>
      <rect width="1600" height="900" fill="url(#space-bg)" />
      {seeded(70).map((s) => (
        <circle key={s} cx={(s * 13) % 1600} cy={(s * 29) % 900} r={s % 4 === 0 ? 2.2 : 1.2} fill="#fff" opacity={0.3 + (s % 7) / 10} />
      ))}
      <circle cx="1120" cy="330" r="230" fill="url(#space-planet)" />
      <ellipse cx="1120" cy="330" rx="380" ry="70" fill="none" stroke="#f6c9e8" strokeWidth="10" opacity="0.7" transform="rotate(-18 1120 330)" />
      <circle cx="1440" cy="140" r="38" fill="#c9b8ff" />
      <path d="M260 760 L520 470" stroke="#ffe0c2" strokeWidth="4" strokeLinecap="round" opacity="0.8" />
      <path d="M520 470 l26 -6 -10 26z" fill="#fff" />
    </>
  )
}

function Health() {
  const steps = Array.from({ length: 22 }, (_, i) => i)
  return (
    <>
      <defs>
        <linearGradient id="health-bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#003d4d" />
          <stop offset="1" stopColor="#00a39a" />
        </linearGradient>
      </defs>
      <rect width="1600" height="900" fill="url(#health-bg)" />
      <circle cx="1150" cy="420" r="380" fill="#5ff2d8" opacity="0.12" />
      {steps.map((i) => {
        const x = 520 + i * 52
        const y1 = 420 + Math.sin(i / 2.2) * 210
        const y2 = 420 - Math.sin(i / 2.2) * 210
        return (
          <g key={i}>
            <line x1={x} y1={y1} x2={x} y2={y2} stroke="#bff7ef" strokeWidth="5" opacity="0.45" />
            <circle cx={x} cy={y1} r="15" fill="#ffffff" />
            <circle cx={x} cy={y2} r="15" fill="#7ef0dc" />
          </g>
        )
      })}
    </>
  )
}

function ScienceArt() {
  return (
    <>
      <defs>
        <linearGradient id="science-bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#1b1f6b" />
          <stop offset="1" stopColor="#6b2fd6" />
        </linearGradient>
        <radialGradient id="science-core">
          <stop offset="0" stopColor="#fff" />
          <stop offset="1" stopColor="#ff9bd6" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="1600" height="900" fill="url(#science-bg)" />
      {seeded(14).map((s, i) => (
        <line key={s} x1={i * 120} y1="0" x2={i * 120} y2="900" stroke="#fff" opacity="0.05" strokeWidth="2" />
      ))}
      <g transform="translate(1100 400)" fill="none" stroke="#e7d4ff" strokeWidth="8">
        <ellipse rx="330" ry="110" />
        <ellipse rx="330" ry="110" transform="rotate(60)" />
        <ellipse rx="330" ry="110" transform="rotate(120)" />
      </g>
      <circle cx="1100" cy="400" r="120" fill="url(#science-core)" />
      <circle cx="1100" cy="400" r="46" fill="#ff9bd6" />
      <circle cx="1430" cy="400" r="20" fill="#fff" />
      <circle cx="935" cy="115" r="20" fill="#fff" />
    </>
  )
}

function Environment() {
  const turbines = [
    { x: 980, y: 430, s: 1 },
    { x: 1230, y: 470, s: 0.8 },
    { x: 1420, y: 500, s: 0.62 },
  ]
  return (
    <>
      <defs>
        <linearGradient id="env-bg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#7cc4ff" />
          <stop offset="1" stopColor="#e3f6ff" />
        </linearGradient>
      </defs>
      <rect width="1600" height="900" fill="url(#env-bg)" />
      <circle cx="420" cy="230" r="110" fill="#fff4c2" />
      {turbines.map((t) => (
        <g key={t.x} transform={`translate(${t.x} ${t.y}) scale(${t.s})`} fill="#ffffff">
          <rect x="-7" y="0" width="14" height="380" />
          <g>
            <rect x="-6" y="-210" width="12" height="210" rx="6" />
            <rect x="-6" y="-210" width="12" height="210" rx="6" transform="rotate(120)" />
            <rect x="-6" y="-210" width="12" height="210" rx="6" transform="rotate(240)" />
          </g>
          <circle r="16" />
        </g>
      ))}
      <path d="M0 640 C300 560 520 600 800 640 S1300 560 1600 610 V900 H0Z" fill="#46b46e" />
      <path d="M0 720 C340 660 640 700 900 740 S1400 690 1600 720 V900 H0Z" fill="#23864f" />
    </>
  )
}

function CultureArt() {
  const columns = Array.from({ length: 6 }, (_, i) => 760 + i * 120)
  return (
    <>
      <defs>
        <linearGradient id="culture-bg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ff8a5c" />
          <stop offset="1" stopColor="#7a1f4f" />
        </linearGradient>
      </defs>
      <rect width="1600" height="900" fill="url(#culture-bg)" />
      <path d="M900 0 L640 900 H1300Z" fill="#fff" opacity="0.08" />
      <path d="M1200 0 L1000 900 H1600Z" fill="#fff" opacity="0.06" />
      <path d="M700 300 L1080 150 L1460 300Z" fill="#ffe7d6" />
      <rect x="700" y="300" width="760" height="34" fill="#fff3ea" />
      {columns.map((x) => (
        <rect key={x} x={x} y="350" width="56" height="330" rx="6" fill="#fff3ea" />
      ))}
      <rect x="670" y="680" width="820" height="40" fill="#ffe7d6" />
      <rect x="640" y="720" width="880" height="40" fill="#f9d2bd" />
    </>
  )
}

const SCENES: Record<string, () => ReactNode> = {
  Science: ScienceArt,
  Santé: Health,
  Espace: Space,
  Environnement: Environment,
  Culture: CultureArt,
}

export default function CategoryArt({ category }: { category?: string }) {
  if (category === 'Technologie') {
    return <img src={technology} alt="" className="absolute inset-0 size-full object-cover" loading="lazy" />
  }
  const Scene = SCENES[category ?? ''] ?? ScienceArt
  return (
    <svg
      aria-hidden="true"
      data-category={category ?? 'Science'}
      viewBox="0 0 1600 900"
      preserveAspectRatio="xMaxYMid slice"
      className="absolute inset-0 size-full"
    >
      <Scene />
    </svg>
  )
}
