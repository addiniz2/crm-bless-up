import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { DashboardPage } from './DashboardPage'

const api = vi.hoisted(() => ({
  getDashboard: vi.fn(),
  listDashboardCampaigns: vi.fn(),
  listUsers: vi.fn(),
}))
vi.mock('../lib/dashboard', async (original) => ({
  ...(await original<typeof import('../lib/dashboard')>()),
  getDashboard: api.getDashboard,
  listDashboardCampaigns: api.listDashboardCampaigns,
}))
vi.mock('../lib/queue', async (original) => ({ ...(await original<typeof import('../lib/queue')>()), listUsers: api.listUsers }))

const summary = {
  new: 10,
  pending: 3,
  mql: 4,
  disqualified: 2,
  disqualified_fake: 1,
  funnel: { new: 10, qualified: 5, meeting: 3, offer: 2, won: 1 },
  won_value: [
    { currency: 'BRL', count: 1, value: 1500 },
    { currency: 'EUR', count: 1, value: 500 },
  ],
}

describe('painel', () => {
  beforeEach(() => {
    api.getDashboard.mockResolvedValue(summary)
    api.listDashboardCampaigns.mockResolvedValue([{ id: '1202', name: 'Black Friday ES' }])
    api.listUsers.mockResolvedValue([{ id: 'u1', full_name: 'Isa' }])
  })

  it('abre nos últimos 30 dias com cartões, funil e ganhos separados por moeda', async () => {
    render(
      <MemoryRouter>
        <DashboardPage />
      </MemoryRouter>,
    )
    expect(await screen.findByText('3 pendente(s) de qualificação')).toBeInTheDocument()
    expect(api.getDashboard).toHaveBeenCalledWith(expect.objectContaining({ period: '30', campaign: '', owner: '', country: '' }))
    expect(screen.getByText('1 lead falso · 1 outros motivos')).toBeInTheDocument()
    expect(screen.getAllByText('50% da etapa anterior')).toHaveLength(2)
    expect(screen.getByText('60% da etapa anterior')).toBeInTheDocument()
    expect(screen.getByText(/R\$\s?1\.500,00\/mês · 1 ganho/)).toBeInTheDocument()
    expect(screen.getByText(/€\s?500,00\/mês · 1 ganho/)).toBeInTheDocument()
  })

  it('filtra por campanha e pede as datas no período personalizado', async () => {
    const user = userEvent.setup()
    render(
      <MemoryRouter>
        <DashboardPage />
      </MemoryRouter>,
    )
    await screen.findByText('3 pendente(s) de qualificação')
    await user.selectOptions(await screen.findByLabelText('Campanha'), '1202')
    expect(api.getDashboard).toHaveBeenLastCalledWith(expect.objectContaining({ campaign: '1202' }))

    api.getDashboard.mockResolvedValueOnce(null)
    await user.selectOptions(screen.getByLabelText('Período'), 'CUSTOM')
    expect(await screen.findByRole('alert')).toHaveTextContent('Escolha a data inicial e a final')
  })
})
