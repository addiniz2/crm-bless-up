import { useTranslation } from 'react-i18next'

// Logo oficial da Bless Up (recebido em 28/11/2026, fundo removido para PNG transparente).
export function BrandLogo({ className = 'h-7 w-auto' }: { className?: string }) {
  const { t } = useTranslation()
  return <img src="/brand/bless-up-logo.png" alt={t('app.brandAlt')} width={640} height={158} className={className} />
}
