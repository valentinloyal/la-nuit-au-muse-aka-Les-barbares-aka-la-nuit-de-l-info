import type { ReactNode } from 'react'
import { resourceEntries, safeUrl } from '../collection/eventLinks'
import { useMuseumData } from '../cases/useMuseumData'
import { LoadState } from '../cases/MuseumControls'
import type { Json } from '../cases/types'
import { FIRST_YEAR, LAST_YEAR, PRESENT_YEAR } from '../data/achievements'
import siteConfig from '../data/site.json'
import { setExternalFonts, useExternalFonts } from '../lib/fontPreference'
import { emailUrl } from '../lib/siteLinks'
import { Link } from '../navigation'
import { SalonLayout } from '../salon/SalonLayout'
import type { InfoRoute, SiteConfig } from '../types/site'
import './project.css'

const site: SiteConfig = siteConfig
const legal = site.legal
const github = safeUrl(site.links.github)
const titles: Record<InfoRoute, string> = {
  '/legal': 'Mentions légales',
  '/privacy': 'Politique de confidentialité',
  '/cookies': 'Gestion des cookies',
  '/accessibility': 'Accessibilité',
  '/terms': 'Conditions d’utilisation',
  '/contact': 'Contact',
  '/credits': 'Crédits et sources',
  '/acknowledgements': 'Remerciements',
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return <section className="project-card info-card"><h2>{title}</h2>{children}</section>
}

function Fields({ entries }: { entries: [string, string | undefined][] }) {
  return <dl className="info-fields">{entries.map(([label, value]) => (
    <div key={label}><dt>{label}</dt><dd>{value?.trim() || 'À renseigner par l’équipe'}</dd></div>
  ))}</dl>
}

function Legal() {
  return <>
    <Section title="Édition et hébergement">
      <Fields entries={[
        ['Éditeur et coordonnées', legal.publisher],
        ['Direction de la publication', legal.publicationDirector],
        ['Hébergeur et coordonnées', legal.hosting],
      ]} />
    </Section>
    <Section title="Publication">
      <p>{site.name} est un projet réalisé pendant la {site.event.name} par une équipe d’{site.school}.</p>
      <p>Consulter les <Link href="/credits">crédits et les sources</Link>, ou la page <Link href="/contact">Contact</Link>.</p>
    </Section>
  </>
}

function Privacy() {
  return <>
    <Section title="Données utilisées par le musée">
      <ul>
        <li>Supabase Auth gère la connexion et les données de compte, notamment l’adresse email et l’identifiant du compte. Le musée conserve également le pseudo choisi.</li>
        <li>Le portefeuille associe au compte son solde, ses transactions et l’activité nécessaire au calcul des récompenses.</li>
        <li>Les parties du casino, les ouvertures de caisses et les événements de la collection sont associés au compte pour restituer l’historique et la progression.</li>
      </ul>
    </Section>
    <Section title="Stockage et services">
      <p>Supabase fournit l’authentification et la base de données. Le navigateur stocke la session de connexion, certains états de reprise et les préférences d’affichage.</p>
      <p>Des images peuvent être chargées depuis les adresses renseignées dans le catalogue et les fiches du projet. Les polices Google Fonts sont chargées si vous les activez dans <Link href="/cookies">Gestion des cookies</Link>.</p>
    </Section>
    <Section title="Informations sur le traitement">
      <Fields entries={[
        ['Responsable du traitement', legal.controller], ['Bases du traitement', legal.lawfulBasis],
        ['Destinataires des données', legal.dataRecipients], ['Transferts éventuels', legal.transfers],
        ['Durées de conservation', legal.retention], ['Contact et modalités d’exercice des droits', legal.rightsContact],
      ]} />
      <p>Référence pour la notice à compléter par l’équipe. <a href="https://www.cnil.fr/fr/passer-laction/rgpd-exemples-de-mentions-dinformation" target="_blank" rel="noopener noreferrer">Exemples de notices de la CNIL</a></p>
    </Section>
  </>
}

function Cookies() {
  const fonts = useExternalFonts()
  return <>
    <Section title="Stockage de fonctionnement">
      <ul>
        <li>Le stockage local conserve la session Supabase, les réglages de MARVIN et le choix des polices.</li>
        <li>Le stockage de session aide à reprendre une partie ou une ouverture interrompue. Il conserve aussi des réglages de visite et de présence pendant la session.</li>
      </ul>
      <p>Le code de l’application ne configure aucun cookie publicitaire ni outil de mesure d’audience. Vous pouvez effacer les données du site dans les paramètres de votre navigateur. L’effacement retire aussi la session et les réglages enregistrés.</p>
    </Section>
    <Section title="Préférences de chargement">
      <p>Les polices intégrées au navigateur sont utilisées par défaut. Activer Poppins et Lora déclenche leur chargement depuis Google Fonts. Désactiver cette option retire la feuille de style externe et concerne les chargements suivants.</p>
      <label className="info-switch"><input type="checkbox" checked={fonts} onChange={(event) => setExternalFonts(event.target.checked)} /> Charger les polices Google Fonts</label>
    </Section>
  </>
}

function Accessibility() {
  return <>
    <Section title="Fonctionnalités disponibles">
      <ul>
        <li>Les liens, les boutons et les filtres sont utilisables au clavier. Le focus est visible dans les menus et les nouvelles pages.</li>
        <li>Les flèches du clavier permettent de parcourir les événements quand le carrousel a le focus.</li>
        <li>MARVIN peut être masqué. Son dialogue peut être affiché en entier, et le lecteur d’écran reçoit le texte complet.</li>
        <li>Plusieurs animations, dont celles de MARVIN et des fiches de présentation, respectent la préférence de réduction des mouvements.</li>
      </ul>
    </Section>
    <Section title="État de l’audit">
      <p>Audit d’accessibilité et déclaration de conformité à renseigner par l’équipe. Pour signaler une difficulté, consulter la page <Link href="/contact">Contact</Link>.</p>
    </Section>
  </>
}

function Terms() {
  return <>
    <Section title="Jetons et collections">
      <p>Les jetons sont virtuels. Aucun argent réel n’est engagé et les jetons ne peuvent pas être convertis en argent. Les événements obtenus et les collections n’ont aucune valeur monétaire.</p>
    </Section>
    <Section title="Contenus historiques et projections">
      <p>Les événements de {PRESENT_YEAR + 1} à {LAST_YEAR} constituent des scénarios hypothétiques. La page <Link href="/credits">Crédits et sources</Link> donne accès aux références du catalogue historique.</p>
    </Section>
  </>
}

function Contact() {
  const email = emailUrl(site.links.contactEmail)
  return <Section title="Écrire à l’équipe">
    {email ? <p><a href={email}>{site.links.contactEmail?.trim()}</a></p> : <p>Adresse email de contact à renseigner par l’équipe.</p>}
  </Section>
}

function Acknowledgements() {
  return <>
    <Section title="La Nuit de l’Info et EPITECH Nancy"><p>Merci aux organisateurs de la {site.event.name} et à {site.school} pour le cadre de cette nuit de développement.</p></Section>
    <Section title="Partenaires des défis"><p>Merci aux partenaires pour leurs sujets. Les organisateurs et les liens officiels figurent sur la page <Link href="/challenges">Nos défis</Link>.</p></Section>
    <Section title="Contributeurs et projets open source"><p>Merci à <Link href="/team">l’équipe</Link>, aux contributeurs du projet et aux communautés de React, Vite, Tailwind CSS, FastAPI et Supabase.</p></Section>
  </>
}

type HistoricalSource = { id: string; title: string; year: number; sources: Json }

function HistoricalSources() {
  const { data, error, retry } = useMuseumData<HistoricalSource[]>('/events/sources')
  const years = new Map<number, { id: string; title: string; links: ReturnType<typeof resourceEntries> }[]>()

  for (const event of data ?? []) {
    const links = resourceEntries(event.sources)
    if (links.length) {
      const entries = years.get(event.year) ?? []
      entries.push({ id: event.id, title: event.title, links })
      years.set(event.year, entries)
    }
  }

  return <Section title={`Sources historiques · ${FIRST_YEAR}–${PRESENT_YEAR}`}>
    <p>Références renseignées dans le catalogue. La frise identifie les scénarios hypothétiques à partir de {PRESENT_YEAR + 1}.</p>
    {!data && <LoadState error={error} retry={retry} />}
    {data && !years.size && <p>Aucune référence n’est renseignée dans le catalogue historique.</p>}
    {[...years].map(([year, entries]) => <details className="credits-year" key={year}>
      <summary>{year}</summary>
      <ul>{entries.map(({ id, title, links }) => <li key={id}>
        <strong>{title}</strong>
        <ul className="source-links">{links.map(({ label, url }, index) => <li key={`${label}-${index}`}>
          {url ? <a href={url} target="_blank" rel="noopener noreferrer">{label}</a> : label}
        </li>)}</ul>
      </li>)}</ul>
    </details>)}
  </Section>
}

function Credits() {
  return <>
    <HistoricalSources />
    <Section title="Illustrations et licences">
      <p>Les illustrations originales des caisses et des catégories sont documentées dans l’inventaire graphique du dépôt, sous licence MIT. Les images du catalogue Supabase sont à créditer selon leurs sources et les licences qui leur sont propres.</p>
      {github && <p><a href={`${github}/blob/main/docs/ASSET_LICENSES.md`} target="_blank" rel="noopener noreferrer">Inventaire des ressources graphiques</a></p>}
    </Section>
    <Section title="Bibliothèques et typographie">
      <p>Le musée s’appuie sur React, TypeScript, Vite, Tailwind CSS, FastAPI et Supabase. Poppins et Lora peuvent être chargées via Google Fonts selon les préférences du visiteur.</p>
    </Section>
  </>
}

const pages = {
  '/legal': Legal, '/privacy': Privacy, '/cookies': Cookies, '/accessibility': Accessibility,
  '/terms': Terms, '/contact': Contact, '/credits': Credits, '/acknowledgements': Acknowledgements,
}

export default function InfoPage({ route }: { route: InfoRoute }) {
  const Content = pages[route]
  return <SalonLayout back={{ href: '/', label: 'Retour au musée' }} title={titles[route]} eyebrow={site.event.name}>
    <div className="info-stack"><Content /></div>
  </SalonLayout>
}
