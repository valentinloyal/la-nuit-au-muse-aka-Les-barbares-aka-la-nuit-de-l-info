import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import TopBar from './TopBar'

afterEach(cleanup)

describe('TopBar', () => {
  it('affiche la collection à gauche du compte', () => {
    render(<TopBar />)
    const buttons = screen.getAllByRole('button').map((button) => button.getAttribute('aria-label'))
    expect(buttons).toEqual(['Ma collection', 'Mon compte'])
  })
})
