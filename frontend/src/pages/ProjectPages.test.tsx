// @vitest-environment-options {"settings":{"handleDisabledFileLoadingAsSuccess":true}}
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { ChallengeCard } from '../components/challenges/ChallengeCard'
import { ExternalFonts } from '../components/layout/ExternalFonts'
import { setExternalFonts } from '../lib/fontPreference'
import { emailUrl, localUrl } from '../lib/siteLinks'
import type { SiteConfig } from '../types/site'
import ChallengesPage from './ChallengesPage'
import InfoPage from './InfoPage'
import TeamPage from './TeamPage'

vi.mock('../data/site.json', async (importOriginal) => {
  const { default: site } = await importOriginal<{ default: SiteConfig }>()
  return { default: { ...site, legal: {}, links: { ...site.links, contactEmail: '' } } }
})

afterEach(() => {
  cleanup()
  localStorage.removeItem('museum-external-fonts')
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

it('génère le nombre et les cartes depuis la configuration, avec un portrait de remplacement', () => {
  const { rerender } = render(<TeamPage team={{
    name: 'Musée', event: 'Nuit de l’Info', school: 'Nancy',
    introduction: 'Notre équipe de test', groupPhoto: 'https://example.org/group.webp',
    members: [{
      id: 'alice', firstName: 'Émilie', lastName: 'Durand', role: 'Développement', avatar: '/images/team/alice.webp',
      socials: { github: 'https://github.com/alice', linkedin: null, email: 'alice+museum@example.org', website: 'javascript:alert(1)' },
    }],
  }} />)
  expect(screen.getByText('1 membre')).toBeTruthy()
  const card = within(screen.getByRole('article'))
  expect(card.getByRole('heading', { name: 'Émilie Durand' })).toBeTruthy()
  expect(card.getByText('Développement')).toBeTruthy()
  const photo = card.getByRole('img', { name: 'Portrait de Émilie Durand' })
  expect(photo.getAttribute('loading')).toBe('lazy')
  expect(photo.getAttribute('src')).toBe('/images/team/alice.webp')
  fireEvent.error(photo)
  expect(card.queryByRole('img')).toBeNull()
  expect(card.getByText('ÉD')).toBeTruthy()
  expect(screen.getByRole('img', { name: 'Photo de groupe de l’équipe' })).toBeTruthy()
  expect(card.getAllByRole('link')).toHaveLength(2)
  const github = card.getByRole('link', { name: /^GitHub/ })
  expect(github.getAttribute('target')).toBe('_blank')
  expect(github.getAttribute('rel')).toBe('noopener noreferrer')
  expect(card.getByRole('link', { name: /^Email/ }).getAttribute('href')).toBe('mailto:alice%2Bmuseum@example.org')

  rerender(<TeamPage team={{ name: 'Musée', event: 'Nuit de l’Info', school: 'Nancy', members: [] }} />)
  expect(screen.getByText('0 membres')).toBeTruthy()
  expect(screen.queryByRole('article')).toBeNull()
})

it('affiche les cinq défis, leurs statuts, leur progression et les filtres', () => {
  render(<ChallengesPage />)
  expect(screen.getAllByRole('article')).toHaveLength(5)
  const stats = within(screen.getByRole('region', { name: 'Progression des défis' }))
  expect(stats.getByRole('progressbar').getAttribute('value')).toBe('60')
  expect(stats.getByText('5')).toBeTruthy()
  expect(stats.getByText('Réalisés')).toBeTruthy()
  expect(screen.queryByText('En cours')).toBeNull()

  const filter = screen.getByRole('button', { name: 'Réalisé' })
  fireEvent.click(filter)
  expect(filter.getAttribute('aria-pressed')).toBe('true')
  expect(screen.getAllByRole('article')).toHaveLength(3)
  const toyota = screen.getByRole('heading', { name: 'Toyota TPS' }).closest('article')!
  expect(within(toyota).getByText('Réalisé')).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'À faire' }))
  expect(screen.getAllByRole('article')).toHaveLength(2)
  const chatbot = within(screen.getAllByRole('article')[0])
  expect(chatbot.getByText('À faire')).toBeTruthy()
  expect(chatbot.queryByText('Notre solution')).toBeNull()
  expect(chatbot.queryByRole('link', { name: 'Démonstration' })).toBeNull()
  expect(chatbot.getByRole('link', { name: 'Défi officiel' }).getAttribute('rel')).toBe('noopener noreferrer')
})

it('masque les défis en cours et ignore les URL de carte invalides', () => {
  const { rerender } = render(<ChallengesPage challenges={[
    { id: 'ongoing', name: 'Défi en développement', description: 'Un défi.', status: 'in_progress' },
  ]} />)
  expect(screen.getByRole('progressbar').getAttribute('value')).toBe('0')
  expect(screen.queryByRole('heading', { name: 'Défi en développement' })).toBeNull()
  expect(screen.getByText('Aucun défi pour ce statut.')).toBeTruthy()
  rerender(<ChallengeCard challenge={{
    id: 'sample', name: 'Exemple', description: 'Un défi.', status: 'not_started',
    banner: 'https://example.org/banner.webp', logo: '/images/challenges/logo.webp',
    demoUrl: 'https://example.org/demo', officialUrl: 'javascript:alert(1)', repositoryUrl: '//example.org/source',
  }} />)
  expect(screen.getByRole('img', { name: 'Illustration du défi Exemple' })).toBeTruthy()
  expect(screen.getAllByRole('link')).toHaveLength(1)
  expect(screen.getByRole('link', { name: 'Démonstration' }).getAttribute('href')).toBe('https://example.org/demo')
  expect(emailUrl('hello@example.org?subject=wrong')).toBeUndefined()
  expect(localUrl('/\\example.org')).toBeUndefined()
  expect(localUrl('/mon musée')).toBeUndefined()
})

it('charge et retire réellement la feuille de style des polices depuis les préférences', () => {
  setExternalFonts(false)
  const page = render(<><ExternalFonts /><InfoPage route="/cookies" /></>)
  const link = () => document.head.querySelector('link[href*="fonts.googleapis.com"]')
  const checkbox = screen.getByRole<HTMLInputElement>('checkbox', { name: 'Charger les polices Google Fonts' })
  expect(checkbox.checked).toBe(false)
  expect(link()).toBeNull()
  fireEvent.click(checkbox)
  expect(link()).toBeTruthy()
  expect(localStorage.getItem('museum-external-fonts')).toBe('true')
  page.unmount()
  expect(link()).toBeNull()
  render(<><ExternalFonts /><InfoPage route="/cookies" /></>)
  expect(link()).toBeTruthy()
  fireEvent.click(screen.getByRole('checkbox', { name: 'Charger les polices Google Fonts' }))
  expect(link()).toBeNull()
  expect(localStorage.getItem('museum-external-fonts')).toBe('false')
  act(() => {
    localStorage.setItem('museum-external-fonts', 'true')
    window.dispatchEvent(new StorageEvent('storage', { key: 'museum-external-fonts' }))
  })
  expect(link()).toBeTruthy()
  act(() => setExternalFonts(false))
})

it('charge les références historiques et affiche les sources par année', async () => {
  vi.stubEnv('VITE_API_URL', '/api')
  const request = vi.fn(async () => Response.json([
    { id: 'archive', title: 'Ouverture des archives', year: 2006, sources: [
      { title: 'Archives publiques', url: 'https://example.org/archive' }, 'Notice du musée',
    ] },
    { id: 'other', title: 'Un autre événement', year: 2007, sources: null },
  ]))
  vi.stubGlobal('fetch', request)
  render(<InfoPage route="/credits" />)
  const year = await screen.findByText('2006', { selector: 'summary' })
  fireEvent.click(year)
  const archive = screen.getByRole('link', { name: 'Archives publiques' })
  expect(archive.getAttribute('target')).toBe('_blank')
  expect(screen.getByText('Notice du musée')).toBeTruthy()
  expect(screen.queryByText('Un autre événement')).toBeNull()
  expect(request).toHaveBeenCalledOnce()
  expect(request).toHaveBeenCalledWith('/api/events/sources', expect.objectContaining({ headers: new Headers() }))
})

it('identifie les coordonnées légales manquantes', () => {
  const { rerender } = render(<InfoPage route="/legal" />)
  expect(screen.getAllByText('À renseigner par l’équipe')).toHaveLength(3)
  rerender(<InfoPage route="/privacy" />)
  expect(screen.getAllByText('À renseigner par l’équipe')).toHaveLength(6)
  rerender(<InfoPage route="/contact" />)
  expect(screen.getByText('Adresse email de contact à renseigner par l’équipe.')).toBeTruthy()
})
