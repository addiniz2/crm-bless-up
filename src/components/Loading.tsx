import { useTranslation } from 'react-i18next'

// Esqueleto de carregamento no formato de cada tela (28/11/2026): lista, kanban ou cartões de números.
export function Loading({ rows = 3, variant = 'list' }: { rows?: number; variant?: 'list' | 'board' | 'cards' }) {
  const { t } = useTranslation()
  if (variant === 'cards') {
    return (
      <div role="status" aria-label={t('app.loading')} className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, index) => (
          <div key={index} className="animate-pulse rounded-card border border-line bg-card p-4">
            <div className="mb-3 h-3 w-1/2 rounded bg-line" />
            <div className="h-6 w-1/3 rounded bg-line" />
          </div>
        ))}
      </div>
    )
  }
  if (variant === 'board') {
    return (
      <div role="status" aria-label={t('app.loading')} className="grid grid-cols-1 gap-3 md:grid-cols-3 lg:grid-cols-5">
        {Array.from({ length: 5 }, (_, column) => (
          <div key={column} className={`space-y-2 rounded-card bg-page p-2 ${column > 0 ? 'hidden md:block' : ''} ${column > 2 ? 'md:hidden lg:block' : ''}`}>
            <div className="mb-2 h-4 w-1/2 animate-pulse rounded bg-line" />
            {Array.from({ length: 3 - (column % 2) }, (_, card) => (
              <div key={card} className="animate-pulse rounded-lg border border-line bg-card p-3">
                <div className="mb-2 h-3 w-3/4 rounded bg-line" />
                <div className="mb-2 h-3 w-1/2 rounded bg-line" />
                <div className="flex items-center gap-2">
                  <div className="size-6 rounded-full bg-line" />
                  <div className="h-3 w-1/3 rounded bg-line" />
                </div>
              </div>
            ))}
          </div>
        ))}
      </div>
    )
  }
  return (
    <div role="status" aria-label={t('app.loading')} className="divide-y divide-line rounded-card border border-line bg-card">
      {Array.from({ length: rows }, (_, index) => (
        <div key={index} className="flex animate-pulse items-center gap-3 p-4">
          <div className="size-7 shrink-0 rounded-full bg-line" />
          <div className="min-w-0 flex-1">
            <div className="mb-2 h-4 w-1/3 rounded bg-line" />
            <div className="h-3 w-2/3 rounded bg-line" />
          </div>
          <div className="hidden h-6 w-20 rounded-full bg-line sm:block" />
        </div>
      ))}
    </div>
  )
}
