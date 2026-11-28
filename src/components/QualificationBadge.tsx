import { useTranslation } from 'react-i18next'

// Qualificação (28/11/2026): lead sem decisão de MQL fica "Pendente qualificação"; qualificado mostra "MQL".
export function QualificationBadge({ isMql }: { isMql: boolean | null }) {
  const { t } = useTranslation()
  if (isMql === null) {
    return <span className="shrink-0 rounded-full bg-action/10 px-2 py-0.5 text-xs font-medium text-action">{t('qualification.pending')}</span>
  }
  if (isMql) {
    return <span className="shrink-0 rounded-full bg-healthy/10 px-2 py-0.5 text-xs font-medium text-healthy">{t('qualification.mql')}</span>
  }
  return null
}
