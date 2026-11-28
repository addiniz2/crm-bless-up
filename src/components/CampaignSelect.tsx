import { useTranslation } from 'react-i18next'
import { NO_CAMPAIGN, type CampaignOption } from '../lib/campaigns'

const selectClass =
  'mt-1 min-h-11 w-full rounded-lg border border-line bg-card px-3 text-sm text-ink focus:border-action focus:outline-none'

// Filtro por campanha de origem (BU-46): todas, não identificada ou uma campanha pelo ID.
export function CampaignSelect({
  value,
  onChange,
  campaigns,
  className = 'text-sm text-ink-soft',
}: {
  value: string
  onChange: (value: string) => void
  campaigns: CampaignOption[]
  className?: string
}) {
  const { t } = useTranslation()
  return (
    <label className={className}>
      {t('campaign.filter')}
      <select value={value} onChange={(e) => onChange(e.target.value)} className={selectClass}>
        <option value="">{t('campaign.all')}</option>
        <option value={NO_CAMPAIGN}>{t('campaign.none')}</option>
        {campaigns.map((item) => (
          <option key={item.id} value={item.id}>
            {item.name}
          </option>
        ))}
      </select>
    </label>
  )
}
