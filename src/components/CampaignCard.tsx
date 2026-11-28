import { useTranslation } from 'react-i18next'
import type { LeadDetail } from '../lib/leadDetail'

// Campanha de origem do lead (BU-46): nome que estava no anúncio no dia do lead e o ID da Meta.
export function CampaignCard({ lead }: { lead: LeadDetail }) {
  const { t } = useTranslation()
  const rows = [
    { label: t('campaign.campaign'), id: lead.meta_campaign_id, name: lead.meta_campaign_name },
    { label: t('campaign.adset'), id: lead.meta_adset_id, name: lead.meta_adset_name },
    { label: t('campaign.ad'), id: lead.meta_ad_id, name: lead.meta_ad_name },
  ].filter((row) => row.id || row.name)

  return (
    <div className="rounded-card border border-line bg-card p-4">
      <h2 className="mb-3 font-semibold">{t('campaign.title')}</h2>
      {rows.length === 0 ? (
        <p className="text-sm text-muted">{t('campaign.none')}</p>
      ) : (
        <dl className="grid gap-3">
          {rows.map((row) => (
            <div key={row.label}>
              <dt className="text-xs text-muted">{row.label}</dt>
              <dd className="break-words text-sm">
                {row.name && row.id ? t('campaign.withId', { name: row.name, id: row.id }) : (row.name ?? row.id)}
              </dd>
            </div>
          ))}
        </dl>
      )}
    </div>
  )
}
