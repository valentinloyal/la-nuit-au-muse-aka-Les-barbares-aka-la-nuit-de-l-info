import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { isFutureYear, PRESENT_YEAR, type Achievement } from '../data/achievements'
import { clampIndex } from '../lib/carousel'
import CategoryArt from './CategoryArt'

type Props = {
  year: number
  items: Achievement[]
  onFocusedEvent?: (event?: Achievement) => void
}

/**
 * Une année : on descend d’année en année, et on glisse à droite ou à gauche
 * (doigt, trackpad, flèches ou clavier) entre les réussites de l’année.
 */
export default function YearSection({ year, items, onFocusedEvent }: Props) {
  const [current, setCurrent] = useState(0)
  const track = useRef<HTMLDivElement>(null)
  const plural = items.length > 1 ? 's' : ''
  const future = isFutureYear(year)
  const category = future ? 'projection' : 'réussite'
  const subtitle = future && items.length === 0 ? 'Futur à imaginer' : `${items.length} ${category}${plural}`
  const selected = items[current]

  useEffect(() => {
    onFocusedEvent?.(selected)
  }, [onFocusedEvent, selected])

  function goTo(index: number) {
    const next = clampIndex(index, items.length)
    setCurrent(next)
    const card = track.current?.children[next] as HTMLElement | undefined
    card?.scrollIntoView?.({ behavior: 'smooth', inline: 'start', block: 'nearest' })
  }

  // Quand on glisse à la main, la carte la plus proche du bord gauche devient la carte courante.
  function onScroll() {
    const el = track.current
    const first = el?.children[0] as HTMLElement | undefined
    if (!el || !first?.offsetWidth) return
    const gap = Number.parseFloat(getComputedStyle(el).columnGap) || 0
    setCurrent(clampIndex(Math.round(el.scrollLeft / (first.offsetWidth + gap)), items.length))
  }

  function onKeyDown(event: KeyboardEvent<HTMLElement>) {
    if (event.key === 'ArrowLeft') {
      event.preventDefault()
      goTo(current - 1)
    }
    if (event.key === 'ArrowRight') {
      event.preventDefault()
      goTo(current + 1)
    }
  }

  return (
    <section
      id={`annee-${year}`}
      aria-labelledby={`titre-${year}`}
      aria-roledescription="carrousel"
      tabIndex={items.length > 1 ? 0 : undefined}
      onKeyDown={items.length > 1 ? onKeyDown : undefined}
      className="flex min-h-svh snap-start flex-col justify-center py-16"
    >
      <div className="flex flex-wrap items-end justify-between gap-6 px-[max(5vw,20px)] lg:pr-32">
        <div>
          <p className="sky-text font-display text-sm font-semibold opacity-70">
            {subtitle}
          </p>
          {year === PRESENT_YEAR ? (
            <h2 id={`titre-${year}`} className="present-year font-display font-extrabold">
              <span className="present-year-layer" aria-hidden="true">{year}</span>
              <span className="present-year-layer" aria-hidden="true">{year}</span>
              <span className="present-year-layer" aria-hidden="true">{year}</span>
              <span className="present-year-layer" aria-hidden="true">{year}</span>
              <span className="present-year-face">{year}</span>
            </h2>
          ) : (
            <h2
              id={`titre-${year}`}
              className="sky-text font-display text-7xl font-extrabold leading-[0.85] tracking-[-0.05em] sm:text-9xl"
            >
              {year}
            </h2>
          )}
        </div>

        {items.length > 1 && (
          <div className="flex gap-3">
            <ArrowButton direction="left" year={year} disabled={current === 0} onClick={() => goTo(current - 1)} />
            <ArrowButton
              direction="right"
              year={year}
              disabled={current === items.length - 1}
              onClick={() => goTo(current + 1)}
            />
          </div>
        )}
      </div>

      {items.length > 0 ? (
        <>
          <div
            ref={track}
            onScroll={onScroll}
            className="year-carousel no-scrollbar mt-10 flex snap-x snap-mandatory gap-5 overflow-x-auto pb-2 [--event-card-width:84vw] sm:gap-8 sm:[--event-card-width:min(74vw,68rem)]"
          >
            {items.map((item, index) => (
              <article
                key={item.id}
                aria-label={`${index + 1} sur ${items.length} : ${item.title}`}
                aria-current={index === current ? 'true' : undefined}
                className="relative isolate aspect-[3/4] w-(--event-card-width) shrink-0 snap-start overflow-hidden rounded-[32px] bg-ink shadow-[0_30px_60px_-30px_rgba(0,0,0,0.6)] sm:aspect-[16/9]"
              >
                <CardArtwork category={item.category} image={item.image} />
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent" />
                <div className="absolute inset-x-0 bottom-0 max-h-full overflow-y-auto p-7 text-white sm:p-12">
                  {item.category && (
                    <span className="inline-block rounded-full bg-white px-3 py-1 font-display text-xs font-semibold text-ink">
                      {item.category}
                    </span>
                  )}
                  {item.isFuture && (
                    <span className="ml-2 inline-block rounded-full bg-lavender px-3 py-1 font-display text-xs font-semibold text-ink">
                      Projection future
                    </span>
                  )}
                  <h3 className="mt-4 max-w-3xl font-display text-3xl font-semibold leading-[1.05] tracking-[-0.03em] sm:text-6xl">
                    {item.title}
                  </h3>
                  {item.description && (
                    <p className="mt-4 max-w-2xl text-base leading-relaxed text-white/85 sm:text-xl">{item.description}</p>
                  )}
                </div>
              </article>
            ))}
          </div>

          {items.length > 1 && (
            <div className="mt-6 flex gap-2 px-[max(5vw,20px)]" role="group" aria-label={`Réussites de ${year}`}>
              {items.map((item, index) => (
                <button
                  key={item.id}
                  type="button"
                  aria-label={`Aller à la réussite ${index + 1} de ${year}`}
                  aria-pressed={index === current}
                  onClick={() => goTo(index)}
                  className={`sky-dot h-2.5 rounded-full transition-all duration-300 ${index === current ? 'w-8 opacity-100' : 'w-2.5 opacity-35 hover:opacity-60'}`}
                />
              ))}
            </div>
          )}
        </>
      ) : (
        <p className="sky-text mt-10 px-[max(5vw,20px)] text-xl opacity-80">Aucune réussite pour {year} pour l’instant.</p>
      )}
    </section>
  )
}

function CardArtwork({ category, image }: Pick<Achievement, 'category' | 'image'>) {
  const [failed, setFailed] = useState(false)
  if (!image || failed) return <CategoryArt category={category} />
  return (
    <img src={image} alt="" className="absolute inset-0 size-full object-cover" loading="lazy"
      referrerPolicy="no-referrer" onError={() => setFailed(true)} />
  )
}

type ArrowProps = {
  direction: 'left' | 'right'
  year: number
  disabled: boolean
  onClick: () => void
}

function ArrowButton({ direction, year, disabled, onClick }: ArrowProps) {
  const left = direction === 'left'
  return (
    <button
      type="button"
      aria-label={left ? `Réussite précédente de ${year}` : `Réussite suivante de ${year}`}
      disabled={disabled}
      onClick={onClick}
      className="grid size-14 place-items-center rounded-full bg-lavender text-ink shadow-lg transition hover:scale-105 focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-white active:scale-95 disabled:cursor-default disabled:opacity-35 disabled:hover:scale-100 sm:size-16"
    >
      <svg aria-hidden="true" viewBox="0 0 24 24" className="size-6 sm:size-7">
        <path
          d={left ? 'M15 5l-7 7 7 7' : 'M9 5l7 7-7 7'}
          fill="none"
          stroke="currentColor"
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </button>
  )
}
