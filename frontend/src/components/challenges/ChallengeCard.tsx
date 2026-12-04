import { useEffect, useRef } from 'react'
import { safeUrl } from '../../collection/eventLinks'
import { localUrl } from '../../lib/siteLinks'
import { Link } from '../../navigation'
import { challengeLabels, type Challenge } from '../../types/challenges'
import { ProjectIcon } from '../layout/ProjectIcon'
import { ProjectImage } from '../layout/ProjectImage'

export function ChallengeCard({ challenge }: { challenge: Challenge }) {
  const element = useRef<HTMLElement>(null)
  const official = safeUrl(challenge.officialUrl)
  const repository = safeUrl(challenge.repositoryUrl)
  const localDemo = localUrl(challenge.demoUrl)
  const externalDemo = safeUrl(challenge.demoUrl)

  useEffect(() => {
    const card = element.current
    if (!card || typeof IntersectionObserver === 'undefined' || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        card.classList.add('challenge-enter')
        observer.disconnect()
      }
    }, { threshold: 0.12 })
    observer.observe(card)
    return () => observer.disconnect()
  }, [])

  return (
    <article ref={element} className="project-card challenge-card">
      <ProjectImage source={challenge.banner} alt={`Illustration du défi ${challenge.name}`} className="challenge-banner" />
      <div className="challenge-body">
        <header className="challenge-heading">
          <ProjectImage source={challenge.logo} alt="" className="challenge-logo" />
          <div>
            <h2>{challenge.name}</h2>
            {challenge.organizer?.trim() && <p className="project-muted">{challenge.organizer}</p>}
          </div>
          <span className="project-chip challenge-status" data-status={challenge.status}>{challengeLabels[challenge.status]}</span>
        </header>
        <p>{challenge.description}</p>
        {challenge.solution?.trim() && <section><h3>Notre solution</h3><p>{challenge.solution}</p></section>}
        {!!challenge.features?.length && <section><h3>Fonctionnalités réalisées</h3>
          <ul className="challenge-features">{challenge.features.map((feature) => <li key={feature}>{feature}</li>)}</ul>
        </section>}
        {!!challenge.technologies?.length && (
          <ul className="challenge-technologies" aria-label="Technologies utilisées">
            {challenge.technologies.map((technology) => <li className="project-chip" key={technology}>{technology}</li>)}
          </ul>
        )}
        {(official || localDemo || externalDemo || repository) && (
          <div className="challenge-actions">
            {localDemo && <Link className="project-action" href={localDemo}>Démonstration <ProjectIcon name="arrow" /></Link>}
            {externalDemo && <a className="project-action" href={externalDemo} target="_blank" rel="noopener noreferrer">Démonstration <ProjectIcon name="external" /></a>}
            {official && <a className="salon-link" href={official} target="_blank" rel="noopener noreferrer">Défi officiel <ProjectIcon name="external" /></a>}
            {repository && <a className="salon-link" href={repository} target="_blank" rel="noopener noreferrer">Code source <ProjectIcon name="github" /></a>}
          </div>
        )}
      </div>
    </article>
  )
}
