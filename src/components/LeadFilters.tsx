import { useTranslation } from 'react-i18next'
import { COUNTRIES, type ListItem } from '../lib/leads'
import { FilterPanel, type FilterChip } from './FilterPanel'
import { NO_FILTERS, type AppUser, type QueueFilters } from '../lib/queue'
import { NO_CAMPAIGN } from '../lib/campaigns'
import { CampaignSelect } from './CampaignSelect'
import type { CampaignOption } from '../lib/campaigns'

const selectClass =
  'mt-1 min-h-11 w-full rounded-lg border border-line bg-card px-3 text-sm text-ink focus:border-action focus:outline-none'

// Filtros de leads (Minha fila e Leads): responsável (todos, sem responsável ou a usuária), país e tipo.
export function LeadFilters({
  filters,
  onChange,
  users,
  types,
  campaigns,
}: {
  filters: QueueFilters
  onChange: (filters: QueueFilters) => void
  users: AppUser[]
  types: ListItem[]
  campaigns: CampaignOption[]
}) {
  const { t } = useTranslation()
  const set = (patch: Partial<QueueFilters>) => onChange({ ...filters, ...patch })
  const chips: FilterChip[] = []
  if (filters.stage) chips.push({ key: 'stage', label: t(`codes.leadStage.${filters.stage}`), onRemove: () => set({ stage: '' }) })
  if (filters.enteredThisWeek) chips.push({ key: 'week', label: t('filters.enteredThisWeek'), onRemove: () => set({ enteredThisWeek: false }) })
  if (filters.owner !== 'ALL')
    chips.push({
      key: 'owner',
      label: filters.owner === 'NONE' ? t('pages.queue.unassigned') : (users.find((u) => u.id === filters.owner)?.full_name ?? t('pages.queue.owner')),
      onRemove: () => set({ owner: 'ALL' }),
    })
  if (filters.country) chips.push({ key: 'country', label: t(`codes.country.${filters.country}`), onRemove: () => set({ country: '' }) })
  if (filters.leadTypeId)
    chips.push({ key: 'type', label: types.find((item) => item.id === filters.leadTypeId)?.name ?? t('pages.queue.leadType'), onRemove: () => set({ leadTypeId: '' }) })
  if (filters.campaignId)
    chips.push({
      key: 'campaign',
      label:
        filters.campaignId === NO_CAMPAIGN
          ? t('campaign.none')
          : t('campaign.line', { name: campaigns.find((item) => item.id === filters.campaignId)?.name ?? filters.campaignId }),
      onRemove: () => set({ campaignId: '' }),
    })
  if (filters.importantOnly) chips.push({ key: 'important', label: t('important.onlyImportant'), onRemove: () => set({ importantOnly: false }) })

  return (
    <FilterPanel active={chips.length} chips={chips} onClear={() => onChange(NO_FILTERS)}>
        <label className="text-sm text-ink-soft">
          {t('pages.queue.owner')}
          <select value={filters.owner} onChange={(e) => onChange({ ...filters, owner: e.target.value })} className={selectClass}>
            <option value="ALL">{t('pages.queue.ownerAll')}</option>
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
          <select
            value={filters.country}
            onChange={(e) => onChange({ ...filters, country: e.target.value as QueueFilters['country'] })}
            className={selectClass}
          >
            <option value="">{t('pages.queue.all')}</option>
            {COUNTRIES.map((code) => (
              <option key={code} value={code}>
                {t(`codes.country.${code}`)}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm text-ink-soft">
          {t('pages.queue.leadType')}
          <select value={filters.leadTypeId} onChange={(e) => onChange({ ...filters, leadTypeId: e.target.value })} className={selectClass}>
            <option value="">{t('pages.queue.all')}</option>
            {types.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
        </label>
        <CampaignSelect value={filters.campaignId} onChange={(campaignId) => onChange({ ...filters, campaignId })} campaigns={campaigns} />
        <label className="text-sm text-ink-soft">
          {t('important.filter')}
          <select
            value={filters.importantOnly ? 'YES' : ''}
            onChange={(e) => onChange({ ...filters, importantOnly: e.target.value === 'YES' })}
            className={selectClass}
          >
            <option value="">{t('pages.queue.all')}</option>
            <option value="YES">{t('important.onlyImportant')}</option>
          </select>
        </label>
    </FilterPanel>
  )
}
