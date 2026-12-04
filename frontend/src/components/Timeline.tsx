import { useEffect, useState } from 'react'
import { groupByYear, museumYears, type Achievement } from '../data/achievements'
import { useDuck } from '../hooks/useDuck'
import YearSection from './YearSection'

const museumTimelineYears = museumYears()

type Props = {
  items: Achievement[]
  years?: number[]
}

/** L’année affichée à l’écran, suivie pendant le défilement vertical. */
function useActiveYear(years: number[]): number | undefined {
  const [active, setActive] = useState<number>()
  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.find((entry) => entry.isIntersecting)
        if (visible) setActive(Number(visible.target.id.replace('annee-', '')))
        else setActive((year) => entries.some((entry) => entry.target.id === `annee-${year}`) ? undefined : year)
      },
      { rootMargin: '-45% 0px -45% 0px' },
    )
    for (const year of years) {
      const section = document.getElementById(`annee-${year}`)
      if (section) observer.observe(section)
    }
    return () => observer.disconnect()
  }, [years])
  return active
}

/** Frise verticale : une année par écran, du passé (en haut) au futur (en bas). */
export default function Timeline({ items, years = museumTimelineYears }: Props) {
  const { setFocusedEvent } = useDuck()
  const groups = groupByYear(items)
  const active = useActiveYear(years)

  useEffect(() => {
    if (active === undefined) setFocusedEvent(undefined)
  }, [active, setFocusedEvent])

  return (
    <>
      <nav aria-label="Années" className="fixed right-4 top-1/2 z-20 hidden -translate-y-1/2 rounded-[20px] bg-ink px-3 py-4 shadow-[0_20px_40px_-15px_rgba(0,0,0,0.6)] lg:block">
        <ol className="flex flex-col items-end gap-px">
          {years.map((year) => {
            const isActive = year === active
            const labelled = isActive || year % 10 === 6
            return (
              <li key={year}>
                <a
                  href={`#annee-${year}`}
                  aria-label={String(year)}
                  aria-current={isActive ? 'true' : undefined}
                  className="group flex h-3 items-center gap-2 font-display text-[11px] font-semibold text-paper"
                >
                  <span className={`transition-opacity ${labelled ? 'opacity-90' : 'opacity-0 group-hover:opacity-70'}`}>
                    {year}
                  </span>
                  <span
                    className={`block h-[3px] rounded-full transition-all ${isActive ? 'w-6 bg-lavender' : 'w-2.5 bg-paper/40'}`}
                  />
                </a>
              </li>
            )
          })}
        </ol>
      </nav>

      <ol>
        {years.map((year) => (
          <li key={year}>
            <YearSection year={year} items={groups.get(year) ?? []}
              onFocusedEvent={year === active ? setFocusedEvent : undefined} />
          </li>
        ))}
      </ol>
    </>
  )
}
