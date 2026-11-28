\set ON_ERROR_STOP 1
insert into auth.users values ('11111111-1111-1111-1111-111111111111','isa@x'),('22222222-2222-2222-2222-222222222222','out@x');
insert into public.app_user (id, full_name, email) values ('11111111-1111-1111-1111-111111111111','Isa','isa@x');
grant select, insert, update on all tables in schema public to authenticated;
insert into public.lead_type (id,name) values ('aaaaaaaa-0000-0000-0000-000000000001','Empresa');
insert into public.reason (id,kind,name) values ('bbbbbbbb-0000-0000-0000-000000000001','DISQUALIFICATION','Sem fit'),('bbbbbbbb-0000-0000-0000-000000000002','LOSS','Preço');

-- usuária ativa
set role authenticated; select set_config('request.jwt.claim.sub','11111111-1111-1111-1111-111111111111',false);
insert into public.lead (id, full_name, whatsapp, country, lead_type_id, company_name, owner_id)
values ('cccccccc-0000-0000-0000-000000000001','Ana','34600111222','ES','aaaaaaaa-0000-0000-0000-000000000001','Café Ana','11111111-1111-1111-1111-111111111111');
select created_by is not null as audit_ok from public.lead;

do $$ begin
  begin update public.lead set stage='CONTACTED'; raise exception 'FALHA: etapa mudou direto';
  exception when others then if sqlerrm <> 'STAGE_CHANGE_NOT_ALLOWED' then raise; end if; end;
  begin perform public.change_lead_stage('cccccccc-0000-0000-0000-000000000001','DISQUALIFIED'); raise exception 'FALHA: sem motivo';
  exception when others then if sqlerrm <> 'DISQUALIFICATION_REASON_REQUIRED' then raise; end if; end;
end $$;

select public.change_lead_stage('cccccccc-0000-0000-0000-000000000001','MEETING_SCHEDULED', null, now() + interval '1 day');
insert into public.activity (lead_id, kind, body) values ('cccccccc-0000-0000-0000-000000000001','CALL','ligação');
select public.convert_lead('cccccccc-0000-0000-0000-000000000001', null, 'ORGANIZATION', 450.00, 'EUR') ->> 'opportunity_id' as opp \gset
select stage, converted_account_id is not null as linked from public.lead;
select count(*) as activities_on_account from public.activity where account_id is not null;

do $$ begin
  begin update public.lead set notes='x'; raise exception 'FALHA: lead convertido editável';
  exception when others then if sqlerrm <> 'LEAD_READ_ONLY' then raise; end if; end;
end $$;

select public.change_opportunity_stage(:'opp', 'WON');
select a.is_customer, a.customer_since is not null as since, c.monthly_fee, c.currency from public.account a join public.customer_profile c on c.account_id=a.id;
select entity, field, from_value, to_value from public.stage_history where field='stage' order by changed_at, entity;

-- pessoa logada que não é usuária do CRM
select set_config('request.jwt.claim.sub','22222222-2222-2222-2222-222222222222',false);
select count(*) as visible_to_outsider from public.lead;
do $$ begin
  begin insert into public.lead (full_name, needs_completion) values ('X', true); raise exception 'FALHA: intruso gravou';
  exception when insufficient_privilege then null; end;
end $$;
reset role;

-- visitante anônimo
set role anon;
do $$ begin
  begin perform count(*) from public.lead; raise exception 'FALHA: anon leu';
  exception when insufficient_privilege then null; end;
end $$;
reset role;

-- BU-07: normalização e duplicados
set role authenticated; select set_config('request.jwt.claim.sub','11111111-1111-1111-1111-111111111111',false);
insert into public.lead (id, full_name, whatsapp, email, country, lead_type_id)
values ('cccccccc-0000-0000-0000-000000000002','  Bia  ','+55 (11) 98888-7777',' Bia@Mail.COM ','BR','aaaaaaaa-0000-0000-0000-000000000001');
do $$ declare r public.lead%rowtype; begin
  select * into r from public.lead where id='cccccccc-0000-0000-0000-000000000002';
  if r.whatsapp <> '5511988887777' or r.email <> 'bia@mail.com' or r.full_name <> 'Bia' then
    raise exception 'FALHA: normalização (%, %, %)', r.whatsapp, r.email, r.full_name; end if;
  if (select count(*) from public.find_lead_duplicates('0055 11 98888 7777', null)) <> 1 then raise exception 'FALHA: duplicado por WhatsApp'; end if;
  if (select count(*) from public.find_lead_duplicates(null, 'BIA@mail.com')) <> 1 then raise exception 'FALHA: duplicado por e-mail'; end if;
  if (select count(*) from public.find_lead_duplicates('34600111222', null)) <> 0 then raise exception 'FALHA: lead convertido contado como duplicado'; end if;
  if (select count(*) from public.find_lead_duplicates('5511988887777', null, 'cccccccc-0000-0000-0000-000000000002')) <> 0 then raise exception 'FALHA: exclusão do próprio lead'; end if;
  begin
    insert into public.lead (full_name, whatsapp, country, lead_type_id) values ('Sem pais', '5511911112222', null, 'aaaaaaaa-0000-0000-0000-000000000001');
    raise exception 'FALHA: lead manual sem país aceito';
  exception when check_violation then null; end;
  begin
    insert into public.lead (full_name, whatsapp, country, lead_type_id) values ('Curto', '123', 'BR', 'aaaaaaaa-0000-0000-0000-000000000001');
    raise exception 'FALHA: WhatsApp curto aceito';
  exception when check_violation then null; end;
end $$;
select count(*) as origens from public.lead_source;

-- BU-28/29: faixa de faturamento e tamanho do WhatsApp por país
do $$ begin
  begin
    insert into public.lead (full_name, whatsapp, country, lead_type_id, revenue_band) values ('Faixa', '34600111333', 'ES', 'aaaaaaaa-0000-0000-0000-000000000001', 'Até 5 mil');
    raise exception 'FALHA: faixa como rótulo aceita';
  exception when check_violation then null; end;
  begin
    insert into public.lead (full_name, whatsapp, country, lead_type_id) values ('ES curto', '3460011122', 'ES', 'aaaaaaaa-0000-0000-0000-000000000001');
    raise exception 'FALHA: WhatsApp espanhol com 8 dígitos aceito';
  exception when check_violation then null; end;
  begin
    insert into public.lead (full_name, whatsapp, country, lead_type_id) values ('BR longo', '55119888877776', 'BR', 'aaaaaaaa-0000-0000-0000-000000000001');
    raise exception 'FALHA: WhatsApp brasileiro com 12 dígitos aceito';
  exception when check_violation then null; end;
end $$;
insert into public.lead (full_name, whatsapp, country, lead_type_id, revenue_band, meta_is_organic, meta_raw)
values ('Faixa ok', '351912345678', 'ES', 'aaaaaaaa-0000-0000-0000-000000000001', 'FROM_4K_TO_7K', false, '{"id":"1"}');
select count(*) as tipos_iniciais from public.lead_type where name <> 'Empresa';

-- BU-08: fila
update public.lead set next_step_at = now() - interval '1 hour', queue_status = 'IN_PROGRESS' where id = 'cccccccc-0000-0000-0000-000000000002';
do $$ begin
  if not (select is_overdue from public.lead_queue where id = 'cccccccc-0000-0000-0000-000000000002') then raise exception 'FALHA: atrasado'; end if;
  if exists (select 1 from public.lead_queue where id = 'cccccccc-0000-0000-0000-000000000001') then raise exception 'FALHA: convertido na fila'; end if;
  if not exists (select 1 from public.stage_history where entity_id = 'cccccccc-0000-0000-0000-000000000002' and field = 'queue_status' and to_value = 'IN_PROGRESS') then
    raise exception 'FALHA: histórico da situação'; end if;
end $$;
reset role;
set role anon;
do $$ begin
  begin perform count(*) from public.lead_queue; raise exception 'FALHA: anon leu a fila';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
set role authenticated; select set_config('request.jwt.claim.sub','22222222-2222-2222-2222-222222222222',false);
do $$ begin
  if (select count(*) from public.lead_queue) <> 0 then raise exception 'FALHA: intruso vê a fila'; end if;
end $$;
reset role;

-- BU-09/BU-10: contato, Iniciar conversa e indicadores
set role authenticated; select set_config('request.jwt.claim.sub','11111111-1111-1111-1111-111111111111',false);
insert into public.lead (id, full_name, whatsapp, country, lead_type_id)
values ('cccccccc-0000-0000-0000-000000000003','Caio','34611222333','ES','aaaaaaaa-0000-0000-0000-000000000001');
do $$ declare r public.lead%rowtype; begin
  begin perform public.register_activity('cccccccc-0000-0000-0000-000000000003','CALL','  '); raise exception 'FALHA: contato sem texto';
  exception when others then if sqlerrm <> 'ACTIVITY_BODY_REQUIRED' then raise; end if; end;
  begin perform public.register_activity('cccccccc-0000-0000-0000-000000000003','CALL','ok','Ligar'); raise exception 'FALHA: próximo passo sem data';
  exception when others then if sqlerrm <> 'NEXT_STEP_DATE_REQUIRED' then raise; end if; end;

  perform public.register_activity('cccccccc-0000-0000-0000-000000000003','NOTE','só uma nota');
  select * into r from public.lead where id='cccccccc-0000-0000-0000-000000000003';
  if r.queue_status <> 'NEW' or r.last_contact_at is not null then raise exception 'FALHA: nota contou como contato'; end if;

  perform public.register_activity('cccccccc-0000-0000-0000-000000000003','CALL','Falei com o Caio','Enviar proposta', now() + interval '1 day');
  select * into r from public.lead where id='cccccccc-0000-0000-0000-000000000003';
  if r.queue_status <> 'IN_PROGRESS' or r.last_contact_at is null or r.next_step <> 'Enviar proposta' then raise exception 'FALHA: contato'; end if;

  perform public.register_conversation_started('cccccccc-0000-0000-0000-000000000003','Olá Caio');
  if (select count(*) from public.activity where lead_id='cccccccc-0000-0000-0000-000000000003') <> 3 then raise exception 'FALHA: atividades'; end if;

  begin perform public.register_activity('cccccccc-0000-0000-0000-000000000001','CALL','x'); raise exception 'FALHA: contato em lead convertido';
  exception when others then if sqlerrm <> 'LEAD_READ_ONLY' then raise; end if; end;

  if (public.lead_indicators() ->> 'converted_this_month')::int < 1 then raise exception 'FALHA: indicador convertidos'; end if;
end $$;
select public.lead_indicators() as indicadores;

-- Confirmação de envio do Iniciar conversa
do $$ declare r public.lead%rowtype; v_id uuid; begin
  select id into v_id from public.activity where lead_id='cccccccc-0000-0000-0000-000000000003' and delivery_status='PENDING';
  select * into r from public.lead where id='cccccccc-0000-0000-0000-000000000003';
  if r.queue_status <> 'IN_PROGRESS' then raise exception 'FALHA: situação mudou antes da confirmação'; end if;
  if not (select pending_delivery_confirmation from public.lead_queue where id='cccccccc-0000-0000-0000-000000000003') then raise exception 'FALHA: pendente na fila'; end if;

  begin perform public.confirm_conversation(v_id, false); raise exception 'FALHA: não enviada sem motivo';
  exception when others then if sqlerrm <> 'NOT_SENT_REASON_REQUIRED' then raise; end if; end;

  perform public.confirm_conversation(v_id, true);
  select * into r from public.lead where id='cccccccc-0000-0000-0000-000000000003';
  if r.queue_status <> 'AWAITING_REPLY' or r.whatsapp_status <> 'VALID' or r.next_step <> 'Enviar proposta' then raise exception 'FALHA: confirmação enviada'; end if;
  begin perform public.confirm_conversation(v_id, true); raise exception 'FALHA: confirmou duas vezes';
  exception when others then if sqlerrm <> 'ALREADY_CONFIRMED' then raise; end if; end;

  v_id := public.register_conversation_started('cccccccc-0000-0000-0000-000000000003', null);
  perform public.confirm_conversation(v_id, false, 'INVALID_NUMBER');
  if (select whatsapp_status from public.lead where id='cccccccc-0000-0000-0000-000000000003') <> 'INVALID' then raise exception 'FALHA: número inválido'; end if;
  begin perform public.register_conversation_started('cccccccc-0000-0000-0000-000000000003', null); raise exception 'FALHA: conversa com número inválido';
  exception when others then if sqlerrm <> 'WHATSAPP_MARKED_INVALID' then raise; end if; end;

  update public.lead set whatsapp = '34611222444' where id='cccccccc-0000-0000-0000-000000000003';
  if (select whatsapp_status from public.lead where id='cccccccc-0000-0000-0000-000000000003') <> 'UNVERIFIED' then raise exception 'FALHA: número corrigido'; end if;
  if (select count(*) from public.reason where kind='DISQUALIFICATION') < 10 then raise exception 'FALHA: motivos'; end if;
end $$;
reset role;

-- BU-11: quadro e indicadores por moeda
set role authenticated; select set_config('request.jwt.claim.sub','11111111-1111-1111-1111-111111111111',false);
do $$ declare v jsonb; v_opp uuid; begin
  v := public.convert_lead('cccccccc-0000-0000-0000-000000000003', 'Caio Ltda', 'ORGANIZATION', 300, 'EUR');
  v := public.convert_lead('cccccccc-0000-0000-0000-000000000002', null, 'PERSON', 1500, 'BRL');
  v_opp := (v ->> 'opportunity_id')::uuid;
  if (select contact_id from public.opportunity where id = v_opp) is not null then raise exception 'FALHA: pessoa física com contato'; end if;
  if (select count(*) from public.opportunity_board) < 3 then raise exception 'FALHA: quadro'; end if;
  v := public.opportunity_indicators();
  if jsonb_array_length(v -> 'open') <> 2 then raise exception 'FALHA: moedas misturadas %', v; end if;
  begin perform public.change_opportunity_stage(v_opp, 'LOST'); raise exception 'FALHA: perda sem motivo';
  exception when others then if sqlerrm <> 'LOSS_REASON_REQUIRED' then raise; end if; end;
  begin
    update public.opportunity set monthly_value = -1 where id = v_opp;
    raise exception 'FALHA: valor negativo';
  exception when check_violation then null; end;
end $$;
select public.opportunity_indicators() as indicadores_oportunidade;
reset role;

-- BU-12: clientes
set role authenticated; select set_config('request.jwt.claim.sub','11111111-1111-1111-1111-111111111111',false);
do $$ declare v jsonb; begin
  if (select count(*) from public.customer_list) < 1 then raise exception 'FALHA: lista de clientes'; end if;
  v := public.customer_indicators();
  if (v ->> 'active_customers')::int < 1 then raise exception 'FALHA: clientes ativos'; end if;
  if (select count(*) from public.reason where kind = 'LOSS') < 7 then raise exception 'FALHA: motivos de perda'; end if;
end $$;
select public.customer_indicators() as indicadores_clientes;
reset role;
set role authenticated; select set_config('request.jwt.claim.sub','22222222-2222-2222-2222-222222222222',false);
do $$ begin
  if (select count(*) from public.customer_list) <> 0 then raise exception 'FALHA: intruso vê clientes'; end if;
end $$;
reset role;

-- BU-14: entrada de leads da Meta (roda como a Edge Function, sem RLS)
do $$ declare v uuid; v2 uuid; r public.lead%rowtype; begin
  v := public.ingest_meta_lead(
    '{"id":"9001","created_time":"2026-11-15T10:00:00+0000","ad_id":"A1","form_id":"F1",
      "campaign_name":"Campanha Odonto","platform":"ig","is_organic":false,
      "custom_disclaimer_responses":[{"checkbox_key":"optional_1","is_checked":"1"}],
      "field_data":[{"name":"full_name","values":["Marta López"]},{"name":"phone_number","values":["+34 600 999 888"]},
                    {"name":"email","values":["Marta@Example.es"]},{"name":"faturamento_mensal","values":["from_4k_to_7k"]},
                    {"name":"qual_servico","values":["tráfego"]}]}'::jsonb,
    '{"leadgen_id":"9001","page_id":"P1","form_id":"F1","adgroup_id":"G1","ad_id":"A1","created_time":1794780000}'::jsonb);
  select * into r from public.lead where id = v;
  if r.whatsapp <> '34600999888' or r.country <> 'ES' or r.email <> 'marta@example.es' or r.revenue_band <> 'FROM_4K_TO_7K'
     or r.capture_channel <> 'INSTANT_FORM' or r.meta_adset_id <> 'G1' or r.meta_page_id <> 'P1' or r.meta_platform <> 'ig'
     or r.meta_is_organic is distinct from false or r.form_answers -> 'qual_servico' ->> 0 <> 'tráfego' or r.meta_raw is null then
    raise exception 'FALHA: mapeamento da Meta %', row_to_json(r); end if;
  if not r.needs_completion then raise exception 'FALHA: sem tipo deveria pedir para completar'; end if;
  if (select lead_type_id from public.meta_form where form_id = 'F1') is not null then raise exception 'FALHA: formulário novo'; end if;

  v2 := public.ingest_meta_lead('{"id":"9001","field_data":[]}'::jsonb, '{}'::jsonb);
  if v2 <> v or (select count(*) from public.lead where meta_lead_id = '9001') <> 1 then raise exception 'FALHA: lead_id duplicado'; end if;

  update public.meta_form set lead_type_id = 'aaaaaaaa-0000-0000-0000-000000000001', default_country = 'BR' where form_id = 'F1';
  v := public.ingest_meta_lead('{"id":"9002","form_id":"F1","field_data":[{"name":"full_name","values":["<test lead: dummy data for full_name>"]},
    {"name":"phone_number","values":["123"]}]}'::jsonb, '{"page_id":"P1"}'::jsonb);
  select * into r from public.lead where id = v;
  if r.whatsapp is not null or not r.needs_completion or not r.is_test or r.country <> 'BR' or r.lead_type_id is null then
    raise exception 'FALHA: lead de teste / número inválido %', row_to_json(r); end if;
end $$;

-- Busca rápida
set role authenticated; select set_config('request.jwt.claim.sub','11111111-1111-1111-1111-111111111111',false);
do $$ begin
  if not exists (select 1 from public.search_leads('marta lopez')) then raise exception 'FALHA: busca sem acento'; end if;
  if not exists (select 1 from public.search_leads('600 999')) then raise exception 'FALHA: busca por telefone'; end if;
  if not exists (select 1 from public.search_leads('BIA@MAIL')) then raise exception 'FALHA: busca por e-mail'; end if;
  if exists (select 1 from public.search_leads('a')) then raise exception 'FALHA: termo curto'; end if;
end $$;
reset role;
set role authenticated; select set_config('request.jwt.claim.sub','22222222-2222-2222-2222-222222222222',false);
do $$ begin
  if exists (select 1 from public.search_leads('marta')) then raise exception 'FALHA: intruso na busca'; end if;
end $$;
reset role;

-- 20261116000010: qualquer país ISO, Instagram, MQL e motivos do histórico
do $$ begin
  insert into public.lead (full_name, country, instagram_handle, is_mql, needs_completion)
  values ('Portugal OK', 'PT', 'clinica.exemplo', true, true);
  begin
    insert into public.lead (full_name, country, needs_completion) values ('País por extenso', 'Portugal', true);
    raise exception 'FALHA: país fora do padrão ISO aceito';
  exception when check_violation then null; end;
  begin
    insert into public.lead (full_name, instagram_handle, needs_completion) values ('Insta URL', 'https://instagram.com/x', true);
    raise exception 'FALHA: Instagram com URL aceito';
  exception when check_violation then null; end;
  if (select count(*) from public.reason where kind = 'DISQUALIFICATION' and name in ('Rejeitou a proposta', 'Outro motivo')) <> 2 then
    raise exception 'FALHA: motivos do histórico';
  end if;
end $$;

-- 20261116000011: formulários do site
do $$
declare
  v jsonb;
  v_sub uuid;
  r public.lead%rowtype;
begin
  if public.site_form_public('ESPANHA') ->> 'currency' <> 'EUR' then raise exception 'FALHA: formulário público'; end if;
  if public.site_form_public('nao-existe') is not null then raise exception 'FALHA: formulário inexistente'; end if;

  begin
    perform public.site_form_start('espanha', '{"full_name":"Ana","instagram_handle":"ana@gmail.com","whatsapp":"34600111222"}');
    raise exception 'FALHA: Instagram inválido aceito';
  exception when raise_exception then
    if sqlerrm <> 'INSTAGRAM_INVALID' then raise; end if;
  end;
  begin
    perform public.site_form_start('espanha', '{"full_name":"Ana","instagram_handle":"ana.loja","whatsapp":"3460011"}');
    raise exception 'FALHA: telefone curto aceito';
  exception when raise_exception then
    if sqlerrm <> 'WHATSAPP_INVALID' then raise; end if;
  end;

  v := public.site_form_start('espanha',
    '{"full_name":"Ana Form","instagram_handle":"https://instagram.com/Ana.Loja/","whatsapp":"+351 912 345 678"}',
    '{"utm_source":"ig","utm_medium":"paid","fbp":"fb.1.1.1","cookie_consent":true,"events":{"FirstInteraction":"ev-1"}}');
  v_sub := (v ->> 'submissionId')::uuid;
  select * into r from public.lead where form_submission_id = v_sub;
  if r.country <> 'PT' or r.instagram_handle <> 'ana.loja' or r.capture_channel <> 'WEBSITE' or r.needs_completion
     or r.lead_source_id <> (select id from public.lead_source where name = 'Meta Ads')
     or r.form_answers -> 'events' ->> 'FirstInteraction' <> 'ev-1' then
    raise exception 'FALHA: lead do formulário (início) %', row_to_json(r);
  end if;

  begin
    perform public.site_form_finish(v_sub, '{"revenue_band":"FROM_4K_TO_7K","ad_budget_fit":"NO"}');
    raise exception 'FALHA: faixa de investimento exigida para quem respondeu Não';
  exception when raise_exception then
    if sqlerrm <> 'ANSWER_MISSING' then raise; end if;
  end;
  begin
    perform public.site_form_finish(v_sub, '{"revenue_band":"MUITO","ad_budget_fit":"YES"}');
    raise exception 'FALHA: opção inexistente aceita';
  exception when raise_exception then
    if sqlerrm <> 'ANSWER_INVALID' then raise; end if;
  end;

  v := public.site_form_finish(v_sub, '{"revenue_band":"UP_TO_4K","ad_budget_fit":"YES"}', '{"Lead":"ev-3"}');
  select * into r from public.lead where form_submission_id = v_sub;
  -- 28/11/2026: Sim ao investimento não marca MQL; o lead fica pendente de qualificação
  if (v ->> 'completed')::boolean is not true or r.is_mql is not null or r.revenue_band <> 'UP_TO_4K'
     or r.ad_budget_fit is not true or r.form_completed_at is null or r.form_answers -> 'events' ->> 'Lead' <> 'ev-3' then
    raise exception 'FALHA: formulário concluído fica pendente de qualificação %', row_to_json(r);
  end if;
  begin
    perform public.site_form_finish(v_sub, '{"revenue_band":"UP_TO_4K","ad_budget_fit":"YES"}');
    raise exception 'FALHA: envio repetido aceito';
  exception when raise_exception then
    if sqlerrm <> 'SUBMISSION_ALREADY_COMPLETED' then raise; end if;
  end;

  v := public.site_form_start('brasil', '{"full_name":"Beto","instagram_handle":"@beto","whatsapp":"5511987654321"}');
  v := public.site_form_finish((v ->> 'submissionId')::uuid,
    '{"revenue_band":"ABOVE_15K","ad_budget_fit":"NO","ad_budget_range":"BUDGET_HIGH"}');
  if (select is_mql from public.lead where full_name = 'Beto') is not null then raise exception 'FALHA: Não ao investimento fica pendente'; end if;
end $$;

set role anon;
do $$ begin
  perform public.site_form_start('espanha', '{}');
  raise exception 'FALHA: visitante chamou a função do formulário direto';
exception when insufficient_privilege then null;
end $$;
reset role;

-- 20261116000012: fila de eventos para a Meta
do $$
declare
  v_ana uuid := (select id from public.lead where full_name = 'Ana Form');
  v_beto uuid := (select id from public.lead where full_name = 'Beto');
  v_reason uuid := (select id from public.reason where kind = 'DISQUALIFICATION' and sends_fake_lead);
  r record;
  n integer;
begin
  if not exists (select 1 from public.meta_event where lead_id = v_ana and event_name = 'FirstInteraction' and event_id = 'ev-1') then
    raise exception 'FALHA: FirstInteraction com o mesmo ID do Pixel';
  end if;
  if not exists (select 1 from public.meta_event where lead_id = v_ana and event_name = 'Lead' and event_id = 'ev-3') then
    raise exception 'FALHA: Lead com o mesmo ID do Pixel';
  end if;
  if exists (select 1 from public.meta_event where event_name in ('SubmitScheduled', 'LeadMQL')) then
    raise exception 'FALHA: SubmitScheduled ou LeadMQL sem qualificação';
  end if;
  -- Qualificar (como a função faz) envia LeadMQL
  update public.lead set is_mql = true, qualified_at = now() where id = v_ana;
  if not exists (select 1 from public.meta_event where lead_id = v_ana and event_name = 'LeadMQL') then
    raise exception 'FALHA: LeadMQL ao qualificar';
  end if;
  if exists (select 1 from public.meta_event e join public.lead l on l.id = e.lead_id where l.site_form_id is null) then
    raise exception 'FALHA: evento para lead que não veio do formulário';
  end if;

  perform set_config('crm.stage_change', 'on', true);
  update public.lead set stage = 'DISQUALIFIED', disqualification_reason_id = v_reason where id = v_beto;
  perform set_config('crm.stage_change', 'off', true);
  if not exists (select 1 from public.meta_event where lead_id = v_beto and event_name = 'FakeLead' and action_source = 'website') then
    raise exception 'FALHA: FakeLead ao desqualificar como lead falso';
  end if;

  -- evento velho expira em vez de ser enviado
  perform public.enqueue_meta_event(v_beto, 'SubmitScheduled', 'velho-123456', now() - interval '8 days');

  select count(*) into n from public.claim_meta_events(50);
  if n <> 6 then raise exception 'FALHA: lote esperado 6, veio %', n; end if;
  if (select status from public.meta_event where event_id = 'velho-123456') <> 'EXPIRED' then raise exception 'FALHA: expiração'; end if;
  if exists (select 1 from public.claim_meta_events(50)) then raise exception 'FALHA: lote pego duas vezes'; end if;

  select * into r from public.meta_event where event_id = 'ev-1';
  perform public.complete_meta_event(r.id, false, '{"error":{"message":"x"}}', 'HTTP 500');
  select * into r from public.meta_event where event_id = 'ev-1';
  if r.status <> 'PENDING' or r.next_attempt_at <= now() or r.last_error <> 'HTTP 500' then raise exception 'FALHA: nova tentativa'; end if;

  select * into r from public.meta_event where event_id = 'ev-3';
  perform public.complete_meta_event(r.id, true, '{"events_received":1}');
  if (select status from public.meta_event where id = r.id) <> 'SENT' then raise exception 'FALHA: enviado'; end if;

  update public.meta_event set attempts = 8 where event_id = 'ev-1';
  perform public.complete_meta_event((select id from public.meta_event where event_id = 'ev-1'), false, null, 'HTTP 400');
  if (select status from public.meta_event where event_id = 'ev-1') <> 'FAILED' then raise exception 'FALHA: desistir após 8'; end if;
end $$;

set role authenticated; select set_config('request.jwt.claim.sub','11111111-1111-1111-1111-111111111111',false);
do $$ begin
  perform public.retry_meta_event((select id from public.meta_event where event_id = 'ev-1'));
  if (select status from public.meta_event where event_id = 'ev-1') <> 'PENDING' then raise exception 'FALHA: reenvio manual'; end if;
  begin
    perform public.claim_meta_events(1);
    raise exception 'FALHA: usuária chamou o envio direto';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;
set role authenticated; select set_config('request.jwt.claim.sub','22222222-2222-2222-2222-222222222222',false);
do $$ begin
  if exists (select 1 from public.meta_event) then raise exception 'FALHA: intruso vê eventos'; end if;
end $$;
reset role;

-- 20261116000014: regras de acesso avaliadas uma vez por consulta, sem mudar quem acessa
do $$ begin
  if exists (select 1 from pg_policies where schemaname = 'public' and (qual = 'is_member()' or with_check = 'is_member()')) then
    raise exception 'FALHA: regra de acesso sem (select is_member())';
  end if;
end $$;

-- 20261117000001: marcador Importante
set role authenticated; select set_config('request.jwt.claim.sub','11111111-1111-1111-1111-111111111111',false);
do $$
declare v_lead uuid := (select id from public.lead_queue order by created_at limit 1);
begin
  update public.lead set is_important = true where id = v_lead;
  if not (select is_important from public.lead_queue where id = v_lead) then raise exception 'FALHA: marcador no lead'; end if;
  update public.opportunity set is_important = true where id = (select id from public.opportunity limit 1);
  if not exists (select 1 from public.opportunity_board where is_important) then raise exception 'FALHA: marcador na oportunidade'; end if;
end $$;
reset role;

-- 20261128000001: qualificação manual (opção B) e IDs da campanha
do $$
declare v jsonb; v_carla uuid; v_dani uuid; v_manual uuid; v_other uuid;
begin
  v := public.site_form_start('espanha', '{"full_name":"Carla Q","instagram_handle":"carla.q","whatsapp":"34611222333"}',
    '{"utm_source":"fb","campaign_id":"120210000000001","adset_id":"120210000000002","ad_id":"{{ad.id}}"}');
  select id into v_carla from public.lead where form_submission_id = (v ->> 'submissionId')::uuid;
  if (select meta_campaign_id from public.lead where id = v_carla) <> '120210000000001'
     or (select meta_adset_id from public.lead where id = v_carla) <> '120210000000002'
     or (select meta_ad_id from public.lead where id = v_carla) is not null then
    raise exception 'FALHA: IDs da campanha';
  end if;
  v := public.site_form_start('espanha', '{"full_name":"Dani Q","instagram_handle":"dani.q","whatsapp":"34611222444"}');
  select id into v_dani from public.lead where form_submission_id = (v ->> 'submissionId')::uuid;
  insert into public.lead (full_name, whatsapp, country, lead_type_id, lead_source_id, capture_channel)
  values ('Manual Q', '34611222555', 'ES', 'aaaaaaaa-0000-0000-0000-000000000001',
          (select id from public.lead_source limit 1), 'MANUAL')
  returning id into v_manual;
  perform set_config('test.carla', v_carla::text, false);
  perform set_config('test.dani', v_dani::text, false);
  perform set_config('test.manual', v_manual::text, false);
end $$;

set role authenticated; select set_config('request.jwt.claim.sub','11111111-1111-1111-1111-111111111111',false);
do $$
declare
  v_carla uuid := current_setting('test.carla')::uuid;
  v_dani uuid := current_setting('test.dani')::uuid;
  v_manual uuid := current_setting('test.manual')::uuid;
  v_other uuid := (select id from public.reason where kind = 'DISQUALIFICATION' and not sends_fake_lead limit 1);
  r public.lead%rowtype;
begin
  perform public.qualify_lead(v_carla);
  select * into r from public.lead where id = v_carla;
  if r.is_mql is not true or r.stage <> 'NEW' or r.qualified_by <> '11111111-1111-1111-1111-111111111111' or r.qualified_at is null then
    raise exception 'FALHA: qualificar marca MQL e mantém Novo %', row_to_json(r);
  end if;
  perform public.qualify_lead(v_carla);
  if (select count(*) from public.meta_event where lead_id = v_carla and event_name = 'LeadMQL') <> 1 then
    raise exception 'FALHA: LeadMQL uma vez só';
  end if;
  if not exists (select 1 from public.stage_history where entity_id = v_carla and field = 'is_mql') then
    raise exception 'FALHA: histórico da qualificação';
  end if;

  perform public.qualify_lead(v_manual);
  if exists (select 1 from public.meta_event where lead_id = v_manual) then raise exception 'FALHA: lead manual enviou evento'; end if;

  perform public.change_lead_stage(v_dani, 'DISQUALIFIED', v_other);
  if exists (select 1 from public.meta_event where lead_id = v_dani and event_name = 'FakeLead') then
    raise exception 'FALHA: FakeLead com motivo que não é lead falso';
  end if;
  begin
    perform public.qualify_lead(v_dani);
    raise exception 'FALHA: qualificou lead desqualificado';
  exception when raise_exception then
    if sqlerrm <> 'LEAD_READ_ONLY' then raise; end if;
  end;
end $$;
reset role;

-- 20261128000002: link da política de privacidade
do $$ begin
  if exists (select 1 from public.site_form where slug in ('espanha','brasil')
             and definition ->> 'privacyUrl' is distinct from 'https://blessupmkt.com/politica-de-privacidade-bless-up-marketing-integrado/') then
    raise exception 'FALHA: link da política de privacidade';
  end if;
end $$;

-- 20261128000003: campanha de origem
do $$
declare v jsonb; v_lead uuid; v_plain uuid;
begin
  v := public.site_form_start('espanha', '{"full_name":"Eva Camp","instagram_handle":"eva.camp","whatsapp":"34611222666"}',
    '{"utm_source":"fb","utm_campaign":"Black Friday ES","utm_content":"Empreendedoras 30-45","utm_term":"Video 1","campaign_id":"120210000000011","adset_id":"120210000000012","ad_id":"120210000000013"}');
  select id into v_lead from public.lead where form_submission_id = (v ->> 'submissionId')::uuid;
  if (select meta_campaign_name from public.lead where id = v_lead) <> 'Black Friday ES'
     or (select meta_adset_name from public.lead where id = v_lead) <> 'Empreendedoras 30-45'
     or (select meta_ad_name from public.lead where id = v_lead) <> 'Video 1' then
    raise exception 'FALHA: nomes da campanha pelos parâmetros do anúncio';
  end if;
  v := public.site_form_start('espanha', '{"full_name":"Fabi Sem","instagram_handle":"fabi.sem","whatsapp":"34611222777"}',
    '{"utm_source":"newsletter","utm_campaign":"Novembro"}');
  select id into v_plain from public.lead where form_submission_id = (v ->> 'submissionId')::uuid;
  if (select meta_campaign_name from public.lead where id = v_plain) is not null then
    raise exception 'FALHA: UTM sem ID de campanha não vira campanha';
  end if;
  if (select meta_campaign_name from public.lead_queue where id = v_lead) <> 'Black Friday ES' then
    raise exception 'FALHA: campanha na fila';
  end if;
end $$;

-- 20261128000003: oportunidade e cliente herdam a campanha do lead de origem
do $$
declare v_opp record;
begin
  select o.id, o.source_lead_id, o.account_id into v_opp from public.opportunity o where o.source_lead_id is not null limit 1;
  if v_opp.id is null then raise exception 'FALHA: teste precisa de oportunidade com lead de origem'; end if;
  perform set_config('crm.stage_change', 'on', true);
  update public.lead set meta_campaign_id = '120210000000021', meta_campaign_name = 'Campanha Origem' where id = v_opp.source_lead_id;
  perform set_config('crm.stage_change', 'off', true);
  if (select source_campaign_name from public.opportunity_board where id = v_opp.id) <> 'Campanha Origem' then
    raise exception 'FALHA: campanha na oportunidade';
  end if;
  if exists (select 1 from public.customer_list where account_id = v_opp.account_id)
     and (select source_campaign_id from public.customer_list where account_id = v_opp.account_id) is distinct from '120210000000021'
     and (select source_lead_id from public.customer_list where account_id = v_opp.account_id) = v_opp.source_lead_id then
    raise exception 'FALHA: campanha no cliente';
  end if;
end $$;

-- 20261128000004: dashboard por safra de entrada (campanha 999000000000001 isola os dados do teste)
do $$
declare
  v_src uuid := (select id from public.lead_source limit 1);
  v_fake uuid := (select id from public.reason where kind = 'DISQUALIFICATION' and sends_fake_lead);
  v_other uuid := (select id from public.reason where kind = 'DISQUALIFICATION' and not sends_fake_lead limit 1);
  a uuid; b uuid; c uuid; d uuid; e uuid; f uuid; g uuid;
  v jsonb;
begin
  insert into public.lead (full_name, whatsapp, country, lead_type_id, lead_source_id, capture_channel, meta_campaign_id, is_mql, owner_id)
  values ('Dash A', '34611000001', 'ES', 'aaaaaaaa-0000-0000-0000-000000000001', v_src, 'WEBSITE', '999000000000001', true, '11111111-1111-1111-1111-111111111111') returning id into a;
  insert into public.lead (full_name, whatsapp, country, lead_type_id, lead_source_id, capture_channel, meta_campaign_id, owner_id)
  values ('Dash B', '34611000002', 'ES', 'aaaaaaaa-0000-0000-0000-000000000001', v_src, 'WEBSITE', '999000000000001', '11111111-1111-1111-1111-111111111111') returning id into b;
  insert into public.lead (full_name, whatsapp, country, lead_type_id, lead_source_id, capture_channel, meta_campaign_id)
  values ('Dash C', '34611000003', 'ES', 'aaaaaaaa-0000-0000-0000-000000000001', v_src, 'WEBSITE', '999000000000001') returning id into c;
  insert into public.lead (full_name, whatsapp, country, lead_type_id, lead_source_id, capture_channel, meta_campaign_id)
  values ('Dash D', '34611000004', 'ES', 'aaaaaaaa-0000-0000-0000-000000000001', v_src, 'WEBSITE', '999000000000001') returning id into d;
  insert into public.lead (full_name, whatsapp, country, lead_type_id, lead_source_id, capture_channel, meta_campaign_id, is_mql)
  values ('Dash E', '5511911000005', 'BR', 'aaaaaaaa-0000-0000-0000-000000000001', v_src, 'WEBSITE', '999000000000001', true) returning id into e;
  insert into public.lead (full_name, whatsapp, country, lead_type_id, lead_source_id, capture_channel, meta_campaign_id, created_at)
  values ('Dash Antigo', '34611000006', 'ES', 'aaaaaaaa-0000-0000-0000-000000000001', v_src, 'WEBSITE', '999000000000001', now() - interval '60 days') returning id into f;
  insert into public.lead (full_name, whatsapp, country, lead_type_id, lead_source_id, capture_channel, meta_campaign_id, is_test)
  values ('Dash Teste', '34611000007', 'ES', 'aaaaaaaa-0000-0000-0000-000000000001', v_src, 'WEBSITE', '999000000000001', true) returning id into g;

  -- A: reunião e depois convertido e ganho (EUR); E: convertido e ganho (BRL), sem passar por reunião
  perform public.change_lead_stage(a, 'MEETING_SCHEDULED', null, now() + interval '1 day');
  perform public.convert_lead(a, 'Dash A Ltda', 'ORGANIZATION', 500, 'EUR');
  perform public.change_opportunity_stage((select id from public.opportunity where source_lead_id = a), 'WON');
  perform public.convert_lead(e, null, 'PERSON', 1500, 'BRL');
  perform public.change_opportunity_stage((select id from public.opportunity where source_lead_id = e), 'WON');
  perform public.change_lead_stage(c, 'DISQUALIFIED', v_fake);
  perform public.change_lead_stage(d, 'DISQUALIFIED', v_other);

  v := public.dashboard_summary(now() - interval '30 days', now() + interval '1 minute', '999000000000001');
  if (v ->> 'new')::int <> 5 or (v ->> 'pending')::int <> 1 or (v ->> 'mql')::int <> 2
     or (v ->> 'disqualified')::int <> 2 or (v ->> 'disqualified_fake')::int <> 1 then
    raise exception 'FALHA: cartões do dashboard %', v;
  end if;
  if v -> 'funnel' <> '{"new":5,"qualified":2,"meeting":2,"offer":2,"won":2}'::jsonb then
    raise exception 'FALHA: funil do dashboard %', v -> 'funnel';
  end if;
  if v -> 'won_value' <> '[{"currency":"BRL","count":1,"value":1500},{"currency":"EUR","count":1,"value":500}]'::jsonb then
    raise exception 'FALHA: ganhos por moeda %', v -> 'won_value';
  end if;
  v := public.dashboard_summary(now() - interval '30 days', now() + interval '1 minute', '999000000000001', null, 'BR');
  if (v ->> 'new')::int <> 1 then raise exception 'FALHA: filtro por país %', v; end if;
  v := public.dashboard_summary(now() - interval '90 days', now() + interval '1 minute', '999000000000001');
  if (v ->> 'new')::int <> 6 then raise exception 'FALHA: safra de 90 dias inclui o lead antigo %', v; end if;
  v := public.dashboard_summary(now() - interval '30 days', now() + interval '1 minute', '999000000000001', 'NONE');
  if (v ->> 'new')::int <> 3 then raise exception 'FALHA: filtro sem responsável %', v; end if;
  v := public.dashboard_summary(now() - interval '30 days', now() + interval '1 minute', '999000000000001', '11111111-1111-1111-1111-111111111111');
  if (v ->> 'new')::int <> 2 then raise exception 'FALHA: filtro por responsável %', v; end if;
  if not exists (select 1 from public.dashboard_campaigns() where campaign_id = '999000000000001') then
    raise exception 'FALHA: campanha na lista do dashboard';
  end if;
end $$;

-- 20261128000006: agenda (reunião exige data e hora; reagendar)
do $$
declare v_lead uuid; v_at timestamptz := date_trunc('minute', now() + interval '2 days'); r public.lead%rowtype;
begin
  insert into public.lead (full_name, whatsapp, country, lead_type_id, lead_source_id, capture_channel, next_step, next_step_at)
  values ('Agenda Ana', '34611000099', 'ES', 'aaaaaaaa-0000-0000-0000-000000000001', (select id from public.lead_source limit 1), 'MANUAL',
          'Ligar', now() + interval '1 hour')
  returning id into v_lead;
  begin
    perform public.change_lead_stage(v_lead, 'MEETING_SCHEDULED');
    raise exception 'FALHA: reunião sem data';
  exception when raise_exception then
    if sqlerrm <> 'MEETING_DATE_REQUIRED' then raise; end if;
  end;
  perform public.change_lead_stage(v_lead, 'MEETING_SCHEDULED', null, v_at, '  Apresentar proposta ');
  select * into r from public.lead where id = v_lead;
  if r.stage <> 'MEETING_SCHEDULED' or r.next_step_at <> v_at or r.next_step <> 'Apresentar proposta' then
    raise exception 'FALHA: reunião vira o próximo passo %', row_to_json(r);
  end if;
  perform public.reschedule_next_step(v_lead, v_at + interval '1 day');
  if (select next_step_at from public.lead where id = v_lead) <> v_at + interval '1 day'
     or (select next_step from public.lead where id = v_lead) <> 'Apresentar proposta' then
    raise exception 'FALHA: reagendar muda só a data';
  end if;
  begin
    perform public.reschedule_next_step(v_lead, null);
    raise exception 'FALHA: reagendar sem data';
  exception when raise_exception then
    if sqlerrm <> 'NEXT_STEP_DATE_REQUIRED' then raise; end if;
  end;
end $$;

select 'TODOS_OS_TESTES_OK' as resultado;
