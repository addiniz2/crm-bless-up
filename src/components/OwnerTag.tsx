import { Badge } from './Badge'
import { useTranslation } from 'react-i18next'

// Etiqueta do responsável (ajustada em 28/11/2026): primeiro nome quando atribuído;
// sem responsável, "Sem responsável" em destaque de atenção. Nome completo ao passar o mouse.
export function OwnerTag({ name }: { name: string | null | undefined }) {
  const { t } = useTranslation()
  const first = name?.trim().split(/\s+/)[0]
  return (
    <Badge tone={first ? 'info' : 'warning'} title={name ?? t('pages.queue.unassigned')}>
      {first ?? t('pages.queue.unassigned')}
    </Badge>
  )
}
