import { act, cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import Sky from './Sky'

afterEach(cleanup)

function scrollTo(y: number) {
  Object.defineProperty(document.documentElement, 'scrollHeight', { value: 2000, configurable: true })
  Object.defineProperty(window, 'innerHeight', { value: 1000, configurable: true })
  Object.defineProperty(window, 'scrollY', { value: y, configurable: true })
  window.dispatchEvent(new Event('scroll'))
}

describe('Sky', () => {
  it('commence la nuit puis passe au jour en bas de page', async () => {
    render(<Sky />)
    expect(screen.getByTestId('sky')).toBeTruthy()
    expect(document.documentElement.dataset.sky).toBe('night')

    await act(async () => {
      scrollTo(1000)
      await new Promise((resolve) => requestAnimationFrame(resolve))
    })
    expect(document.documentElement.dataset.sky).toBe('day')
  })
})
