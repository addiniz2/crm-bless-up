import type { QueueRow } from './queue'

// Agenda v1 (28/11/2026): organiza o próximo passo dos leads no tempo, no fuso do navegador.
export type AgendaRow = QueueRow & { next_step_at: string }
export type AgendaBuckets = {
  overdue: AgendaRow[]
  today: AgendaRow[]
  tomorrow: AgendaRow[]
  nextDays: { day: Date; rows: AgendaRow[] }[]
}

export function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate())
}

export function addDays(date: Date, days: number): Date {
  const next = new Date(date)
  next.setDate(next.getDate() + days)
  return next
}

// Semana de segunda a domingo
export function startOfWeek(date: Date): Date {
  const day = startOfDay(date)
  return addDays(day, -((day.getDay() + 6) % 7))
}

function scheduled(rows: QueueRow[]): AgendaRow[] {
  return rows
    .filter((row): row is AgendaRow => row.next_step_at !== null)
    .sort((a, b) => new Date(a.next_step_at).getTime() - new Date(b.next_step_at).getTime())
}

export function agendaBuckets(rows: QueueRow[], now = new Date()): AgendaBuckets {
  const today = startOfDay(now)
  const tomorrow = addDays(today, 1)
  const afterTomorrow = addDays(today, 2)
  const limit = addDays(today, 8) // hoje + amanhã + os 6 dias seguintes = próximos 7 dias depois de hoje
  const at = (row: AgendaRow) => new Date(row.next_step_at)
  const items = scheduled(rows)
  const nextDays: AgendaBuckets['nextDays'] = []
  for (let day = afterTomorrow; day < limit; day = addDays(day, 1)) {
    const end = addDays(day, 1)
    const dayRows = items.filter((row) => at(row) >= day && at(row) < end)
    if (dayRows.length > 0) nextDays.push({ day, rows: dayRows })
  }
  return {
    overdue: items.filter((row) => at(row) < now),
    today: items.filter((row) => at(row) >= now && at(row) < tomorrow),
    tomorrow: items.filter((row) => at(row) >= tomorrow && at(row) < afterTomorrow),
    nextDays,
  }
}

export function weekColumns(rows: QueueRow[], weekStart: Date): { day: Date; rows: AgendaRow[] }[] {
  const items = scheduled(rows)
  return Array.from({ length: 7 }, (_, index) => {
    const day = addDays(weekStart, index)
    const end = addDays(day, 1)
    return { day, rows: items.filter((row) => new Date(row.next_step_at) >= day && new Date(row.next_step_at) < end) }
  })
}

// Contagem do menu: atrasados + o que ainda falta hoje, da usuária
export function todayCount(rows: QueueRow[], ownerId: string | null, now = new Date()): number {
  const tomorrow = addDays(startOfDay(now), 1)
  return rows.filter((row) => row.owner_id === ownerId && row.next_step_at !== null && new Date(row.next_step_at) < tomorrow).length
}
