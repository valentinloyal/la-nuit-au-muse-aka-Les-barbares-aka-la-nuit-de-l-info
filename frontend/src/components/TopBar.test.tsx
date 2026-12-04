import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { WalletContext } from '../wallet/useWallet'
import TopBar from './TopBar'

afterEach(() => {
  cleanup()
  window.history.replaceState(null, '', '/')
})

const wallet = {
  token: 'tepicoin', userId: 'visiteur', ready: true, balance: 1250, revision: 0, refresh: () => {},
  presence: { seconds: 42, reward: 0, active: true },
}

describe('TopBar', () => {
  it('place l’agora et le casino à gauche de la collection et du compte', () => {
    render(<TopBar />)
    const links = screen.getAllByRole('link')
    expect(links.map((link) => link.getAttribute('aria-label'))).toEqual(['Agora du futur', 'Casino', 'Collection', 'Mon compte'])
    expect(links.map((link) => link.getAttribute('href'))).toEqual(['/agora', '/casino', '/account/collection', '/account'])
  })

  it('affiche le solde en continu à gauche du bouton du casino', () => {
    render(<WalletContext.Provider value={wallet}><TopBar /></WalletContext.Provider>)
    const casino = screen.getByRole('link', { name: /^Casino/ })
    expect(casino.getAttribute('aria-label')).toMatch(/^Casino, solde 1\s250 tepicoins$/)
    const dock = screen.getByRole('complementary', { name: 'Portefeuille' })
    expect(dock.textContent).toMatch(/Solde · 1\s250 tepicoins/)
    expect(dock.compareDocumentPosition(casino) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('masque le solde pour un visiteur non connecté', () => {
    render(<TopBar />)
    expect(screen.queryByRole('complementary', { name: 'Portefeuille' })).toBeNull()
  })

  it.each([
    ['/agora', 'Agora du futur'],
    ['/casino/dice', 'Casino'],
    ['/cases/discovery', 'Casino'],
    ['/account/collection', 'Collection'],
    ['/account', 'Mon compte'],
  ])('signale la page courante sur %s', (path, label) => {
    window.history.replaceState(null, '', path)
    render(<TopBar />)
    const current = screen.getAllByRole('link').filter((link) => link.getAttribute('aria-current') === 'page')
    expect(current.map((link) => link.getAttribute('aria-label'))).toEqual([label])
  })
})
