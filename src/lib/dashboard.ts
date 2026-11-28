import type { CurrencyTotal } from './opportunities'
import { cached } from './cache'
import { supabase } from './supabase'
import type { CampaignOption } from './campaigns'

// BU-44 (28/11/2026): dashboard por safra de entrada. Os números vêm prontos do banco
// (dashboard_summary); a tela só escolhe o período e os filtros.
export const PERIODS = ['7', '30', '90', 'CUSTOM'] as const
export type Period = (typeof PERIODS)[number]

export type DashboardFilters = {
  period: Period
  from: string // AAAA-MM-DD, só no período personalizado
  to: string
  campaign: string // '' = todas; 'NONE' = não identificada; ou ID da Meta
  owner: string // '' = todos; 'NONE' = sem responsável; ou ID da usuária
  country: string
}

export const DEFAULT_DASHBOARD_FILTERS: DashboardFilters = { period: '30', from: '', to: '', campaign: '', owner: '', country: '' }

export type Funnel = { new: number; qualified: number; meeting: number; offer: number; won: number }
export type DashboardSummary = {
  new: number
  pending: number
  mql: number
  disqualified: number
  disqualified_fake: number
  funnel: Funnel
  won_value: CurrencyTotal[]
}

function client() {
  if (!supabase) throw new Error('SUPABASE_NOT_CONFIGURED')
  return supabase
}

function startOfLocalDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate())
}

function parseLocalDate(value: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  return match ? new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3])) : null
}

// Intervalo [início, fim) em dias inteiros do fuso do navegador, incluindo hoje.
// "Últimos 30 dias" = hoje e os 29 dias anteriores. Personalizado inclui o dia final.
export function periodRange(filters: Pick<DashboardFilters, 'period' | 'from' | 'to'>, now = new Date()): { from: Date; to: Date } | null {
  const tomorrow = startOfLocalDay(now)
  tomorrow.setDate(tomorrow.getDate() + 1)
  if (filters.period !== 'CUSTOM') {
    const from = new Date(tomorrow)
    from.setDate(from.getDate() - Number(filters.period))
    return { from, to: tomorrow }
  }
  const from = parseLocalDate(filters.from)
  const last = parseLocalDate(filters.to)
  if (!from || !last || last < from) return null
  const to = new Date(last)
  to.setDate(to.getDate() + 1)
  return { from, to }
}

export async function getDashboard(filters: DashboardFilters): Promise<DashboardSummary | null> {
  const range = periodRange(filters)
  if (!range) return null
  const { data, error } = await client().rpc('dashboard_summary', {
    p_from: range.from.toISOString(),
    p_to: range.to.toISOString(),
    p_campaign: filters.campaign || null,
    p_owner: filters.owner || null,
    p_country: filters.country || null,
  })
  if (error) throw error
  return data as DashboardSummary
}

export function listDashboardCampaigns(): Promise<CampaignOption[]> {
  return cached('dashboard:campaigns', async () => {
    const { data, error } = await client().rpc('dashboard_campaigns')
    if (error) throw error
    return ((data ?? []) as { campaign_id: string; campaign_name: string | null }[])
      .map((row) => ({ id: row.campaign_id, name: row.campaign_name ?? row.campaign_id }))
      .sort((a, b) => a.name.localeCompare(b.name))
  })
}

// Taxa de passagem de uma etapa para a seguinte, em % inteiro; sem base, null
export function stepRate(current: number, previous: number): number | null {
  return previous > 0 ? Math.round((current / previous) * 100) : null
}
