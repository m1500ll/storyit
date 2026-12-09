-- Every 15 minutes: llm-health?grok_alert=1 e-mails the owner when the Grok (xAI) balance is under $3 or empty
-- (at most one e-mail every 6 hours, ops_alerts kind 'grok_low').
do $$ begin
  if exists (select 1 from cron.job where jobname = 'storyit-grok-balance') then perform cron.unschedule('storyit-grok-balance'); end if;
  perform cron.schedule('storyit-grok-balance', '*/15 * * * *', $job$
    select net.http_get(
      url := 'https://hubkgvfiiszthzqyfguf.supabase.co/functions/v1/llm-health?grok_alert=1',
      headers := jsonb_build_object('Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'publisher_cron_token')),
      timeout_milliseconds := 30000)
  $job$);
end $$;
