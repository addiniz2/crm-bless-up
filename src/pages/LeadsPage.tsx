import { EmptyState } from '../components/EmptyState'
import { Badge } from '../components/Badge'
import { LEAD_STAGE_TONE } from '../lib/badges'
import { OwnerTag } from '../components/OwnerTag'
import { RelativeTime } from '../components/RelativeTime'
import { SortSelect } from '../components/SortSelect'
import { campaignOptions } from '../lib/campaigns'
import { peekSnapshot, saveSnapshot } from '../lib/cache'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAuth } from '../auth/context'
import { leadPrefetchProps } from '../lib/leadPrefetch'
import { BOARD_STAGES, changeLeadStage, getIndicators, type BoardStage, type Indicators, type Meeting, type StageError } from '../lib/pipeline'
import { MeetingDialog } from '../components/MeetingDialog'
import { LeadFilters } from '../components/LeadFilters'
import { Loading } from '../components/Loading'
import { StageBoard } from '../components/StageBoard'
import { ImportantBadge, ImportantToggle } from '../components/ImportantToggle'
import { QualificationBadge } from '../components/QualificationBadge'
import { useToast } from '../components/Toast'
import { listLeadTypes, type ListItem } from '../lib/leads'
import {
  NO_FILTERS,
  applyFilters,
  listQueue,
  listUsers,
  saveSort,
  savedSort,
  setLeadImportant,
  sortRows,
  type AppUser,
  type QueueFilters,
  type QueueRow,
  type QueueSort,
} from '../lib/queue'

type View = 'board' | 'list'

// Leads (BU-09): indicadores, kanban por etapa com arrastar (computador) e seletor de etapa (celular e teclado).
// A mudança de etapa passa pela função do banco, que grava o histórico.
export function LeadsPage() {
  const { t } = useTranslation()
  const location = useLocation()
  const justCreated = Boolean((location.state as { created?: string } | null)?.created)
  const [rows, setRows] = useState<QueueRow[] | null>(() => peekSnapshot<QueueRow[]>('queue'))
  const campaigns = useMemo(
    () => campaignOptions(rows ?? [], (row) => row.meta_campaign_id, (row) => row.meta_campaign_name),
    [rows],
  )
  const [users, setUsers] = useState<AppUser[]>([])
  const [indicators, setIndicators] = useState<Indicators | null>(() => peekSnapshot<Indicators>('leadIndicators'))
  const [failed, setFailed] = useState(false)
  const [stageError, setStageError] = useState<StageError | null>(null)
  const navigate = useNavigate()
  const [view, setView] = useState<View>('board')
  const [types, setTypes] = useState<ListItem[]>([])
  // Abre filtrado pelo responsável logado (28/11/2026); a usuária troca ou limpa se quiser ver todos
  const me = useAuth().session?.user.id
  const [filters, setFilters] = useState<QueueFilters>(() => (me ? { ...NO_FILTERS, owner: me } : NO_FILTERS))

  const fetchAll = useCallback(
    () =>
      Promise.all([listQueue(), getIndicators(), listUsers(), listLeadTypes()])
        .then(([leads, numbers, appUsers, leadTypes]) => {
          setRows(leads)
          saveSnapshot('queue', leads)
          saveSnapshot('leadIndicators', numbers)
          setTypes(leadTypes)
          setIndicators(numbers)
          setUsers(appUsers)
          setFailed(false)
        })
        .catch(() => setFailed(true)),
    [],
  )

  useEffect(() => {
    void fetchAll()
  }, [fetchAll])

  const toast = useToast()

  // Marcador Importante: muda na tela na hora e grava; se falhar, volta e avisa
  async function toggleImportant(id: string, value: boolean) {
    const flip = (list: QueueRow[] | null) => list?.map((row) => (row.id === id ? { ...row, is_important: value } : row)) ?? list
    setRows(flip)
    try {
      await setLeadImportant(id, value)
    } catch {
      setRows((list) => list?.map((row) => (row.id === id ? { ...row, is_important: !value } : row)) ?? list)
      toast.show(t('important.error'))
    }
  }

  const [meetingFor, setMeetingFor] = useState<QueueRow | null>(null)

  async function move(leadId: string, stage: BoardStage, meeting?: Meeting) {
    const current = rows?.find((row) => row.id === leadId)
    if (!current || current.stage === stage) return
    // Reunião agendada exige data e hora: abre a janela antes de mover
    if (stage === 'MEETING_SCHEDULED' && !meeting) {
      setMeetingFor(current)
      return
    }
    setStageError(null)
    // Mostra a mudança na hora; se o banco recusar, recarrega o estado real.
    setRows((previous) => previous?.map((row) => (row.id === leadId ? { ...row, stage } : row)) ?? null)
    const error = await changeLeadStage(leadId, stage, undefined, meeting)
    if (error) setStageError(error)
    else toast.show(t('toast.stageChanged'))
    await fetchAll()
  }

  const [sort, setSort] = useState<QueueSort>(() => savedSort('leads'))
  const visible = useMemo(() => (rows ? applyFilters(rows, filters) : null), [rows, filters])
  // Lista: mesma ordenação da Minha fila, escolhida pela usuária (28/11/2026); o kanban mantém a ordem do banco
  const listed = useMemo(() => (visible ? sortRows(visible, sort) : null), [visible, sort])
  const ownerName = (id: string | null) => users.find((user) => user.id === id)?.full_name

  function openIndicator(key: 'in_funnel' | 'new_this_week' | 'meetings_scheduled' | 'converted_this_month') {
    if (key === 'converted_this_month') {
      navigate('/oportunidades')
      return
    }
    if (key === 'in_funnel') setFilters(NO_FILTERS)
    if (key === 'new_this_week') setFilters({ ...NO_FILTERS, enteredThisWeek: true })
    if (key === 'meetings_scheduled') {
      setFilters({ ...NO_FILTERS, stage: 'MEETING_SCHEDULED' })
      setView('list')
    }
  }

  return (
    <section>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">{t('pages.leads.title')}</h1>
        <Link to="/leads/novo" className="inline-flex min-h-11 items-center rounded-lg bg-action px-4 text-sm font-medium text-white">
          {t('pages.leads.new')}
        </Link>
      </div>

      {!indicators && !failed && (
        <div className="mb-4">
          <Loading variant="cards" />
        </div>
      )}
      {indicators && (
        <ul className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-4">
          {(['in_funnel', 'new_this_week', 'meetings_scheduled', 'converted_this_month'] as const).map((key) => (
            <li key={key}>
              {/* Cartões clicáveis (28/11/2026): aplicam o filtro correspondente; convertidos levam a Oportunidades */}
              <button
                type="button"
                onClick={() => openIndicator(key)}
                className="h-full w-full rounded-card border border-line bg-card p-4 text-left transition hover:border-action hover:shadow-sm focus-visible:border-action"
              >
                <span className="block text-sm text-muted">{t(`pages.leads.indicators.${key}`)}</span>
                <span className="mt-1 block text-2xl font-semibold">{indicators[key]}</span>
                <span className="mt-1 block text-xs text-action">{t(`pages.leads.indicatorAction.${key}`)}</span>
              </button>
            </li>
          ))}
        </ul>
      )}

      {justCreated && (
        <p role="status" className="mb-4 rounded-lg bg-healthy-bg p-3 text-sm text-healthy">
          {t('pages.leads.created')}
        </p>
      )}
      {stageError && (
        <p role="alert" className="mb-4 rounded-lg bg-risk-bg p-3 text-sm text-risk">
          {t(`pages.leads.stageError.${stageError}`)}
        </p>
      )}
      {failed && (
        <div role="alert" className="mb-4 rounded-lg bg-risk-bg p-3 text-sm text-risk">
          {t('common.loadError')}{' '}
          <button type="button" onClick={() => void fetchAll()} className="min-h-11 font-semibold underline">
            {t('common.retry')}
          </button>
        </div>
      )}

      <div role="group" aria-label={t('pages.leads.view')} className="mb-4 inline-flex rounded-lg border border-line bg-card p-1">
        {(['board', 'list'] as const).map((option) => (
          <button
            key={option}
            type="button"
            aria-pressed={view === option}
            onClick={() => setView(option)}
            className={`min-h-9 rounded-md px-4 text-sm font-medium ${view === option ? 'bg-selected text-action' : 'text-ink-soft'}`}
          >
            {t(option === 'board' ? 'pages.leads.viewBoard' : 'pages.leads.viewList')}
          </button>
        ))}
      </div>

      <LeadFilters filters={filters} onChange={setFilters} users={users} types={types} campaigns={campaigns} />

      {!rows && !failed && <Loading variant={view === 'board' ? 'board' : 'list'} rows={6} />}

      {visible && visible.length === 0 &&
        (rows && rows.length > 0 ? (
          <EmptyState
            icon="search"
            title={t('pages.leads.emptyFiltered')}
            text={t('empty.filteredText')}
            action={{ label: t('filters.clear'), onClick: () => setFilters(NO_FILTERS) }}
          />
        ) : (
          <EmptyState title={t('pages.leads.empty')} text={t('empty.leadsText')} action={{ label: t('pages.leads.new'), to: '/leads/novo' }} />
        ))}

      {visible && visible.length > 0 && view === 'board' && (
        <StageBoard
          ariaLabel={t('pages.leads.title')}
          stages={BOARD_STAGES}
          items={visible}
          stageOf={(row) => row.stage}
          stageLabel={(stage) => t(`codes.leadStage.${stage}`)}
          onMove={(row, stage) => void move(row.id, stage as BoardStage)}
          cardClassName={(row) => (row.is_important ? 'border-l-4 border-l-warning' : '')}
          renderCard={(row) => (
            <div>
              <div className="flex items-start gap-1">
                <Link to={`/leads/${row.id}`} {...leadPrefetchProps(row.id)} className="block min-w-0 flex-1 truncate text-sm font-medium text-ink hover:text-action">
                  {row.full_name}
                </Link>
                <ImportantToggle value={row.is_important} name={row.full_name} onChange={(value) => void toggleImportant(row.id, value)} />
              </div>
              <p className="truncate text-xs text-muted">
                {[row.company_name, row.lead_type_name, row.country && t(`codes.country.${row.country}`)].filter(Boolean).join(' · ')}
              </p>
              <div className="mt-2 flex items-center gap-2 text-xs">
                <OwnerTag name={ownerName(row.owner_id)} />
                <span className="min-w-0 truncate text-muted">
                  {t('pages.leads.entered')} <RelativeTime value={row.created_at} />
                </span>
                {row.is_overdue && <span className="shrink-0 text-risk">· {t('pages.queue.overdue')}</span>}
              </div>
              {row.meta_campaign_id && (
                <p className="truncate text-xs text-muted">{t('campaign.line', { name: row.meta_campaign_name ?? row.meta_campaign_id })}</p>
              )}
              {row.pending_qualification && (
                <p className="mt-1">
                  <QualificationBadge isMql={null} />
                </p>
              )}
              <select
                aria-label={t('pages.leads.moveTo', { name: row.full_name })}
                value={row.stage}
                onChange={(event) => void move(row.id, event.target.value as BoardStage)}
                className="mt-2 min-h-11 w-full rounded-lg border border-line bg-card px-2 text-sm lg:hidden"
              >
                {BOARD_STAGES.map((option) => (
                  <option key={option} value={option}>
                    {t(`codes.leadStage.${option}`)}
                  </option>
                ))}
              </select>
            </div>
          )}
        />
      )}

      {visible && visible.length > 0 && view === 'list' && (
        <SortSelect
          id="leads-sort"
          value={sort}
          onChange={(value) => {
            setSort(value)
            saveSort(value, 'leads')
          }}
        />
      )}

      {listed && listed.length > 0 && view === 'list' && (
        <ul className="divide-y divide-line rounded-card border border-line bg-card">
          {listed.map((row) => (
            <li key={row.id}>
              <Link to={`/leads/${row.id}`} {...leadPrefetchProps(row.id)} className="flex flex-col gap-1 p-4 hover:bg-page sm:flex-row sm:items-center sm:justify-between">
                <span className="min-w-0">
                  <span className="flex items-center gap-2">
                    <span className="truncate font-medium">{row.full_name}</span>
                    {row.is_important && <ImportantBadge />}
                    {row.pending_qualification && <QualificationBadge isMql={null} />}
                  </span>
                  <span className="block truncate text-sm text-muted">
                    {[row.company_name, row.lead_type_name, row.country && t(`codes.country.${row.country}`)].filter(Boolean).join(' · ')}
                  </span>
                  {row.meta_campaign_id && (
                    <span className="block truncate text-xs text-muted">
                      {t('campaign.line', { name: row.meta_campaign_name ?? row.meta_campaign_id })}
                    </span>
                  )}
                </span>
                <span className="flex shrink-0 items-center gap-2 text-sm">
                  <Badge tone={LEAD_STAGE_TONE[row.stage]}>{t(`codes.leadStage.${row.stage}`)}</Badge>
                  <RelativeTime value={row.created_at} className="text-xs text-muted" />
                  <OwnerTag name={ownerName(row.owner_id)} />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {meetingFor && (
        <MeetingDialog
          leadName={meetingFor.full_name}
          onClose={() => setMeetingFor(null)}
          onConfirm={async (meeting) => {
            const lead = meetingFor
            setMeetingFor(null)
            await move(lead.id, 'MEETING_SCHEDULED', meeting)
          }}
        />
      )}
    </section>
  )
}
