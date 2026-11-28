import { describe, expect, it } from 'vitest'
import { periodRange, stepRate } from './dashboard'

describe('período do painel', () => {
  const now = new Date(2026, 10, 28, 19, 30) // 28/11/2026 19h30 no fuso do navegador

  it('últimos 30 dias = hoje e os 29 dias anteriores, em dias inteiros', () => {
    const range = periodRange({ period: '30', from: '', to: '' }, now)!
    expect(range.from).toEqual(new Date(2026, 9, 30))
    expect(range.to).toEqual(new Date(2026, 10, 29))
  })

  it('personalizado inclui o dia final e recusa datas invertidas ou vazias', () => {
    expect(periodRange({ period: 'CUSTOM', from: '2026-11-01', to: '2026-11-15' }, now)).toEqual({
      from: new Date(2026, 10, 1),
      to: new Date(2026, 10, 16),
    })
    expect(periodRange({ period: 'CUSTOM', from: '2026-11-15', to: '2026-11-01' }, now)).toBeNull()
    expect(periodRange({ period: 'CUSTOM', from: '', to: '' }, now)).toBeNull()
  })

  it('taxa entre etapas em % inteiro, sem base fica vazia', () => {
    expect(stepRate(1, 3)).toBe(33)
    expect(stepRate(0, 0)).toBeNull()
  })
})
