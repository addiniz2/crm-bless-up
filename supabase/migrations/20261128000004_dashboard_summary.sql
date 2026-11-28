-- BU-44: dashboard v1 (decidido em 28/11/2026)
-- Contagem por safra de entrada: leads que ENTRARAM no período e até onde cada um chegou, mesmo
-- que a reunião, a oferta ou o ganho tenham acontecido depois. Funil cumulativo: cada etapa conta
-- quem chegou a ela ou além (convertido conta como reunião; oportunidade criada = recebeu oferta).
-- Filtros: campanha (ID da Meta; 'NONE' = não identificada), responsável (uuid; 'NONE' = sem
-- responsável) e país. Valores ganhos somados por moeda, nunca entre moedas.
-- Roda com os direitos de quem chama: a RLS de lead, oportunidade e histórico continua valendo.

create or replace function public.dashboard_summary(
  p_from timestamptz,
  p_to timestamptz,
  p_campaign text default null,
  p_owner text default null,
  p_country text default null
)
returns jsonb
language sql
stable
set search_path = ''
as $$
  with cohort as (
    select l.id, l.stage, l.is_mql, l.disqualification_reason_id
    from public.lead l
    where l.deleted_at is null
      and l.is_test = false
      and l.created_at >= p_from and l.created_at < p_to
      and (p_campaign is null
           or (p_campaign = 'NONE' and l.meta_campaign_id is null)
           or l.meta_campaign_id = p_campaign)
      and (p_owner is null
           or (p_owner = 'NONE' and l.owner_id is null)
           or l.owner_id::text = p_owner)
      and (p_country is null or l.country = p_country)
  ),
  opps as (
    select o.source_lead_id, o.stage, o.currency, o.monthly_value
    from public.opportunity o
    join cohort c on c.id = o.source_lead_id
    where o.deleted_at is null
  ),
  flags as (
    select
      c.id,
      c.is_mql,
      c.stage,
      exists (select 1 from opps o where o.source_lead_id = c.id) as offered,
      exists (select 1 from opps o where o.source_lead_id = c.id and o.stage = 'WON') as won,
      (c.stage in ('MEETING_SCHEDULED', 'CONVERTED')
        or exists (select 1 from public.stage_history h
                   where h.entity = 'LEAD' and h.entity_id = c.id and h.field = 'stage'
                     and h.to_value in ('MEETING_SCHEDULED', 'CONVERTED'))) as met,
      (c.stage = 'DISQUALIFIED' and coalesce(r.sends_fake_lead, false)) as fake
    from cohort c
    left join public.reason r on r.id = c.disqualification_reason_id
  )
  select jsonb_build_object(
    'new', (select count(*) from flags),
    'pending', (select count(*) from flags where is_mql is null and stage not in ('DISQUALIFIED', 'CONVERTED')),
    'mql', (select count(*) from flags where is_mql is true),
    'disqualified', (select count(*) from flags where stage = 'DISQUALIFIED'),
    'disqualified_fake', (select count(*) from flags where fake),
    'funnel', jsonb_build_object(
      'new', (select count(*) from flags),
      'qualified', (select count(*) from flags where is_mql is true or met or offered),
      'meeting', (select count(*) from flags where met or offered),
      'offer', (select count(*) from flags where offered),
      'won', (select count(*) from flags where won)
    ),
    'won_value', coalesce((
      select jsonb_agg(jsonb_build_object('currency', currency, 'count', n, 'value', v) order by currency)
      from (
        select currency, count(*) as n, coalesce(sum(monthly_value), 0) as v
        from opps where stage = 'WON' group by currency
      ) totals
    ), '[]'::jsonb)
  );
$$;

revoke execute on function public.dashboard_summary(timestamptz, timestamptz, text, text, text) from anon, public;
grant execute on function public.dashboard_summary(timestamptz, timestamptz, text, text, text) to authenticated;

-- Campanhas que aparecem no filtro do dashboard (inclui leads já desqualificados ou convertidos)
create or replace function public.dashboard_campaigns()
returns table (campaign_id text, campaign_name text)
language sql
stable
set search_path = ''
as $$
  select distinct on (l.meta_campaign_id) l.meta_campaign_id, l.meta_campaign_name
  from public.lead l
  where l.deleted_at is null and l.meta_campaign_id is not null
  order by l.meta_campaign_id, (l.meta_campaign_name is null), l.created_at desc;
$$;

revoke execute on function public.dashboard_campaigns() from anon, public;
grant execute on function public.dashboard_campaigns() to authenticated;
