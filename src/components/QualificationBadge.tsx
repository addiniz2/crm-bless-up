import { Badge } from './Badge'
import { useTranslation } from 'react-i18next'

// Qualificação (28/11/2026): lead sem decisão de MQL fica "Pendente qualificação"; qualificado mostra "MQL".
export function QualificationBadge({ isMql }: { isMql: boolean | null }) {
  const { t } = useTranslation()
  if (isMql === null) {
    return <Badge tone="info">{t('qualification.pending')}</Badge>
  }
  if (isMql) {
    return <Badge tone="success">{t('qualification.mql')}</Badge>
  }
  return null
}
