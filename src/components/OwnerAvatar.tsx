import { useTranslation } from 'react-i18next'
import { initials } from '../lib/time'

// Círculo com as iniciais do responsável; sem responsável, "?" em destaque de atenção.
export function OwnerAvatar({ name }: { name: string | null | undefined }) {
  const { t } = useTranslation()
  const label = name ?? t('pages.queue.unassigned')
  return (
    <span
      title={label}
      aria-label={label}
      role="img"
      className={`inline-flex size-7 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold ${
        name ? 'bg-selected text-action' : 'bg-warning-bg text-warning'
      }`}
    >
      {name ? initials(name) : '?'}
    </span>
  )
}
