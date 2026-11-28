import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AuthContext, type AuthState } from '../auth/context'
import type { QueueRow } from '../lib/queue'
import { AgendaPage } from './AgendaPage'

const api = vi.hoisted(() => ({
  listQueue: vi.fn(),
  listUsers: vi.fn(),
  rescheduleNextStep: vi.fn(),
}))
vi.mock('../lib/queue', async (original) => ({ ...(await original<typeof import('../lib/queue')>()), listQueue: api.listQueue, listUsers: api.listUsers }))
vi.mock('../lib/pipeline', async (original) => ({ ...(await original<typeof import('../lib/pipeline')>()), rescheduleNextStep: api.rescheduleNextStep }))

const base: QueueRow = {
  id: 'l1',
  full_name: 'Ana Martínez',
  company_name: null,
  country: 'ES',
  whatsapp: '34600111222',
  pending_qualification: false,
  meta_campaign_id: null,
  meta_campaign_name: null,
  is_important: false,
  stage: 'CONTACTED',
  queue_status: 'IN_PROGRESS',
  owner_id: 'u1',
  next_step: 'Enviar proposta',
  next_step_at: null,
  last_contact_at: null,
  lead_type_id: 't1',
  lead_type_name: 'Site',
  needs_completion: false,
  created_at: '2026-11-15T10:00:00Z',
  is_overdue: false,
  missing_next_step: false,
  whatsapp_status: 'UNVERIFIED',
  pending_delivery_confirmation: false,
}

function at(daysFromToday: number, hour: number) {
  const date = new Date()
  date.setDate(date.getDate() + daysFromToday)
  date.setHours(hour, 0, 0, 0)
  return date.toISOString()
}

const auth = { session: { user: { id: 'u1' } }, loading: false, recovering: false } as unknown as AuthState

function renderPage() {
  return render(
    <AuthContext.Provider value={auth}>
      <MemoryRouter>
        <AgendaPage />
      </MemoryRouter>
    </AuthContext.Provider>,
  )
}

describe('Agenda', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    localStorage.clear()
    sessionStorage.clear()
    api.listQueue.mockResolvedValue([
      { ...base, id: 'l1', full_name: 'Ana Atrasada', next_step_at: at(-2, 10) },
      { ...base, id: 'l2', full_name: 'Bruno Amanhã', next_step_at: at(1, 15), stage: 'MEETING_SCHEDULED', next_step: null },
      { ...base, id: 'l3', full_name: 'Carla da Jana', owner_id: 'u2', next_step_at: at(1, 9) },
      { ...base, id: 'l4', full_name: 'Davi sem data', next_step_at: null },
    ])
    api.listUsers.mockResolvedValue([
      { id: 'u1', full_name: 'Isa Lyrio' },
      { id: 'u2', full_name: 'Jana Souza' },
    ])
    api.rescheduleNextStep.mockResolvedValue(null)
  })

  it('separa atrasados e amanhã e mostra só a agenda da usuária', async () => {
    renderPage()
    const overdue = await screen.findByRole('region', { name: 'Atrasados' })
    expect(within(overdue).getByText('Ana Atrasada')).toBeInTheDocument()
    const tomorrow = screen.getByRole('region', { name: 'Amanhã' })
    expect(within(tomorrow).getByText('Bruno Amanhã')).toBeInTheDocument()
    expect(within(tomorrow).getByText('Reunião agendada')).toBeInTheDocument()
    expect(screen.queryByText('Carla da Jana')).not.toBeInTheDocument()
    expect(screen.queryByText('Davi sem data')).not.toBeInTheDocument()
  })

  it('mostra a equipe com o primeiro nome da responsável', async () => {
    const user = userEvent.setup()
    renderPage()
    await screen.findByText('Ana Atrasada')
    await user.click(screen.getByRole('button', { name: 'Toda a equipe' }))
    const tomorrow = screen.getByRole('region', { name: 'Amanhã' })
    expect(within(tomorrow).getByText('Carla da Jana')).toBeInTheDocument()
    expect(within(tomorrow).getByText('Jana')).toBeInTheDocument()
  })

  it('reagenda para amanhã no mesmo horário e recarrega', async () => {
    const user = userEvent.setup()
    renderPage()
    const overdue = await screen.findByRole('region', { name: 'Atrasados' })
    await user.click(within(overdue).getByRole('button', { name: 'Reagendar' }))
    await user.click(screen.getByRole('button', { name: 'Amanhã' }))
    expect(api.rescheduleNextStep).toHaveBeenCalledWith('l1', at(1, 10))
    expect(api.listQueue).toHaveBeenCalledTimes(2)
  })

  it('na visão Semana troca entre Minha agenda e Toda a equipe', async () => {
    const user = userEvent.setup()
    renderPage()
    await screen.findByText('Ana Atrasada')
    await user.click(screen.getByRole('button', { name: 'Semana' }))
    await user.click(screen.getByRole('button', { name: 'Toda a equipe' }))
    expect(screen.getAllByText('Carla da Jana').length).toBeGreaterThan(0)
    await user.click(screen.getByRole('button', { name: 'Minha agenda' }))
    expect(screen.getByRole('button', { name: 'Minha agenda' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.queryByText('Carla da Jana')).not.toBeInTheDocument()
  })
})
