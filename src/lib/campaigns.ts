// BU-46 (28/11/2026): campanha de origem. O filtro compara pelo ID da campanha da Meta; o nome é o
// que estava no anúncio no dia do lead. '' = todas; NO_CAMPAIGN = leads sem campanha identificada.
export const NO_CAMPAIGN = 'NONE'

export type CampaignOption = { id: string; name: string }

export function campaignOptions<T>(rows: T[], idOf: (row: T) => string | null, nameOf: (row: T) => string | null): CampaignOption[] {
  const byId = new Map<string, string>()
  for (const row of rows) {
    const id = idOf(row)
    if (!id) continue
    const name = nameOf(row)
    if (!byId.has(id) || (name && byId.get(id) === id)) byId.set(id, name || id)
  }
  return [...byId].map(([id, name]) => ({ id, name })).sort((a, b) => a.name.localeCompare(b.name))
}

export function matchesCampaign(campaignId: string | null, filter: string): boolean {
  if (!filter) return true
  if (filter === NO_CAMPAIGN) return campaignId === null
  return campaignId === filter
}
