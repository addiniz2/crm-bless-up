import { useTranslation } from 'react-i18next'
import { QUEUE_SORTS, type QueueSort } from '../lib/queue'

// Seletor de ordem usado na Minha fila e em Leads > Lista (28/11/2026)
export function SortSelect({ id, value, onChange }: { id: string; value: QueueSort; onChange: (value: QueueSort) => void }) {
  const { t } = useTranslation()
  return (
    <div className="mb-3 flex items-center justify-end gap-2">
      <label htmlFor={id} className="text-sm text-muted">
        {t('pages.queue.sortLabel')}
      </label>
      <select
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value as QueueSort)}
        className="min-h-11 rounded-lg border border-line bg-card px-3 text-sm text-ink focus:border-action focus:outline-none"
      >
        {QUEUE_SORTS.map((code) => (
          <option key={code} value={code}>
            {t(`pages.queue.sort.${code}`)}
          </option>
        ))}
      </select>
    </div>
  )
}
