-- Agenda v1 (aprovada em 28/11/2026): usa o próximo passo do lead (next_step e next_step_at).
-- 1. Mover para "Reunião agendada" exige data e hora; a reunião vira o próximo passo do lead.
-- 2. Reagendar muda só a data e a hora do próximo passo, pela função (regra no banco).

drop function public.change_lead_stage(uuid, text, uuid);

create function public.change_lead_stage(
  p_lead_id uuid,
  p_stage text,
  p_reason_id uuid default null,
  p_meeting_at timestamptz default null,
  p_meeting_note text default null
)
returns void
language plpgsql
set search_path = ''
as $$
declare v_old text;
begin
  if p_stage in ('CONVERTED') then
    raise exception 'USE_CONVERT_LEAD';
  end if;

  select stage into v_old from public.lead
  where id = p_lead_id and deleted_at is null
  for update;

  if not found then raise exception 'LEAD_NOT_FOUND'; end if;
  if v_old = 'CONVERTED' then raise exception 'LEAD_READ_ONLY'; end if;
  if v_old = p_stage then return; end if;
  if p_stage = 'DISQUALIFIED' and p_reason_id is null then
    raise exception 'DISQUALIFICATION_REASON_REQUIRED';
  end if;
  if p_stage = 'MEETING_SCHEDULED' and p_meeting_at is null then
    raise exception 'MEETING_DATE_REQUIRED';
  end if;

  perform set_config('crm.stage_change', 'on', true);
  update public.lead
     set stage = p_stage,
         disqualification_reason_id = case when p_stage = 'DISQUALIFIED' then p_reason_id else null end,
         next_step_at = case when p_stage = 'MEETING_SCHEDULED' then p_meeting_at else next_step_at end,
         next_step = case when p_stage = 'MEETING_SCHEDULED' then nullif(trim(coalesce(p_meeting_note, '')), '') else next_step end
   where id = p_lead_id;
  perform set_config('crm.stage_change', 'off', true);

  insert into public.stage_history (entity, entity_id, field, from_value, to_value)
  values ('LEAD', p_lead_id, 'stage', v_old, p_stage);
end;
$$;
revoke execute on function public.change_lead_stage(uuid, text, uuid, timestamptz, text) from anon, public;
grant execute on function public.change_lead_stage(uuid, text, uuid, timestamptz, text) to authenticated;

create or replace function public.reschedule_next_step(p_lead_id uuid, p_at timestamptz)
returns void
language plpgsql
set search_path = ''
as $$
declare v_stage text;
begin
  if p_at is null then raise exception 'NEXT_STEP_DATE_REQUIRED'; end if;
  select stage into v_stage from public.lead where id = p_lead_id and deleted_at is null for update;
  if not found then raise exception 'LEAD_NOT_FOUND'; end if;
  if v_stage in ('CONVERTED', 'DISQUALIFIED') then raise exception 'LEAD_READ_ONLY'; end if;
  update public.lead set next_step_at = p_at where id = p_lead_id;
end;
$$;
revoke execute on function public.reschedule_next_step(uuid, timestamptz) from anon, public;
grant execute on function public.reschedule_next_step(uuid, timestamptz) to authenticated;
