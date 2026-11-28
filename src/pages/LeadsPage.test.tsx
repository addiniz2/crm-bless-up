import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { clearAll } from '../lib/cache'
import type { QueueRow } from '../lib/queue'
import { LeadsPage } from './LeadsPage'

const api = vi.hoisted(() => ({
  listQueue: vi.fn(),
  listUsers: vi.fn(),
  listLeadTypes: vi.fn(),
  getIndicators: vi.fn(),
}))
vi.mock('../lib/queue', async (original) => ({ ...(await original<typeof import('../lib/queue')>()), listQueue: api.listQueue, listUsers: api.listUsers }))
vi.mock('../lib/leads', async (original) => ({ ...(await original<typeof import('../lib/leads')>()), listLeadTypes: api.listLeadTypes }))
vi.mock('../lib/pipeline', async (original) => ({ ...(await original<typeof import('../lib/pipeline')>()), getIndicators: api.getIndicators }))

function lead(name: string, createdAt: string, nextStepAt: string | null): QueueRow {
  return {
    id: name,
    full_name: name,
    company_name: null,
    country: 'ES',
    whatsapp: '34600111222',
    pending_qualification: false,
    meta_campaign_id: null,
    meta_campaign_name: null,
    is_important: false,
    stage: 'NEW',
    queue_status: 'NEW',
    owner_id: null,
    next_step: null,
    next_step_at: nextStepAt,
    last_contact_at: null,
    lead_type_id: null,
    lead_type_name: null,
    needs_completion: false,
    created_at: createdAt,
    is_overdue: false,
    missing_next_step: nextStepAt === null,
    whatsapp_status: 'UNVERIFIED',
    pending_delivery_confirmation: false,
  }
}

describe('Leads > Lista', () => {
  beforeEach(() => {
    clearAll()
    window.localStorage.clear()
    api.listQueue.mockResolvedValue([
      lead('Meio', '2026-11-10T10:00:00Z', '2026-11-30T10:00:00Z'),
      lead('Nova', '2026-11-20T10:00:00Z', '2026-11-29T10:00:00Z'),
      lead('Antiga', '2026-11-01T10:00:00Z', null),
    ])
    api.listUsers.mockResolvedValue([])
    api.listLeadTypes.mockResolvedValue([])
    api.getIndicators.mockResolvedValue(null)
  })

  it('ordena a lista como a Minha fila e lembra a escolha', async () => {
    const user = userEvent.setup()
    render(
      <MemoryRouter>
        <LeadsPage />
      </MemoryRouter>,
    )
    await user.click(await screen.findByRole('button', { name: 'Lista' }))
    const names = () => within(screen.getByRole('list')).getAllByRole('link').map((link) => link.textContent)
    expect(names()[0]).toContain('Antiga')
    await user.selectOptions(screen.getByLabelText('Ordenar'), 'NEWEST')
    expect(names()[0]).toContain('Nova')
    await user.selectOptions(screen.getByLabelText('Ordenar'), 'NEXT_STEP')
    expect(names().map((n) => n?.match(/Antiga|Meio|Nova/)?.[0])).toEqual(['Nova', 'Meio', 'Antiga'])
    expect(window.localStorage.getItem('crm-leads-sort')).toBe('NEXT_STEP')
  })

  it('cartão de indicador aplica o filtro e a etiqueta remove', async () => {
    api.getIndicators.mockResolvedValue({ in_funnel: 3, new_this_week: 1, meetings_scheduled: 1, converted_this_month: 0 })
    api.listQueue.mockResolvedValue([
      { ...lead('Reunião Ana', '2026-11-10T10:00:00Z', null), stage: 'MEETING_SCHEDULED' },
      lead('Nova', '2026-11-20T10:00:00Z', null),
    ])
    const user = userEvent.setup()
    render(
      <MemoryRouter>
        <LeadsPage />
      </MemoryRouter>,
    )
    await user.click(await screen.findByRole('button', { name: /Reuniões agendadas/ }))
    expect(screen.queryByText('Nova')).not.toBeInTheDocument()
    expect(screen.getByText('Reunião Ana')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Remover filtro Reunião agendada' }))
    expect(await screen.findByText('Nova')).toBeInTheDocument()
  })
})
