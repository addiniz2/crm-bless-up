import { useCallback, useEffect, useId, useMemo, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { leadPrefetchProps } from '../lib/leadPrefetch'
import { useAuth } from '../auth/context'
import { Badge } from '../components/Badge'
import { Dialog } from '../components/Dialog'
import { EmptyState } from '../components/EmptyState'
import { ContactDialog, ConversationDialog } from '../components/LeadActionDialogs'
import { Loading } from '../components/Loading'
import { OwnerTag } from '../components/OwnerTag'
import { useToast } from '../components/Toast'
import { addDays, agendaBuckets, startOfDay, startOfWeek, weekColumns, type AgendaRow } from '../lib/agenda'
import { LEAD_STAGE_TONE } from '../lib/badges'
import { peekSnapshot, saveSnapshot } from '../lib/cache'
import { rescheduleNextStep } from '../lib/pipeline'
import { listQueue, listUsers, type AppUser, type QueueRow } from '../lib/queue'

type Scope = 'mine' | 'team'
type View = 'list' | 'week'
type Action = { kind: 'conversation' | 'contact' | 'reschedule'; row: AgendaRow }

const toggleClass = (active: boolean) =>
  `min-h-9 rounded-md px-4 text-sm font-medium ${active ? 'bg-selected text-action' : 'text-ink-soft'}`

// Agenda (v1 de 28/11/2026): próximos passos e reuniões dos leads, sem integração com o Google.
// Oportunidades entram quando existir a ficha da oportunidade (backlog).
export function AgendaPage() {
  const { t, i18n } = useTranslation()
  const { session } = useAuth()
  const me = session?.user.id ?? null
  const toast = useToast()
  const [rows, setRows] = useState<QueueRow[] | null>(() => peekSnapshot<QueueRow[]>('queue'))
  const [users, setUsers] = useState<AppUser[]>([])
  const [failed, setFailed] = useState(false)
  const [scope, setScope] = useState<Scope>('mine')
  const [view, setView] = useState<View>('list')
  const [weekStart, setWeekStart] = useState(() => startOfWeek(new Date()))
  const [action, setAction] = useState<Action | null>(null)
  const [now, setNow] = useState(() => new Date())

  const fetchAll = useCallback(
    () =>
      Promise.all([listQueue(), listUsers()])
        .then(([queue, appUsers]) => {
          setRows(queue)
          saveSnapshot('queue', queue)
          setUsers(appUsers)
          setNow(new Date())
          setFailed(false)
        })
        .catch(() => setFailed(true)),
    [],
  )

  useEffect(() => {
    void fetchAll()
  }, [fetchAll])

  const scoped = useMemo(() => (rows ?? []).filter((row) => scope === 'team' || row.owner_id === me), [rows, scope, me])
  const buckets = useMemo(() => agendaBuckets(scoped, now), [scoped, now])
  const week = useMemo(() => weekColumns(scoped, weekStart), [scoped, weekStart])
  // Na visão Semana, atrasados de semanas anteriores não aparecem na grade: entram num bloco acima dela
  const olderOverdue = weekStart <= now ? buckets.overdue.filter((row) => new Date(row.next_step_at) < weekStart) : []
  const ownerName = (id: string | null) => users.find((user) => user.id === id)?.full_name

  const time = new Intl.DateTimeFormat(i18n.language, { hour: '2-digit', minute: '2-digit' })
  const dayTitle = new Intl.DateTimeFormat(i18n.language, { weekday: 'long', day: '2-digit', month: '2-digit' })
  const dayShort = new Intl.DateTimeFormat(i18n.language, { weekday: 'short', day: '2-digit' })
  const today = startOfDay(now)

  const itemProps = { showOwner: scope === 'team', ownerName, onAction: setAction }
  const total = buckets.overdue.length + buckets.today.length + buckets.tomorrow.length + buckets.nextDays.length

  const listContent =
    total === 0 ? (
      <EmptyState icon="check" title={t('agenda.emptyTitle')} text={t('agenda.emptyText')} />
    ) : (
      <>
        {buckets.overdue.length > 0 && <Section {...itemProps} title={t('agenda.overdue')} items={buckets.overdue} overdue tone="text-risk" />}
        <Section {...itemProps} title={t('agenda.today')} items={buckets.today} />
        <Section {...itemProps} title={t('agenda.tomorrow')} items={buckets.tomorrow} />
        {buckets.nextDays.map((group) => (
          <Section {...itemProps} key={group.day.toISOString()} title={dayTitle.format(group.day)} items={group.rows} />
        ))}
      </>
    )

  return (
    <section>
      <div className="mb-1 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">{t('agenda.title')}</h1>
        <div className="flex flex-wrap gap-2">
          <div role="group" aria-label={t('agenda.scope')} className="inline-flex rounded-lg border border-line bg-card p-1">
            {(['mine', 'team'] as const).map((option) => (
              <button key={option} type="button" aria-pressed={scope === option} onClick={() => setScope(option)} className={toggleClass(scope === option)}>
                {t(`agenda.scopes.${option}`)}
              </button>
            ))}
          </div>
          <div role="group" aria-label={t('agenda.view')} className="hidden rounded-lg border border-line bg-card p-1 md:inline-flex">
            {(['list', 'week'] as const).map((option) => (
              <button key={option} type="button" aria-pressed={view === option} onClick={() => setView(option)} className={toggleClass(view === option)}>
                {t(`agenda.views.${option}`)}
              </button>
            ))}
          </div>
        </div>
      </div>
      <p className="mb-4 text-sm text-muted">{t('agenda.subtitle')}</p>

      {failed && (
        <div role="alert" className="mb-4 rounded-lg bg-risk-bg p-3 text-sm text-risk">
          {t('common.loadError')}{' '}
          <button type="button" onClick={() => void fetchAll()} className="min-h-11 font-semibold underline">
            {t('common.retry')}
          </button>
        </div>
      )}
      {!rows && !failed && <Loading rows={5} />}

      {rows && view === 'list' && listContent}

      {rows && view === 'week' && (
        <>
          {/* No celular a semana não cabe: mostra a lista */}
          <div className="md:hidden">{listContent}</div>
          <div className="hidden md:block">
            <div className="mb-3 flex items-center gap-2">
              <button type="button" onClick={() => setWeekStart(addDays(weekStart, -7))} className="min-h-9 rounded-lg border border-line bg-card px-3 text-sm" aria-label={t('agenda.previousWeek')}>
                ←
              </button>
              <button type="button" onClick={() => setWeekStart(startOfWeek(now))} className="min-h-9 rounded-lg border border-line bg-card px-3 text-sm">
                {t('agenda.thisWeek')}
              </button>
              <button type="button" onClick={() => setWeekStart(addDays(weekStart, 7))} className="min-h-9 rounded-lg border border-line bg-card px-3 text-sm" aria-label={t('agenda.nextWeek')}>
                →
              </button>
            </div>
            {/* Atrasados ficam em semanas passadas: aparecem aqui em cima para não sumirem da visão Semana */}
            {olderOverdue.length > 0 && <Section {...itemProps} title={t('agenda.overdue')} items={olderOverdue} overdue tone="text-risk" />}
            {week.every((column) => column.rows.length === 0) && <p className="mb-3 text-sm text-muted">{t('agenda.weekEmpty')}</p>}
            <div className="grid grid-cols-7 gap-2">
              {week.map(({ day, rows: dayRows }) => {
                const isToday = day.getTime() === today.getTime()
                return (
                  <div key={day.toISOString()} className={`min-h-48 rounded-card border p-2 ${isToday ? 'border-action bg-selected/40' : 'border-line bg-card'}`}>
                    <p className={`mb-2 text-xs font-semibold capitalize ${isToday ? 'text-action' : 'text-muted'}`}>{dayShort.format(day)}</p>
                    <ul className="space-y-1.5">
                      {dayRows.map((row) => (
                        <li key={row.id}>
                          <Link
                            to={`/leads/${row.id}`} {...leadPrefetchProps(row.id)}
                            state={{ from: '/agenda' }}
                            title={row.next_step ?? undefined}
                            className={`block rounded-lg border px-2 py-1.5 text-xs hover:border-action ${
                              row.stage === 'MEETING_SCHEDULED' ? 'border-healthy/30 bg-healthy-bg' : 'border-line bg-card'
                            } ${new Date(row.next_step_at) < now ? 'border-l-4 border-l-risk' : ''}`}
                          >
                            <span className="font-semibold">{time.format(new Date(row.next_step_at))}</span>
                            <span className="block truncate">{row.full_name}</span>
                            {scope === 'team' && <span className="block truncate text-muted">{ownerName(row.owner_id)?.split(' ')[0]}</span>}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </div>
                )
              })}
            </div>
          </div>
        </>
      )}

      {action?.kind === 'conversation' && (
        <ConversationDialog lead={action.row} ownerName={ownerName(action.row.owner_id) ?? ''} onClose={() => setAction(null)} onDone={fetchAll} />
      )}
      {action?.kind === 'contact' && <ContactDialog leadId={action.row.id} onClose={() => setAction(null)} onDone={fetchAll} />}
      {action?.kind === 'reschedule' && (
        <RescheduleDialog
          row={action.row}
          onClose={() => setAction(null)}
          onDone={async (ok) => {
            setAction(null)
            toast.show(t(ok ? 'agenda.rescheduled' : 'agenda.rescheduleError'))
            await fetchAll()
          }}
        />
      )}
    </section>
  )
}

const inputClass =
  'mt-1 block min-h-11 w-full rounded-lg border border-line bg-card px-3 text-base text-ink focus:border-action focus:outline-none'

function pad(value: number) {
  return String(value).padStart(2, '0')
}

// Reagendar: atalhos (+1 hora, amanhã no mesmo horário, próxima semana) ou data e hora escolhidas
function RescheduleDialog({ row, onClose, onDone }: { row: AgendaRow; onClose: () => void; onDone: (ok: boolean) => Promise<void> }) {
  const { t } = useTranslation()
  const current = new Date(row.next_step_at)
  const [date, setDate] = useState(() => {
    const base = current < new Date() ? new Date() : current
    return `${base.getFullYear()}-${pad(base.getMonth() + 1)}-${pad(base.getDate())}`
  })
  const [hour, setHour] = useState(`${pad(current.getHours())}:${pad(current.getMinutes())}`)
  const [busy, setBusy] = useState(false)

  async function save(at: Date) {
    setBusy(true)
    const error = await rescheduleNextStep(row.id, at.toISOString())
    setBusy(false)
    await onDone(error === null)
  }

  function sameTimeIn(days: number) {
    const next = addDays(startOfDay(new Date()), days)
    next.setHours(current.getHours(), current.getMinutes())
    return next
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault()
    if (date && hour) void save(new Date(`${date}T${hour}`))
  }

  return (
    <Dialog title={t('agenda.rescheduleTitle', { name: row.full_name })} onClose={onClose}>
      <div className="mb-4 grid grid-cols-3 gap-2">
        <button type="button" disabled={busy} onClick={() => void save(new Date(Date.now() + 3600_000))} className="min-h-11 rounded-lg border border-action px-2 text-sm text-action">
          {t('agenda.quick.hour')}
        </button>
        <button type="button" disabled={busy} onClick={() => void save(sameTimeIn(1))} className="min-h-11 rounded-lg border border-action px-2 text-sm text-action">
          {t('agenda.quick.tomorrow')}
        </button>
        <button type="button" disabled={busy} onClick={() => void save(sameTimeIn(7))} className="min-h-11 rounded-lg border border-action px-2 text-sm text-action">
          {t('agenda.quick.week')}
        </button>
      </div>
      <form onSubmit={onSubmit}>
        <div className="mb-4 grid grid-cols-2 gap-3">
          <label className="text-sm font-medium text-ink-soft">
            {t('meeting.date')}
            <input type="date" required value={date} onChange={(e) => setDate(e.target.value)} className={inputClass} />
          </label>
          <label className="text-sm font-medium text-ink-soft">
            {t('meeting.time')}
            <input type="time" required value={hour} onChange={(e) => setHour(e.target.value)} className={inputClass} />
          </label>
        </div>
        <button type="submit" disabled={busy} className="min-h-11 w-full rounded-lg bg-action font-medium text-white disabled:opacity-50">
          {t('agenda.saveDate')}
        </button>
      </form>
    </Dialog>
  )
}

type ItemProps = { row: AgendaRow; overdue?: boolean; showOwner: boolean; ownerName: (id: string | null) => string | undefined; onAction: (action: Action) => void }

function Item({ row, overdue = false, showOwner, ownerName, onAction }: ItemProps) {
  const { t, i18n } = useTranslation()
  const time = new Intl.DateTimeFormat(i18n.language, { hour: '2-digit', minute: '2-digit' })
  const overdueDate = new Intl.DateTimeFormat(i18n.language, { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
  const meeting = row.stage === 'MEETING_SCHEDULED'
  return (
    <li className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
      <div className="flex min-w-0 flex-1 items-start gap-3">
        <span className={`w-14 shrink-0 pt-0.5 text-sm font-semibold ${overdue ? 'text-risk' : 'text-ink'}`}>
          {overdue ? overdueDate.format(new Date(row.next_step_at)) : time.format(new Date(row.next_step_at))}
        </span>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <Link to={`/leads/${row.id}`} {...leadPrefetchProps(row.id)} state={{ from: '/agenda' }} className="truncate font-medium text-action hover:underline">
              {row.full_name}
            </Link>
            {meeting && <Badge tone={LEAD_STAGE_TONE[row.stage]}>{t('agenda.meeting')}</Badge>}
            {showOwner && <OwnerTag name={ownerName(row.owner_id)} />}
          </div>
          <p className="truncate text-sm text-muted">{row.next_step ?? (meeting ? t('agenda.meetingNoNote') : t('agenda.noNote'))}</p>
        </div>
      </div>
      <div className="grid grid-cols-3 gap-2 sm:flex sm:shrink-0">
        <button
          type="button"
          onClick={() => onAction({ kind: 'conversation', row })}
          disabled={!row.whatsapp || row.whatsapp_status === 'INVALID'}
          className="min-h-11 rounded-lg bg-action px-3 text-sm font-medium text-white disabled:opacity-50"
        >
          {t('leadDetail.actionsShort.whatsapp')}
        </button>
        <button
          type="button"
          onClick={() => onAction({ kind: 'contact', row })}
          className="min-h-11 rounded-lg border border-action px-3 text-sm font-medium text-action"
        >
          {t('leadDetail.actionsShort.contact')}
        </button>
        <button
          type="button"
          onClick={() => onAction({ kind: 'reschedule', row })}
          className="min-h-11 rounded-lg border border-line px-3 text-sm font-medium text-ink-soft"
        >
          {t('agenda.reschedule')}
        </button>
      </div>
    </li>
  )
}

type SectionProps = Omit<ItemProps, 'row' | 'overdue'> & { title: string; items: AgendaRow[]; overdue?: boolean; tone?: string }

function Section({ title, items, overdue = false, tone, ...itemProps }: SectionProps) {
  const { t } = useTranslation()
  const headingId = useId()
  return (
    <section aria-labelledby={headingId} className="mb-5">
      <h2 id={headingId} className={`mb-2 flex items-center gap-2 font-semibold ${tone ?? ''}`}>
        <span>{title}</span>
        <span aria-hidden="true" className="rounded-full bg-card px-2 py-0.5 text-xs font-medium text-muted">{items.length}</span>
      </h2>
      {items.length === 0 ? (
        <p className="rounded-card border border-dashed border-line bg-card p-4 text-sm text-muted">{t('agenda.nothing')}</p>
      ) : (
        <ul className="divide-y divide-line rounded-card border border-line bg-card">
          {items.map((row) => (
            <Item key={row.id} row={row} overdue={overdue} {...itemProps} />
          ))}
        </ul>
      )}
    </section>
  )
}
