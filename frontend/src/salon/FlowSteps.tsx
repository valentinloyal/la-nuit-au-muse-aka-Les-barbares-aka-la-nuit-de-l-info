import { Link } from '../navigation'

export type FlowStep = 'earn' | 'open' | 'collect'

const STEPS: { id: FlowStep; title: string; text: string; href: string; link: string }[] = [
  {
    id: 'earn', title: 'Gagnez des tepicoins', href: '/casino', link: 'Jouer au casino',
    text: 'Chaque minute de visite rapporte 10 tepicoins. Les jeux du casino peuvent les multiplier.',
  },
  {
    id: 'open', title: 'Ouvrez une caisse', href: '/cases', link: 'Voir les caisses',
    text: 'Dépensez vos tepicoins pour tirer un événement que vous ne possédez pas encore.',
  },
  {
    id: 'collect', title: 'Complétez la collection', href: '/account/collection', link: 'Voir ma collection',
    text: 'Chaque événement obtenu rejoint votre collection, avec son histoire et ses sources.',
  },
]

/** Parcours en trois étapes : gagner des tepicoins, les dépenser, collectionner. */
export function FlowSteps({ current }: { current: FlowStep }) {
  return (
    <ol className="salon-flow" aria-label="Comment obtenir des événements">
      {STEPS.map((step, index) => (
        <li key={step.id} className="salon-flow__step" aria-current={step.id === current ? 'step' : undefined}>
          <span className="salon-flow__number" aria-hidden="true">{index + 1}</span>
          <div>
            <h2 className="salon-flow__title">{step.title}</h2>
            <p>{step.text}</p>
            {step.id !== current && <Link className="salon-link" href={step.href}>{step.link}</Link>}
          </div>
        </li>
      ))}
    </ol>
  )
}
