import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import type { Meeting } from '../lib/pipeline'
import { Dialog } from './Dialog'

const inputClass =
  'mt-1 block min-h-11 w-full rounded-lg border border-line bg-card px-3 text-base text-ink focus:border-action focus:outline-none'

// Ao mover para "Reunião agendada", pede data e hora (obrigatórias) e o assunto (opcional).
// A data é digitada no fuso do navegador e gravada em UTC.
export function MeetingDialog({
  leadName,
  onClose,
  onConfirm,
}: {
  leadName: string
  onClose: () => void
  onConfirm: (meeting: Meeting) => Promise<void>
}) {
  const { t } = useTranslation()
  const [date, setDate] = useState('')
  const [time, setTime] = useState('')
  const [note, setNote] = useState('')
  const [error, setError] = useState(false)
  const [busy, setBusy] = useState(false)

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    if (!date || !time) {
      setError(true)
      return
    }
    setBusy(true)
    await onConfirm({ at: new Date(`${date}T${time}`).toISOString(), note })
    setBusy(false)
  }

  return (
    <Dialog title={t('meeting.title')} onClose={onClose}>
      <form onSubmit={onSubmit} noValidate>
        <p className="mb-4 text-sm text-muted">{t('meeting.lead', { name: leadName })}</p>
        <div className="mb-4 grid grid-cols-2 gap-3">
          <label className="text-sm font-medium text-ink-soft">
            {t('meeting.date')}
            <input type="date" required value={date} onChange={(e) => setDate(e.target.value)} className={inputClass} />
          </label>
          <label className="text-sm font-medium text-ink-soft">
            {t('meeting.time')}
            <input type="time" required value={time} onChange={(e) => setTime(e.target.value)} className={inputClass} />
          </label>
        </div>
        <label className="mb-4 block text-sm font-medium text-ink-soft">
          {t('meeting.note')} <span className="font-normal text-muted">({t('common.optional')})</span>
          <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={200} className={inputClass} />
        </label>
        {error && (
          <p role="alert" className="mb-4 text-sm text-risk">
            {t('meeting.required')}
          </p>
        )}
        <button type="submit" disabled={busy} className="min-h-11 w-full rounded-lg bg-action font-medium text-white disabled:opacity-50">
          {t('meeting.confirm')}
        </button>
      </form>
    </Dialog>
  )
}
