import { useTranslation } from 'react-i18next'
import { fullDateTime, relativeTime } from '../lib/time'

// "há 3 h" na tela; a data e a hora completas ao passar o mouse (e para leitores de tela).
export function RelativeTime({ value, className }: { value: string; className?: string }) {
  const { i18n } = useTranslation()
  const full = fullDateTime(value, i18n.language)
  return (
    <time dateTime={value} title={full} aria-label={full} className={className}>
      {relativeTime(value, i18n.language)}
    </time>
  )
}
