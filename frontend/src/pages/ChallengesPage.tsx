import { useState } from 'react'
import { ChallengeCard } from '../components/challenges/ChallengeCard'
import challengeData from '../data/challenges.json'
import site from '../data/site.json'
import { SalonLayout } from '../salon/SalonLayout'
import { challengeLabels, type ChallengeStatus, type ChallengesConfig } from '../types/challenges'
import './project.css'

const config = challengeData as ChallengesConfig
const filters = ['all', 'completed', 'in_progress', 'not_started'] as const
const statusCounts: Record<ChallengeStatus, string> = { completed: 'Terminés', in_progress: 'En cours', not_started: 'À faire' }

export default function ChallengesPage({ challenges = config.challenges }: { challenges?: ChallengesConfig['challenges'] }) {
  const [filter, setFilter] = useState<(typeof filters)[number]>('all')
  const totals = { completed: 0, in_progress: 0, not_started: 0 }
  for (const challenge of challenges) totals[challenge.status]++
  const percentage = challenges.length ? Math.round(100 * totals.completed / challenges.length) : 0
  const shown = filter === 'all' ? challenges : challenges.filter(({ status }) => status === filter)

  return (
    <SalonLayout back={{ href: '/', label: 'Retour au musée' }} title="Nos défis" eyebrow={site.event.name}
      intro={<p>Découvrez les défis sélectionnés par l’équipe et essayez les fonctionnalités réalisées dans le musée.</p>}>
      <section className="project-card challenge-stats" aria-label="Progression des défis">
        <dl>
          <div><dt>Défis sélectionnés</dt><dd>{challenges.length}</dd></div>
          {(Object.keys(statusCounts) as ChallengeStatus[]).map((status) => (
            <div key={status}><dt>{statusCounts[status]}</dt><dd>{totals[status]}</dd></div>
          ))}
        </dl>
        <label htmlFor="challenge-progress">Progression <strong>{percentage} %</strong></label>
        <progress id="challenge-progress" max={100} value={percentage} />
      </section>
      <div className="challenge-filters" role="group" aria-label="Filtrer les défis par statut">
        {filters.map((value) => <button key={value} type="button" className="project-chip"
          aria-pressed={filter === value} onClick={() => setFilter(value)}>{value === 'all' ? 'Tous' : challengeLabels[value]}</button>)}
      </div>
      {shown.length ? (
        <ul className="challenge-grid">{shown.map((challenge) => <li key={challenge.id}><ChallengeCard challenge={challenge} /></li>)}</ul>
      ) : <p>Aucun défi pour ce statut.</p>}
    </SalonLayout>
  )
}
