import { BrandLogo } from './BrandLogo'
import type { ReactNode } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { todayCount } from '../lib/agenda'
import { peekSnapshot } from '../lib/cache'
import type { QueueRow } from '../lib/queue'
import { useTranslation } from 'react-i18next'
import { useAuth } from '../auth/context'

// Ícones simples desenhados aqui (traço de 1.8 px, 24×24), sem biblioteca externa.
function Icon({ children }: { children: ReactNode }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      {children}
    </svg>
  )
}

const ICONS = {
  queue: (
    <Icon>
      <path d="M4 13h4l2 3h4l2-3h4" />
      <path d="M5 13 7 5h10l2 8v5a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1z" />
    </Icon>
  ),
  leads: (
    <Icon>
      <circle cx="9" cy="8" r="3" />
      <path d="M3.5 19a5.5 5.5 0 0 1 11 0" />
      <path d="M16 5.5a3 3 0 0 1 0 5.5M17.5 14a5 5 0 0 1 3 5" />
    </Icon>
  ),
  opportunities: (
    <Icon>
      <rect x="3.5" y="7" width="17" height="12" rx="2" />
      <path d="M9 7V5.5A1.5 1.5 0 0 1 10.5 4h3A1.5 1.5 0 0 1 15 5.5V7M3.5 12h17" />
    </Icon>
  ),
  customers: (
    <Icon>
      <path d="m12 4 2.3 4.7 5.2.8-3.8 3.6.9 5.1L12 15.8l-4.6 2.4.9-5.1-3.8-3.6 5.2-.8z" />
    </Icon>
  ),
  agenda: (
    <Icon>
      <rect x="3.5" y="5" width="17" height="15" rx="2" />
      <path d="M3.5 10h17M8 3v4M16 3v4" />
    </Icon>
  ),
  dashboard: (
    <Icon>
      <path d="M4 20V10M10 20V4M16 20v-7M21 20H3" />
    </Icon>
  ),
  settings: (
    <Icon>
      <circle cx="12" cy="12" r="3" />
      <path d="M12 3v2.5M12 18.5V21M3 12h2.5M18.5 12H21M5.6 5.6l1.8 1.8M16.6 16.6l1.8 1.8M5.6 18.4l1.8-1.8M16.6 7.4l1.8-1.8" />
    </Icon>
  ),
}

const SEARCH_ICON = (
  <Icon>
    <circle cx="11" cy="11" r="6.5" />
    <path d="m20 20-4.2-4.2" />
  </Icon>
)

const NAV_ITEMS = [
  { to: '/', key: 'queue', end: true },
  { to: '/agenda', key: 'agenda', end: false },
  { to: '/leads', key: 'leads', end: false },
  { to: '/oportunidades', key: 'opportunities', end: false },
  { to: '/clientes', key: 'customers', end: false },
  { to: '/painel', key: 'dashboard', end: false },
  { to: '/configuracoes', key: 'settings', end: false },
] as const

// Celular: cabeçalho simples no topo e barra de navegação fixa embaixo, com ícone e nome curto.
// Computador (a partir de 768 px): menu lateral fixo. O conteúdo usa a largura disponível até 1600 px.
export function Layout() {
  const { t } = useTranslation()
  const { session, signOut } = useAuth()
  // Recalcula a cada navegação, a partir da última lista da fila guardada no aparelho.
  useLocation()
  const rows = peekSnapshot<QueueRow[]>('queue')
  const agendaToday = rows ? todayCount(rows, session?.user.id ?? null) : 0
  const countBadge = (key: string) =>
    key === 'agenda' && agendaToday > 0 ? (
      <span
        aria-label={t('nav.agendaCount', { count: agendaToday })}
        className="ml-auto rounded-full bg-action px-1.5 text-[11px] font-semibold leading-5 text-white"
      >
        {agendaToday}
      </span>
    ) : null

  return (
    <div className="flex min-h-full flex-col md:flex-row">
      <aside className="hidden border-r border-line bg-card md:sticky md:top-0 md:flex md:h-screen md:w-56 md:shrink-0 md:flex-col">
        <div className="flex items-end gap-2 px-5 py-6">
          <BrandLogo className="h-7 w-auto" />
          <span className="pb-0.5 text-xs font-semibold tracking-wide text-muted">{t('app.crm')}</span>
        </div>
        <div className="px-3 pb-3">
          <NavLink
            to="/busca"
            className={({ isActive }) =>
              `flex min-h-11 items-center gap-3 rounded-lg border px-3 text-sm ${
                isActive ? 'border-action text-action' : 'border-line text-muted hover:border-action hover:text-action'
              }`
            }
          >
            {SEARCH_ICON}
            {t('search.title')}
          </NavLink>
        </div>
        <nav aria-label={t('nav.main')} className="px-3">
          <ul className="flex flex-col gap-1">
            {NAV_ITEMS.map((item) => (
              <li key={item.to}>
                <NavLink
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    `flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm font-medium ${
                      isActive ? 'bg-selected text-action' : 'text-ink-soft hover:bg-page'
                    }`
                  }
                >
                  {ICONS[item.key]}
                  {t(`nav.${item.key}`)}
                  {countBadge(item.key)}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
        <div className="mt-auto px-3 pb-6">
          <button
            type="button"
            onClick={() => void signOut()}
            className="min-h-11 w-full rounded-lg px-3 text-left text-sm text-muted hover:bg-page"
          >
            {t('nav.signOut')}
          </button>
        </div>
      </aside>

      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-line bg-card px-4 py-2 md:hidden">
        <span className="flex items-end gap-2">
          <BrandLogo className="h-6 w-auto" />
          <span className="text-xs font-semibold tracking-wide text-muted">{t('app.crm')}</span>
        </span>
        <div className="flex items-center gap-1">
          <NavLink to="/busca" aria-label={t('search.title')} className="inline-flex size-11 items-center justify-center rounded-lg text-ink-soft">
            {SEARCH_ICON}
          </NavLink>
          <NavLink to="/configuracoes" aria-label={t('nav.settings')} className="inline-flex size-11 items-center justify-center rounded-lg text-ink-soft">
            {ICONS.settings}
          </NavLink>
          <button type="button" onClick={() => void signOut()} className="min-h-11 rounded-lg px-3 text-sm text-muted">
            {t('nav.signOut')}
          </button>
        </div>
      </header>

      <main className="mx-auto w-full min-w-0 max-w-[1600px] flex-1 px-4 pt-4 pb-24 md:px-6 md:py-6 lg:px-8">
        <Outlet />
      </main>

      <nav
        aria-label={t('nav.main')}
        className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-card pb-[env(safe-area-inset-bottom)] md:hidden"
      >
        <ul className="grid grid-cols-6">
          {NAV_ITEMS.filter((item) => item.key !== 'settings').map((item) => (
            <li key={item.to}>
              <NavLink
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `relative flex min-h-14 flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
                    isActive ? 'text-action' : 'text-muted'
                  }`
                }
              >
                {ICONS[item.key]}
                {t(`nav.short.${item.key}`)}
                {item.key === 'agenda' && agendaToday > 0 && (
                  <span aria-hidden="true" className="absolute top-1.5 right-[calc(50%-1.25rem)] rounded-full bg-action px-1 text-[10px] font-semibold leading-4 text-white">
                    {agendaToday}
                  </span>
                )}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  )
}
