import { getLead, getTimeline, listMetaEvents, type LeadDetail, type MetaEvent, type TimelineItem } from './leadDetail'

// Carregamento antecipado da ficha (28/11/2026). Cada consulta ao banco em Frankfurt custa uma ida e volta
// longa a partir do Brasil; a ficha começa a buscar os dados quando o dedo ou o mouse chega no nome do lead,
// e os eventos da Meta vão junto, em paralelo, em vez de esperar a ficha aparecer.
type LeadBundle = { at: number; data: Promise<[LeadDetail | null, TimelineItem[]]>; events: Promise<MetaEvent[]> }
const PREFETCH_TTL_MS = 15_000
const bundles = new Map<string, LeadBundle>()

export function prefetchLead(id: string): LeadBundle {
  const cached = bundles.get(id)
  if (cached && Date.now() - cached.at < PREFETCH_TTL_MS) return cached
  const bundle: LeadBundle = { at: Date.now(), data: Promise.all([getLead(id), getTimeline(id)]), events: listMetaEvents(id) }
  // Erros só aparecem para quem abrir a ficha; o carregamento antecipado não pode quebrar a tela de origem.
  bundle.data.catch(() => bundles.delete(id))
  bundle.events.catch(() => undefined)
  bundles.set(id, bundle)
  return bundle
}

// Para os links da ficha: começa a buscar quando o mouse para sobre o nome (120 ms) ou no toque/clique.
export function leadPrefetchProps(id: string) {
  let timer: ReturnType<typeof setTimeout> | undefined
  return {
    onPointerEnter: () => {
      timer = setTimeout(() => prefetchLead(id), 120)
    },
    onPointerLeave: () => clearTimeout(timer),
    onPointerDown: () => {
      clearTimeout(timer)
      prefetchLead(id)
    },
    onFocus: () => prefetchLead(id),
  }
}

// Usa uma vez o que foi buscado antes; depois de qualquer ação a ficha busca de novo.
export function takeLeadBundle(id: string): LeadBundle {
  const bundle = prefetchLead(id)
  bundles.delete(id)
  return bundle
}

const pendingEvents = new Map<string, Promise<MetaEvent[]>>()
export function rememberEvents(id: string, events: Promise<MetaEvent[]>) {
  pendingEvents.set(id, events)
}
export function takeEvents(id: string): Promise<MetaEvent[]> {
  const events = pendingEvents.get(id)
  pendingEvents.delete(id)
  return events ?? listMetaEvents(id)
}
