import { describe, expect, it } from 'vitest'
import type { QueueRow } from './queue'
import { agendaBuckets, startOfWeek, todayCount, weekColumns } from './agenda'

function row(name: string, at: string | null, owner: string | null = 'u1'): QueueRow {
  return { id: name, full_name: name, next_step_at: at, owner_id: owner } as QueueRow
}

describe('agenda', () => {
  const now = new Date(2026, 10, 28, 12, 0) // sábado 28/11/2026 12h no fuso do navegador
  const rows = [
    row('Atrasado', new Date(2026, 10, 27, 15, 0).toISOString()),
    row('Hoje cedo', new Date(2026, 10, 28, 9, 0).toISOString()),
    row('Hoje tarde', new Date(2026, 10, 28, 16, 0).toISOString()),
    row('Amanhã', new Date(2026, 10, 29, 10, 0).toISOString()),
    row('Terça', new Date(2026, 11, 1, 10, 0).toISOString(), 'u2'),
    row('Longe', new Date(2026, 11, 20, 10, 0).toISOString()),
    row('Sem data', null),
  ]

  it('separa atrasados, hoje, amanhã e os próximos 7 dias por dia', () => {
    const buckets = agendaBuckets(rows, now)
    expect(buckets.overdue.map((r) => r.full_name)).toEqual(['Atrasado', 'Hoje cedo'])
    expect(buckets.today.map((r) => r.full_name)).toEqual(['Hoje tarde'])
    expect(buckets.tomorrow.map((r) => r.full_name)).toEqual(['Amanhã'])
    expect(buckets.nextDays).toHaveLength(1)
    expect(buckets.nextDays[0].rows.map((r) => r.full_name)).toEqual(['Terça'])
  })

  it('monta a semana de segunda a domingo e conta o dia da usuária', () => {
    const start = startOfWeek(now)
    expect(start).toEqual(new Date(2026, 10, 23))
    const week = weekColumns(rows, start)
    expect(week[5].rows.map((r) => r.full_name)).toEqual(['Hoje cedo', 'Hoje tarde'])
    expect(week[6].rows.map((r) => r.full_name)).toEqual(['Amanhã'])
    expect(todayCount(rows, 'u1', now)).toBe(3)
  })
})
