import { EmptyState } from '../components/EmptyState'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { FilterPanel } from '../components/FilterPanel'
import { Loading } from '../components/Loading'
import { NO_CAMPAIGN, type CampaignOption } from '../lib/campaigns'
import {
  DEFAULT_DASHBOARD_FILTERS,
  PERIODS,
  getDashboard,
  listDashboardCampaigns,
  stepRate,
  type DashboardFilters,
  type DashboardSummary,
  type Funnel,
} from '../lib/dashboard'
import { COUNTRIES } from '../lib/leads'
import { formatMoney } from '../lib/opportunities'
import { listUsers, type AppUser } from '../lib/queue'

const selectClass =
  'mt-1 min-h-11 w-full rounded-lg border border-line bg-card px-3 text-sm text-ink focus:border-action focus:outline-none'

const FUNNEL_STEPS: (keyof Funnel)[] = ['new', 'qualified', 'meeting', 'offer', 'won']

// Painel (BU-44, v1 de 28/11/2026): leads que entraram no período e até onde chegaram.
export function DashboardPage() {
  const { t, i18n } = useTranslation()
  const [filters, setFilters] = useState<DashboardFilters>(DEFAULT_DASHBOARD_FILTERS)
  const [summary, setSummary] = useState<DashboardSummary | null>(null)
  const [loading, setLoading] = useState(true)
  const [failed, setFailed] = useState(false)
  const [invalidPeriod, setInvalidPeriod] = useState(false)
  const [users, setUsers] = useState<AppUser[]>([])
  const [campaigns, setCampaigns] = useState<CampaignOption[]>([])
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    listUsers().then(setUsers).catch(() => setUsers([]))
    listDashboardCampaigns().then(setCampaigns).catch(() => setCampaigns([]))
  }, [])

  useEffect(() => {
    let active = true
    getDashboard(filters)
      .then((data) => {
        if (!active) return
        setInvalidPeriod(data === null)
        if (data) setSummary(data)
        setFailed(false)
      })
      .catch(() => active && setFailed(true))
      .finally(() => active && setLoading(false))
    return () => {
      active = false
    }
  }, [filters, attempt])

  const set = <K extends keyof DashboardFilters>(key: K, value: DashboardFilters[K]) => {
    setLoading(true)
    setFilters((current) => ({ ...current, [key]: value }))
  }
  const activeFilters = Number(filters.campaign !== '') + Number(filters.owner !== '') + Number(filters.country !== '')

  return (
    <section>
      <h1 className="mb-1 text-2xl font-semibold">{t('dashboard.title')}</h1>
      <p className="mb-4 text-sm text-muted">{t('dashboard.subtitle')}</p>

      <div className="mb-4 grid gap-3 sm:grid-cols-[minmax(0,16rem)_1fr] sm:items-end">
        <label className="text-sm text-ink-soft">
          {t('dashboard.period')}
          <select value={filters.period} onChange={(e) => set('period', e.target.value as DashboardFilters['period'])} className={selectClass}>
            {PERIODS.map((period) => (
              <option key={period} value={period}>
                {t(`dashboard.periods.${period}`)}
              </option>
            ))}
          </select>
        </label>
        {filters.period === 'CUSTOM' && (
          <div className="grid grid-cols-2 gap-3 sm:max-w-md">
            <label className="text-sm text-ink-soft">
              {t('dashboard.from')}
              <input type="date" value={filters.from} onChange={(e) => set('from', e.target.value)} className={selectClass} />
            </label>
            <label className="text-sm text-ink-soft">
              {t('dashboard.to')}
              <input type="date" value={filters.to} onChange={(e) => set('to', e.target.value)} className={selectClass} />
            </label>
          </div>
        )}
      </div>

      <FilterPanel
        active={activeFilters}
        chips={[
          ...(filters.campaign
            ? [
                {
                  key: 'campaign',
                  label:
                    filters.campaign === NO_CAMPAIGN
                      ? t('campaign.none')
                      : t('campaign.line', { name: campaigns.find((item) => item.id === filters.campaign)?.name ?? filters.campaign }),
                  onRemove: () => set('campaign', ''),
                },
              ]
            : []),
          ...(filters.owner
            ? [
                {
                  key: 'owner',
                  label: filters.owner === 'NONE' ? t('pages.queue.unassigned') : (users.find((u) => u.id === filters.owner)?.full_name ?? t('pages.queue.owner')),
                  onRemove: () => set('owner', ''),
                },
              ]
            : []),
          ...(filters.country ? [{ key: 'country', label: t(`codes.country.${filters.country}`), onRemove: () => set('country', '') }] : []),
        ]}
        onClear={() => {
          setLoading(true)
          setFilters((current) => ({ ...current, campaign: '', owner: '', country: '' }))
        }}
      >
        <label className="text-sm text-ink-soft">
          {t('campaign.filter')}
          <select value={filters.campaign} onChange={(e) => set('campaign', e.target.value)} className={selectClass}>
            <option value="">{t('campaign.all')}</option>
            <option value={NO_CAMPAIGN}>{t('campaign.none')}</option>
            {campaigns.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm text-ink-soft">
          {t('pages.queue.owner')}
          <select value={filters.owner} onChange={(e) => set('owner', e.target.value)} className={selectClass}>
            <option value="">{t('pages.queue.ownerAll')}</option>
            <option value="NONE">{t('pages.queue.unassigned')}</option>
            {users.map((user) => (
              <option key={user.id} value={user.id}>
                {user.full_name}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm text-ink-soft">
          {t('pages.queue.country')}
          <select value={filters.country} onChange={(e) => set('country', e.target.value)} className={selectClass}>
            <option value="">{t('pages.queue.all')}</option>
            {COUNTRIES.map((code) => (
              <option key={code} value={code}>
                {t(`codes.country.${code}`)}
              </option>
            ))}
          </select>
        </label>
      </FilterPanel>

      {invalidPeriod && (
        <p role="alert" className="mb-4 rounded-lg bg-warning-bg p-3 text-sm text-warning">
          {t('dashboard.invalidPeriod')}
        </p>
      )}
      {failed && (
        <div role="alert" className="mb-4 rounded-lg bg-risk-bg p-3 text-sm text-risk">
          {t('common.loadError')}{' '}
          <button type="button" onClick={() => {
              setLoading(true)
              setAttempt((n) => n + 1)
            }} className="min-h-11 font-semibold underline">
            {t('common.retry')}
          </button>
        </div>
      )}

      {!summary && loading && !failed && <Loading variant="cards" />}

      {summary && summary.new === 0 && !loading && (
        <div className="mb-4">
          <EmptyState icon="chart" title={t('dashboard.emptyTitle')} text={t('dashboard.emptyText')} />
        </div>
      )}

      {summary && summary.new > 0 && (
        <div className={loading ? 'opacity-60 transition-opacity' : 'transition-opacity'} aria-busy={loading}>
          <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Stat label={t('dashboard.cards.new')} value={summary.new} detail={t('dashboard.cards.pending', { count: summary.pending })} />
            <Stat label={t('dashboard.cards.mql')} value={summary.mql} />
            <Stat
              label={t('dashboard.cards.disqualified')}
              value={summary.disqualified}
              detail={t('dashboard.cards.disqualifiedSplit', { fake: summary.disqualified_fake, other: summary.disqualified - summary.disqualified_fake })}
            />
            <Stat label={t('dashboard.cards.meeting')} value={summary.funnel.meeting} />
            <Stat label={t('dashboard.cards.offer')} value={summary.funnel.offer} />
            <Stat label={t('dashboard.cards.won')} value={summary.funnel.won} />
            <div className="col-span-2 rounded-card border border-line bg-card p-4">
              <p className="text-sm text-muted">{t('dashboard.cards.wonValue')}</p>
              {summary.won_value.length === 0 ? (
                <p className="mt-1 text-lg font-semibold">{t('dashboard.none')}</p>
              ) : (
                summary.won_value.map((total) => (
                  <p key={total.currency} className="mt-1 text-lg font-semibold">
                    {t('dashboard.wonTotal', { value: formatMoney(total.value, total.currency, i18n.language), count: total.count })}
                  </p>
                ))
              )}
            </div>
          </div>

          <div className="rounded-card border border-line bg-card p-4">
            <h2 className="font-semibold">{t('dashboard.funnel.title')}</h2>
            <p className="mb-4 text-sm text-muted">{t('dashboard.funnel.note')}</p>
            <ol className="grid gap-3">
              {FUNNEL_STEPS.map((step, index) => {
                const value = summary.funnel[step]
                const width = summary.funnel.new > 0 ? Math.max((value / summary.funnel.new) * 100, value > 0 ? 2 : 0) : 0
                const rate = index > 0 ? stepRate(value, summary.funnel[FUNNEL_STEPS[index - 1]]) : null
                return (
                  <li key={step}>
                    <div className="mb-1 flex items-baseline justify-between gap-2 text-sm">
                      <span className="font-medium">{t(`dashboard.funnel.steps.${step}`)}</span>
                      <span className="shrink-0 text-ink-soft">
                        <span className="font-semibold text-ink">{value}</span>
                        {index > 0 && <span className="ml-2 text-muted">{rate === null ? '—' : t('dashboard.funnel.rate', { rate })}</span>}
                      </span>
                    </div>
                    <div className="h-3 rounded-full bg-page" aria-hidden="true">
                      <div className="h-3 rounded-full bg-action" style={{ width: `${width}%` }} />
                    </div>
                  </li>
                )
              })}
            </ol>
          </div>
        </div>
      )}
    </section>
  )
}

function Stat({ label, value, detail }: { label: string; value: number; detail?: string }) {
  return (
    <div className="rounded-card border border-line bg-card p-4">
      <p className="text-sm text-muted">{label}</p>
      <p className="mt-1 text-2xl font-semibold">{value}</p>
      {detail && <p className="mt-1 text-xs text-muted">{detail}</p>}
    </div>
  )
}
