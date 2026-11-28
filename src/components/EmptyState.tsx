import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'

// Tela vazia com orientação (28/11/2026): ícone, frase, explicação curta e uma ação.
type Action = { label: string; to?: string; onClick?: () => void }

const ICONS = {
  inbox: <path d="M4 13h4l2 3h4l2-3h4M5 13 7 5h10l2 8v5a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1z" />,
  search: (
    <>
      <circle cx="11" cy="11" r="6.5" />
      <path d="m20 20-4.2-4.2" />
    </>
  ),
  check: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="m8.5 12.5 2.5 2.5 4.5-5" />
    </>
  ),
  chart: <path d="M4 20V10M10 20V4M16 20v-7M21 20H3" />,
}

export function EmptyState({
  icon = 'inbox',
  title,
  text,
  action,
}: {
  icon?: keyof typeof ICONS
  title: string
  text?: ReactNode
  action?: Action
}) {
  const buttonClass = 'mt-4 inline-flex min-h-11 items-center rounded-lg border border-action px-4 text-sm font-medium text-action hover:bg-selected'
  return (
    <div className="flex flex-col items-center rounded-card border border-dashed border-line bg-card px-6 py-10 text-center">
      <span className="mb-3 inline-flex size-12 items-center justify-center rounded-full bg-selected text-action">
        <svg aria-hidden="true" viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          {ICONS[icon]}
        </svg>
      </span>
      <p className="font-semibold text-ink">{title}</p>
      {text && <p className="mt-1 max-w-sm text-sm text-muted">{text}</p>}
      {action?.to && (
        <Link to={action.to} className={buttonClass}>
          {action.label}
        </Link>
      )}
      {action?.onClick && (
        <button type="button" onClick={action.onClick} className={buttonClass}>
          {action.label}
        </button>
      )}
    </div>
  )
}
