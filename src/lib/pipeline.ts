import { cached } from './cache'
import { supabase } from './supabase'
import type { ListItem } from './leads'

// Etapas do funil de lead em ordem (colunas do kanban). Desqualificado e Convertido saem do funil.
export const BOARD_STAGES = ['NEW', 'CONTACTED', 'RECONTACT', 'MEETING_SCHEDULED', 'NO_SHOW'] as const
export type BoardStage = (typeof BOARD_STAGES)[number]

export type Indicators = {
  in_funnel: number
  new_this_week: number
  meetings_scheduled: number
  converted_this_month: number
}

export type StageError =
  | 'DISQUALIFICATION_REASON_REQUIRED'
  | 'LEAD_READ_ONLY'
  | 'USE_CONVERT_LEAD'
  | 'LEAD_NOT_FOUND'
  | 'MEETING_DATE_REQUIRED'
  | 'UNKNOWN'

const KNOWN_ERRORS: StageError[] = ['DISQUALIFICATION_REASON_REQUIRED', 'LEAD_READ_ONLY', 'USE_CONVERT_LEAD', 'LEAD_NOT_FOUND', 'MEETING_DATE_REQUIRED']

function client() {
  if (!supabase) throw new Error('SUPABASE_NOT_CONFIGURED')
  return supabase
}

// As funções do banco levantam o código da regra como mensagem de erro.
export function ruleErrorFrom<T extends string>(error: { message?: string }, known: T[], fallback: T): T {
  return known.find((code) => error.message?.includes(code)) ?? fallback
}

export async function getIndicators(): Promise<Indicators> {
  const { data, error } = await client().rpc('lead_indicators')
  if (error) throw error
  return data as Indicators
}

// Reunião agendada exige data e hora (28/11/2026): a reunião vira o próximo passo do lead
export type Meeting = { at: string; note: string }

export async function changeLeadStage(leadId: string, stage: string, reasonId?: string, meeting?: Meeting): Promise<StageError | null> {
  const { error } = await client().rpc('change_lead_stage', {
    p_lead_id: leadId,
    p_stage: stage,
    p_reason_id: reasonId ?? null,
    p_meeting_at: meeting?.at ?? null,
    p_meeting_note: meeting?.note ?? null,
  })
  return error ? ruleErrorFrom(error, KNOWN_ERRORS, 'UNKNOWN') : null
}

// sends_fake_lead: o motivo "Lead falso, teste ou duplicado" envia FakeLead à Meta (28/11/2026)
export type Reason = ListItem & { sends_fake_lead?: boolean }

export function listReasons(kind: 'DISQUALIFICATION' | 'LOSS'): Promise<Reason[]> {
  return cached(`reason:${kind}`, () => loadReasons(kind))
}

async function loadReasons(kind: 'DISQUALIFICATION' | 'LOSS'): Promise<Reason[]> {
  const { data, error } = await client()
    .from('reason')
    .select('id, name, sends_fake_lead')
    .eq('kind', kind)
    .eq('active', true)
    .is('deleted_at', null)
    .order('sort_order')
    .order('name')
  if (error) throw error
  return data
}

export async function rescheduleNextStep(leadId: string, at: string): Promise<'LEAD_READ_ONLY' | 'UNKNOWN' | null> {
  const { error } = await client().rpc('reschedule_next_step', { p_lead_id: leadId, p_at: at })
  if (!error) return null
  return error.message?.includes('LEAD_READ_ONLY') ? 'LEAD_READ_ONLY' : 'UNKNOWN'
}
