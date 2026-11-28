-- BU-40: fluxo de qualificação (opção B, decidida em 28/11/2026 pelo Atila)
-- * O lead do formulário entra em Novo como "Pendente qualificação" (is_mql nulo). A resposta ao
--   investimento mínimo fica gravada (ad_budget_fit) só como informação: não marca mais MQL.
-- * Qualificar é manual, pela usuária: marca MQL sem mudar a etapa. Lead do formulário envia LeadMQL
--   à Meta no momento da qualificação; lead criado à mão não envia nada.
-- * Ao concluir o formulário sai o evento padrão Lead, no lugar do SubmitScheduled.
-- * FakeLead só sai para o motivo marcado como "lead falso" (Lead falso, teste ou duplicado).
-- BU-46 (parte): o formulário grava os IDs de campanha, conjunto e anúncio da Meta.

-- 1. Evento Lead na fila (SubmitScheduled continua aceito para o histórico já gravado)
alter table public.meta_event drop constraint meta_event_event_name_check;
alter table public.meta_event add constraint meta_event_event_name_check
  check (event_name in ('FirstInteraction', 'SubmitScheduled', 'Lead', 'LeadMQL', 'FakeLead'));

-- 2. Motivo que gera FakeLead: marcação no motivo, não o nome
alter table public.reason add column sends_fake_lead boolean not null default false;
update public.reason set sends_fake_lead = true
where kind = 'DISQUALIFICATION' and name = 'Lead falso, teste ou duplicado' and deleted_at is null;

-- 3. Quem qualificou e quando. Os IDs da campanha usam as colunas meta_campaign_id, meta_adset_id e
--    meta_ad_id, que já existem para os leads de formulário instantâneo.
alter table public.lead
  add column qualified_at timestamptz,
  add column qualified_by uuid references public.app_user (id);

comment on column public.lead.is_mql is
  'Nulo = pendente de qualificação; true = qualificado (MQL) pela usuária; false = não qualificado (histórico).';

alter table public.stage_history drop constraint stage_history_field_check;
alter table public.stage_history add constraint stage_history_field_check
  check (field in ('stage', 'queue_status', 'owner_id', 'is_mql'));

-- 4. Qualificar (usuária logada; RLS vale porque a função roda com os direitos de quem chama)
create or replace function public.qualify_lead(p_lead_id uuid)
returns void
language plpgsql
set search_path = ''
as $$
declare v_lead public.lead%rowtype;
begin
  select * into v_lead from public.lead
  where id = p_lead_id and deleted_at is null
  for update;
  if not found then raise exception 'LEAD_NOT_FOUND'; end if;
  if v_lead.stage in ('CONVERTED', 'DISQUALIFIED') then raise exception 'LEAD_READ_ONLY'; end if;
  if v_lead.is_mql is true then return; end if;

  update public.lead
     set is_mql = true, qualified_at = now(), qualified_by = auth.uid()
   where id = p_lead_id;

  insert into public.stage_history (entity, entity_id, field, from_value, to_value)
  values ('LEAD', p_lead_id, 'is_mql', v_lead.is_mql::text, 'true');
end;
$$;
revoke execute on function public.qualify_lead(uuid) from anon, public;
grant execute on function public.qualify_lead(uuid) to authenticated;

-- 5. Formulário concluído: não marca mais MQL
create or replace function public.site_form_finish(p_submission_id uuid, p_answers jsonb, p_events jsonb default '{}'::jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_lead public.lead%rowtype;
  v_form public.site_form%rowtype;
  v_field jsonb;
  v_value text;
begin
  select * into v_lead from public.lead
  where form_submission_id = p_submission_id and deleted_at is null
  for update;
  if not found then raise exception 'SUBMISSION_NOT_FOUND'; end if;
  if v_lead.form_completed_at is not null then raise exception 'SUBMISSION_ALREADY_COMPLETED'; end if;
  if v_lead.created_at < now() - interval '24 hours' then raise exception 'SUBMISSION_EXPIRED'; end if;

  select * into v_form from public.site_form where id = v_lead.site_form_id;

  for v_field in select * from public.site_form_visible_fields(v_form.definition, p_answers) loop
    v_value := p_answers ->> (v_field ->> 'key');
    if v_value is null then
      if coalesce((v_field ->> 'required')::boolean, false) then raise exception 'ANSWER_MISSING'; end if;
    elsif v_field ->> 'type' = 'choice' and not exists (
      select 1 from jsonb_array_elements(v_field -> 'options') o where o ->> 'code' = v_value
    ) then
      raise exception 'ANSWER_INVALID';
    end if;
  end loop;

  update public.lead set
    revenue_band = coalesce(p_answers ->> 'revenue_band', revenue_band),
    ad_budget_fit = case p_answers ->> 'ad_budget_fit' when 'YES' then true when 'NO' then false else ad_budget_fit end,
    ad_budget_range = case when p_answers ->> 'ad_budget_fit' = 'NO' then p_answers ->> 'ad_budget_range' end,
    form_completed_at = now(),
    form_answers = jsonb_set(
      jsonb_set(coalesce(form_answers, '{}'::jsonb), '{answers}',
                coalesce(form_answers -> 'answers', '{}'::jsonb) || p_answers),
      '{events}', coalesce(form_answers -> 'events', '{}'::jsonb) || coalesce(p_events, '{}'::jsonb))
  where id = v_lead.id;

  return jsonb_build_object('completed', true);
end;
$$;
revoke execute on function public.site_form_finish(uuid, jsonb, jsonb) from anon, authenticated, public;
grant execute on function public.site_form_finish(uuid, jsonb, jsonb) to service_role;

-- 6. Início do formulário: grava também os IDs da campanha (valor não numérico = parâmetro não substituído, fica nulo)
create or replace function public.site_form_start(p_slug text, p_answers jsonb, p_tracking jsonb default '{}'::jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_form public.site_form%rowtype;
  v_name text := nullif(trim(p_answers ->> 'full_name'), '');
  v_instagram text := public.normalize_instagram(p_answers ->> 'instagram_handle');
  v_whatsapp text := public.normalize_whatsapp(p_answers ->> 'whatsapp');
  v_country text;
  v_source uuid;
  v_submission uuid := gen_random_uuid();
  v_meta boolean;
begin
  select * into v_form from public.site_form
  where slug = lower(p_slug) and active and deleted_at is null;
  if not found then raise exception 'FORM_NOT_FOUND'; end if;

  if v_name is null or length(v_name) < 2 or length(v_name) > 120 then raise exception 'NAME_INVALID'; end if;
  if v_instagram is null then raise exception 'INSTAGRAM_INVALID'; end if;
  if v_whatsapp is null or length(v_whatsapp) < 8 or length(v_whatsapp) > 15 then raise exception 'WHATSAPP_INVALID'; end if;
  if (v_whatsapp like '34%' and length(v_whatsapp) <> 11)
     or (v_whatsapp like '55%' and length(v_whatsapp) not in (12, 13)) then
    raise exception 'WHATSAPP_INVALID';
  end if;

  v_country := coalesce(public.country_from_whatsapp(v_whatsapp), v_form.default_country);
  v_meta := lower(coalesce(p_tracking ->> 'utm_source', '')) in ('ig', 'fb', 'facebook', 'instagram', 'meta')
            or nullif(p_tracking ->> 'fbclid', '') is not null
            or coalesce(p_tracking ->> 'campaign_id', '') ~ '^[0-9]{5,30}$';
  v_source := case when v_meta
    then (select id from public.lead_source where name = 'Meta Ads' and deleted_at is null limit 1)
    else v_form.lead_source_id end;

  insert into public.lead (
    full_name, instagram_handle, whatsapp, country, lead_type_id, lead_source_id, capture_channel,
    site_form_id, form_submission_id, form_answers, needs_completion,
    utm_source, utm_medium, utm_campaign, utm_content, utm_term,
    fbclid, fbc, fbp, gclid, page_url, client_ip, user_agent, cookie_consent,
    meta_campaign_id, meta_adset_id, meta_ad_id
  ) values (
    v_name, v_instagram, v_whatsapp, v_country, v_form.lead_type_id, v_source, 'WEBSITE',
    v_form.id, v_submission,
    jsonb_build_object('form', v_form.slug, 'answers', p_answers - 'whatsapp',
                       'events', coalesce(p_tracking -> 'events', '{}'::jsonb)),
    v_form.lead_type_id is null,
    left(p_tracking ->> 'utm_source', 200), left(p_tracking ->> 'utm_medium', 200), left(p_tracking ->> 'utm_campaign', 200),
    left(p_tracking ->> 'utm_content', 200), left(p_tracking ->> 'utm_term', 200),
    left(p_tracking ->> 'fbclid', 500), left(p_tracking ->> 'fbc', 500), left(p_tracking ->> 'fbp', 200),
    left(p_tracking ->> 'gclid', 500), left(p_tracking ->> 'page_url', 1000),
    case when coalesce(p_tracking ->> 'client_ip', '') ~ '^[0-9a-fA-F:.]+$' then (p_tracking ->> 'client_ip')::inet end,
    left(p_tracking ->> 'user_agent', 500),
    (p_tracking ->> 'cookie_consent')::boolean,
    case when p_tracking ->> 'campaign_id' ~ '^[0-9]{5,30}$' then p_tracking ->> 'campaign_id' end,
    case when p_tracking ->> 'adset_id' ~ '^[0-9]{5,30}$' then p_tracking ->> 'adset_id' end,
    case when p_tracking ->> 'ad_id' ~ '^[0-9]{5,30}$' then p_tracking ->> 'ad_id' end
  );

  return jsonb_build_object('submissionId', v_submission);
end;
$$;
revoke execute on function public.site_form_start(text, jsonb, jsonb) from anon, authenticated, public;
grant execute on function public.site_form_start(text, jsonb, jsonb) to service_role;

-- 7. Eventos: só leads do formulário do site
create or replace function public.lead_meta_events()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.site_form_id is null then return new; end if;

  if tg_op = 'INSERT' then
    perform public.enqueue_meta_event(new.id, 'FirstInteraction',
      new.form_answers -> 'events' ->> 'FirstInteraction', new.created_at);
    return new;
  end if;

  -- Formulário concluído = evento padrão Lead (mesmo ID do Pixel)
  if old.form_completed_at is null and new.form_completed_at is not null then
    perform public.enqueue_meta_event(new.id, 'Lead',
      new.form_answers -> 'events' ->> 'Lead', new.form_completed_at);
  end if;

  -- Qualificado pela usuária = LeadMQL (só existe pelo servidor)
  if new.is_mql is true and old.is_mql is distinct from true then
    perform public.enqueue_meta_event(new.id, 'LeadMQL', null, coalesce(new.qualified_at, now()));
  end if;

  -- Desqualificado com o motivo de lead falso = FakeLead
  if new.stage = 'DISQUALIFIED' and old.stage is distinct from 'DISQUALIFIED'
     and exists (select 1 from public.reason r where r.id = new.disqualification_reason_id and r.sends_fake_lead) then
    perform public.enqueue_meta_event(new.id, 'FakeLead', null, now(), 'website');
  end if;
  return new;
end;
$$;

-- 8. Fila: indica o lead pendente de qualificação (coluna nova no fim, como exige o create or replace view)
create or replace view public.lead_queue
with (security_invoker = true)
as
select
  l.id,
  l.full_name,
  l.company_name,
  l.country,
  l.whatsapp,
  l.stage,
  l.queue_status,
  l.owner_id,
  l.next_step,
  l.next_step_at,
  l.last_contact_at,
  l.lead_type_id,
  t.name as lead_type_name,
  l.needs_completion,
  l.created_at,
  (l.next_step_at is not null and l.next_step_at < now()) as is_overdue,
  (l.next_step_at is null) as missing_next_step,
  l.whatsapp_status,
  exists (
    select 1 from public.activity a
    where a.lead_id = l.id and a.deleted_at is null and a.delivery_status = 'PENDING'
  ) as pending_delivery_confirmation,
  l.is_important,
  (l.is_mql is null) as pending_qualification
from public.lead l
left join public.lead_type t on t.id = l.lead_type_id
where l.deleted_at is null
  and l.is_test = false
  and l.stage not in ('DISQUALIFIED', 'CONVERTED');
