import { describe, expect, it } from 'vitest'
import { initials, relativeTime } from './time'

describe('tempo relativo e iniciais', () => {
  const now = new Date('2026-11-28T20:00:00Z')

  it('mostra há quanto tempo, na maior unidade inteira', () => {
    expect(relativeTime('2026-11-28T17:00:00Z', 'pt-BR', now)).toMatch(/3\s?h/)
    expect(relativeTime('2026-11-26T20:00:00Z', 'pt-BR', now)).toMatch(/2 dias|anteontem/)
    expect(relativeTime('2026-11-28T19:59:40Z', 'pt-BR', now)).toMatch(/agora|este minuto|0 min/)
  })

  it('monta as iniciais do primeiro e do último nome', () => {
    expect(initials('Isabela Pahins Lyrio')).toBe('IL')
    expect(initials('Jana')).toBe('JA')
    expect(initials('  ')).toBe('?')
  })
})
