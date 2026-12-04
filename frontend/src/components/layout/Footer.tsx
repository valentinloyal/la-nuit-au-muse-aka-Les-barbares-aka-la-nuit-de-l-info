import { useState } from 'react'
import type { ReactNode } from 'react'
import { api } from '../../api'
import { safeUrl } from '../../collection/eventLinks'
import { FIRST_YEAR, LAST_YEAR, PRESENT_YEAR } from '../../data/achievements'
import siteConfig from '../../data/site.json'
import { Link } from '../../navigation'
import type { SiteConfig } from '../../types/site'
import { ProjectIcon } from './ProjectIcon'
import './footer.css'

const site: SiteConfig = siteConfig

function FooterColumn({ title, children }: { title: string; children: ReactNode }) {
  return <nav aria-label={title} className="footer-column"><h2>{title}</h2><ul>{children}</ul></nav>
}

const information = [
  ['/legal', 'Mentions légales'],
  ['/privacy', 'Politique de confidentialité'],
  ['/cookies', 'Gestion des cookies'],
  ['/accessibility', 'Accessibilité'],
  ['/terms', 'Conditions d’utilisation'],
  ['/contact', 'Contact'],
]

function ApiStatus() {
  const [status, setStatus] = useState('')
  async function check() {
    try {
      const result = await api<{ status: string }>('/health')
      setStatus(`API : ${result.status}`)
    } catch {
      setStatus('API inaccessible')
    }
  }

  return <div className="footer-diagnostics"><button type="button" onClick={check}>Tester l’API</button><span role="status">{status}</span></div>
}

export function Footer({ museum = false }: { museum?: boolean }) {
  const github = safeUrl(site.links.github)
  const eventUrl = safeUrl(site.event.url)

  return (
    <footer id="pied-de-page" tabIndex={-1} className={museum ? 'site-footer snap-end' : 'site-footer'}>
      <div className="footer-inner">
        <div className="footer-columns">
          <section aria-label={site.name} className="footer-brand">
            <Link href="/" className="footer-wordmark">
              <span className="museum-moon footer-moon" aria-hidden="true" />
              <span>{site.name}</span>
            </Link>
            <p>{site.description}</p>
            <p className="footer-context">{FIRST_YEAR}–{LAST_YEAR} · {site.event.name}<br />{site.school}</p>
          </section>
          <FooterColumn title="Navigation">
            <li><Link href="/">Accueil</Link></li>
            <li><Link href="/#frise">Frise chronologique</Link></li>
            <li><Link href="/agora">Agora du futur</Link></li>
            <li><Link href="/casino">Casino</Link></li>
            <li><Link href="/cases">Ouverture de caisses</Link></li>
            <li><Link href="/account/collection">Ma collection</Link></li>
          </FooterColumn>
          <FooterColumn title="Le projet">
            <li><Link href="/team">Notre équipe</Link></li>
            {eventUrl && <li><a href={eventUrl} target="_blank" rel="noopener noreferrer">{site.event.name} <ProjectIcon name="external" /></a></li>}
            <li><Link href="/challenges">Défis réalisés</Link></li>
            {github && <li><a href={github} target="_blank" rel="noopener noreferrer">Code source GitHub <ProjectIcon name="external" /></a></li>}
            <li><Link href="/credits">Crédits et sources</Link></li>
            <li><Link href="/acknowledgements">Remerciements</Link></li>
          </FooterColumn>
          <FooterColumn title="Informations">
            {information.map(([href, label]) => <li key={href}><Link href={href}>{label}</Link></li>)}
          </FooterColumn>
        </div>

        <div className="footer-bottom">
          <div className="footer-notes">
            <p className="footer-byline">© {site.year} {site.name}. Réalisé pendant la {site.event.name} · {site.school}{site.version && ` · ${site.version}`}</p>
            <p>{site.credits.signature}</p>
            <p>Les jetons utilisés sur le site sont entièrement virtuels et ne possèdent aucune valeur monétaire.</p>
            <p>Les événements de {PRESENT_YEAR + 1} à {LAST_YEAR} sont des projections hypothétiques.</p>
          </div>
          <div className="footer-tools">
            {github && <a href={github} target="_blank" rel="noopener noreferrer"><ProjectIcon name="github" /> GitHub</a>}
            <button type="button" onClick={() => {
              document.querySelector<HTMLElement>('.site-content h1')?.focus({ preventScroll: true })
              window.scrollTo({ top: 0 })
            }}><ProjectIcon name="up" /> Retour en haut de page</button>
            {museum && <ApiStatus />}
          </div>
        </div>
      </div>
    </footer>
  )
}
