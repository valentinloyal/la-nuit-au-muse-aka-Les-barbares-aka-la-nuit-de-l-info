import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { StrictMode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { DuckActions } from '../../contexts/duckContext'
import { DuckProvider } from '../../contexts/DuckProvider'
import { duckDialogues, pickDuckLine } from '../../data/duckDialogues'
import { useDuck } from '../../hooks/useDuck'
import Timeline from '../Timeline'

const previous = {
  id: 'a', year: 2006, title: 'Une invention', description: 'Un résumé différent.', impact: 'Premier impact.',
}
const future = {
  id: 'b', year: 2006, title: 'Une hypothèse', description: 'Le résumé de la projection.',
  impact: 'Une première ligne.\nUne autre ligne, telle quelle.', isFuture: true,
}
const empty = { id: 'c', year: 2007, title: 'Un objet', description: 'Un texte sans impact.', impact: null }

beforeEach(() => {
  vi.useFakeTimers()
  localStorage.clear()
  vi.spyOn(Math, 'random').mockReturnValue(0)
})

afterEach(() => {
  cleanup()
  localStorage.clear()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  vi.useRealTimers()
})

const advance = (ms: number) => act(() => vi.advanceTimersByTime(ms))
const widget = () => screen.getByRole('complementary', { name: 'Compagnon du musée' })
const spoken = () => widget().querySelector('[aria-live]')?.textContent
const visibleText = () => widget().querySelector('.duck-dialogue')?.textContent
const avatar = () => widget().querySelector('svg.duck-avatar')
const duckButton = () => screen.getByRole('button', { name: /Parler au canard|Afficher tout le dialogue du canard/ })
const openControls = () => {
  const options = screen.getByLabelText('Options du compagnon')
  if (!options.closest('details')?.open) fireEvent.click(options)
}

function probe(route: string) {
  let actions!: DuckActions

  function Controls() {
    actions = useDuck()
    return null
  }

  return {
    tree: (path = route) => <DuckProvider route={path}><Controls /></DuckProvider>,
    get actions() { return actions },
  }
}

function observeTimeline() {
  let emit!: (entries: Partial<IntersectionObserverEntry>[]) => void
  const stop = vi.fn()
  vi.stubGlobal('IntersectionObserver', class {
    constructor(callback: typeof emit) { emit = callback }
    observe() {}
    disconnect = stop
  })
  return {
    year: (year: number, isIntersecting = true) => act(() => emit([
      { isIntersecting, target: document.getElementById(`annee-${year}`)! },
    ])),
    stop,
  }
}

describe('guide de la frise', () => {
  it('suit l’année puis la carte affichée, attend 350 ms et dit exactement son impact', () => {
    const observer = observeTimeline()
    const { unmount } = render(
      <DuckProvider route="/">
        <Timeline years={[2006, 2007]} items={[previous, future, empty]} />
      </DuckProvider>,
    )
    expect(avatar()?.getAttribute('viewBox')).toBe('0 0 200 200')
    expect(avatar()?.querySelector('#duck-body')?.getAttribute('fill')).toBe('#3B9AE1')
    expect(spoken()).toBe('')
    observer.year(2006)
    advance(349)
    expect(spoken()).toBe('')

    const track = document.querySelector('#annee-2006 .snap-x') as HTMLDivElement
    Object.defineProperty(track.firstElementChild, 'offsetWidth', { value: 300 })
    track.scrollLeft = 300
    fireEvent.scroll(track)
    advance(349)
    expect(spoken()).toBe('')
    advance(1)
    expect(spoken()).toBe(`Hypothèse. ${future.impact}`)
    expect(within(widget()).getByText('Hypothèse')).toBeTruthy()
    expect(visibleText()).toBe('')
    expect(avatar()?.getAttribute('data-state')).toBe('talking')

    advance(48)
    expect(visibleText()).toBe('Un')
    expect(avatar()?.getAttribute('data-speaking')).toBe('true')
    fireEvent.click(duckButton())
    expect(visibleText()).toBe(future.impact)
    expect(avatar()?.getAttribute('data-speaking')).toBe('false')
    expect(avatar()?.getAttribute('data-state')).toBe('surprised')
    advance(350)
    expect(avatar()?.getAttribute('data-state')).toBe('idle')

    fireEvent.keyDown(screen.getByRole('button', { name: 'Fermer le dialogue du canard' }), { key: 'Escape' })
    expect(spoken()).toBe('')
    expect(document.activeElement).toBe(duckButton())
    fireEvent.click(duckButton())
    expect(spoken()).toContain(future.impact)
    fireEvent.click(screen.getByRole('button', { name: 'Lire tout' }))
    expect(visibleText()).toBe(future.impact)

    observer.year(2007)
    advance(400)
    expect(spoken()).toBe('')
    observer.year(2006)
    advance(100)
    observer.year(2006, false)
    advance(500)
    expect(spoken()).toBe('')
    unmount()
    expect(observer.stop).toHaveBeenCalledOnce()
    expect(vi.getTimerCount()).toBe(0)
  })

  it('annule une frappe en cours lors d’un changement de carte et lors du démontage', () => {
    const page = probe('/')
    const view = render(page.tree())
    act(() => page.actions.setFocusedEvent(previous))
    advance(350)
    advance(130)
    expect(visibleText()).toBe('Premi')
    act(() => page.actions.setFocusedEvent(future))
    expect(spoken()).toBe('')
    advance(350)
    expect(spoken()).toContain(future.impact)
    advance(24)
    expect(visibleText()).toBe('U')
    view.unmount()
    expect(vi.getTimerCount()).toBe(0)
  })
})

describe('routes et casino', () => {
  it('conserve le même avatar et annule le dialogue et les réactions en attente au changement de mode', () => {
    const page = probe('/')
    const view = render(page.tree())
    const original = avatar()
    act(() => page.actions.speak({ text: 'Dialogue manuel.' }))
    expect(spoken()).toBe('Dialogue manuel.')
    const museumActions = page.actions
    view.rerender(page.tree('/casino'))
    expect(avatar()).toBe(original)
    expect(screen.getByRole('heading', { name: 'Le canard du casino' })).toBeTruthy()
    expect(spoken()).toBe(duckDialogues.casino_entered[0])
    act(() => museumActions.speak({ text: 'Ancien dialogue.' }))
    expect(spoken()).toBe(duckDialogues.casino_entered[0])
    act(() => page.actions.react('game_won'))
    view.rerender(page.tree('/account/collection'))
    advance(3000)
    expect(avatar()).toBe(original)
    expect(widget().getAttribute('data-mode')).toBe('neutral')
    expect(spoken()).toBe('')
    fireEvent.click(duckButton())
    expect(spoken()).toBe('')
  })

  it('garde la dernière réaction pendant le cooldown et évite deux tirages identiques', () => {
    const page = probe('/casino/dice')
    render(<StrictMode>{page.tree()}</StrictMode>)
    const welcome = spoken()
    expect(duckDialogues.casino_entered).toContain(welcome)
    act(() => page.actions.react('game_started'))
    advance(2399)
    expect(spoken()).toBe(welcome)
    advance(1)
    expect(spoken()).toBe(duckDialogues.game_started[0])
    act(() => page.actions.react('game_won'))
    act(() => page.actions.react('game_started'))
    expect(spoken()).toBe(duckDialogues.game_started[0])
    advance(2400)
    expect(spoken()).toBe(duckDialogues.game_won[0])
    expect(avatar()?.getAttribute('data-state')).toBe('happy')
    advance(660)
    expect(avatar()?.getAttribute('data-state')).toBe('talking')
    act(() => page.actions.react('game_won'))
    advance(1740)
    expect(spoken()).toBe(duckDialogues.game_won[1])
    fireEvent.click(screen.getByRole('button', { name: 'Fermer le dialogue du canard' }))
    fireEvent.click(duckButton())
    expect(spoken()).toBe(duckDialogues.game_won[1])
  })

  it('possède au moins 80 répliques distinctes et sélectionne selon le tirage', () => {
    const lines = Object.values(duckDialogues).flat()
    expect(new Set(lines).size).toBeGreaterThanOrEqual(80)
    expect(pickDuckLine('game_draw')).toBe(duckDialogues.game_draw[0])
    expect(pickDuckLine('game_draw', duckDialogues.game_draw[0])).toBe(duckDialogues.game_draw[1])
    vi.mocked(Math.random).mockReturnValue(0.99)
    expect(pickDuckLine('game_draw')).toBe(duckDialogues.game_draw.at(-1))
  })
})

describe('préférences du compagnon', () => {
  it('mémorise le masquage et conserve une commande au clavier pour le réafficher', () => {
    const first = render(<DuckProvider route="/casino">{null}</DuckProvider>)
    openControls()
    fireEvent.click(screen.getByRole('button', { name: 'Masquer le canard' }))
    expect(avatar()).toBeNull()
    expect(spoken()).toBe('')
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Afficher le canard' }))
    first.unmount()
    const second = render(<DuckProvider route="/casino">{null}</DuckProvider>)
    expect(avatar()).toBeNull()
    expect(spoken()).toBe('')
    fireEvent.click(screen.getByRole('button', { name: 'Afficher le canard' }))
    expect(document.activeElement).toBe(duckButton())
    fireEvent.click(duckButton())
    expect(duckDialogues.casino_entered).toContain(spoken())
    second.unmount()
    render(<DuckProvider route="/">{null}</DuckProvider>)
    expect(avatar()).toBeTruthy()
  })

  it('désactive et mémorise les répliques automatiques tout en permettant les dialogues manuels', () => {
    const page = probe('/')
    const view = render(page.tree())
    act(() => page.actions.setFocusedEvent(previous))
    openControls()
    const preference = screen.getByRole('checkbox', { name: 'Dialogues automatiques' })
    fireEvent.click(preference)
    advance(1000)
    expect(spoken()).toBe('')
    fireEvent.click(duckButton())
    expect(spoken()).toBe(previous.impact)
    fireEvent.click(preference)
    advance(350)
    expect(spoken()).toBe(previous.impact)
    fireEvent.click(preference)
    view.unmount()
    render(<DuckProvider route="/casino">{null}</DuckProvider>)
    expect(spoken()).toBe('')
    openControls()
    expect(screen.getByRole<HTMLInputElement>('checkbox', { name: 'Dialogues automatiques' }).checked).toBe(false)
  })

  it('affiche le texte entier et désactive les mouvements si le système le demande', () => {
    const media = new EventTarget() as MediaQueryList
    let matches = true
    Object.defineProperty(media, 'matches', { get: () => matches })
    vi.spyOn(window, 'matchMedia').mockReturnValue(media)
    const page = probe('/')
    const view = render(page.tree())
    act(() => page.actions.speak({ text: future.impact, reaction: 'happy' }))
    expect(visibleText()).toBe(future.impact)
    expect(avatar()?.getAttribute('data-state')).toBe('idle')
    expect(avatar()?.getAttribute('data-speaking')).toBe('false')
    expect(vi.getTimerCount()).toBe(0)

    matches = false
    act(() => media.dispatchEvent(new Event('change')))
    act(() => page.actions.stop())
    advance(2400)
    expect(avatar()?.getAttribute('data-blink')).toBe('true')
    advance(130)
    expect(avatar()?.getAttribute('data-blink')).toBe('false')
    view.unmount()
    expect(vi.getTimerCount()).toBe(0)
  })
})
