import type { Answers, PublicForm, Tracking } from './logic'

// A página do formulário fala só com a Edge Function site-form (regra 3 do projeto).
const base = `${(import.meta.env.VITE_SUPABASE_URL as string | undefined) ?? ''}/functions/v1/site-form`
// A função roda na mesma região do banco (Frankfurt, eu-central-1). Sem isso, ela roda perto de quem abre
// o formulário (ex.: São Paulo) e cada consulta ao banco atravessa o oceano: medido em 28/11/2026, 0,9 a 1,2 s
// por chamada. Doc. Supabase "Regional Invocations": o parâmetro forceFunctionRegion serve para chamadas com CORS.
const REGION = 'forceFunctionRegion=eu-central-1'

export class FormApiError extends Error {}

async function call<T>(init?: RequestInit, query = ''): Promise<T> {
  let response: Response
  try {
    response = await fetch(`${base}?${REGION}${query ? `&${query}` : ''}`, {
      ...init,
      // Sem cabeçalhos próprios (apikey, application/json), o navegador não faz a consulta prévia de CORS
      // (OPTIONS), que custava de 0,7 a 1 s a mais por chamada (medido em 28/11/2026). A função tem
      // verify_jwt = false e não usa a chave; o corpo continua JSON, enviado como texto simples.
      headers: init?.body ? { 'Content-Type': 'text/plain;charset=UTF-8' } : undefined,
    })
  } catch {
    throw new FormApiError('NETWORK')
  }
  const data = await response.json().catch(() => ({}))
  if (!response.ok) throw new FormApiError(typeof data?.error === 'string' ? data.error : 'UNKNOWN')
  return data as T
}

export function getForm(slug: string): Promise<PublicForm> {
  return call<PublicForm>(undefined, `slug=${encodeURIComponent(slug)}`)
}

export function startSubmission(slug: string, answers: Answers, tracking: Tracking, honeypot: string) {
  return call<{ submissionId: string }>({
    method: 'POST',
    body: JSON.stringify({ action: 'start', slug, answers, tracking, website: honeypot }),
  })
}

export function finishSubmission(submissionId: string, answers: Answers, events: Record<string, string>) {
  return call<{ completed: boolean }>({
    method: 'POST',
    body: JSON.stringify({ action: 'finish', submissionId, answers, events }),
  })
}
