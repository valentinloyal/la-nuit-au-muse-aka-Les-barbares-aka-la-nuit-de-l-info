import { describe, expect, it } from 'vitest'
import { clamp01, luminance, mix, SKY_STOPS, skyAt } from './sky'

describe('mix', () => {
  it('interpole entre deux couleurs', () => {
    expect(mix('#000000', '#ffffff', 0)).toBe('#000000')
    expect(mix('#000000', '#ffffff', 1)).toBe('#ffffff')
    expect(mix('#000000', '#ffffff', 0.5)).toBe('#808080')
  })
})

describe('luminance', () => {
  it('va de 0 pour le noir à 1 pour le blanc', () => {
    expect(luminance('#000000')).toBe(0)
    expect(luminance('#ffffff')).toBeCloseTo(1)
  })
})

describe('skyAt', () => {
  it('commence en pleine nuit avec un texte clair', () => {
    const sky = skyAt(0)
    expect(sky.top).toBe(SKY_STOPS[0].top)
    expect(sky.night).toBe(1)
    expect(sky.sun).toBe(0)
    expect(sky.darkText).toBe(false)
  })

  it('finit en plein jour avec un texte foncé', () => {
    const sky = skyAt(1)
    expect(sky.top).toBe(SKY_STOPS.at(-1)?.top)
    expect(sky.night).toBe(0)
    expect(sky.sun).toBe(1)
    expect(sky.darkText).toBe(true)
  })

  it('borne la progression entre 0 et 1', () => {
    expect(skyAt(-2)).toEqual(skyAt(0))
    expect(skyAt(5)).toEqual(skyAt(1))
    expect(clamp01(0.4)).toBeCloseTo(0.4)
  })

  it('passe exactement par chaque étape', () => {
    for (const stop of SKY_STOPS) {
      expect(skyAt(stop.at).top).toBe(stop.top)
    }
  })
})
