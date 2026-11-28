import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'

export type FilterChip = { key: string; label: string; onRemove: () => void }

// Painel de filtros (28/11/2026): fica recolhido em todas as telas, para a lista aparecer logo.
// Os filtros ativos aparecem como etiquetas removíveis mesmo com o painel fechado.
export function FilterPanel({
  active,
  children,
  chips = [],
  onClear,
}: {
  active: number
  children: ReactNode
  chips?: FilterChip[]
  onClear?: () => void
}) {
  const { t } = useTranslation()
  return (
    <div className="mb-4">
      <details className="rounded-card border border-line bg-card">
        <summary className="flex min-h-11 cursor-pointer items-center px-4 text-sm font-medium text-ink-soft">
          {t('pages.queue.filters')}
          {active > 0 && <span className="ml-2 rounded-full bg-selected px-2 py-0.5 text-xs text-action">{active}</span>}
        </summary>
        <div className="grid grid-cols-1 gap-3 px-4 pb-4 sm:grid-cols-2 lg:grid-cols-4">{children}</div>
      </details>
      {chips.length > 0 && (
        <ul aria-label={t('filters.active')} className="mt-2 flex flex-wrap items-center gap-2">
          {chips.map((chip) => (
            <li key={chip.key}>
              <button
                type="button"
                onClick={chip.onRemove}
                aria-label={t('filters.remove', { label: chip.label })}
                className="inline-flex min-h-9 items-center gap-1 rounded-full border border-action/30 bg-selected px-3 text-xs font-medium text-action"
              >
                {chip.label}
                <span aria-hidden="true">×</span>
              </button>
            </li>
          ))}
          {onClear && chips.length > 1 && (
            <li>
              <button type="button" onClick={onClear} className="min-h-9 px-2 text-xs font-medium text-muted underline">
                {t('filters.clear')}
              </button>
            </li>
          )}
        </ul>
      )}
    </div>
  )
}
