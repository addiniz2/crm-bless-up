import { useTranslation } from 'react-i18next'

// Etiqueta do responsável (ajustada em 28/11/2026): primeiro nome quando atribuído;
// sem responsável, "Sem responsável" em destaque de atenção. Nome completo ao passar o mouse.
export function OwnerTag({ name }: { name: string | null | undefined }) {
  const { t } = useTranslation()
  const first = name?.trim().split(/\s+/)[0]
  return (
    <span
      title={name ?? t('pages.queue.unassigned')}
      className={`inline-flex shrink-0 items-center rounded-full px-2 py-1 text-xs font-medium ${
        first ? 'bg-selected text-action' : 'bg-warning-bg text-warning'
      }`}
    >
      {first ?? t('pages.queue.unassigned')}
    </span>
  )
}
