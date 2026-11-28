import { describe, expect, it } from 'vitest'
import { NO_CAMPAIGN, campaignOptions, matchesCampaign } from './campaigns'

describe('campanha de origem', () => {
  it('lista cada campanha uma vez, pelo ID, em ordem de nome', () => {
    const rows = [
      { id: '2', name: 'Natal' },
      { id: '1', name: null },
      { id: '1', name: 'Black Friday' },
      { id: null, name: null },
    ]
    expect(campaignOptions(rows, (r) => r.id, (r) => r.name)).toEqual([
      { id: '1', name: 'Black Friday' },
      { id: '2', name: 'Natal' },
    ])
  })

  it('filtra por ID, por "não identificada" ou deixa todas', () => {
    expect(matchesCampaign('1', '')).toBe(true)
    expect(matchesCampaign('1', '1')).toBe(true)
    expect(matchesCampaign('2', '1')).toBe(false)
    expect(matchesCampaign(null, NO_CAMPAIGN)).toBe(true)
    expect(matchesCampaign('1', NO_CAMPAIGN)).toBe(false)
  })
})
