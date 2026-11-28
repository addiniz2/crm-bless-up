-- Limpeza automática do histórico do agendador (aprovada em 28/11/2026).
-- O pg_cron grava uma linha por execução em cron.job_run_details e não apaga sozinho
-- (documentação do Supabase: "Schedule a cleanup Job to remove old records"). O envio à Meta roda
-- a cada minuto, então esse histórico é o que mais cresce no banco (limite de 500 MB do plano
-- gratuito). Mantém 7 dias. Não toca em leads, histórico do lead nem eventos da Meta (meta_event).
-- Em bancos sem pg_cron (testes locais), esta parte é pulada.
do $outer$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.unschedule(jobid) from cron.job where jobname = 'cron-history-cleanup';
    perform cron.schedule(
      'cron-history-cleanup',
      '17 3 * * *',
      $job$ delete from cron.job_run_details where end_time < now() - interval '7 days' $job$
    );
  end if;
end
$outer$;
