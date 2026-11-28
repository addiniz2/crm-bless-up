import type { ReactNode } from 'react'

// Etiqueta padrão do CRM (refino visual, 28/11/2026): mesmo tamanho, altura e peso em todas as telas.
export type BadgeTone = 'info' | 'success' | 'warning' | 'risk' | 'neutral'

const TONES: Record<BadgeTone, string> = {
  info: 'border-action/15 bg-selected text-action',
  success: 'border-healthy/20 bg-healthy-bg text-healthy',
  warning: 'border-warning/20 bg-warning-bg text-warning',
  risk: 'border-risk/20 bg-risk-bg text-risk',
  neutral: 'border-line bg-card text-ink-soft',
}

export function Badge({ tone = 'neutral', title, children }: { tone?: BadgeTone; title?: string; children: ReactNode }) {
  return (
    <span
      title={title}
      className={`inline-flex h-6 shrink-0 items-center whitespace-nowrap rounded-full border px-2.5 text-xs font-medium leading-none ${TONES[tone]}`}
    >
      {children}
    </span>
  )
}
