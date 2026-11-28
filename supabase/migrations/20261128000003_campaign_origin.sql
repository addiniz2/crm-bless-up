-- BU-46: campanha de origem (decidido em 28/11/2026)
-- * Lead do formulário do site com ID de campanha recebe os nomes pelos parâmetros do anúncio:
--   utm_campaign={{campaign.name}}, utm_content={{adset.name}}, utm_term={{ad.name}}.
--   Sem ID de campanha, os nomes não são preenchidos (evita confundir com UTMs de outras origens).
-- * Oportunidade e cliente herdam a campanha do lead de origem (source_lead_id), sem copiar dados.
-- * O filtro por campanha usa o ID; o nome é o que estava no anúncio no dia do lead.

create or replace function public.lead_campaign_names()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.site_form_id is not null and new.meta_campaign_id is not null then
    new.meta_campaign_name := coalesce(new.meta_campaign_name, nullif(trim(new.utm_campaign), ''));
    if new.meta_adset_id is not null then
      new.meta_adset_name := coalesce(new.meta_adset_name, nullif(trim(new.utm_content), ''));
    end if;
    if new.meta_ad_id is not null then
      new.meta_ad_name := coalesce(new.meta_ad_name, nullif(trim(new.utm_term), ''));
    end if;
  end if;
  return new;
end;
$$;

create trigger lead_campaign_names
before insert on public.lead
for each row execute function public.lead_campaign_names();

-- Leads já gravados pelo formulário com ID de campanha
update public.lead set
  meta_campaign_name = coalesce(meta_campaign_name, nullif(trim(utm_campaign), '')),
  meta_adset_name = case when meta_adset_id is not null then coalesce(meta_adset_name, nullif(trim(utm_content), '')) else meta_adset_name end,
  meta_ad_name = case when meta_ad_id is not null then coalesce(meta_ad_name, nullif(trim(utm_term), '')) else meta_ad_name end
where site_form_id is not null and meta_campaign_id is not null and deleted_at is null
  and (meta_campaign_name is null or (meta_adset_id is not null and meta_adset_name is null) or (meta_ad_id is not null and meta_ad_name is null));

-- Fila e Leads: campanha no fim da view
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
  (l.is_mql is null) as pending_qualification,
  l.meta_campaign_id,
  l.meta_campaign_name
from public.lead l
left join public.lead_type t on t.id = l.lead_type_id
where l.deleted_at is null
  and l.is_test = false
  and l.stage not in ('DISQUALIFIED', 'CONVERTED');

-- Oportunidades: campanha do lead de origem
create or replace view public.opportunity_board
with (security_invoker = true)
as
select
  o.id,
  o.stage,
  o.monthly_value,
  o.currency,
  o.expected_close_date,
  o.owner_id,
  o.closed_at,
  o.created_at,
  o.account_id,
  a.name as account_name,
  a.country,
  a.is_customer,
  o.contact_id,
  c.full_name as contact_name,
  o.source_lead_id,
  l.full_name as source_lead_name,
  r.name as loss_reason_name,
  (o.stage in ('PROPOSAL_SENT', 'FOLLOW_UP') and o.expected_close_date is not null and o.expected_close_date < current_date) as is_late,
  o.is_important,
  l.meta_campaign_id as source_campaign_id,
  l.meta_campaign_name as source_campaign_name
from public.opportunity o
join public.account a on a.id = o.account_id
left join public.contact c on c.id = o.contact_id
left join public.lead l on l.id = o.source_lead_id
left join public.reason r on r.id = o.loss_reason_id
where o.deleted_at is null and a.deleted_at is null;

-- Clientes: campanha do lead de origem
create or replace view public.customer_list
with (security_invoker = true)
as
select
  a.id as account_id,
  a.name,
  a.kind,
  a.country,
  a.customer_since,
  a.source_lead_id,
  p.id as profile_id,
  p.monthly_fee,
  p.currency,
  p.status,
  p.start_date,
  p.renewal_date,
  p.health_score,
  p.owner_id,
  c.full_name as contact_name,
  c.whatsapp as contact_whatsapp,
  sl.meta_campaign_id as source_campaign_id,
  sl.meta_campaign_name as source_campaign_name
from public.account a
join public.customer_profile p on p.account_id = a.id and p.deleted_at is null
left join lateral (
  select ct.full_name, ct.whatsapp from public.contact ct
  where ct.account_id = a.id and ct.deleted_at is null
  order by ct.created_at
  limit 1
) c on true
left join public.lead sl on sl.id = a.source_lead_id
where a.deleted_at is null and a.is_customer;
