import type { BadgeTone } from '../components/Badge'

// Cor de cada etapa do lead, igual no kanban, na lista, na busca e na ficha
export const LEAD_STAGE_TONE: Record<string, BadgeTone> = {
  NEW: 'info',
  CONTACTED: 'info',
  RECONTACT: 'warning',
  MEETING_SCHEDULED: 'success',
  NO_SHOW: 'risk',
  CONVERTED: 'success',
  DISQUALIFIED: 'neutral',
}
